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
import { ApiClient, seedUser } from '../test-support/auth-client.js';

loadEnvFile();

const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL?.trim();
const MIGRATIONS_DIRECTORY = path.resolve(process.cwd(), '../database/migrations');

/**
 * Las pruebas de integración solo se ejecutan contra la base aislada
 * "vigila_test". Cualquier otro nombre se omite para no tocar datos de desarrollo.
 *
 * @param {string | undefined} url
 * @returns {boolean}
 */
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
let client;

before(async () => {
  if (!canRun) {
    return;
  }

  // Almacenamiento temporal: estas pruebas nunca escriben en storage/ del proyecto.
  tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), 'vigila-cameras-test-'));
  const storage = createStorage({ storageRoot: tempRoot, maxUploadBytes: 1024 * 1024 });

  pool = createPool({ connectionString: TEST_DATABASE_URL, configured: true });
  await runMigrations(pool, { directory: MIGRATIONS_DIRECTORY, log: () => {} });

  server = createApp({ pool, storage }).listen(0, '127.0.0.1');
  await once(server, 'listening');
  baseUrl = `http://127.0.0.1:${server.address().port}`;

  await seedUser(pool, {
    email: 'admin-cameras@vigila.test',
    name: 'Admin cámaras',
    password: 'ClaveSegura123',
    role: 'admin',
  });

  client = new ApiClient(baseUrl);
  const login = await client.login('admin-cameras@vigila.test', 'ClaveSegura123');
  assert.equal(login.status, 200);
});

beforeEach(async () => {
  if (pool) {
    await pool.query('TRUNCATE TABLE events, recordings, cameras');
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
 * @param {string} route
 * @param {RequestInit} [options]
 */
async function request(route, options) {
  return client.request(route, {
    ...options,
    headers: {
      ...(options?.body ? { 'Content-Type': 'application/json' } : {}),
      ...options?.headers,
    },
  });
}

test('GET /api/cameras exige una sesión autenticada', { skip }, async () => {
  const response = await fetch(`${baseUrl}/api/cameras`);
  assert.equal(response.status, 401);
  assert.equal((await response.json()).code, 'UNAUTHENTICATED');
});

const SAMPLE = {
  name: 'Entrada principal',
  location: 'Puerta 1',
  description: 'Cámara simulada',
};

test('GET /api/cameras responde una lista vacía al inicio', { skip }, async () => {
  const response = await request('/api/cameras');

  assert.equal(response.status, 200);

  const body = await response.json();

  assert.deepEqual(body.data, []);
  assert.deepEqual(body.meta, {
    total: 0,
    enabled: 0,
    disabled: 0,
    filtered: 0,
    limit: 50,
    offset: 0,
  });
});

test('POST /api/cameras crea una cámara deshabilitada por defecto', { skip }, async () => {
  const response = await request('/api/cameras', {
    method: 'POST',
    body: JSON.stringify(SAMPLE),
  });

  assert.equal(response.status, 201);
  assert.match(response.headers.get('location') ?? '', /^\/api\/cameras\/[0-9a-f-]{36}$/);

  const { data } = await response.json();

  assert.equal(data.name, SAMPLE.name);
  assert.equal(data.status, 'disabled');
  assert.equal(data.description, SAMPLE.description);
  assert.ok(!Number.isNaN(Date.parse(data.createdAt)));
  assert.ok(!Number.isNaN(Date.parse(data.updatedAt)));
});

test('POST /api/cameras valida los datos y explica cada campo', { skip }, async () => {
  const response = await request('/api/cameras', {
    method: 'POST',
    body: JSON.stringify({ name: 'A', location: '' }),
  });

  assert.equal(response.status, 400);

  const body = await response.json();

  assert.equal(body.code, 'VALIDATION_ERROR');
  assert.deepEqual(body.details.map((detail) => detail.field).sort(), ['location', 'name']);
});

test('POST /api/cameras rechaza nombres duplicados sin distinguir mayúsculas', { skip }, async () => {
  await request('/api/cameras', { method: 'POST', body: JSON.stringify(SAMPLE) });

  const response = await request('/api/cameras', {
    method: 'POST',
    body: JSON.stringify({ ...SAMPLE, name: SAMPLE.name.toUpperCase() }),
  });

  assert.equal(response.status, 409);
  assert.equal((await response.json()).code, 'CAMERA_NAME_CONFLICT');
});

test('GET /api/cameras/:id diferencia identificador inválido y cámara inexistente', { skip }, async () => {
  const invalid = await request('/api/cameras/no-es-uuid');
  assert.equal(invalid.status, 400);
  assert.equal((await invalid.json()).code, 'INVALID_CAMERA_ID');

  const missing = await request('/api/cameras/3f2504e0-4f89-41d3-9a0c-0305e82c3301');
  assert.equal(missing.status, 404);
  assert.equal((await missing.json()).code, 'CAMERA_NOT_FOUND');
});

test('PUT /api/cameras/:id actualiza los datos y la fecha de modificación', { skip }, async () => {
  const created = await request('/api/cameras', {
    method: 'POST',
    body: JSON.stringify(SAMPLE),
  });
  const { data: camera } = await created.json();

  const response = await request(`/api/cameras/${camera.id}`, {
    method: 'PUT',
    body: JSON.stringify({
      name: 'Entrada principal (editada)',
      location: 'Puerta 2',
      description: 'Actualizada',
      status: 'enabled',
    }),
  });

  assert.equal(response.status, 200);

  const { data } = await response.json();

  assert.equal(data.id, camera.id);
  assert.equal(data.name, 'Entrada principal (editada)');
  assert.equal(data.status, 'enabled');
  assert.ok(Date.parse(data.updatedAt) >= Date.parse(camera.updatedAt));
});

test('DELETE /api/cameras/:id elimina y luego responde 404', { skip }, async () => {
  const created = await request('/api/cameras', {
    method: 'POST',
    body: JSON.stringify(SAMPLE),
  });
  const { data: camera } = await created.json();

  const deleted = await request(`/api/cameras/${camera.id}`, { method: 'DELETE' });
  assert.equal(deleted.status, 204);

  const again = await request(`/api/cameras/${camera.id}`, { method: 'DELETE' });
  assert.equal(again.status, 404);
});

test('GET /api/cameras filtra, busca y resume los estados', { skip }, async () => {
  await request('/api/cameras', {
    method: 'POST',
    body: JSON.stringify({ name: 'Patio', location: 'Exterior', status: 'enabled' }),
  });
  await request('/api/cameras', {
    method: 'POST',
    body: JSON.stringify({ name: 'Almacén', location: 'Sótano' }),
  });

  const filtered = await request('/api/cameras?status=enabled');
  const filteredBody = await filtered.json();

  assert.equal(filteredBody.data.length, 1);
  assert.equal(filteredBody.meta.filtered, 1);
  assert.equal(filteredBody.meta.total, 2);
  assert.equal(filteredBody.meta.enabled, 1);
  assert.equal(filteredBody.meta.disabled, 1);

  const searched = await request('/api/cameras?search=patio');
  assert.equal((await searched.json()).data.length, 1);
});

test('GET /api/cameras trata los comodines de LIKE como texto literal', { skip }, async () => {
  await request('/api/cameras', {
    method: 'POST',
    body: JSON.stringify({ name: 'Área 100%', location: 'Planta baja' }),
  });
  await request('/api/cameras', {
    method: 'POST',
    body: JSON.stringify({ name: 'Pasillo', location: 'Planta alta' }),
  });

  const response = await request('/api/cameras?search=%25');
  const body = await response.json();

  assert.equal(body.data.length, 1);
  assert.equal(body.data[0].name, 'Área 100%');
});

test('GET /api/health/database confirma la conexión real sin exponer credenciales', { skip }, async () => {
  const response = await request('/api/health/database');

  assert.equal(response.status, 200);

  const body = await response.json();

  assert.equal(body.status, 'ok');
  assert.equal(body.database.connected, true);
  assert.equal(typeof body.database.serverVersion, 'string');
  assert.equal(JSON.stringify(body).includes('password'), false);
  assert.equal(JSON.stringify(body).includes(process.env.DB_PASSWORD ?? '¬'), false);
});
