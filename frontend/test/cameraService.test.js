import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import {
  buildCamerasQuery,
  CameraRequestError,
  createCamera,
  deleteCamera,
  fetchCameras,
  fetchCameraSummary,
  updateCamera,
} from '../src/services/cameraService.js';

const realFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = realFetch;
});

const CAMERA = {
  id: '3f2504e0-4f89-41d3-9a0c-0305e82c3301',
  name: 'Entrada',
  location: 'Puerta 1',
  description: null,
  status: 'enabled',
  createdAt: '2026-11-26T10:00:00.000Z',
  updatedAt: '2026-11-26T10:00:00.000Z',
};

const META = { total: 1, enabled: 1, disabled: 0, filtered: 1, limit: 50, offset: 0 };

test('buildCamerasQuery omite filtros vacíos y codifica la búsqueda', () => {
  assert.equal(buildCamerasQuery({}), '/api/cameras?limit=50');
  assert.equal(
    buildCamerasQuery({ search: ' patio ', status: 'enabled', limit: 10, offset: 20 }),
    '/api/cameras?search=patio&status=enabled&limit=10&offset=20',
  );
});

test('fetchCameras devuelve las cámaras y los totales', async () => {
  let requestedUrl;

  globalThis.fetch = async (url) => {
    requestedUrl = url;
    return Response.json({ data: [CAMERA], meta: META });
  };

  const { cameras, meta } = await fetchCameras({ search: 'entrada' });

  assert.equal(requestedUrl, '/api/cameras?search=entrada&limit=50');
  assert.deepEqual(cameras, [CAMERA]);
  assert.deepEqual(meta, META);
});

test('fetchCameraSummary pide una página mínima y devuelve los totales', async () => {
  let requestedUrl;

  globalThis.fetch = async (url) => {
    requestedUrl = url;
    return Response.json({ data: [CAMERA], meta: META });
  };

  const summary = await fetchCameraSummary();

  assert.equal(requestedUrl, '/api/cameras?limit=1');
  assert.deepEqual(summary, { total: 1, enabled: 1, disabled: 0 });
});

test('createCamera envía un POST con JSON y devuelve la cámara creada', async () => {
  let request;

  globalThis.fetch = async (url, options) => {
    request = { url, options };
    return Response.json({ data: CAMERA }, { status: 201 });
  };

  const camera = await createCamera({
    name: 'Entrada',
    location: 'Puerta 1',
    description: null,
    status: 'enabled',
  });

  assert.equal(request.url, '/api/cameras');
  assert.equal(request.options.method, 'POST');
  assert.equal(request.options.headers['Content-Type'], 'application/json');
  assert.deepEqual(JSON.parse(request.options.body), {
    name: 'Entrada',
    location: 'Puerta 1',
    description: null,
    status: 'enabled',
  });
  assert.deepEqual(camera, CAMERA);
});

test('updateCamera usa PUT con el identificador escapado', async () => {
  let request;

  globalThis.fetch = async (url, options) => {
    request = { url, options };
    return Response.json({ data: CAMERA });
  };

  await updateCamera(CAMERA.id, {
    name: 'Entrada',
    location: 'Puerta 1',
    description: null,
    status: 'disabled',
  });

  assert.equal(request.url, `/api/cameras/${CAMERA.id}`);
  assert.equal(request.options.method, 'PUT');
});

test('deleteCamera acepta una respuesta 204 sin cuerpo', async () => {
  let method;

  globalThis.fetch = async (url, options) => {
    method = options.method;
    return new Response(null, { status: 204 });
  };

  await deleteCamera(CAMERA.id);

  assert.equal(method, 'DELETE');
});

test('traduce el error del backend con su código y detalles', async () => {
  globalThis.fetch = async () =>
    Response.json(
      {
        status: 'error',
        code: 'VALIDATION_ERROR',
        message: 'Los datos enviados no son válidos.',
        details: [{ field: 'name', message: 'El nombre es obligatorio.' }],
      },
      { status: 400 },
    );

  await assert.rejects(
    () => createCamera({ name: '', location: '' }),
    (error) => {
      assert.ok(error instanceof CameraRequestError);
      assert.equal(error.status, 400);
      assert.equal(error.code, 'VALIDATION_ERROR');
      assert.equal(error.details[0].field, 'name');
      assert.match(error.message, /no son válidos/);
      return true;
    },
  );
});

test('informa un error de conexión cuando fetch falla', async () => {
  globalThis.fetch = async () => {
    throw new TypeError('Failed to fetch');
  };

  await assert.rejects(
    () => fetchCameras(),
    (error) => {
      assert.ok(error instanceof CameraRequestError);
      assert.match(error.message, /No se pudo conectar/);
      return true;
    },
  );
});

test('rechaza una respuesta con formato inesperado', async () => {
  globalThis.fetch = async () => Response.json({ status: 'ok' });

  await assert.rejects(() => fetchCameras(), /no tiene el formato esperado/);
});
