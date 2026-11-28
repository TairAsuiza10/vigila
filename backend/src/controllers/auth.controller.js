import { AppError, validationError } from '../errors/app-error.js';
import { hashPassword, verifyPassword } from '../auth/passwords.js';
import { loginLimiter } from '../auth/rate-limit.js';
import {
  CSRF_COOKIE,
  SESSION_COOKIE,
  clearCookie,
  generateToken,
  hashToken,
  setCookie,
} from '../auth/tokens.js';
import { recordAudit } from '../services/audit.service.js';
import {
  createSession,
  deleteStaleSessions,
  revokeSessionById,
} from '../repositories/sessions.repository.js';
import { findUserByEmail, touchLastLogin } from '../repositories/users.repository.js';
import { validateLogin } from '../validators/user.validator.js';

/**
 * @param {import('express').Request} req
 * @returns {string}
 */
function loginKey(req, email) {
  const address = req.ip || req.socket?.remoteAddress || 'local';
  return `${address}|${email}`;
}

/**
 * @param {import('express').Request} req
 * @returns {import('pg').Pool}
 */
function getPoolFrom(req) {
  return req.app.locals.pool;
}

let dummyHashPromise = null;

/**
 * Hash de relleno para que un correo inexistente tarde lo mismo que uno real.
 * No corresponde a ninguna cuenta ni contraseña utilizable.
 *
 * @returns {Promise<string>}
 */
function getDummyHash() {
  if (!dummyHashPromise) {
    dummyHashPromise = hashPassword(generateToken(24));
  }

  return dummyHashPromise;
}

/**
 * Emite un token CSRF y lo deja en una cookie legible por el frontend.
 * No es un token de sesión y no se guarda en localStorage.
 *
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 */
export function getCsrfHandler(req, res) {
  const { ttlSeconds, secure } = req.app.locals.auth;
  const token = generateToken(24);

  setCookie(res, CSRF_COOKIE, token, {
    maxAgeSeconds: ttlSeconds,
    httpOnly: false,
    secure,
  });

  res.set('Cache-Control', 'no-store');
  res.status(200).json({ data: { csrfToken: token } });
}

/**
 * POST /api/auth/login
 *
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 */
export async function loginHandler(req, res) {
  const { value, errors } = validateLogin(req.body);

  if (errors.length > 0) {
    throw validationError(errors);
  }

  const key = loginKey(req, value.email);
  const limit = loginLimiter.check(key);

  if (!limit.allowed) {
    res.set('Retry-After', String(limit.retryAfterSeconds));
    throw new AppError(
      429,
      'TOO_MANY_ATTEMPTS',
      `Demasiados intentos fallidos. Inténtalo de nuevo en ${Math.ceil(
        limit.retryAfterSeconds / 60,
      )} minuto(s).`,
    );
  }

  const pool = getPoolFrom(req);
  const user = await findUserByEmail(pool, value.email);
  const passwordHash = user?.passwordHash ?? (await getDummyHash());
  const passwordMatches = await verifyPassword(value.password, passwordHash);
  const valid = Boolean(user && user.active) && passwordMatches;

  if (!valid) {
    const failure = loginLimiter.registerFailure(key);

    await recordAudit(pool, {
      user: null,
      action: 'auth.login_failed',
      resourceType: 'auth',
      resourceId: value.email,
      details: user ? 'credenciales inválidas' : 'usuario inexistente o inactivo',
    });

    if (failure.blocked) {
      res.set('Retry-After', String(failure.retryAfterSeconds));
      throw new AppError(
        429,
        'TOO_MANY_ATTEMPTS',
        `Demasiados intentos fallidos. Inténtalo de nuevo en ${Math.ceil(
          failure.retryAfterSeconds / 60,
        )} minuto(s).`,
      );
    }

    throw new AppError(401, 'INVALID_CREDENTIALS', 'Correo o contraseña incorrectos.');
  }

  loginLimiter.reset(key);

  const { ttlSeconds, secure } = req.app.locals.auth;
  const sessionToken = generateToken(32);
  const csrfToken = generateToken(24);
  const expiresAt = new Date(Date.now() + ttlSeconds * 1000);
  const userAgent = (req.get('user-agent') ?? '').slice(0, 255) || null;

  await createSession(pool, {
    userId: user.id,
    tokenHash: hashToken(sessionToken),
    csrfHash: hashToken(csrfToken),
    expiresAt,
    userAgent,
  });

  await touchLastLogin(pool, user.id);
  await deleteStaleSessions(pool);

  setCookie(res, SESSION_COOKIE, sessionToken, {
    maxAgeSeconds: ttlSeconds,
    httpOnly: true,
    secure,
  });

  // Rota el CSRF al autenticar para evitar fijación.
  setCookie(res, CSRF_COOKIE, csrfToken, {
    maxAgeSeconds: ttlSeconds,
    httpOnly: false,
    secure,
  });

  await recordAudit(pool, {
    user,
    action: 'auth.login',
    resourceType: 'session',
    resourceId: null,
    details: `inicio de sesión (${user.role})`,
  });

  const { passwordHash: _passwordHash, ...publicUser } = user;

  res.set('Cache-Control', 'no-store');
  res.status(200).json({ data: { user: publicUser, csrfToken } });
}

/**
 * GET /api/auth/me
 *
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 */
export function getCurrentUserHandler(req, res) {
  res.set('Cache-Control', 'no-store');
  res.status(200).json({ data: { user: req.auth.user } });
}

/**
 * POST /api/auth/logout
 *
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 */
export async function logoutHandler(req, res) {
  const pool = getPoolFrom(req);
  const { secure } = req.app.locals.auth;

  await revokeSessionById(pool, req.auth.sessionId);
  clearCookie(res, SESSION_COOKIE, { secure, httpOnly: true });
  clearCookie(res, CSRF_COOKIE, { secure, httpOnly: false });

  await recordAudit(pool, {
    user: req.auth.user,
    action: 'auth.logout',
    resourceType: 'session',
    resourceId: null,
    details: 'cierre de sesión',
  });

  res.status(204).end();
}
