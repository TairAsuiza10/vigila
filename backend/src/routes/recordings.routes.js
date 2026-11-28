import crypto from 'node:crypto';
import fsp from 'node:fs/promises';
import { Router } from 'express';
import multer from 'multer';
import { AppError } from '../errors/app-error.js';
import { WRITE_ROLES, requireAuth, requireRole } from '../middleware/auth.js';
import {
  createRecordingHandler,
  deleteRecordingHandler,
  getRecordingHandler,
  getRecordingThumbnailHandler,
  listRecordingsHandler,
  streamRecordingVideoHandler,
  updateRecordingHandler,
} from '../controllers/recordings.controller.js';

/** Respuesta común cuando la base de datos no está configurada. */
const NOT_CONFIGURED_RESPONSE = {
  status: 503,
  code: 'DATABASE_UNAVAILABLE',
  message:
    'La base de datos no está configurada. Ejecuta database/setup-local.ps1 y "npm run db:migrate".',
};

/**
 * Rutas del recurso "recordings". Montado en /api/recordings.
 *
 * @param {{ databaseConfigured?: boolean, maxUploadBytes?: number }} [options]
 * @returns {import('express').Router}
 */
export function createRecordingsRouter({
  databaseConfigured = true,
  maxUploadBytes = 262_144_000,
} = {}) {
  const router = Router();

  if (!databaseConfigured) {
    router.use((req, res, next) => {
      next(new AppError(
        NOT_CONFIGURED_RESPONSE.status,
        NOT_CONFIGURED_RESPONSE.code,
        NOT_CONFIGURED_RESPONSE.message,
      ));
    });

    return router;
  }

  const upload = multer({
    storage: multer.diskStorage({
      destination(req, file, callback) {
        const storage = req.app.locals.storage;

        fsp
          .mkdir(storage.tempDir, { recursive: true })
          .then(() => callback(null, storage.tempDir))
          .catch(callback);
      },
      filename(req, file, callback) {
        // Nombre temporal generado por el servidor: nunca se usa el original.
        callback(null, `upload-${crypto.randomUUID()}.bin`);
      },
    }),
    limits: {
      fileSize: maxUploadBytes,
      files: 1,
      fields: 10,
      fieldSize: 2048,
      parts: 15,
    },
  });

  /**
   * Envuelve multer para traducir sus errores a respuestas controladas.
   *
   * @param {import('express').Request} req
   * @param {import('express').Response} res
   * @param {import('express').NextFunction} next
   */
  function uploadSingleVideo(req, res, next) {
    upload.single('video')(req, res, (error) => {
      if (!error) {
        next();
        return;
      }

      if (error instanceof multer.MulterError) {
        if (error.code === 'LIMIT_FILE_SIZE') {
          next(
            new AppError(
              413,
              'VIDEO_TOO_LARGE',
              `El video supera el tamaño máximo permitido (${Math.floor(
                maxUploadBytes / (1024 * 1024),
              )} MB).`,
            ),
          );
          return;
        }

        next(
          new AppError(
            400,
            'INVALID_UPLOAD',
            'La carga del archivo no es válida. Adjunta un único video en el campo "video".',
          ),
        );
        return;
      }

      next(error);
    });
  }

  router.use(requireAuth);

  router.get('/', listRecordingsHandler);
  router.post('/', requireRole(...WRITE_ROLES), uploadSingleVideo, createRecordingHandler);
  router.get('/:id', getRecordingHandler);
  router.patch('/:id', requireRole(...WRITE_ROLES), updateRecordingHandler);
  router.delete('/:id', requireRole(...WRITE_ROLES), deleteRecordingHandler);
  router.get('/:id/video', streamRecordingVideoHandler);
  router.get('/:id/thumbnail', getRecordingThumbnailHandler);

  return router;
}
