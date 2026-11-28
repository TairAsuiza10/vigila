import { AppError } from '../errors/app-error.js';
import { findSessionByTokenHash } from '../repositories/sessions.repository.js';
import {
  CSRF_COOKIE,
  CSRF_HEADER,
  SESSION_COOKIE,
  hashToken,
  safeEqual,
} from '../auth/tokens.js';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * Exige una sesión válida. Las sesiones revocadas, expiradas o de cuentas
 * inactivas se rechazan. En métodos que modifican datos también se comprueba
 * que el token CSRF pertenezca a la sesión.
 *
 * @type {import('express').RequestHandler}
 */
export async function requireAuth(req, res, next) {
  if (req.app.locals.databaseConfigured === false) {
    throw new AppError(
      503,
      'DATABASE_UNAVAILABLE',
      'La base de datos no está configurada. Ejecuta database/setup-local.ps1 y "npm run db:migrate".',
    );
  }

  const token = req.cookies?.[SESSION_COOKIE];

  if (!token) {
    throw new AppError(401, 'UNAUTHENTICATED', 'Inicia sesión para continuar.');
  }

  const session = await findSessionByTokenHash(req.app.locals.pool, hashToken(token));

  if (!session) {
    throw new AppError(
      401,
      'SESSION_EXPIRED',
      'Tu sesión expiró o fue revocada. Inicia sesión nuevamente.',
    );
  }

  if (!session.user.active) {
    throw new AppError(401, 'ACCOUNT_DISABLED', 'La cuenta está desactivada.');
  }

  if (!SAFE_METHODS.has(req.method)) {
    const csrfToken = req.cookies?.[CSRF_COOKIE] ?? '';
    const header = req.get(CSRF_HEADER) ?? '';

    if (!safeEqual(header, csrfToken) || !safeEqual(session.csrfHash, hashToken(header))) {
      throw new AppError(
        403,
        'CSRF_INVALID',
        'El token CSRF no corresponde a la sesión actual. Recarga la página.',
      );
    }
  }

  req.auth = {
    sessionId: session.sessionId,
    expiresAt: session.expiresAt,
    user: session.user,
  };

  next();
}

/**
 * Restringe una ruta a los roles indicados. Debe montarse después de requireAuth.
 *
 * @param {...string} roles
 * @returns {import('express').RequestHandler}
 */
export function requireRole(...roles) {
  return function roleGuard(req, res, next) {
    if (!req.auth?.user) {
      next(new AppError(401, 'UNAUTHENTICATED', 'Inicia sesión para continuar.'));
      return;
    }

    if (!roles.includes(req.auth.user.role)) {
      next(
        new AppError(
          403,
          'FORBIDDEN',
          'No tienes permisos para realizar esta acción con tu rol actual.',
        ),
      );
      return;
    }

    next();
  };
}

/** Roles que pueden modificar cámaras, grabaciones y eventos. */
export const WRITE_ROLES = ['admin', 'operator'];
