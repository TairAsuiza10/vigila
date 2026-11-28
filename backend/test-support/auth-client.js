/**
 * Cliente HTTP de pruebas con cookies y CSRF.
 * Mantiene la cookie de sesión en memoria del test; nunca usa localStorage.
 */

import { hashPassword } from '../src/auth/passwords.js';

if (!process.env.BCRYPT_ROUNDS) {
  process.env.BCRYPT_ROUNDS = '10';
}

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * @param {Response} response
 * @returns {string[]}
 */
function getSetCookies(response) {
  if (typeof response.headers.getSetCookie === 'function') {
    return response.headers.getSetCookie();
  }

  const single = response.headers.get('set-cookie');
  return single ? [single] : [];
}

export class ApiClient {
  /**
   * @param {string} baseUrl
   */
  constructor(baseUrl) {
    this.baseUrl = baseUrl;
    /** @type {Map<string, string>} */
    this.cookies = new Map();
    this.csrfToken = null;
  }

  cookieHeader() {
    return [...this.cookies].map(([name, value]) => `${name}=${value}`).join('; ');
  }

  /**
   * @param {Response} response
   */
  captureCookies(response) {
    for (const header of getSetCookies(response)) {
      const [pair] = header.split(';');
      const separator = pair.indexOf('=');

      if (separator < 0) {
        continue;
      }

      const name = pair.slice(0, separator).trim();
      const value = pair.slice(separator + 1).trim();
      const expired = /Max-Age=0/i.test(header) || value === '';

      if (expired) {
        this.cookies.delete(name);
      } else {
        this.cookies.set(name, decodeURIComponent(value));
      }
    }
  }

  async ensureCsrf() {
    if (this.csrfToken) {
      return this.csrfToken;
    }

    const response = await fetch(`${this.baseUrl}/api/auth/csrf`, {
      headers: { Accept: 'application/json' },
    });

    this.captureCookies(response);
    const payload = await response.json().catch(() => null);
    this.csrfToken = payload?.data?.csrfToken ?? this.cookies.get('vigila_csrf') ?? null;
    return this.csrfToken;
  }

  /**
   * @param {string} route
   * @param {{
   *   method?: string,
   *   json?: unknown,
   *   body?: BodyInit,
   *   headers?: Record<string, string>,
   *   csrf?: boolean,
   * }} [options]
   * @returns {Promise<Response>}
   */
  async request(route, { method = 'GET', json, body, headers = {}, csrf = true } = {}) {
    const upperMethod = method.toUpperCase();
    const requestHeaders = { Accept: 'application/json', ...headers };
    let requestBody = body;

    if (json !== undefined) {
      requestHeaders['Content-Type'] = 'application/json';
      requestBody = JSON.stringify(json);
    }

    if (csrf && !SAFE_METHODS.has(upperMethod)) {
      const token = await this.ensureCsrf();

      if (token) {
        requestHeaders['X-CSRF-Token'] = token;
      }
    }

    const cookie = this.cookieHeader();

    if (cookie) {
      requestHeaders.Cookie = cookie;
    }

    const response = await fetch(`${this.baseUrl}${route}`, {
      method: upperMethod,
      headers: requestHeaders,
      body: requestBody,
    });

    this.captureCookies(response);
    return response;
  }

  /**
   * @param {string} email
   * @param {string} password
   * @returns {Promise<Response>}
   */
  async login(email, password) {
    const response = await this.request('/api/auth/login', {
      method: 'POST',
      json: { email, password },
    });

    if (response.status === 200) {
      const payload = await response.clone().json();
      this.csrfToken = payload?.data?.csrfToken ?? this.cookies.get('vigila_csrf') ?? null;
    }

    return response;
  }
}

/**
 * Inserta un usuario de prueba con hash bcrypt.
 *
 * @param {import('pg').Pool} pool
 * @param {{
 *   email: string,
 *   name?: string,
 *   password: string,
 *   role?: 'admin' | 'operator' | 'observer',
 *   active?: boolean,
 * }} user
 * @returns {Promise<string>} id
 */
export async function seedUser(pool, user) {
  const email = user.email.trim().toLowerCase();
  await pool.query('DELETE FROM users WHERE lower(btrim(email)) = $1', [email]);

  const passwordHash = await hashPassword(user.password);
  const { rows } = await pool.query(
    `INSERT INTO users (email, name, password_hash, role, active)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING id`,
    [email, user.name ?? 'Usuario de prueba', passwordHash, user.role ?? 'observer', user.active ?? true],
  );

  return rows[0].id;
}
