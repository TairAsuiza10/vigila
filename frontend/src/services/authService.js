import {
  ApiRequestError,
  apiFetch,
  readJson,
  toApiError,
  toNetworkError,
} from './apiClient.js';

const AUTH_ENDPOINT = '/api/auth';
const TIMEOUT_MS = 10_000;

/**
 * @param {string} path
 * @param {{ method?: string, body?: object, signal?: AbortSignal }} [options]
 * @returns {Promise<any>}
 */
async function request(path, { method = 'GET', body, signal } = {}) {
  let response;

  try {
    response = await apiFetch(path, {
      method,
      headers: body ? { 'Content-Type': 'application/json' } : {},
      body: body ? JSON.stringify(body) : undefined,
      notifyAuthError: false,
      signal,
      timeoutMs: TIMEOUT_MS,
    });
  } catch (error) {
    throw toNetworkError(error, 'autenticación', TIMEOUT_MS);
  }

  if (response.status === 204) {
    return null;
  }

  const payload = await readJson(response);

  if (!response.ok) {
    throw toApiError(response, payload, 'No se pudo completar la operación.');
  }

  return payload;
}

/**
 * @returns {Promise<string | null>}
 */
export async function fetchCsrfToken() {
  const response = await fetch(`${AUTH_ENDPOINT}/csrf`, {
    credentials: 'same-origin',
    cache: 'no-store',
    headers: { Accept: 'application/json' },
  });
  const payload = await readJson(response);
  return payload?.data?.csrfToken ?? null;
}

/**
 * @param {{ email: string, password: string }} credentials
 * @returns {Promise<{ user: object, csrfToken: string }>}
 */
export async function login({ email, password }) {
  const payload = await request(`${AUTH_ENDPOINT}/login`, {
    method: 'POST',
    body: { email, password },
  });

  if (!payload?.data?.user) {
    throw new ApiRequestError('La respuesta de autenticación no tiene el formato esperado.');
  }

  return payload.data;
}

/**
 * @returns {Promise<void>}
 */
export async function logout() {
  await request(`${AUTH_ENDPOINT}/logout`, { method: 'POST' });
}

/**
 * @param {{ signal?: AbortSignal }} [options]
 * @returns {Promise<object | null>}
 */
export async function fetchCurrentUser({ signal } = {}) {
  try {
    const payload = await request(`${AUTH_ENDPOINT}/me`, { signal });
    return payload?.data?.user ?? null;
  } catch (error) {
    if (error instanceof ApiRequestError && error.status === 401) {
      return null;
    }

    throw error;
  }
}
