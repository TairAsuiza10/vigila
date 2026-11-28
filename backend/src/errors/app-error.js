/**
 * Error de aplicación con un estado HTTP y un código seguros para el cliente.
 * El mensaje debe ser apto para mostrarse en la interfaz: nunca incluye trazas,
 * SQL ni credenciales.
 */
export class AppError extends Error {
  /**
   * @param {number} status Estado HTTP permitido (400, 404 o 409).
   * @param {string} code Código estable para el cliente.
   * @param {string} message Mensaje legible y seguro.
   * @param {Array<{ field: string, message: string }>} [details]
   */
  constructor(status, code, message, details) {
    super(message);
    this.name = 'AppError';
    this.status = status;
    this.code = code;

    if (details) {
      this.details = details;
    }
  }
}

/** Estados HTTP que la API puede devolver mediante AppError. */
export const ALLOWED_APP_ERROR_STATUSES = new Set([400, 401, 403, 404, 409, 413, 429, 503]);

/**
 * Error de validación con el detalle por campo.
 *
 * @param {Array<{ field: string, message: string }>} details
 * @returns {AppError}
 */
export function validationError(details) {
  return new AppError(
    400,
    'VALIDATION_ERROR',
    'Los datos enviados no son válidos.',
    details,
  );
}
