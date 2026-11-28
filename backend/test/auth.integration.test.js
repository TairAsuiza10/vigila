import assert from 'node:assert/strict';
import { once } from 'node:events';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import process from 'node:process';
import { after, before, beforeEach, test } from 'node:test';
import { createApp } from '../src/app.js';
import { loadEnvFile } from '../src/config/env.js';
import { runMigrations } from '../src/db/migrate.js';
import { createPool } from '../src/db/pool.js';
import { createStorage } from '../src/storage/storage.js';
import { hashToken } from '../src/auth/tokens.js';
import { ApiClient, seedUser } from '../test-support/auth-client.js';

loadEnvFile();

const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL?.trim();
const MIGRATIONS_DIRECTORY = path.resolve(process.cwd(), '../database/migrations');
const ADMIN_PASSWORD = 'ClaveAdmin123';
const OPERATOR_PASSWORD = 'ClaveOperador123';
const OBSERVER_PASSWORD = 'ClaveObservador123';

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
let server;
let baseUrl;
let tempRoot;
let admin;
let operator;
let observer;

before(async () => {
  if (!canRun) {
    return;
  }

  tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), 'vigila-auth-test-'));
  const storage = createStorage({ storageRoot: tempRoot, maxUploadBytes: 1024 * 1024 });

  pool = createPool({ connectionString: TEST_DATABASE_URL, configured: true });
  await runMigrations(pool, { directory: MIGRATIONS_DIRECTORY, log: () => {} });
  await pool.query(
    'TRUNCATE TABLE audit_log, events, recordings, cameras, sessions, users RESTART IDENTITY CASCADE',
  );

  await seedUser(pool, {
    email: 'admin@vigila.test',
    name: 'Administrador',
    password: ADMIN_PASSWORD,
    role: 'admin',
  });
  await seedUser(pool, {
    email: 'operator@vigila.test',
    name: 'Operador',
    password: OPERATOR_PASSWORD,
    role: 'operator',
  });
  await seedUser(pool, {
    email: 'observer@vigila.test',
    name: 'Observador',
    password: OBSERVER_PASSWORD,
    role: 'observer',
  });

  server = createApp({ pool, storage }).listen(0, '127.0.0.1');
  await once(server, 'listening');
  baseUrl = `http://127.0.0.1:${server.address().port}`;

  admin = new ApiClient(baseUrl);
  operator = new ApiClient(baseUrl);
  observer = new ApiClient(baseUrl);

  assert.equal((await admin.login('admin@vigila.test', ADMIN_PASSWORD)).status, 200);
  assert.equal((await operator.login('operator@vigila.test', OPERATOR_PASSWORD)).status, 200);
  assert.equal((await observer.login('observer@vigila.test', OBSERVER_PASSWORD)).status, 200);
});

beforeEach(async () => {
  if (pool) {
    await pool.query('TRUNCATE TABLE audit_log, events, recordings, cameras');
  }
});

after(async () => {
  if (server) {
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }

  if (pool) {
    await pool.end();
  }

  if (tempRoot) {
    await fs.rm(tempRoot, { recursive: true, force: true });
  }
});

/**
 * @param {ApiClient} client
 * @returns {Promise<object>}
 */
async function me(client) {
  const response = await client.request('/api/auth/me');
  return { status: response.status, body: await response.json() };
}

test('el login exige CSRF y la sesión usa cookies HttpOnly', { skip }, async () => {
  const missing = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'admin@vigila.test', password: ADMIN_PASSWORD }),
  });

  assert.equal(missing.status, 403);
  assert.equal((await missing.json()).code, 'CSRF_INVALID');

  const client = new ApiClient(baseUrl);
  const response = await client.login('admin@vigila.test', ADMIN_PASSWORD);

  assert.equal(response.status, 200);

  const cookies = response.headers.getSetCookie();
  const sessionCookie = cookies.find((cookie) => cookie.startsWith('vigila_session='));
  assert.ok(sessionCookie);
  assert.match(sessionCookie, /HttpOnly/i);
  assert.match(sessionCookie, /SameSite=Lax/i);

  const payload = await response.json();
  assert.equal(payload.data.user.role, 'admin');
  assert.equal(JSON.stringify(payload).toLowerCase().includes('password_hash'), false);
  assert.equal(typeof payload.data.csrfToken, 'string');

  const current = await me(client);
  assert.equal(current.status, 200);
  assert.equal(current.body.data.user.email, 'admin@vigila.test');
  assert.equal(response.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(response.headers.get('x-frame-options'), 'DENY');
});

test('rechaza credenciales incorrectas y limita los intentos fallidos', { skip }, async () => {
  const client = new ApiClient(baseUrl);

  for (let attempt = 1; attempt <= 4; attempt += 1) {
    const response = await client.login('nadie@vigila.test', 'ClaveIncorrecta123');
    assert.equal(response.status, 401);
    assert.equal((await response.json()).code, 'INVALID_CREDENTIALS');
  }

  const blocked = await client.login('nadie@vigila.test', 'ClaveIncorrecta123');
  assert.equal(blocked.status, 429);
  assert.equal((await blocked.json()).code, 'TOO_MANY_ATTEMPTS');
});

test('logout revoca la sesión y /me deja de aceptarla', { skip }, async () => {
  const client = new ApiClient(baseUrl);
  assert.equal((await client.login('observer@vigila.test', OBSERVER_PASSWORD)).status, 200);

  const sessionCookie = client.cookies.get('vigila_session');
  const logout = await client.request('/api/auth/logout', { method: 'POST' });
  assert.equal(logout.status, 204);

  // Aunque el navegador conserve una copia de la cookie, la sesión está revocada.
  client.cookies.set('vigila_session', sessionCookie);

  const current = await me(client);
  assert.equal(current.status, 401);
  assert.equal(current.body.code, 'SESSION_EXPIRED');
});

test('un token CSRF ajeno a la sesión se rechaza', { skip }, async () => {
  const response = await admin.request('/api/users', {
    method: 'POST',
    json: {
      name: 'Intruso',
      email: 'intruso@vigila.test',
      password: 'ClaveSegura123',
      role: 'observer',
    },
    csrf: false,
    headers: { 'X-CSRF-Token': 'token-falso' },
  });

  assert.equal(response.status, 403);
  assert.equal((await response.json()).code, 'CSRF_INVALID');
});

test('los permisos se aplican en el backend para cada rol', { skip }, async () => {
  const anonymous = await fetch(`${baseUrl}/api/cameras`);
  assert.equal(anonymous.status, 401);

  for (const route of ['/api/events', '/api/users', '/api/audit', '/api/recordings']) {
    const response = await fetch(`${baseUrl}${route}`);
    assert.equal(response.status, 401, `${route} debe exigir sesión`);
  }

  assert.equal((await observer.request('/api/cameras')).status, 200);
  assert.equal((await observer.request('/api/events')).status, 200);
  assert.equal(
    (
      await observer.request('/api/cameras', {
        method: 'POST',
        json: { name: 'Observador', location: 'Sin permiso' },
      })
    ).status,
    403,
  );

  const created = await operator.request('/api/cameras', {
    method: 'POST',
    json: { name: 'Cámara operador', location: 'Patio' },
  });
  assert.equal(created.status, 201);
  const camera = (await created.json()).data;

  assert.equal(
    (
      await observer.request(`/api/cameras/${camera.id}`, {
        method: 'PUT',
        json: { name: camera.name, location: camera.location, status: 'disabled' },
      })
    ).status,
    403,
  );
  assert.equal(
    (await observer.request(`/api/cameras/${camera.id}`, { method: 'DELETE' })).status,
    403,
  );
  assert.equal(
    (await observer.request('/api/recordings', { method: 'POST', body: new FormData() })).status,
    403,
  );

  assert.equal((await operator.request('/api/users')).status, 403);
  assert.equal(
    (
      await operator.request('/api/users', {
        method: 'POST',
        json: {
          name: 'No permitido',
          email: 'no-permitido@vigila.test',
          password: 'ClaveSegura123',
          role: 'observer',
        },
      })
    ).status,
    403,
  );
  assert.equal((await operator.request('/api/audit')).status, 403);
  assert.equal((await admin.request('/api/users')).status, 200);
  assert.equal((await observer.request('/api/audit')).status, 403);
  assert.equal((await admin.request('/api/audit')).status, 200);
});

test('crea usuarios, filtra por rol y rechaza correos duplicados', { skip }, async () => {
  const created = await admin.request('/api/users', {
    method: 'POST',
    json: {
      name: 'Nuevo Operador',
      email: 'nuevo@vigila.test',
      password: 'ClaveNueva123',
      role: 'operator',
    },
  });

  assert.equal(created.status, 201);
  const payload = await created.json();
  assert.equal(payload.data.email, 'nuevo@vigila.test');
  assert.equal(payload.data.role, 'operator');

  const duplicate = await admin.request('/api/users', {
    method: 'POST',
    json: {
      name: 'Duplicado',
      email: 'NUEVO@VIGILA.TEST',
      password: 'ClaveNueva123',
      role: 'observer',
    },
  });

  assert.equal(duplicate.status, 409);
  assert.equal((await duplicate.json()).code, 'USER_EMAIL_CONFLICT');

  const filtered = await admin.request('/api/users?role=operator&limit=10');
  const filteredBody = await filtered.json();
  assert.ok(filteredBody.data.every((user) => user.role === 'operator'));
  assert.ok(filteredBody.meta.filtered >= 1);
});

test('protege al último administrador activo', { skip }, async () => {
  const users = await admin.request('/api/users?role=admin');
  const adminUser = (await users.json()).data[0];

  const demote = await admin.request(`/api/users/${adminUser.id}`, {
    method: 'PATCH',
    json: { role: 'observer' },
  });

  assert.equal(demote.status, 409);
  assert.equal((await demote.json()).code, 'LAST_ADMIN');

  const disable = await admin.request(`/api/users/${adminUser.id}`, {
    method: 'PATCH',
    json: { active: false },
  });

  assert.equal(disable.status, 409);
  assert.equal((await disable.json()).code, 'LAST_ADMIN');
});

test('desactivar una cuenta revoca sus sesiones', { skip }, async () => {
  const created = await admin.request('/api/users', {
    method: 'POST',
    json: {
      name: 'Temporal',
      email: 'temporal@vigila.test',
      password: 'ClaveTemporal123',
      role: 'observer',
    },
  });
  const user = (await created.json()).data;

  const client = new ApiClient(baseUrl);
  assert.equal((await client.login('temporal@vigila.test', 'ClaveTemporal123')).status, 200);

  const updated = await admin.request(`/api/users/${user.id}`, {
    method: 'PATCH',
    json: { active: false },
  });

  assert.equal(updated.status, 200);
  assert.ok((await updated.json()).revokedSessions >= 1);

  const current = await me(client);
  assert.equal(current.status, 401);
});

test('restablecer la contraseña revoca sesiones y permite el nuevo acceso', { skip }, async () => {
  const created = await admin.request('/api/users', {
    method: 'POST',
    json: {
      name: 'Reset',
      email: 'reset@vigila.test',
      password: 'ClaveOriginal123',
      role: 'operator',
    },
  });
  const user = (await created.json()).data;

  const client = new ApiClient(baseUrl);
  assert.equal((await client.login('reset@vigila.test', 'ClaveOriginal123')).status, 200);

  const reset = await admin.request(`/api/users/${user.id}/password`, {
    method: 'PATCH',
    json: { password: 'ClaveNueva456' },
  });

  assert.equal(reset.status, 200);
  assert.ok((await reset.json()).revokedSessions >= 1);
  assert.equal((await me(client)).status, 401);

  assert.equal((await client.login('reset@vigila.test', 'ClaveNueva456')).status, 200);
});

test('la auditoría registra acciones sin datos sensibles', { skip }, async () => {
  await admin.request('/api/cameras', {
    method: 'POST',
    json: { name: 'Cámara auditada', location: 'Recepción' },
  });

  const response = await admin.request('/api/audit?action=camera.create&limit=10');
  assert.equal(response.status, 200);

  const body = await response.json();
  assert.ok(body.data.length >= 1);
  const entry = body.data[0];
  assert.equal(entry.action, 'camera.create');
  assert.equal(entry.resourceType, 'camera');
  assert.equal(entry.actorEmail, 'admin@vigila.test');
  const serialized = JSON.stringify(body).toLowerCase();
  assert.equal(serialized.includes('password_hash'), false);
  assert.equal(serialized.includes('vigila_session'), false);
});

test('una sesión expirada se rechaza', { skip }, async () => {
  const token = 'token-expirado-de-prueba';
  await pool.query(
    `INSERT INTO sessions (user_id, token_hash, csrf_hash, expires_at)
     SELECT id, $1, $2, now() - interval '1 minute'
     FROM users WHERE email = 'observer@vigila.test'`,
    [hashToken(token), hashToken('csrf-expirado')],
  );

  const client = new ApiClient(baseUrl);
  client.cookies.set('vigila_session', token);

  const response = await client.request('/api/auth/me');
  assert.equal(response.status, 401);
  assert.equal((await response.json()).code, 'SESSION_EXPIRED');
});
