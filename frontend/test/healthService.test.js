import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { fetchBackendHealth, HealthRequestError } from '../src/services/healthService.js';

const realFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = realFetch;
});

/**
 * Reemplaza fetch global por un doble de prueba y comprueba el error esperado.
 *
 * @param {string} name Nombre de la prueba.
 * @param {() => Promise<Response>} fakeFetch Comportamiento simulado.
 * @param {RegExp} expected Expresión regular que debe cumplir el mensaje de error.
 */
async function expectHealthError(name, fakeFetch, expected) {
  globalThis.fetch = fakeFetch;

  await assert.rejects(
    () => fetchBackendHealth(),
    (error) => {
      assert.ok(error instanceof HealthRequestError, `${name}: debe lanzar HealthRequestError`);
      assert.match(error.message, expected, `${name}: mensaje inesperado`);
      return true;
    },
  );
}

test('devuelve los datos y la latencia cuando el backend responde 200', async () => {
  globalThis.fetch = async () =>
    Response.json({
      status: 'ok',
      service: 'vigila-backend',
      version: '0.1.0',
      environment: 'development',
      uptimeSeconds: 1.2,
      timestamp: new Date().toISOString(),
    });

  const { data, latencyMs } = await fetchBackendHealth();

  assert.equal(data.status, 'ok');
  assert.equal(data.service, 'vigila-backend');
  assert.equal(typeof latencyMs, 'number');
  assert.ok(latencyMs >= 0);
});

test('informa un error de conexión cuando fetch falla (backend apagado)', async () => {
  await expectHealthError(
    'fallo de red',
    async () => {
      throw new TypeError('Failed to fetch');
    },
    /No se pudo conectar con el backend/,
  );
});

test('informa un error de timeout cuando el backend no responde', async () => {
  await expectHealthError(
    'timeout',
    async () => {
      const error = new Error('timeout');
      error.name = 'TimeoutError';
      throw error;
    },
    /no respondió en 5 segundos/,
  );
});

test('informa el código HTTP cuando la respuesta no es exitosa', async () => {
  await expectHealthError('HTTP 500', async () => new Response('fallo', { status: 500 }), /HTTP 500/);
});

test('informa un error cuando la respuesta no es JSON', async () => {
  await expectHealthError(
    'respuesta no JSON',
    async () => new Response('<html>error</html>', { status: 200, headers: { 'Content-Type': 'text/html' } }),
    /no es JSON válido/,
  );
});

test('informa un error cuando el estado del backend no es "ok"', async () => {
  await expectHealthError(
    'estado degradado',
    async () => Response.json({ status: 'degraded' }),
    /no es "ok"/,
  );
});
