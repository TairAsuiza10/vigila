import { Router } from 'express';
import { AppError } from '../errors/app-error.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { listAuditHandler } from '../controllers/audit.controller.js';

/**
 * Auditoría. Solo administradores.
 *
 * @param {{ databaseConfigured?: boolean }} [options]
 * @returns {import('express').Router}
 */
export function createAuditRouter({ databaseConfigured = true } = {}) {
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
  router.get('/', listAuditHandler);

  return router;
}
