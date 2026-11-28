import { AppError } from '../errors/app-error.js';
import { CSRF_COOKIE, CSRF_HEADER, parseCookies, safeEqual } from '../auth/tokens.js';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

const CSP = [
  "default-src 'none'",
  "frame-ancestors 'none'",
  "base-uri 'none'",
  "form-action 'none'",
].join('; ');

/**
 * Cabeceras de seguridad para todas las respuestas del backend.
 * HSTS solo se envía cuando el despliegue es HTTPS/Secure.
 *
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 */
export function securityHeaders(req, res, next) {
  res.set({
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'no-referrer',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
    'Cross-Origin-Opener-Policy': 'same-origin',
    'Cross-Origin-Resource-Policy': 'same-origin',
    'Content-Security-Policy': CSP,
  });

  if (req.app.locals.auth?.secure) {
    res.set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }

  next();
}

/**
 * Interpreta cookies en req.cookies sin dependencias externas.
 *
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 */
export function cookieParser(req, res, next) {
  req.cookies = parseCookies(req.headers.cookie);
  next();
}

/**
 * Protección CSRF de doble envío: encabezado y cookie deben coincidir.
 * Los métodos seguros (GET/HEAD/OPTIONS) no requieren token.
 *
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 */
export function csrfProtection(req, res, next) {
  if (SAFE_METHODS.has(req.method)) {
    next();
    return;
  }

  const header = req.get(CSRF_HEADER);
  const cookie = req.cookies?.[CSRF_COOKIE];

  if (!header || !cookie || !safeEqual(header, cookie)) {
    next(
      new AppError(
        403,
        'CSRF_INVALID',
        'El token CSRF no es válido o no está presente. Recarga la página e inténtalo de nuevo.',
      ),
    );
    return;
  }

  next();
}
