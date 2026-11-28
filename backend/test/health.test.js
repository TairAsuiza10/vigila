import assert from 'node:assert/strict';
import { once } from 'node:events';
import { after, before, test } from 'node:test';
import { createApp } from '../src/app.js';

let server;
let baseUrl;

before(async () => {
  server = createApp().listen(0, '127.0.0.1');
  await once(server, 'listening');
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  await new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  });
});

test('GET /api/health responde HTTP 200 con JSON de estado', async () => {
  const response = await fetch(`${baseUrl}/api/health`);

  assert.equal(response.status, 200);
  assert.match(response.headers.get('content-type') ?? '', /application\/json/);

  const body = await response.json();

  assert.equal(body.status, 'ok');
  assert.equal(body.service, 'vigila-backend');
  assert.equal(typeof body.version, 'string');
  assert.equal(typeof body.environment, 'string');
  assert.equal(typeof body.uptimeSeconds, 'number');
  assert.ok(!Number.isNaN(Date.parse(body.timestamp)), 'timestamp debe ser una fecha ISO válida');
});

test('GET /api/health no expone el encabezado X-Powered-By', async () => {
  const response = await fetch(`${baseUrl}/api/health`);

  assert.equal(response.headers.get('x-powered-by'), null);
});

test('Una ruta inexistente responde HTTP 404 en JSON', async () => {
  const response = await fetch(`${baseUrl}/api/inexistente`);

  assert.equal(response.status, 404);
  assert.match(response.headers.get('content-type') ?? '', /application\/json/);

  const body = await response.json();

  assert.equal(body.status, 'error');
  assert.equal(body.code, 'NOT_FOUND');
  assert.match(body.message, /Ruta no encontrada/);
});

test('Una ruta inexistente fuera de /api también responde 404 en JSON', async () => {
  const response = await fetch(`${baseUrl}/ruta-inexistente`);

  assert.equal(response.status, 404);
  assert.equal((await response.json()).code, 'NOT_FOUND');
});
