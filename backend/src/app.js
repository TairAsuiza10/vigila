import express from 'express';
import { createHealthRouter } from './routes/health.routes.js';
import { createCamerasRouter } from './routes/cameras.routes.js';
import { createRecordingsRouter } from './routes/recordings.routes.js';
import { getPool } from './db/pool.js';
import { getMediaConfig } from './config/env.js';
import { createStorage } from './storage/storage.js';
import { ALLOWED_APP_ERROR_STATUSES, AppError } from './errors/app-error.js';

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

// Códigos de error de PostgreSQL que indican indisponibilidad de la base de datos.
// Se traducen a un 503 genérico para no filtrar host, usuario ni detalles internos.
const DATABASE_UNAVAILABLE_CODES = new Set([
  'ECONNREFUSED',
  'ECONNRESET',
  'ENOTFOUND',
  'ETIMEDOUT',
  '28P01',
  '28000',
  '3D000',
  '57P03',
]);

/**
 * @param {unknown} error
 * @returns {boolean}
 */
function isDatabaseUnavailable(error) {
  return Boolean(error && typeof error === 'object' && DATABASE_UNAVAILABLE_CODES.has(error.code));
}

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
 * @param {{
 *   version?: string,
 *   environment?: string,
 *   pool?: import('pg').Pool,
 *   databaseConfigured?: boolean,
 *   storage?: ReturnType<typeof createStorage>,
 *   mediaTools?: { ffmpegPath: string, ffprobePath: string },
 * }} [options]
 * @returns {import('express').Express}
 */
export function createApp({
  version = '0.1.0',
  environment = 'development',
  pool,
  databaseConfigured,
  storage,
  mediaTools,
} = {}) {
  const app = express();
  const activePool = pool ?? getPool();
  // Un pool inyectado (pruebas) se considera configurado salvo indicación contraria.
  const hasDatabase = databaseConfigured ?? Boolean(pool);
  const mediaConfig = getMediaConfig();
  const activeStorage = storage ?? createStorage(mediaConfig);
  const activeTools = mediaTools ?? {
    ffmpegPath: mediaConfig.ffmpegPath,
    ffprobePath: mediaConfig.ffprobePath,
  };

  // Pool y almacenamiento compartidos por las rutas y las comprobaciones de estado.
  app.locals.pool = activePool;
  app.locals.databaseConfigured = hasDatabase;
  app.locals.storage = activeStorage;
  app.locals.mediaTools = activeTools;

  // Oculta la tecnología del servidor en las respuestas HTTP.
  app.disable('x-powered-by');

  // Permite leer cuerpos JSON con un límite razonable.
  app.use(express.json({ limit: '100kb' }));

  app.use('/api/health', createHealthRouter({ version, environment }));
  app.use('/api/cameras', createCamerasRouter({ databaseConfigured: hasDatabase }));
  app.use(
    '/api/recordings',
    createRecordingsRouter({
      databaseConfigured: hasDatabase,
      maxUploadBytes: activeStorage.maxUploadBytes,
    }),
  );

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
    // Errores de aplicación previstos: estado y código controlados por el backend.
    if (error instanceof AppError && ALLOWED_APP_ERROR_STATUSES.has(error.status)) {
      const payload = {
        status: 'error',
        code: error.code,
        message: error.message,
      };

      if (error.details) {
        payload.details = error.details;
      }

      res.status(error.status).json(payload);
      return;
    }

    // Violación de unicidad del nombre de cámara.
    if (error?.code === '23505' && error?.constraint === 'cameras_name_unique') {
      res.status(409).json({
        status: 'error',
        code: 'CAMERA_NAME_CONFLICT',
        message: 'Ya existe una cámara con ese nombre.',
      });
      return;
    }

    // Una cámara con grabaciones no puede eliminarse: la relación se gestiona
    // explícitamente desde el módulo de grabaciones.
    if (
      (error?.code === '23503' || error?.code === '23001') &&
      error?.constraint === 'recordings_camera_fk'
    ) {
      res.status(409).json({
        status: 'error',
        code: 'CAMERA_HAS_RECORDINGS',
        message:
          'La cámara tiene grabaciones asociadas. Elimina primero sus grabaciones o reasígnalas.',
      });
      return;
    }

    if (isDatabaseUnavailable(error)) {
      console.error(
        `[VIGILA] Base de datos no disponible (${error.code}):`,
        error.message ?? 'sin detalle',
      );

      res.status(503).json({
        status: 'error',
        code: 'DATABASE_UNAVAILABLE',
        message: 'La base de datos no está disponible en este momento.',
      });
      return;
    }

    const { status, code, message } = resolveErrorResponse(error);

    // El detalle queda únicamente en la consola del servidor; nunca se envía al cliente.
    console.error(`[VIGILA] Error ${status} (${code}):`, error?.message ?? 'sin detalle');

    res.status(status).json({ status: 'error', code, message });
  });

  return app;
}
