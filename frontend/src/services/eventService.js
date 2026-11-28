import { ApiRequestError, apiFetch, readJson, toApiError, toNetworkError } from './apiClient.js';

const EVENTS_ENDPOINT = '/api/events';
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
    throw toNetworkError(error, 'eventos', TIMEOUT_MS);
  }

  if (response.status === 204) {
    return null;
  }

  const payload = await readJson(response);

  if (!response.ok) {
    throw toApiError(response, payload, 'No se pudo completar la operación con eventos.');
  }

  return payload;
}

/**
 * @param {{
 *   search?: string,
 *   cameraId?: string | null,
 *   type?: string | null,
 *   severity?: string | null,
 *   status?: string | null,
 *   from?: string,
 *   to?: string,
 *   limit?: number,
 *   offset?: number,
 * }} [filters]
 * @returns {string}
 */
export function buildEventsQuery({
  search = '',
  cameraId = null,
  type = null,
  severity = null,
  status = null,
  from = '',
  to = '',
  limit = 25,
  offset = 0,
} = {}) {
  const params = new URLSearchParams();

  if (search.trim()) {
    params.set('search', search.trim());
  }

  if (cameraId) {
    params.set('cameraId', cameraId);
  }

  if (type) {
    params.set('type', type);
  }

  if (severity) {
    params.set('severity', severity);
  }

  if (status) {
    params.set('status', status);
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

  return `${EVENTS_ENDPOINT}?${params.toString()}`;
}

/**
 * @param {Record<string, unknown>} [filters]
 * @returns {Promise<{ events: Array<object>, meta: object }>}
 */
export async function fetchEvents({ signal, ...filters } = {}) {
  const payload = await request(buildEventsQuery(filters), { signal });

  if (!Array.isArray(payload?.data) || typeof payload?.meta !== 'object' || payload.meta === null) {
    throw new ApiRequestError('La respuesta del servicio de eventos no tiene el formato esperado.');
  }

  return { events: payload.data, meta: payload.meta };
}

/**
 * @param {{ signal?: AbortSignal }} [options]
 * @returns {Promise<object>}
 */
export async function fetchEventSummary({ signal } = {}) {
  const { meta } = await fetchEvents({ limit: 1, signal });

  return {
    total: Number(meta.total) || 0,
    pending: Number(meta.pending) || 0,
    inReview: Number(meta.inReview) || 0,
    resolved: Number(meta.resolved) || 0,
    critical: Number(meta.critical) || 0,
  };
}

/**
 * @param {object} event
 * @returns {Promise<object>}
 */
export async function createEvent(event) {
  const payload = await request(EVENTS_ENDPOINT, { method: 'POST', body: event });
  return payload?.data ?? null;
}

/**
 * @param {string} id
 * @param {object} changes
 * @returns {Promise<object>}
 */
export async function updateEvent(id, changes) {
  const payload = await request(`${EVENTS_ENDPOINT}/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: changes,
  });

  return payload?.data ?? null;
}

/**
 * @param {string} id
 * @returns {Promise<void>}
 */
export async function deleteEvent(id) {
  await request(`${EVENTS_ENDPOINT}/${encodeURIComponent(id)}`, { method: 'DELETE' });
}
