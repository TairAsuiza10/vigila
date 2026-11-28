import assert from 'node:assert/strict';
import path from 'node:path';
import process from 'node:process';
import { after, before, test } from 'node:test';
import { loadEnvFile } from '../src/config/env.js';
import { runMigrations } from '../src/db/migrate.js';
import { createPool } from '../src/db/pool.js';
import { verifyPassword } from '../src/auth/passwords.js';
import { findUserByEmail } from '../src/repositories/users.repository.js';
import { createFirstAdmin } from '../src/services/bootstrap.service.js';
import '../test-support/auth-client.js';

loadEnvFile();

const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL?.trim();
const MIGRATIONS_DIRECTORY = path.resolve(process.cwd(), '../database/migrations');

function isIsolatedTestDatabase(url) {
  if (!url) {
    return false;
  }

  try {
    const { pathname } = new URL(url);
    return decodeURIComponent(pathname.replace(/^\/+/, '')) === 'vigila_test';
  } catch {
    return false;
  }
}

const canRun = isIsolatedTestDatabase(TEST_DATABASE_URL);
const skip = canRun
  ? false
  : 'Define TEST_DATABASE_URL (base de datos aislada) para ejecutar las pruebas de integración.';

if (process.env.CI === 'true' && !canRun) {
  throw new Error('En CI, TEST_DATABASE_URL debe apuntar exclusivamente a la base vigila_test.');
}

let pool;

before(async () => {
  if (!canRun) {
    return;
  }

  pool = createPool({ connectionString: TEST_DATABASE_URL, configured: true });
  await runMigrations(pool, { directory: MIGRATIONS_DIRECTORY, log: () => {} });
  await pool.query(
    'TRUNCATE TABLE audit_log, events, recordings, cameras, sessions, users RESTART IDENTITY CASCADE',
  );
});

after(async () => {
  if (pool) {
    await pool.end();
  }
});

test('crea el primer administrador y rechaza un segundo sin credenciales por defecto', { skip }, async () => {
  await assert.rejects(
    createFirstAdmin(pool, {
      name: 'Admin',
      email: 'admin-bootstrap@vigila.test',
      password: 'corta',
    }),
    (error) => error.code === 'VALIDATION_ERROR',
  );

  const user = await createFirstAdmin(pool, {
    name: 'Administrador inicial',
    email: 'admin-bootstrap@vigila.test',
    password: 'ClaveSegura123',
  });

  assert.equal(user.role, 'admin');
  assert.equal(user.active, true);
  assert.equal(user.email, 'admin-bootstrap@vigila.test');

  const stored = await findUserByEmail(pool, 'admin-bootstrap@vigila.test');
  assert.ok(stored.passwordHash.startsWith('$2'));
  assert.equal(await verifyPassword('ClaveSegura123', stored.passwordHash), true);
  assert.equal(await verifyPassword('ClaveIncorrecta123', stored.passwordHash), false);

  await assert.rejects(
    createFirstAdmin(pool, {
      name: 'Segundo admin',
      email: 'segundo@vigila.test',
      password: 'ClaveSegura123',
    }),
    (error) => error.code === 'ADMIN_ALREADY_EXISTS',
  );
});
