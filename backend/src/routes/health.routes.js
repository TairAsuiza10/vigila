import { Router } from 'express';
import { checkDatabase, getPool } from '../db/pool.js';

/**
 * Rutas del recurso "health".
 * Montado en /api/health.
 *
 * @param {{ version: string, environment: string }} options Datos que se publican en la respuesta.
 * @returns {import('express').Router}
 */
export function createHealthRouter({ version, environment }) {
  const router = Router();

  router.get('/', (req, res) => {
    res.status(200).json({
      status: 'ok',
      service: 'vigila-backend',
      version,
      environment,
      uptimeSeconds: Number(process.uptime().toFixed(1)),
      timestamp: new Date().toISOString(),
    });
  });

  // Comprobación real de PostgreSQL, independiente del estado del proceso HTTP.
  router.get('/database', async (req, res) => {
    // Sin configuración no se intenta conectar: se informa de inmediato.
    if (req.app.locals.databaseConfigured === false) {
      res.status(503).json({
        status: 'unavailable',
        database: {
          connected: false,
          latencyMs: null,
          serverVersion: null,
          checkedAt: new Date().toISOString(),
        },
      });
      return;
    }

    const pool = req.app.locals.pool ?? getPool();
    const result = await checkDatabase(pool);
    const checkedAt = new Date().toISOString();

    if (!result.connected) {
      res.status(503).json({
        status: 'unavailable',
        database: {
          connected: false,
          latencyMs: null,
          serverVersion: null,
          checkedAt,
        },
      });
      return;
    }

    res.status(200).json({
      status: 'ok',
      database: {
        connected: true,
        latencyMs: result.latencyMs,
        serverVersion: result.serverVersion,
        checkedAt,
      },
    });
  });

  return router;
}
