import process from 'node:process';
import { createApp } from './app.js';
import { getConfig } from './config/env.js';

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
});

const server = app.listen(config.port, config.host, () => {
  console.log(`[VIGILA] Backend escuchando en http://${config.host}:${config.port}`);
  console.log(`[VIGILA] Health check: http://${config.host}:${config.port}/api/health`);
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

  server.close(() => {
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
