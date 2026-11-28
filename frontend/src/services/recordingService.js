import {
  CSRF_HEADER,
  apiFetch,
  ensureCsrfToken,
  notifyAuthExpired,
} from './apiClient.js';

const RECORDINGS_ENDPOINT = '/api/recordings';
const REQUEST_TIMEOUT_MS = 10_000;
const UPLOAD_TIMEOUT_MS = 10 * 60 * 1000;

/**
 * Error de comunicación con el servicio de grabaciones.
 * Nunca incluye trazas ni detalles internos del servidor.
 */
export class RecordingRequestError extends Error {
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
    this.name = 'RecordingRequestError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

/**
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
 * @param {unknown} payload
 * @param {number} status
 * @returns {RecordingRequestError}
 */
function toRequestError(payload, status) {
  return new RecordingRequestError(
    typeof payload?.message === 'string'
      ? payload.message
      : `El servidor respondió con HTTP ${status}.`,
    {
      status,
      code: typeof payload?.code === 'string' ? payload.code : null,
      details: Array.isArray(payload?.details) ? payload.details : null,
    },
  );
}

/**
 * Ejecuta una solicitud JSON a la API de grabaciones.
 *
 * @param {string} route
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
      throw new RecordingRequestError(
        `El servicio de grabaciones no respondió en ${REQUEST_TIMEOUT_MS / 1000} segundos.`,
        { cause: error },
      );
    }

    if (error.name === 'AbortError') {
      throw error;
    }

    throw new RecordingRequestError(
      'No se pudo conectar con el servicio de grabaciones. Verifica que el backend esté en ejecución.',
      { cause: error },
    );
  }

  if (response.status === 204) {
    return null;
  }

  const payload = await readJson(response);

  if (!response.ok) {
    throw toRequestError(payload, response.status);
  }

  return payload;
}

/**
 * Construye la cadena de consulta del listado omitiendo valores vacíos.
 *
 * @param {{
 *   search?: string,
 *   cameraId?: string | null,
 *   from?: string,
 *   to?: string,
 *   status?: string | null,
 *   limit?: number,
 *   offset?: number,
 * }} filters
 * @returns {string}
 */
export function buildRecordingsQuery({
  search = '',
  cameraId = null,
  from = '',
  to = '',
  status = null,
  limit = 24,
  offset = 0,
} = {}) {
  const params = new URLSearchParams();

  if (search.trim()) {
    params.set('search', search.trim());
  }

  if (cameraId) {
    params.set('cameraId', cameraId);
  }

  if (from) {
    params.set('from', from);
  }

  if (to) {
    params.set('to', to);
  }

  if (status) {
    params.set('status', status);
  }

  params.set('limit', String(limit));

  if (offset > 0) {
    params.set('offset', String(offset));
  }

  return `${RECORDINGS_ENDPOINT}?${params.toString()}`;
}

/**
 * Lista grabaciones con sus totales.
 *
 * @param {{
 *   search?: string,
 *   cameraId?: string | null,
 *   from?: string,
 *   to?: string,
 *   status?: string | null,
 *   limit?: number,
 *   offset?: number,
 *   signal?: AbortSignal,
 * }} [filters]
 * @returns {Promise<{
 *   recordings: Array<object>,
 *   meta: {
 *     total: number, ready: number, processing: number, failed: number,
 *     totalSizeBytes: number, filtered: number, limit: number, offset: number,
 *   },
 * }>}
 */
export async function fetchRecordings({ signal, ...filters } = {}) {
  const payload = await request(buildRecordingsQuery(filters), { signal });

  if (!Array.isArray(payload?.data) || typeof payload?.meta !== 'object' || payload.meta === null) {
    throw new RecordingRequestError(
      'La respuesta del servicio de grabaciones no tiene el formato esperado.',
    );
  }

  return { recordings: payload.data, meta: payload.meta };
}

/**
 * Obtiene los totales para los indicadores del dashboard.
 *
 * @param {{ signal?: AbortSignal }} [options]
 * @returns {Promise<{
 *   total: number, ready: number, processing: number, failed: number, totalSizeBytes: number,
 * }>}
 */
export async function fetchRecordingSummary({ signal } = {}) {
  const { meta } = await fetchRecordings({ limit: 1, signal });

  return {
    total: Number(meta.total) || 0,
    ready: Number(meta.ready) || 0,
    processing: Number(meta.processing) || 0,
    failed: Number(meta.failed) || 0,
    totalSizeBytes: Number(meta.totalSizeBytes) || 0,
  };
}

/**
 * @param {string} id
 * @param {{ signal?: AbortSignal }} [options]
 * @returns {Promise<object>}
 */
export async function fetchRecording(id, { signal } = {}) {
  const payload = await request(`${RECORDINGS_ENDPOINT}/${encodeURIComponent(id)}`, { signal });
  return payload?.data ?? null;
}

/**
 * @param {string} id
 * @param {{ title?: string, cameraId?: string, recordedAt?: string }} changes
 * @returns {Promise<object>}
 */
export async function updateRecording(id, changes) {
  const payload = await request(`${RECORDINGS_ENDPOINT}/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: changes,
  });

  return payload?.data ?? null;
}

/**
 * @param {string} id
 * @returns {Promise<void>}
 */
export async function deleteRecording(id) {
  await request(`${RECORDINGS_ENDPOINT}/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

/**
 * Construye el formulario multipart de importación.
 *
 * @param {{
 *   file: File | Blob,
 *   fileName?: string,
 *   cameraId: string,
 *   title?: string,
 *   recordedAt?: string,
 * }} values
 * @returns {FormData}
 */
export function buildRecordingUploadFormData({ file, fileName, cameraId, title, recordedAt }) {
  const form = new FormData();
  form.append('cameraId', cameraId);

  if (title?.trim()) {
    form.append('title', title.trim());
  }

  if (recordedAt) {
    form.append('recordedAt', recordedAt);
  }

  const name = fileName ?? (file instanceof File ? file.name : 'video.mp4');
  form.append('video', file, name);

  return form;
}

/**
 * Importa un video con progreso real de subida mediante XMLHttpRequest.
 * El backend responde 202 y continúa el procesamiento en segundo plano.
 *
 * @param {{
 *   file: File,
 *   cameraId: string,
 *   title?: string,
 *   recordedAt?: string,
 *   onProgress?: (fraction: number) => void,
 *   signal?: AbortSignal,
 * }} options
 * @returns {Promise<object>}
 */
export async function uploadRecording({ file, cameraId, title, recordedAt, onProgress, signal }) {
  const csrfToken = await ensureCsrfToken();

  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    const form = buildRecordingUploadFormData({
      file,
      fileName: file.name,
      cameraId,
      title,
      recordedAt,
    });

    function cleanup() {
      signal?.removeEventListener('abort', handleAbort);
    }

    function handleAbort() {
      xhr.abort();
    }

    xhr.open('POST', RECORDINGS_ENDPOINT);
    xhr.timeout = UPLOAD_TIMEOUT_MS;
    xhr.withCredentials = true;
    xhr.setRequestHeader('Accept', 'application/json');

    if (csrfToken) {
      xhr.setRequestHeader(CSRF_HEADER, csrfToken);
    }

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && typeof onProgress === 'function') {
        onProgress(Math.min(1, event.loaded / event.total));
      }
    };

    xhr.onload = () => {
      cleanup();

      let payload = null;

      try {
        payload = xhr.responseText ? JSON.parse(xhr.responseText) : null;
      } catch {
        payload = null;
      }

      if (xhr.status >= 200 && xhr.status < 300) {
        resolve(payload?.data ?? null);
        return;
      }

      if (xhr.status === 401) {
        notifyAuthExpired(payload?.code ?? null, payload?.message ?? null);
      }

      reject(toRequestError(payload, xhr.status));
    };

    xhr.onerror = () => {
      cleanup();
      reject(
        new RecordingRequestError(
          'No se pudo subir el video. Verifica que el backend esté en ejecución.',
        ),
      );
    };

    xhr.ontimeout = () => {
      cleanup();
      reject(
        new RecordingRequestError(
          'La carga del video excedió el tiempo máximo permitido.',
        ),
      );
    };

    xhr.onabort = () => {
      cleanup();
      const abortError = new DOMException('La carga fue cancelada.', 'AbortError');
      reject(abortError);
    };

    if (signal) {
      if (signal.aborted) {
        reject(new DOMException('La carga fue cancelada.', 'AbortError'));
        return;
      }

      signal.addEventListener('abort', handleAbort, { once: true });
    }

    xhr.send(form);
  });
}
