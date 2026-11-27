import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { fetchDatabaseHealth, HealthRequestError } from '../src/services/healthService.js';

const realFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = realFetch;
});

test('devuelve el estado real cuando PostgreSQL responde conectado', async () => {
  let requestedUrl;

  globalThis.fetch = async (url) => {
    requestedUrl = url;
    return Response.json({
      status: 'ok',
      database: {
        connected: true,
        latencyMs: 4,
        serverVersion: '18.3',
        checkedAt: '2026-11-26T10:00:00.000Z',
      },
    });
  };

  const database = await fetchDatabaseHealth();

  assert.equal(requestedUrl, '/api/health/database');
  assert.deepEqual(database, {
    connected: true,
    serverVersion: '18.3',
    latencyMs: 4,
    checkedAt: '2026-11-26T10:00:00.000Z',
  });
});

test('interpreta el HTTP 503 como base de datos no disponible', async () => {
  globalThis.fetch = async () =>
    Response.json(
      {
        status: 'unavailable',
        database: { connected: false, latencyMs: null, serverVersion: null, checkedAt: null },
      },
      { status: 503 },
    );

  const database = await fetchDatabaseHealth();

  assert.deepEqual(database, {
    connected: false,
    serverVersion: null,
    latencyMs: null,
    checkedAt: null,
  });
});

test('lanza un error legible si el backend no responde', async () => {
  globalThis.fetch = async () => {
    throw new TypeError('Failed to fetch');
  };

  await assert.rejects(
    () => fetchDatabaseHealth(),
    (error) => {
      assert.ok(error instanceof HealthRequestError);
      assert.match(error.message, /backend no responde/);
      return true;
    },
  );
});

test('lanza un error si la respuesta no es JSON válido', async () => {
  globalThis.fetch = async () =>
    new Response('<html>error</html>', { status: 200, headers: { 'Content-Type': 'text/html' } });

  await assert.rejects(() => fetchDatabaseHealth(), /no es JSON válido/);
});
