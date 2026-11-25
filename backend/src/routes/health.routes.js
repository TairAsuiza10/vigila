import { Router } from 'express';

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

  return router;
}
