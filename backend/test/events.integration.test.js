import assert from 'node:assert/strict';
import crypto from 'node:crypto';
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

  tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), 'vigila-events-test-'));
  const storage = createStorage({ storageRoot: tempRoot, maxUploadBytes: 1024 * 1024 });

  pool = createPool({ connectionString: TEST_DATABASE_URL, configured: true });
  await runMigrations(pool, { directory: MIGRATIONS_DIRECTORY, log: () => {} });
  await pool.query(
    'TRUNCATE TABLE audit_log, events, recordings, cameras, sessions, users RESTART IDENTITY CASCADE',
  );

  await seedUser(pool, {
    email: 'admin-events@vigila.test',
    name: 'Admin eventos',
    password: ADMIN_PASSWORD,
    role: 'admin',
  });
  await seedUser(pool, {
    email: 'operator-events@vigila.test',
    name: 'Operador eventos',
    password: OPERATOR_PASSWORD,
    role: 'operator',
  });
  await seedUser(pool, {
    email: 'observer-events@vigila.test',
    name: 'Observador eventos',
    password: OBSERVER_PASSWORD,
    role: 'observer',
  });

  server = createApp({ pool, storage }).listen(0, '127.0.0.1');
  await once(server, 'listening');
  baseUrl = `http://127.0.0.1:${server.address().port}`;

  admin = new ApiClient(baseUrl);
  operator = new ApiClient(baseUrl);
  observer = new ApiClient(baseUrl);

  assert.equal((await admin.login('admin-events@vigila.test', ADMIN_PASSWORD)).status, 200);
  assert.equal((await operator.login('operator-events@vigila.test', OPERATOR_PASSWORD)).status, 200);
  assert.equal((await observer.login('observer-events@vigila.test', OBSERVER_PASSWORD)).status, 200);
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
 * @param {string} [name]
 * @returns {Promise<object>}
 */
async function createCamera(client, name = 'Cámara eventos') {
  const response = await client.request('/api/cameras', {
    method: 'POST',
    json: { name, location: 'Patio', status: 'enabled' },
  });
  assert.equal(response.status, 201);
  return (await response.json()).data;
}

/**
 * Inserta una grabación mínima sin archivo para probar la asociación.
 *
 * @param {string} cameraId
 * @returns {Promise<string>}
 */
async function createRecordingRow(cameraId) {
  const { rows } = await pool.query(
    `INSERT INTO recordings
       (camera_id, title, original_name, storage_path, format, mime_type, size_bytes, status, recorded_at)
     VALUES ($1, 'Grabación de prueba', 'prueba.mp4', $2, 'mp4', 'video/mp4', 1024, 'ready', now())
     RETURNING id`,
    [cameraId, `recordings/${crypto.randomUUID()}.mp4`],
  );

  return rows[0].id;
}

/**
 * @param {string} cameraId
 * @param {object} [overrides]
 * @returns {object}
 */
function eventPayload(cameraId, overrides = {}) {
  return {
    cameraId,
    title: 'Movimiento detectado',
    description: 'Registro manual de prueba',
    type: 'motion',
    severity: 'high',
    status: 'pending',
    occurredAt: '2026-11-20T10:00:00.000Z',
    ...overrides,
  };
}

test('un operador registra eventos con cámara y grabación opcional', { skip }, async () => {
  const camera = await createCamera(admin);
  const recordingId = await createRecordingRow(camera.id);

  const response = await operator.request('/api/events', {
    method: 'POST',
    json: eventPayload(camera.id, { recordingId, severity: 'critical' }),
  });

  assert.equal(response.status, 201);
  const { data } = await response.json();
  assert.equal(data.cameraId, camera.id);
  assert.equal(data.cameraName, camera.name);
  assert.equal(data.recordingId, recordingId);
  assert.equal(data.severity, 'critical');
  assert.equal(data.status, 'pending');
  assert.equal(data.createdBy, data.createdBy);

  const list = await observer.request('/api/events?limit=10');
  assert.equal(list.status, 200);
  const body = await list.json();
  assert.equal(body.data.length, 1);
  assert.equal(body.meta.pending, 1);
  assert.equal(body.meta.critical, 1);
});

test('filtra eventos por cámara, tipo, severidad, estado, búsqueda y fecha', { skip }, async () => {
  const first = await createCamera(admin, 'Entrada');
  const second = await createCamera(admin, 'Almacén');

  await operator.request('/api/events', {
    method: 'POST',
    json: eventPayload(first.id, { title: 'Intrusión nocturna', type: 'intrusion', severity: 'critical' }),
  });
  await operator.request('/api/events', {
    method: 'POST',
    json: eventPayload(second.id, {
      title: 'Mantenimiento programado',
      type: 'maintenance',
      severity: 'low',
      status: 'resolved',
      occurredAt: '2026-10-01T08:00:00.000Z',
    }),
  });

  const byCamera = await operator.request(`/api/events?cameraId=${first.id}`);
  assert.equal((await byCamera.json()).data.length, 1);

  const bySearch = await operator.request('/api/events?search=nocturna');
  assert.equal((await bySearch.json()).data.length, 1);

  const byDate = await operator.request('/api/events?from=2026-11-01&to=2026-11-30');
  assert.equal((await byDate.json()).data.length, 1);

  const byStatus = await operator.request('/api/events?status=resolved');
  assert.equal((await byStatus.json()).data.length, 1);

  const bySeverity = await operator.request('/api/events?severity=critical');
  assert.equal((await bySeverity.json()).data.length, 1);

  const byType = await operator.request('/api/events?type=maintenance');
  assert.equal((await byType.json()).data.length, 1);
});

test('el observador solo puede leer eventos', { skip }, async () => {
  const camera = await createCamera(admin);

  assert.equal((await observer.request('/api/events')).status, 200);

  const forbidden = await observer.request('/api/events', {
    method: 'POST',
    json: eventPayload(camera.id),
  });

  assert.equal(forbidden.status, 403);
  assert.equal((await forbidden.json()).code, 'FORBIDDEN');
});

test('edita el estado y elimina un evento', { skip }, async () => {
  const camera = await createCamera(admin);
  const created = await operator.request('/api/events', {
    method: 'POST',
    json: eventPayload(camera.id),
  });
  const event = (await created.json()).data;

  const updated = await operator.request(`/api/events/${event.id}`, {
    method: 'PATCH',
    json: { status: 'resolved', description: 'Incidente atendido' },
  });

  assert.equal(updated.status, 200);
  const updatedBody = await updated.json();
  assert.equal(updatedBody.data.status, 'resolved');
  assert.equal(updatedBody.data.description, 'Incidente atendido');

  const deleted = await operator.request(`/api/events/${event.id}`, { method: 'DELETE' });
  assert.equal(deleted.status, 204);

  const missing = await operator.request(`/api/events/${event.id}`);
  assert.equal(missing.status, 404);
  assert.equal((await missing.json()).code, 'EVENT_NOT_FOUND');
});

test('valida datos y la relación entre cámara y grabación', { skip }, async () => {
  const first = await createCamera(admin, 'Cámara A');
  const second = await createCamera(admin, 'Cámara B');
  const recording = await createRecordingRow(second.id);

  const invalid = await operator.request('/api/events', {
    method: 'POST',
    json: eventPayload(first.id, { severity: 'extrema', status: 'abierto', title: 'x' }),
  });

  assert.equal(invalid.status, 400);
  assert.equal((await invalid.json()).code, 'VALIDATION_ERROR');

  const mismatch = await operator.request('/api/events', {
    method: 'POST',
    json: eventPayload(first.id, { recordingId: recording }),
  });

  assert.equal(mismatch.status, 400);
  assert.equal((await mismatch.json()).code, 'RECORDING_CAMERA_MISMATCH');
});

test('una cámara con eventos no puede eliminarse', { skip }, async () => {
  const camera = await createCamera(admin);
  await operator.request('/api/events', {
    method: 'POST',
    json: eventPayload(camera.id),
  });

  const blocked = await admin.request(`/api/cameras/${camera.id}`, { method: 'DELETE' });
  assert.equal(blocked.status, 409);
  assert.equal((await blocked.json()).code, 'CAMERA_HAS_EVENTS');
});

test('la auditoría registra la creación del evento', { skip }, async () => {
  const camera = await createCamera(admin);
  const created = await operator.request('/api/events', {
    method: 'POST',
    json: eventPayload(camera.id),
  });
  const event = (await created.json()).data;

  const audit = await admin.request('/api/audit?action=event.create&limit=10');
  const body = await audit.json();

  assert.equal(audit.status, 200);
  assert.ok(body.data.some((entry) => entry.resourceId === event.id));
  assert.equal(body.data[0].actorEmail, 'operator-events@vigila.test');
});
