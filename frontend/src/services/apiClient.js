const CSRF_COOKIE = 'vigila_csrf';
const CSRF_HEADER = 'X-CSRF-Token';
const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);
const DEFAULT_TIMEOUT_MS = 10_000;

export const AUTH_EXPIRED_EVENT = 'vigila:auth-expired';

/**
 * Error de API con código y detalles seguros para la interfaz.
 */
export class ApiRequestError extends Error {
  /**
   * @param {string} message
   * @param {{ cause?: unknown, status?: number | null, code?: string | null, details?: unknown }} [options]
   */
  constructor(message, { cause, status = null, code = null, details = null } = {}) {
    super(message, cause === undefined ? undefined : { cause });
    this.name = 'ApiRequestError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

/**
 * Lee una cookie no HttpOnly (por ejemplo el token CSRF).
 *
 * @param {string} name
 * @returns {string | null}
 */
export function readCookie(name) {
  if (typeof document === 'undefined' || typeof document.cookie !== 'string') {
    return null;
  }

  for (const part of document.cookie.split(';')) {
    const [cookieName, ...rest] = part.trim().split('=');

    if (cookieName === name) {
      try {
        return decodeURIComponent(rest.join('='));
      } catch {
        return rest.join('=');
      }
    }
  }

  return null;
}

/**
 * Obtiene el token CSRF del backend si la cookie aún no existe.
 *
 * @param {{ force?: boolean }} [options]
 * @returns {Promise<string | null>}
 */
export async function ensureCsrfToken({ force = false } = {}) {
  if (!force) {
    const existing = readCookie(CSRF_COOKIE);

    if (existing) {
      return existing;
    }
  }

  try {
    const response = await fetch('/api/auth/csrf', {
      credentials: 'same-origin',
      cache: 'no-store',
      headers: { Accept: 'application/json' },
    });
    const payload = await response.json().catch(() => null);
    return payload?.data?.csrfToken ?? readCookie(CSRF_COOKIE);
  } catch {
    return readCookie(CSRF_COOKIE);
  }
}

/**
 * Notifica a la aplicación que la sesión dejó de ser válida.
 *
 * @param {string | null} code
 * @param {string | null} message
 */
function dispatchAuthExpired(code, message) {
  if (typeof window === 'undefined') {
    return;
  }

  window.dispatchEvent(
    new CustomEvent(AUTH_EXPIRED_EVENT, { detail: { code, message } }),
  );
}

export { dispatchAuthExpired as notifyAuthExpired };

/**
 * fetch autenticado: incluye cookies, CSRF en métodos de escritura y notifica
 * la expiración de sesión sin almacenar tokens en localStorage.
 *
 * @param {string} path
 * @param {{
 *   method?: string,
 *   headers?: Record<string, string>,
 *   body?: BodyInit,
 *   csrf?: boolean,
 *   notifyAuthError?: boolean,
 *   signal?: AbortSignal,
 *   timeoutMs?: number,
 * }} [options]
 * @returns {Promise<Response>}
 */
export async function apiFetch(
  path,
  {
    method = 'GET',
    headers = {},
    body,
    csrf = true,
    notifyAuthError = true,
    signal,
    timeoutMs = DEFAULT_TIMEOUT_MS,
  } = {},
) {
  const upperMethod = method.toUpperCase();
  const requestHeaders = { Accept: 'application/json', ...headers };

  if (csrf && !SAFE_METHODS.has(upperMethod)) {
    const token = await ensureCsrfToken();

    if (token) {
      requestHeaders[CSRF_HEADER] = token;
    }
  }

  const timeoutSignal = AbortSignal.timeout(timeoutMs);
  const requestSignal = signal ? AbortSignal.any([signal, timeoutSignal]) : timeoutSignal;

  const response = await fetch(path, {
    method: upperMethod,
    headers: requestHeaders,
    body,
    credentials: 'same-origin',
    cache: 'no-store',
    signal: requestSignal,
  });

  if (response.status === 401 && notifyAuthError) {
    const payload = await response.clone().json().catch(() => null);
    dispatchAuthExpired(payload?.code ?? null, payload?.message ?? null);
  }

  return response;
}

/**
 * @param {Response} response
 * @returns {Promise<any>}
 */
export async function readJson(response) {
  try {
    return await response.json();
  } catch {
    return null;
  }
}

/**
 * Convierte una respuesta no exitosa en ApiRequestError.
 *
 * @param {Response} response
 * @param {any} payload
 * @param {string} [fallback]
 * @returns {ApiRequestError}
 */
export function toApiError(response, payload, fallback) {
  return new ApiRequestError(
    typeof payload?.message === 'string'
      ? payload.message
      : fallback ?? `El servidor respondió con HTTP ${response.status}.`,
    {
      status: response.status,
      code: typeof payload?.code === 'string' ? payload.code : null,
      details: Array.isArray(payload?.details) ? payload.details : null,
    },
  );
}

/**
 * Traduce errores de red/tiempo de espera a ApiRequestError.
 *
 * @param {any} error
 * @param {string} serviceName
 * @param {number} timeoutMs
 * @returns {ApiRequestError}
 */
export function toNetworkError(error, serviceName, timeoutMs) {
  if (error?.name === 'TimeoutError') {
    return new ApiRequestError(
      `El servicio de ${serviceName} no respondió en ${timeoutMs / 1000} segundos.`,
      { cause: error },
    );
  }

  if (error?.name === 'AbortError') {
    throw error;
  }

  return new ApiRequestError(
    `No se pudo conectar con el servicio de ${serviceName}. Verifica que el backend esté en ejecución.`,
    { cause: error },
  );
}

export { CSRF_HEADER };
