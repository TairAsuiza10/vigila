import { Router } from 'express';
import { AppError } from '../errors/app-error.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import {
  createUserHandler,
  getUserHandler,
  listUsersHandler,
  resetUserPasswordHandler,
  updateUserHandler,
} from '../controllers/users.controller.js';

/**
 * Administración de usuarios. Solo administradores.
 *
 * @param {{ databaseConfigured?: boolean }} [options]
 * @returns {import('express').Router}
 */
export function createUsersRouter({ databaseConfigured = true } = {}) {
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

  router.use(requireAuth, requireRole('admin'));

  router.get('/', listUsersHandler);
  router.get('/:id', getUserHandler);
  router.post('/', createUserHandler);
  router.patch('/:id', updateUserHandler);
  router.patch('/:id/password', resetUserPasswordHandler);

  return router;
}
