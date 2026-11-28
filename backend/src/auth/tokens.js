import crypto from 'node:crypto';

export const SESSION_COOKIE = 'vigila_session';
export const CSRF_COOKIE = 'vigila_csrf';
export const CSRF_HEADER = 'x-csrf-token';

/**
 * Token opaco criptográficamente aleatorio.
 *
 * @param {number} [bytes]
 * @returns {string}
 */
export function generateToken(bytes = 32) {
  return crypto.randomBytes(bytes).toString('base64url');
}

/**
 * SHA-256 en hexadecimal. Las sesiones y el CSRF se guardan como hash.
 *
 * @param {string} value
 * @returns {string}
 */
export function hashToken(value) {
  return crypto.createHash('sha256').update(String(value), 'utf8').digest('hex');
}

/**
 * Comparación en tiempo constante de dos cadenas.
 *
 * @param {unknown} left
 * @param {unknown} right
 * @returns {boolean}
 */
export function safeEqual(left, right) {
  if (typeof left !== 'string' || typeof right !== 'string') {
    return false;
  }

  const leftBuffer = Buffer.from(left, 'utf8');
  const rightBuffer = Buffer.from(right, 'utf8');

  if (leftBuffer.length !== rightBuffer.length) {
    return false;
  }

  return crypto.timingSafeEqual(leftBuffer, rightBuffer);
}

/**
 * Interpreta el encabezado Cookie sin dependencias externas.
 *
 * @param {string | undefined} header
 * @returns {Record<string, string>}
 */
export function parseCookies(header) {
  const cookies = {};

  if (typeof header !== 'string' || header.trim() === '') {
    return cookies;
  }

  for (const part of header.split(';')) {
    const separator = part.indexOf('=');

    if (separator < 0) {
      continue;
    }

    const name = part.slice(0, separator).trim();

    if (name === '') {
      continue;
    }

    const rawValue = part.slice(separator + 1).trim();

    try {
      cookies[name] = decodeURIComponent(rawValue);
    } catch {
      cookies[name] = rawValue;
    }
  }

  return cookies;
}

/**
 * Serializa una cookie con atributos seguros.
 *
 * @param {string} name
 * @param {string} value
 * @param {{
 *   maxAgeSeconds?: number,
 *   httpOnly?: boolean,
 *   secure?: boolean,
 *   sameSite?: 'Strict' | 'Lax' | 'None',
 *   path?: string,
 * }} [options]
 * @returns {string}
 */
export function serializeCookie(name, value, options = {}) {
  const {
    maxAgeSeconds,
    httpOnly = true,
    secure = false,
    sameSite = 'Lax',
    path = '/',
  } = options;

  const parts = [`${name}=${encodeURIComponent(value)}`, `Path=${path}`, `SameSite=${sameSite}`];

  if (httpOnly) {
    parts.push('HttpOnly');
  }

  if (secure) {
    parts.push('Secure');
  }

  if (typeof maxAgeSeconds === 'number') {
    parts.push(`Max-Age=${Math.max(0, Math.floor(maxAgeSeconds))}`);
  }

  return parts.join('; ');
}

/**
 * Añade una cookie a la respuesta sin sobrescribir otras.
 *
 * @param {import('express').Response} res
 * @param {string} name
 * @param {string} value
 * @param {Parameters<typeof serializeCookie>[2]} [options]
 */
export function setCookie(res, name, value, options) {
  res.append('Set-Cookie', serializeCookie(name, value, options));
}

/**
 * Invalida una cookie en el navegador.
 *
 * @param {import('express').Response} res
 * @param {string} name
 * @param {{ secure?: boolean, httpOnly?: boolean }} [options]
 */
export function clearCookie(res, name, { secure = false, httpOnly = true } = {}) {
  setCookie(res, name, '', {
    maxAgeSeconds: 0,
    httpOnly,
    secure,
  });
}
