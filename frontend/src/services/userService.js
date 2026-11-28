import { ApiRequestError, apiFetch, readJson, toApiError, toNetworkError } from './apiClient.js';

const USERS_ENDPOINT = '/api/users';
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
      signal,
      timeoutMs: TIMEOUT_MS,
    });
  } catch (error) {
    throw toNetworkError(error, 'usuarios', TIMEOUT_MS);
  }

  if (response.status === 204) {
    return null;
  }

  const payload = await readJson(response);

  if (!response.ok) {
    throw toApiError(response, payload, 'No se pudo completar la operación con usuarios.');
  }

  return payload;
}

/**
 * @param {{ search?: string, role?: string | null, active?: boolean | null, limit?: number, offset?: number }} [filters]
 * @returns {string}
 */
export function buildUsersQuery({
  search = '',
  role = null,
  active = null,
  limit = 25,
  offset = 0,
} = {}) {
  const params = new URLSearchParams();

  if (search.trim()) {
    params.set('search', search.trim());
  }

  if (role) {
    params.set('role', role);
  }

  if (active !== null && active !== undefined) {
    params.set('active', String(active));
  }

  params.set('limit', String(limit));

  if (offset > 0) {
    params.set('offset', String(offset));
  }

  return `${USERS_ENDPOINT}?${params.toString()}`;
}

/**
 * @param {Record<string, unknown>} [filters]
 * @returns {Promise<{ users: Array<object>, meta: object }>}
 */
export async function fetchUsers({ signal, ...filters } = {}) {
  const payload = await request(buildUsersQuery(filters), { signal });

  if (!Array.isArray(payload?.data) || typeof payload?.meta !== 'object' || payload.meta === null) {
    throw new ApiRequestError('La respuesta del servicio de usuarios no tiene el formato esperado.');
  }

  return { users: payload.data, meta: payload.meta };
}

/**
 * @param {object} user
 * @returns {Promise<object>}
 */
export async function createUser(user) {
  const payload = await request(USERS_ENDPOINT, { method: 'POST', body: user });
  return payload?.data ?? null;
}

/**
 * @param {string} id
 * @param {object} changes
 * @returns {Promise<{ user: object, revokedSessions: number }>}
 */
export async function updateUser(id, changes) {
  const payload = await request(`${USERS_ENDPOINT}/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: changes,
  });

  return { user: payload?.data ?? null, revokedSessions: payload?.revokedSessions ?? 0 };
}

/**
 * @param {string} id
 * @param {string} password
 * @returns {Promise<{ user: object, revokedSessions: number }>}
 */
export async function resetUserPassword(id, password) {
  const payload = await request(
    `${USERS_ENDPOINT}/${encodeURIComponent(id)}/password`,
    { method: 'PATCH', body: { password } },
  );

  return { user: payload?.data ?? null, revokedSessions: payload?.revokedSessions ?? 0 };
}
