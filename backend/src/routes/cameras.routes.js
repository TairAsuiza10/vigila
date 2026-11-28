import { Router } from 'express';
import { AppError } from '../errors/app-error.js';
import { WRITE_ROLES, requireAuth, requireRole } from '../middleware/auth.js';
import {
  createCameraHandler,
  deleteCameraHandler,
  getCameraHandler,
  listCamerasHandler,
  updateCameraHandler,
} from '../controllers/cameras.controller.js';

/** Respuesta común cuando la base de datos no está configurada. */
const NOT_CONFIGURED_RESPONSE = {
  status: 503,
  code: 'DATABASE_UNAVAILABLE',
  message:
    'La base de datos no está configurada. Ejecuta database/setup-local.ps1 y "npm run db:migrate".',
};

/**
 * Rutas del recurso "cameras". Montado en /api/cameras.
 * Express 5 reenvía al manejador de errores cualquier promesa rechazada.
 *
 * @param {{ databaseConfigured?: boolean }} [options]
 * @returns {import('express').Router}
 */
export function createCamerasRouter({ databaseConfigured = true } = {}) {
  const router = Router();

  // Sin credenciales no se intenta ninguna conexión: se responde 503 de inmediato.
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

  router.use(requireAuth);

  router.get('/', listCamerasHandler);
  router.get('/:id', getCameraHandler);
  router.post('/', requireRole(...WRITE_ROLES), createCameraHandler);
  router.put('/:id', requireRole(...WRITE_ROLES), updateCameraHandler);
  router.delete('/:id', requireRole(...WRITE_ROLES), deleteCameraHandler);

  return router;
}
