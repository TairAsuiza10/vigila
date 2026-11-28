import { ApiRequestError, apiFetch, readJson, toApiError, toNetworkError } from './apiClient.js';

const AUDIT_ENDPOINT = '/api/audit';
const TIMEOUT_MS = 10_000;

/**
 * @param {{ search?: string, action?: string | null, from?: string, to?: string, limit?: number, offset?: number }} [filters]
 * @returns {string}
 */
export function buildAuditQuery({
  search = '',
  action = null,
  from = '',
  to = '',
  limit = 50,
  offset = 0,
} = {}) {
  const params = new URLSearchParams();

  if (search.trim()) {
    params.set('search', search.trim());
  }

  if (action) {
    params.set('action', action);
  }

  if (from) {
    params.set('from', from);
  }

  if (to) {
    params.set('to', to);
  }

  params.set('limit', String(limit));

  if (offset > 0) {
    params.set('offset', String(offset));
  }

  return `${AUDIT_ENDPOINT}?${params.toString()}`;
}

/**
 * @param {Record<string, unknown>} [filters]
 * @returns {Promise<{ entries: Array<object>, meta: object }>}
 */
export async function fetchAudit({ signal, ...filters } = {}) {
  let response;

  try {
    response = await apiFetch(buildAuditQuery(filters), { signal, timeoutMs: TIMEOUT_MS });
  } catch (error) {
    throw toNetworkError(error, 'auditoría', TIMEOUT_MS);
  }

  const payload = await readJson(response);

  if (!response.ok) {
    throw toApiError(response, payload, 'No se pudo consultar la auditoría.');
  }

  if (!Array.isArray(payload?.data) || typeof payload?.meta !== 'object' || payload.meta === null) {
    throw new ApiRequestError('La respuesta de auditoría no tiene el formato esperado.');
  }

  return { entries: payload.data, meta: payload.meta };
}
