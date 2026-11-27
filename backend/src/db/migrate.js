import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { loadEnvFile } from '../config/env.js';
import { createPool } from './pool.js';

const MIGRATIONS_DIRECTORY = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../../../database/migrations',
);

const MIGRATIONS_TABLE = `
  CREATE TABLE IF NOT EXISTS schema_migrations (
    name text PRIMARY KEY,
    checksum text NOT NULL,
    applied_at timestamptz NOT NULL DEFAULT now()
  )
`;

/**
 * @param {string} content
 * @returns {string}
 */
function checksumOf(content) {
  return crypto.createHash('sha256').update(content, 'utf8').digest('hex');
}

/**
 * Devuelve las migraciones .sql ordenadas por nombre.
 *
 * @param {string} [directory]
 * @returns {Promise<Array<{ name: string, sql: string, checksum: string }>>}
 */
export async function readMigrations(directory = MIGRATIONS_DIRECTORY) {
  const entries = await fs.readdir(directory, { withFileTypes: true });

  const files = entries
    .filter((entry) => entry.isFile() && entry.name.endsWith('.sql'))
    .map((entry) => entry.name)
    .sort();

  const migrations = [];

  for (const name of files) {
    const sql = await fs.readFile(path.join(directory, name), 'utf8');
    migrations.push({ name, sql, checksum: checksumOf(sql) });
  }

  return migrations;
}

/**
 * Aplica las migraciones pendientes dentro de una transacción por archivo.
 * Si una migración ya aplicada cambió de contenido, se detiene sin modificar nada.
 *
 * @param {import('pg').Pool} pool
 * @param {{ directory?: string, log?: (message: string) => void }} [options]
 * @returns {Promise<{ applied: string[], skipped: number }>}
 */
export async function runMigrations(pool, { directory = MIGRATIONS_DIRECTORY, log } = {}) {
  const logger = log ?? (() => {});
  const migrations = await readMigrations(directory);

  const client = await pool.connect();

  try {
    await client.query('SELECT pg_advisory_lock(hashtext($1))', ['vigila_migrations']);
    await client.query(MIGRATIONS_TABLE);

    const { rows } = await client.query('SELECT name, checksum FROM schema_migrations');
    const applied = new Map(rows.map((row) => [row.name, row.checksum]));
    const appliedNow = [];

    for (const migration of migrations) {
      const previousChecksum = applied.get(migration.name);

      if (previousChecksum) {
        if (previousChecksum !== migration.checksum) {
          throw new Error(
            `La migración "${migration.name}" cambió después de aplicarse. Crea una migración nueva en lugar de editar una existente.`,
          );
        }

        continue;
      }

      await client.query('BEGIN');

      try {
        await client.query(migration.sql);
        await client.query(
          'INSERT INTO schema_migrations (name, checksum) VALUES ($1, $2)',
          [migration.name, migration.checksum],
        );
        await client.query('COMMIT');
      } catch (error) {
        await client.query('ROLLBACK');
        throw new Error(`Error al aplicar "${migration.name}": ${error.message}`);
      }

      appliedNow.push(migration.name);
      logger(`Migración aplicada: ${migration.name}`);
    }

    return { applied: appliedNow, skipped: migrations.length - appliedNow.length };
  } finally {
    try {
      await client.query('SELECT pg_advisory_unlock(hashtext($1))', ['vigila_migrations']);
    } catch {
      // Si la conexión ya no es válida, el bloqueo se libera al cerrar el cliente.
    }

    client.release();
  }
}

/**
 * Punto de entrada de `npm run db:migrate`.
 */
async function main() {
  loadEnvFile();

  const pool = createPool();

  try {
    const { applied, skipped } = await runMigrations(pool, { log: console.log });

    if (applied.length === 0) {
      console.log(`[VIGILA] Sin migraciones pendientes (${skipped} ya aplicadas).`);
    } else {
      console.log(`[VIGILA] Migraciones aplicadas: ${applied.length}. Omitidas: ${skipped}.`);
    }
  } catch (error) {
    console.error(`[VIGILA] Error al migrar la base de datos: ${error.message}`);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}

const isDirectRun =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirectRun) {
  await main();
}
