import process from 'node:process';
import { createApp } from './app.js';
import { getConfig } from './config/env.js';
import { checkDatabase, closePool, getPool } from './db/pool.js';
import { cleanupTempUploads, createStorage } from './storage/storage.js';
import { getRecordingQueue, recoverStaleRecordings, stopRecordingQueue } from './services/recording-queue.js';

const SHUTDOWN_TIMEOUT_MS = 5000;
let shuttingDown = false;

let config;

try {
  config = getConfig();
} catch (error) {
  console.error(`[VIGILA] Configuración inválida: ${error.message}`);
  process.exit(1);
}

const storage = createStorage(config.media);
const mediaTools = {
  ffmpegPath: config.media.ffmpegPath,
  ffprobePath: config.media.ffprobePath,
};

const app = createApp({
  version: config.serviceVersion,
  environment: config.environment,
  pool: getPool(),
  databaseConfigured: config.database.configured,
  storage,
  mediaTools,
  auth: config.auth,
});

const server = app.listen(config.port, config.host, () => {
  console.log(`[VIGILA] Backend escuchando en http://${config.host}:${config.port}`);
  console.log(`[VIGILA] Health check: http://${config.host}:${config.port}/api/health`);
  console.log(`[VIGILA] Estado de PostgreSQL: http://${config.host}:${config.port}/api/health/database`);
  console.log(
    `[VIGILA] Cola multimedia: concurrencia máxima ${getRecordingQueue().concurrency}.`,
  );

  cleanupTempUploads(storage)
    .then(({ removed }) => {
      if (removed > 0) {
        console.log(`[VIGILA] Subidas temporales antiguas eliminadas: ${removed}.`);
      }
    })
    .catch((error) => {
      console.warn(`[VIGILA] No se pudieron limpiar los temporales: ${error.message}`);
    });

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

        return recoverStaleRecordings({
          pool: getPool(),
          storage,
          tools: mediaTools,
        }).then((recovered) => {
          if (recovered > 0) {
            console.log(`[VIGILA] Grabaciones interrumpidas reencoladas: ${recovered}.`);
          }
        });
      }

      console.warn(
        '[VIGILA] PostgreSQL no disponible. Revisa backend/.env y ejecuta "npm run db:migrate".',
      );
      return undefined;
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
  if (shuttingDown) {
    return;
  }

  shuttingDown = true;
  console.log(`[VIGILA] Recibida ${signal}. Cerrando servidor...`);

  const drain = stopRecordingQueue(SHUTDOWN_TIMEOUT_MS - 1000).catch((error) => {
    console.warn(`[VIGILA] No se pudo drenar la cola multimedia: ${error.message}`);
    return { active: 0, discarded: 0 };
  });

  server.close(async () => {
    const queueState = await drain;

    if (queueState.active > 0 || queueState.discarded > 0) {
      console.warn(
        `[VIGILA] Trabajos multimedia pendientes al cerrar: activos=${queueState.active}, descartados=${queueState.discarded}. Se recuperarán al reiniciar.`,
      );
    }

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
