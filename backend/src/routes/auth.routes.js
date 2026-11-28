import { Router } from 'express';
import { AppError } from '../errors/app-error.js';
import { requireAuth } from '../middleware/auth.js';
import {
  getCsrfHandler,
  getCurrentUserHandler,
  loginHandler,
  logoutHandler,
} from '../controllers/auth.controller.js';

/**
 * Rutas de autenticación. Montadas en /api/auth.
 *
 * @param {{ databaseConfigured?: boolean }} [options]
 * @returns {import('express').Router}
 */
export function createAuthRouter({ databaseConfigured = true } = {}) {
  const router = Router();

  router.get('/csrf', getCsrfHandler);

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

  router.post('/login', loginHandler);
  router.get('/me', requireAuth, getCurrentUserHandler);
  router.post('/logout', requireAuth, logoutHandler);

  return router;
}
