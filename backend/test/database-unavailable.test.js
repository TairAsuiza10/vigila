import assert from 'node:assert/strict';
import { once } from 'node:events';
import { after, before, test } from 'node:test';
import { createApp } from '../src/app.js';
import { ApiClient } from '../test-support/auth-client.js';

let server;
let baseUrl;

before(async () => {
  // Sin pool ni configuración: simula un backend sin credenciales de PostgreSQL.
  server = createApp({ databaseConfigured: false }).listen(0, '127.0.0.1');
  await once(server, 'listening');
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  await new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  });
});

test('GET /api/cameras responde 503 cuando la base no está configurada', async () => {
  const response = await fetch(`${baseUrl}/api/cameras`);

  assert.equal(response.status, 503);

  const body = await response.json();

  assert.equal(body.status, 'error');
  assert.equal(body.code, 'DATABASE_UNAVAILABLE');
  assert.match(body.message, /no está configurada/);
  assert.equal(JSON.stringify(body).toLowerCase().includes('password'), false);
});

test('POST /api/cameras tampoco intenta escribir sin configuración', async () => {
  const client = new ApiClient(baseUrl);
  const response = await client.request('/api/cameras', {
    method: 'POST',
    json: { name: 'Entrada', location: 'Puerta 1' },
  });

  assert.equal(response.status, 503);
  assert.equal((await response.json()).code, 'DATABASE_UNAVAILABLE');
});

test('GET /api/health/database informa indisponibilidad sin exponer credenciales', async () => {
  const response = await fetch(`${baseUrl}/api/health/database`);

  assert.equal(response.status, 503);

  const body = await response.json();

  assert.equal(body.status, 'unavailable');
  assert.equal(body.database.connected, false);
  assert.equal(JSON.stringify(body).includes('5433'), false);
});
