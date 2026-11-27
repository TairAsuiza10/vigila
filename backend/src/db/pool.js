import pg from 'pg';
import { getDatabaseConfig } from '../config/env.js';

const { Pool } = pg;

const POOL_MAX_CLIENTS = 10;
const CONNECTION_TIMEOUT_MS = 3000;
const IDLE_TIMEOUT_MS = 30_000;

/** @type {import('pg').Pool | null} */
let sharedPool = null;

/**
 * Crea un pool de conexiones de PostgreSQL.
 * No abre conexiones hasta la primera consulta.
 *
 * @param {ReturnType<typeof getDatabaseConfig>} [config]
 * @returns {import('pg').Pool}
 */
export function createPool(config = getDatabaseConfig()) {
  const { configured: _configured, ...connection } = config;

  const poolOptions = {
    ...connection,
    max: POOL_MAX_CLIENTS,
    idleTimeoutMillis: IDLE_TIMEOUT_MS,
    connectionTimeoutMillis: CONNECTION_TIMEOUT_MS,
    application_name: 'vigila-backend',
    ssl: false,
  };

  // Sin contraseña definida, pg no debe recibir una cadena vacía.
  if (!poolOptions.password) {
    delete poolOptions.password;
  }

  const pool = new Pool(poolOptions);

  // Sin este manejador, un error en un cliente inactivo derribaría el proceso.
  pool.on('error', (error) => {
    console.error(`[VIGILA] Error en un cliente inactivo de PostgreSQL: ${error.message}`);
  });

  return pool;
}

/**
 * Devuelve el pool compartido por toda la aplicación.
 *
 * @returns {import('pg').Pool}
 */
export function getPool() {
  if (!sharedPool) {
    sharedPool = createPool();
  }

  return sharedPool;
}

/**
 * Cierra un pool (por defecto el compartido) al apagar el servidor.
 *
 * @param {import('pg').Pool | null} [pool]
 * @returns {Promise<void>}
 */
export async function closePool(pool = sharedPool) {
  if (!pool) {
    return;
  }

  if (pool === sharedPool) {
    sharedPool = null;
  }

  await pool.end();
}

/**
 * Ejecuta una consulta parametrizada.
 * El texto SQL nunca se construye concatenando valores del usuario.
 *
 * @param {string} text
 * @param {unknown[]} [params]
 * @param {import('pg').Pool} [pool]
 * @returns {Promise<import('pg').QueryResult>}
 */
export function query(text, params = [], pool = getPool()) {
  return pool.query(text, params);
}

/**
 * Comprueba de forma real la conexión con PostgreSQL.
 * No expone credenciales ni detalles internos: solo el resultado.
 *
 * @param {import('pg').Pool} [pool]
 * @returns {Promise<{
 *   connected: boolean,
 *   latencyMs: number | null,
 *   serverVersion: string | null,
 * }>}
 */
export async function checkDatabase(pool = getPool()) {
  const startedAt = performance.now();

  try {
    const { rows } = await pool.query("select current_setting('server_version') as server_version");

    return {
      connected: true,
      latencyMs: Math.round(performance.now() - startedAt),
      serverVersion: rows[0]?.server_version ?? null,
    };
  } catch (error) {
    console.error(`[VIGILA] No se pudo conectar con PostgreSQL: ${error.message}`);

    return { connected: false, latencyMs: null, serverVersion: null };
  }
}
