import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

// env.js vive en backend/src/config; la raíz del backend está dos niveles arriba.
const BACKEND_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

const DEFAULT_PORT = 3000;
const DEFAULT_HOST = '127.0.0.1';
const DEFAULT_ENVIRONMENT = 'development';
const SERVICE_VERSION = '1.0.0';

const DEFAULT_DB_HOST = '127.0.0.1';
const DEFAULT_DB_PORT = 5433;
const DEFAULT_DB_NAME = 'vigila';
const DEFAULT_DB_USER = 'vigila_app';

const DEFAULT_STORAGE_ROOT = path.resolve(BACKEND_ROOT, '..', 'storage');
const DEFAULT_MAX_UPLOAD_BYTES = 262_144_000; // 250 MB
const DEFAULT_FFMPEG_PATH = 'ffmpeg';
const DEFAULT_FFPROBE_PATH = 'ffprobe';
const DEFAULT_FFMPEG_CONCURRENCY = 2;
const DEFAULT_PROCESSING_STALE_MINUTES = 15;
const DEFAULT_SESSION_TTL_HOURS = 8;
const DEFAULT_BCRYPT_ROUNDS = 12;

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
 * Valida y convierte un valor en un puerto TCP utilizable.
 * Acepta únicamente enteros entre 1 y 65535; si no hay valor, usa el puerto por defecto.
 *
 * @param {string | undefined} value Valor leído de la variable de entorno.
 * @param {number} [fallback] Puerto a usar cuando la variable está vacía.
 * @param {string} [name] Nombre de la variable, para el mensaje de error.
 * @returns {number} Puerto validado.
 */
export function parsePort(value, fallback = DEFAULT_PORT, name = 'PORT') {
  if (value === undefined || value === null || String(value).trim() === '') {
    return fallback;
  }

  const raw = String(value).trim();

  if (!/^\d+$/.test(raw)) {
    throw new Error(`${name} inválido: "${value}". Debe ser un número entero entre 1 y 65535.`);
  }

  const port = Number(raw);

  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(`${name} inválido: "${value}". Debe estar en el rango 1-65535.`);
  }

  return port;
}

/**
 * Construye la configuración de PostgreSQL.
 * Si DATABASE_URL está definida tiene prioridad; si no, se usan las variables DB_*.
 * La contraseña nunca se registra ni se devuelve en respuestas HTTP.
 *
 * @param {NodeJS.ProcessEnv} [env] Variables de entorno a interpretar.
 * @returns {{
 *   connectionString?: string,
 *   host?: string,
 *   port?: number,
 *   database?: string,
 *   user?: string,
 *   password?: string,
 *   configured: boolean,
 * }}
 */
export function getDatabaseConfig(env = process.env) {
  const connectionString = env.DATABASE_URL?.trim();

  if (connectionString) {
    return { connectionString, configured: true };
  }

  const password = env.DB_PASSWORD ?? '';

  return {
    host: env.DB_HOST?.trim() || DEFAULT_DB_HOST,
    port: parsePort(env.DB_PORT, DEFAULT_DB_PORT, 'DB_PORT'),
    database: env.DB_NAME?.trim() || DEFAULT_DB_NAME,
    user: env.DB_USER?.trim() || DEFAULT_DB_USER,
    password,
    configured: password !== '',
  };
}

/**
 * Valida un entero positivo usado como límite o tamaño en bytes.
 *
 * @param {string | undefined} value Valor leído del entorno.
 * @param {number} fallback Valor por defecto.
 * @param {string} name Nombre de la variable para el mensaje de error.
 * @returns {number}
 */
export function parsePositiveInt(value, fallback, name) {
  if (value === undefined || value === null || String(value).trim() === '') {
    return fallback;
  }

  const raw = String(value).trim();

  if (!/^\d+$/.test(raw)) {
    throw new Error(`${name} inválido: "${value}". Debe ser un entero positivo.`);
  }

  const number = Number(raw);

  if (!Number.isSafeInteger(number) || number <= 0) {
    throw new Error(`${name} inválido: "${value}". Debe ser un entero positivo.`);
  }

  return number;
}

/**
 * Construye la configuración de almacenamiento y herramientas multimedia.
 * Las rutas nunca se publican en respuestas HTTP; solo se usan en el backend.
 *
 * @param {NodeJS.ProcessEnv} [env] Variables de entorno a interpretar.
 * @returns {{
 *   storageRoot: string,
 *   maxUploadBytes: number,
 *   ffmpegPath: string,
 *   ffprobePath: string,
 *   ffmpegConcurrency: number,
 *   processingStaleMinutes: number,
 * }}
 */
export function getMediaConfig(env = process.env) {
  const ffmpegConcurrency = parsePositiveInt(
    env.FFMPEG_CONCURRENCY,
    DEFAULT_FFMPEG_CONCURRENCY,
    'FFMPEG_CONCURRENCY',
  );
  const processingStaleMinutes = parsePositiveInt(
    env.PROCESSING_STALE_MINUTES,
    DEFAULT_PROCESSING_STALE_MINUTES,
    'PROCESSING_STALE_MINUTES',
  );

  if (ffmpegConcurrency < 1 || ffmpegConcurrency > 4) {
    throw new Error('FFMPEG_CONCURRENCY inválido: debe estar entre 1 y 4.');
  }

  if (processingStaleMinutes < 1 || processingStaleMinutes > 1440) {
    throw new Error('PROCESSING_STALE_MINUTES inválido: debe estar entre 1 y 1440.');
  }

  return {
    storageRoot: env.STORAGE_ROOT?.trim() || DEFAULT_STORAGE_ROOT,
    maxUploadBytes: parsePositiveInt(
      env.RECORDINGS_MAX_BYTES,
      DEFAULT_MAX_UPLOAD_BYTES,
      'RECORDINGS_MAX_BYTES',
    ),
    ffmpegPath: env.FFMPEG_PATH?.trim() || DEFAULT_FFMPEG_PATH,
    ffprobePath: env.FFPROBE_PATH?.trim() || DEFAULT_FFPROBE_PATH,
    ffmpegConcurrency,
    processingStaleMinutes,
  };
}

/**
 * Construye la configuración de autenticación y cookies.
 *
 * @param {NodeJS.ProcessEnv} [env] Variables de entorno a interpretar.
 * @returns {{ sessionTtlSeconds: number, bcryptRounds: number, secure: boolean }}
 */
export function getAuthConfig(env = process.env) {
  const ttlHours = parsePositiveInt(
    env.SESSION_TTL_HOURS,
    DEFAULT_SESSION_TTL_HOURS,
    'SESSION_TTL_HOURS',
  );
  const bcryptRounds = parsePositiveInt(env.BCRYPT_ROUNDS, DEFAULT_BCRYPT_ROUNDS, 'BCRYPT_ROUNDS');

  if (ttlHours < 1 || ttlHours > 168) {
    throw new Error('SESSION_TTL_HOURS inválido: debe estar entre 1 y 168 horas.');
  }

  if (bcryptRounds < 10 || bcryptRounds > 14) {
    throw new Error('BCRYPT_ROUNDS inválido: debe estar entre 10 y 14.');
  }

  return {
    sessionTtlSeconds: ttlHours * 3600,
    bcryptRounds,
    secure: env.COOKIE_SECURE === 'true' || env.NODE_ENV === 'production',
  };
}

/**
 * Construye la configuración del servidor a partir de las variables de entorno.
 * Nunca lanza una excepción por falta de .env; solo por valores inválidos.
 *
 * @returns {{
 *   host: string,
 *   port: number,
 *   environment: string,
 *   serviceVersion: string,
 *   database: ReturnType<typeof getDatabaseConfig>,
 *   media: ReturnType<typeof getMediaConfig>,
 *   auth: ReturnType<typeof getAuthConfig>,
 * }}
 */
export function getConfig() {
  loadEnvFile();

  return {
    host: process.env.HOST?.trim() || DEFAULT_HOST,
    port: parsePort(process.env.PORT),
    environment: process.env.NODE_ENV?.trim() || DEFAULT_ENVIRONMENT,
    serviceVersion: SERVICE_VERSION,
    database: getDatabaseConfig(),
    media: getMediaConfig(),
    auth: getAuthConfig(),
  };
}
