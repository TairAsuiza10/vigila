import process from 'node:process';
import { createApp } from './app.js';
import { getConfig } from './config/env.js';
import { checkDatabase, closePool, getPool } from './db/pool.js';
import { createStorage } from './storage/storage.js';

const SHUTDOWN_TIMEOUT_MS = 5000;

let config;

try {
  config = getConfig();
} catch (error) {
  console.error(`[VIGILA] Configuración inválida: ${error.message}`);
  process.exit(1);
}

const app = createApp({
  version: config.serviceVersion,
  environment: config.environment,
  pool: getPool(),
  databaseConfigured: config.database.configured,
  storage: createStorage(config.media),
  mediaTools: {
    ffmpegPath: config.media.ffmpegPath,
    ffprobePath: config.media.ffprobePath,
  },
  auth: config.auth,
});

const server = app.listen(config.port, config.host, () => {
  console.log(`[VIGILA] Backend escuchando en http://${config.host}:${config.port}`);
  console.log(`[VIGILA] Health check: http://${config.host}:${config.port}/api/health`);
  console.log(`[VIGILA] Estado de PostgreSQL: http://${config.host}:${config.port}/api/health/database`);

  // Comprobación informativa: el backend funciona aunque PostgreSQL no esté disponible.
  if (!config.database.configured) {
    console.warn(
      '[VIGILA] PostgreSQL sin configurar. Ejecuta database/setup-local.ps1 y luego "npm run db:migrate".',
    );
    return;
  }

  checkDatabase()
    .then((result) => {
      if (result.connected) {
        console.log(`[VIGILA] PostgreSQL conectado (versión ${result.serverVersion ?? 'desconocida'}).`);
      } else {
        console.warn(
          '[VIGILA] PostgreSQL no disponible. Revisa backend/.env y ejecuta "npm run db:migrate".',
        );
      }
    })
    .catch(() => {
      console.warn('[VIGILA] No se pudo comprobar el estado de PostgreSQL.');
    });
});

server.on('error', (error) => {
  if (error.code === 'EADDRINUSE') {
    console.error(`[VIGILA] El puerto ${config.port} ya está en uso. Cierra el proceso que lo ocupa o define otro PORT.`);
  } else {
    console.error(`[VIGILA] Error del servidor: ${error.message}`);
  }
  process.exit(1);
});

/**
 * Cierra el servidor de forma ordenada y fuerza la salida si tarda demasiado.
 *
 * @param {string} signal Señal recibida (SIGINT o SIGTERM).
 */
function shutdown(signal) {
  console.log(`[VIGILA] Recibida ${signal}. Cerrando servidor...`);

  server.close(async () => {
    try {
      await closePool();
    } catch (error) {
      console.error(`[VIGILA] No se pudo cerrar el pool de PostgreSQL: ${error.message}`);
    }

    console.log('[VIGILA] Servidor cerrado correctamente.');
    process.exit(0);
  });

  setTimeout(() => {
    console.error('[VIGILA] El cierre tardó demasiado. Forzando salida.');
    process.exit(1);
  }, SHUTDOWN_TIMEOUT_MS).unref();
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
