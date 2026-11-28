import { apiFetch } from './apiClient.js';

const CAMERAS_ENDPOINT = '/api/cameras';
const REQUEST_TIMEOUT_MS = 8000;

/**
 * Error de comunicación con el servicio de cámaras.
 * El mensaje es apto para mostrarse en la interfaz: nunca incluye trazas ni SQL.
 */
export class CameraRequestError extends Error {
  /**
   * @param {string} message Mensaje legible para el usuario.
   * @param {{
   *   cause?: unknown,
   *   status?: number | null,
   *   code?: string | null,
   *   details?: Array<{ field: string, message: string }> | null,
   * }} [options]
   */
  constructor(message, { cause, status = null, code = null, details = null } = {}) {
    super(message, cause === undefined ? undefined : { cause });
    this.name = 'CameraRequestError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

/**
 * Lee el cuerpo JSON sin fallar si la respuesta no es JSON.
 *
 * @param {Response} response
 * @returns {Promise<any>}
 */
async function readJson(response) {
  try {
    return await response.json();
  } catch {
    return null;
  }
}

/**
 * Ejecuta una solicitud a la API de cámaras y traduce los errores a CameraRequestError.
 *
 * @param {string} route Ruta relativa, por ejemplo "/api/cameras?limit=10".
 * @param {{ method?: string, body?: object | null, signal?: AbortSignal }} [options]
 * @returns {Promise<any>}
 */
async function request(route, { method = 'GET', body = null, signal } = {}) {
  const timeoutSignal = AbortSignal.timeout(REQUEST_TIMEOUT_MS);
  const requestSignal = signal ? AbortSignal.any([signal, timeoutSignal]) : timeoutSignal;

  let response;

  try {
    response = await apiFetch(route, {
      method,
      headers: {
        ...(body ? { 'Content-Type': 'application/json' } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
      signal: requestSignal,
      timeoutMs: REQUEST_TIMEOUT_MS,
    });
  } catch (error) {
    if (error.name === 'TimeoutError') {
      throw new CameraRequestError(
        `El servicio de cámaras no respondió en ${REQUEST_TIMEOUT_MS / 1000} segundos.`,
        { cause: error },
      );
    }

    if (error.name === 'AbortError') {
      throw error;
    }

    throw new CameraRequestError(
      'No se pudo conectar con el servicio de cámaras. Verifica que el backend esté en ejecución.',
      { cause: error },
    );
  }

  if (response.status === 204) {
    return null;
  }

  const payload = await readJson(response);

  if (!response.ok) {
    const message =
      typeof payload?.message === 'string'
        ? payload.message
        : `El servidor respondió con HTTP ${response.status}.`;

    throw new CameraRequestError(message, {
      status: response.status,
      code: typeof payload?.code === 'string' ? payload.code : null,
      details: Array.isArray(payload?.details) ? payload.details : null,
    });
  }

  return payload;
}

/**
 * Construye la cadena de consulta del listado omitiendo valores vacíos.
 *
 * @param {{ search?: string, status?: string | null, limit?: number, offset?: number }} filters
 * @returns {string}
 */
export function buildCamerasQuery({ search = '', status = null, limit = 50, offset = 0 } = {}) {
  const params = new URLSearchParams();

  if (search.trim()) {
    params.set('search', search.trim());
  }

  if (status) {
    params.set('status', status);
  }

  params.set('limit', String(limit));

  if (offset > 0) {
    params.set('offset', String(offset));
  }

  return `${CAMERAS_ENDPOINT}?${params.toString()}`;
}

/**
 * Lista cámaras con sus totales.
 *
 * @param {{ search?: string, status?: string | null, limit?: number, offset?: number, signal?: AbortSignal }} [filters]
 * @returns {Promise<{
 *   cameras: Array<object>,
 *   meta: { total: number, enabled: number, disabled: number, filtered: number, limit: number, offset: number },
 * }>}
 */
export async function fetchCameras({ signal, ...filters } = {}) {
  const payload = await request(buildCamerasQuery(filters), { signal });

  if (!Array.isArray(payload?.data) || typeof payload?.meta !== 'object' || payload.meta === null) {
    throw new CameraRequestError('La respuesta del servicio de cámaras no tiene el formato esperado.');
  }

  return { cameras: payload.data, meta: payload.meta };
}

/**
 * Obtiene los totales de cámaras usando el listado con una página mínima.
 *
 * @param {{ signal?: AbortSignal }} [options]
 * @returns {Promise<{ total: number, enabled: number, disabled: number }>}
 */
export async function fetchCameraSummary({ signal } = {}) {
  const { meta } = await fetchCameras({ limit: 1, signal });

  return {
    total: Number(meta.total) || 0,
    enabled: Number(meta.enabled) || 0,
    disabled: Number(meta.disabled) || 0,
  };
}

/**
 * Crea una cámara.
 *
 * @param {{ name: string, location: string, description: string | null, status: string }} camera
 * @returns {Promise<object>}
 */
export async function createCamera(camera) {
  const payload = await request(CAMERAS_ENDPOINT, { method: 'POST', body: camera });
  return payload?.data ?? null;
}

/**
 * Actualiza una cámara completa.
 *
 * @param {string} id
 * @param {{ name: string, location: string, description: string | null, status: string }} camera
 * @returns {Promise<object>}
 */
export async function updateCamera(id, camera) {
  const payload = await request(`${CAMERAS_ENDPOINT}/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body: camera,
  });

  return payload?.data ?? null;
}

/**
 * Elimina una cámara.
 *
 * @param {string} id
 * @returns {Promise<void>}
 */
export async function deleteCamera(id) {
  await request(`${CAMERAS_ENDPOINT}/${encodeURIComponent(id)}`, { method: 'DELETE' });
}
