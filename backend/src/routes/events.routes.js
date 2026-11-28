import { Router } from 'express';
import { AppError } from '../errors/app-error.js';
import { WRITE_ROLES, requireAuth, requireRole } from '../middleware/auth.js';
import {
  createEventHandler,
  deleteEventHandler,
  getEventHandler,
  listEventsHandler,
  updateEventHandler,
} from '../controllers/events.controller.js';

/**
 * Eventos (incidencias manuales). Lectura para todos los roles autenticados;
 * escritura para admin y operador.
 *
 * @param {{ databaseConfigured?: boolean }} [options]
 * @returns {import('express').Router}
 */
export function createEventsRouter({ databaseConfigured = true } = {}) {
  const router = Router();

  if (!databaseConfigured) {
    router.use((req, res, next) => {
      next(
        new AppError(
          503,
          'DATABASE_UNAVAILABLE',
          'La base de datos no está configurada. Ejecuta database/setup-local.ps1 y "npm run db:migrate".',
        ),
      );
    });

    return router;
  }

  router.use(requireAuth);

  router.get('/', listEventsHandler);
  router.get('/:id', getEventHandler);
  router.post('/', requireRole(...WRITE_ROLES), createEventHandler);
  router.patch('/:id', requireRole(...WRITE_ROLES), updateEventHandler);
  router.delete('/:id', requireRole(...WRITE_ROLES), deleteEventHandler);

  return router;
}
