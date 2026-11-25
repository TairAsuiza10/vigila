import express from 'express';
import { createHealthRouter } from './routes/health.routes.js';

// Respuestas de error permitidas. El estado HTTP se valida contra esta lista
// antes de enviarse, de modo que un error inesperado nunca produzca un código arbitrario.
const ERROR_RESPONSES = {
  'entity.parse.failed': {
    status: 400,
    code: 'INVALID_JSON',
    message: 'El cuerpo de la solicitud no es JSON válido.',
  },
  'entity.too.large': {
    status: 413,
    code: 'PAYLOAD_TOO_LARGE',
    message: 'El cuerpo de la solicitud excede el tamaño máximo permitido.',
  },
};

const FALLBACK_ERROR_RESPONSE = {
  status: 500,
  code: 'INTERNAL_ERROR',
  message: 'Error interno del servidor.',
};

const VALID_ERROR_STATUSES = new Set([
  ...Object.values(ERROR_RESPONSES).map((response) => response.status),
  FALLBACK_ERROR_RESPONSE.status,
]);

/**
 * Traduce un error de Express en una respuesta segura.
 * Solo devuelve estados HTTP de la lista permitida; cualquier otro caso cae en 500.
 *
 * @param {{ type?: string } | undefined} error Error recibido por el middleware.
 * @returns {{ status: number, code: string, message: string }}
 */
function resolveErrorResponse(error) {
  const response = ERROR_RESPONSES[error?.type] ?? FALLBACK_ERROR_RESPONSE;

  if (!Number.isInteger(response.status) || !VALID_ERROR_STATUSES.has(response.status)) {
    return FALLBACK_ERROR_RESPONSE;
  }

  return response;
}

/**
 * Crea y configura la aplicación Express de VIGILA.
 * No abre ningún puerto: eso lo hace src/server.js.
 *
 * @param {{ version?: string, environment?: string }} [options]
 * @returns {import('express').Express}
 */
export function createApp({ version = '0.1.0', environment = 'development' } = {}) {
  const app = express();

  // Oculta la tecnología del servidor en las respuestas HTTP.
  app.disable('x-powered-by');

  // Permite leer cuerpos JSON con un límite razonable.
  app.use(express.json({ limit: '100kb' }));

  app.use('/api/health', createHealthRouter({ version, environment }));

  // Ruta no encontrada: siempre responde JSON, nunca HTML.
  app.use((req, res) => {
    res.status(404).json({
      status: 'error',
      code: 'NOT_FOUND',
      message: `Ruta no encontrada: ${req.method} ${req.originalUrl}`,
    });
  });

  // El cuarto parámetro (next) es obligatorio: Express solo reconoce un manejador
  // de errores cuando la función declara cuatro argumentos.
  app.use((error, req, res, next) => {
    const { status, code, message } = resolveErrorResponse(error);

    // El detalle queda únicamente en la consola del servidor; nunca se envía al cliente.
    console.error(`[VIGILA] Error ${status} (${code}):`, error?.message ?? 'sin detalle');

    res.status(status).json({ status: 'error', code, message });
  });

  return app;
}
