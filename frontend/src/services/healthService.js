const HEALTH_ENDPOINT = '/api/health';
const DATABASE_ENDPOINT = '/api/health/database';
const MEDIA_ENDPOINT = '/api/health/media';
const REQUEST_TIMEOUT_MS = 5000;

/**
 * Error de comunicación con el backend, con un mensaje listo para mostrar al usuario.
 */
export class HealthRequestError extends Error {
  /**
   * @param {string} message Mensaje legible para el usuario.
   * @param {{ cause?: unknown, status?: number | null }} [options]
   */
  constructor(message, { cause, status = null } = {}) {
    super(message, cause === undefined ? undefined : { cause });
    this.name = 'HealthRequestError';
    this.status = status;
  }
}

/**
 * Consulta el endpoint /api/health a través del proxy de Vite.
 * Devuelve los datos del backend y la latencia real de la solicitud.
 *
 * @param {{ signal?: AbortSignal }} [options]
 * @returns {Promise<{ data: object, latencyMs: number }>}
 */
export async function fetchBackendHealth({ signal } = {}) {
  const timeoutSignal = AbortSignal.timeout(REQUEST_TIMEOUT_MS);
  const requestSignal = signal ? AbortSignal.any([signal, timeoutSignal]) : timeoutSignal;
  const startedAt = performance.now();

  let response;

  try {
    response = await fetch(HEALTH_ENDPOINT, {
      headers: { Accept: 'application/json' },
      cache: 'no-store',
      signal: requestSignal,
    });
  } catch (error) {
    if (error.name === 'TimeoutError') {
      throw new HealthRequestError(
        `El backend no respondió en ${REQUEST_TIMEOUT_MS / 1000} segundos.`,
        { cause: error },
      );
    }

    if (error.name === 'AbortError') {
      throw error;
    }

    throw new HealthRequestError(
      'No se pudo conectar con el backend. Verifica que esté en ejecución en el puerto 3000.',
      { cause: error },
    );
  }

  const latencyMs = Math.round(performance.now() - startedAt);

  if (!response.ok) {
    throw new HealthRequestError(`El backend respondió con HTTP ${response.status}.`, {
      status: response.status,
    });
  }

  let data;

  try {
    data = await response.json();
  } catch (error) {
    throw new HealthRequestError('La respuesta del backend no es JSON válido.', { cause: error });
  }

  if (data?.status !== 'ok') {
    throw new HealthRequestError('El backend respondió, pero su estado no es "ok".');
  }

  return { data, latencyMs };
}

/**
 * Consulta el estado real de PostgreSQL en /api/health/database.
 * Un HTTP 503 se traduce en { connected: false } en lugar de lanzar un error:
 * la base caída es un estado previsible, no un fallo de la interfaz.
 *
 * @param {{ signal?: AbortSignal }} [options]
 * @returns {Promise<{
 *   connected: boolean,
 *   serverVersion: string | null,
 *   latencyMs: number | null,
 *   checkedAt: string | null,
 * }>}
 */
export async function fetchDatabaseHealth({ signal } = {}) {
  const timeoutSignal = AbortSignal.timeout(REQUEST_TIMEOUT_MS);
  const requestSignal = signal ? AbortSignal.any([signal, timeoutSignal]) : timeoutSignal;

  let response;

  try {
    response = await fetch(DATABASE_ENDPOINT, {
      headers: { Accept: 'application/json' },
      cache: 'no-store',
      signal: requestSignal,
    });
  } catch (error) {
    if (error.name === 'TimeoutError') {
      throw new HealthRequestError(
        `El backend no respondió en ${REQUEST_TIMEOUT_MS / 1000} segundos al comprobar PostgreSQL.`,
        { cause: error },
      );
    }

    if (error.name === 'AbortError') {
      throw error;
    }

    throw new HealthRequestError(
      'No se pudo consultar el estado de PostgreSQL porque el backend no responde.',
      { cause: error },
    );
  }

  let payload;

  try {
    payload = await response.json();
  } catch (error) {
    throw new HealthRequestError('La respuesta del estado de PostgreSQL no es JSON válido.', {
      cause: error,
    });
  }

  const database = payload?.database;

  if (response.status === 503) {
    return {
      connected: false,
      serverVersion: null,
      latencyMs: null,
      checkedAt: typeof database?.checkedAt === 'string' ? database.checkedAt : null,
    };
  }

  if (!response.ok) {
    throw new HealthRequestError(
      `El backend respondió con HTTP ${response.status} al comprobar PostgreSQL.`,
      { status: response.status },
    );
  }

  if (payload?.status !== 'ok' || database?.connected !== true) {
    throw new HealthRequestError('El estado informado de PostgreSQL no es válido.');
  }

  return {
    connected: true,
    serverVersion: typeof database.serverVersion === 'string' ? database.serverVersion : null,
    latencyMs: typeof database.latencyMs === 'number' ? database.latencyMs : null,
    checkedAt: typeof database.checkedAt === 'string' ? database.checkedAt : null,
  };
}

/**
 * Consulta el estado real de FFmpeg, FFprobe y del almacenamiento local.
 * Un estado "degraded" es informativo: no lanza un error.
 *
 * @param {{ signal?: AbortSignal }} [options]
 * @returns {Promise<{
 *   status: 'ok' | 'degraded',
 *   media: {
 *     ffmpeg: { available: boolean, version: string | null },
 *     ffprobe: { available: boolean, version: string | null },
 *   },
 *   storage: {
 *     recordingsCount: number,
 *     recordingsSizeBytes: number,
 *     availableBytes: number | null,
 *     totalBytes: number | null,
 *     writable: boolean,
 *   },
 *   checkedAt: string | null,
 * }>}
 */
export async function fetchMediaHealth({ signal } = {}) {
  const timeoutSignal = AbortSignal.timeout(REQUEST_TIMEOUT_MS);
  const requestSignal = signal ? AbortSignal.any([signal, timeoutSignal]) : timeoutSignal;

  let response;

  try {
    response = await fetch(MEDIA_ENDPOINT, {
      headers: { Accept: 'application/json' },
      cache: 'no-store',
      signal: requestSignal,
    });
  } catch (error) {
    if (error.name === 'TimeoutError') {
      throw new HealthRequestError(
        `El backend no respondió en ${REQUEST_TIMEOUT_MS / 1000} segundos al comprobar multimedia.`,
        { cause: error },
      );
    }

    if (error.name === 'AbortError') {
      throw error;
    }

    throw new HealthRequestError(
      'No se pudo consultar el estado multimedia porque el backend no responde.',
      { cause: error },
    );
  }

  let payload;

  try {
    payload = await response.json();
  } catch (error) {
    throw new HealthRequestError('La respuesta del estado multimedia no es JSON válido.', {
      cause: error,
    });
  }

  if (!response.ok) {
    throw new HealthRequestError(
      `El backend respondió con HTTP ${response.status} al comprobar multimedia.`,
      { status: response.status },
    );
  }

  if (!payload?.media || !payload?.storage) {
    throw new HealthRequestError('El estado multimedia informado no es válido.');
  }

  const toTool = (tool) => ({
    available: tool?.available === true,
    version: typeof tool?.version === 'string' ? tool.version : null,
  });

  return {
    status: payload.status === 'degraded' ? 'degraded' : 'ok',
    media: {
      ffmpeg: toTool(payload.media.ffmpeg),
      ffprobe: toTool(payload.media.ffprobe),
    },
    storage: {
      recordingsCount: Number(payload.storage.recordingsCount) || 0,
      recordingsSizeBytes: Number(payload.storage.recordingsSizeBytes) || 0,
      availableBytes:
        typeof payload.storage.availableBytes === 'number' ? payload.storage.availableBytes : null,
      totalBytes:
        typeof payload.storage.totalBytes === 'number' ? payload.storage.totalBytes : null,
      writable: payload.storage.writable === true,
    },
    checkedAt: typeof payload.checkedAt === 'string' ? payload.checkedAt : null,
  };
}
