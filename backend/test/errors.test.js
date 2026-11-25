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

/**
 * Envía un cuerpo JSON crudo al endpoint indicado.
 *
 * @param {string} body Contenido a enviar.
 * @returns {Promise<Response>}
 */
function postRawJson(body) {
  return fetch(`${baseUrl}/api/health`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body,
  });
}

test('Un JSON malformado responde HTTP 400 con código INVALID_JSON', async () => {
  const response = await postRawJson('{ "incompleto": ');

  assert.equal(response.status, 400);
  assert.match(response.headers.get('content-type') ?? '', /application\/json/);

  const body = await response.json();

  assert.equal(body.status, 'error');
  assert.equal(body.code, 'INVALID_JSON');
  assert.equal(body.message, 'El cuerpo de la solicitud no es JSON válido.');
});

test('Un cuerpo mayor a 100 KB responde HTTP 413 con código PAYLOAD_TOO_LARGE', async () => {
  const largeBody = JSON.stringify({ data: 'x'.repeat(200 * 1024) });
  const response = await postRawJson(largeBody);

  assert.equal(response.status, 413);

  const body = await response.json();

  assert.equal(body.status, 'error');
  assert.equal(body.code, 'PAYLOAD_TOO_LARGE');
  assert.equal(body.message, 'El cuerpo de la solicitud excede el tamaño máximo permitido.');
});

test('Las respuestas de error no exponen detalles internos ni trazas', async () => {
  const response = await postRawJson('{ roto ');
  const body = await response.json();

  assert.deepEqual(Object.keys(body).sort(), ['code', 'message', 'status']);
  assert.equal(body.stack, undefined);
  assert.doesNotMatch(body.message, /\bat\s+\w+\s*\(|node:internal|\.js:\d+:\d+/);
});
