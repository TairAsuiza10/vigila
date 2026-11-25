import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

const BACKEND_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const DEFAULT_PORT = 3000;
const DEFAULT_HOST = '127.0.0.1';
const DEFAULT_ENVIRONMENT = 'development';
const SERVICE_VERSION = '0.1.0';

/**
 * Carga el archivo .env con la API nativa de Node.js (process.loadEnvFile).
 * Si el archivo no existe, el servidor continúa con los valores por defecto.
 *
 * @param {string} [filePath] Ruta del archivo .env a cargar.
 * @returns {boolean} true si se cargó el archivo, false si no existía.
 */
export function loadEnvFile(filePath = path.join(BACKEND_ROOT, '.env')) {
  try {
    process.loadEnvFile(filePath);
    return true;
  } catch (error) {
    if (error.code === 'ENOENT') {
      return false;
    }
    throw new Error(`No se pudo leer el archivo de entorno "${filePath}": ${error.message}`);
  }
}

/**
 * Valida y convierte el valor de PORT en un puerto TCP utilizable.
 * Acepta únicamente enteros entre 1 y 65535; si no hay valor, usa el puerto por defecto.
 *
 * @param {string | undefined} value Valor leído de la variable de entorno PORT.
 * @param {number} [fallback] Puerto a usar cuando la variable está vacía.
 * @returns {number} Puerto validado.
 */
export function parsePort(value, fallback = DEFAULT_PORT) {
  if (value === undefined || value === null || String(value).trim() === '') {
    return fallback;
  }

  const raw = String(value).trim();

  if (!/^\d+$/.test(raw)) {
    throw new Error(`PORT inválido: "${value}". Debe ser un número entero entre 1 y 65535.`);
  }

  const port = Number(raw);

  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(`PORT inválido: "${value}". Debe estar en el rango 1-65535.`);
  }

  return port;
}

/**
 * Construye la configuración del servidor a partir de las variables de entorno.
 * Nunca lanza una excepción por falta de .env; solo por valores inválidos.
 *
 * @returns {{ host: string, port: number, environment: string, serviceVersion: string }}
 */
export function getConfig() {
  loadEnvFile();

  return {
    host: process.env.HOST?.trim() || DEFAULT_HOST,
    port: parsePort(process.env.PORT),
    environment: process.env.NODE_ENV?.trim() || DEFAULT_ENVIRONMENT,
    serviceVersion: SERVICE_VERSION,
  };
}
