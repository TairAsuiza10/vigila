const HEALTH_ENDPOINT = '/api/health';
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
