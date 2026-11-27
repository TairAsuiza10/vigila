import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  isUuid,
  parseCameraQuery,
  validateCameraInput,
} from '../src/validators/camera.validator.js';

const VALID_PAYLOAD = {
  name: 'Cámara de entrada',
  location: 'Puerta principal',
  description: 'Cámara simulada de prueba',
  status: 'enabled',
};

test('acepta una cámara válida y conserva todos los campos', () => {
  const { value, errors } = validateCameraInput(VALID_PAYLOAD);

  assert.deepEqual(errors, []);
  assert.deepEqual(value, VALID_PAYLOAD);
});

test('usa "disabled" como estado por defecto al crear', () => {
  const { value, errors } = validateCameraInput(
    { name: 'Recepción', location: 'Piso 1' },
    { defaultStatus: 'disabled' },
  );

  assert.deepEqual(errors, []);
  assert.equal(value.status, 'disabled');
  assert.equal(value.description, null);
});

test('exige el estado cuando no hay valor por defecto (edición)', () => {
  const { value, errors } = validateCameraInput({ name: 'Recepción', location: 'Piso 1' });

  assert.equal(value, null);
  assert.deepEqual(errors.map((error) => error.field), ['status']);
});

test('recorta espacios y convierte una descripción vacía en null', () => {
  const { value, errors } = validateCameraInput({
    name: '  Patio  ',
    location: '  Exterior ',
    description: '   ',
    status: 'disabled',
  });

  assert.deepEqual(errors, []);
  assert.equal(value.name, 'Patio');
  assert.equal(value.location, 'Exterior');
  assert.equal(value.description, null);
});

test('rechaza nombre y ubicación ausentes o demasiado cortos', () => {
  const { value, errors } = validateCameraInput({
    name: 'A',
    location: '',
    status: 'disabled',
  });

  assert.equal(value, null);
  assert.deepEqual(errors.map((error) => error.field).sort(), ['location', 'name']);
});

test('rechaza textos que exceden los límites', () => {
  const { errors } = validateCameraInput({
    name: 'x'.repeat(121),
    location: 'y'.repeat(161),
    description: 'z'.repeat(501),
    status: 'enabled',
  });

  assert.deepEqual(errors.map((error) => error.field).sort(), [
    'description',
    'location',
    'name',
  ]);
});

test('rechaza un estado fuera de la lista y un cuerpo que no es objeto', () => {
  const invalidStatus = validateCameraInput({ ...VALID_PAYLOAD, status: 'online' });
  assert.equal(invalidStatus.value, null);
  assert.equal(invalidStatus.errors[0].field, 'status');

  const notAnObject = validateCameraInput(['no', 'es', 'objeto']);
  assert.equal(notAnObject.value, null);
  assert.equal(notAnObject.errors[0].field, 'body');
});

test('isUuid acepta UUID válidos y descarta otros textos', () => {
  assert.equal(isUuid('3f2504e0-4f89-41d3-9a0c-0305e82c3301'), true);
  assert.equal(isUuid('3F2504E0-4F89-41D3-9A0C-0305E82C3301'), true);
  assert.equal(isUuid('no-es-uuid'), false);
  assert.equal(isUuid('3f2504e0-4f89-41d3-9a0c'), false);
  assert.equal(isUuid(undefined), false);
});

test('parseCameraQuery aplica valores por defecto', () => {
  const { value, errors } = parseCameraQuery({});

  assert.deepEqual(errors, []);
  assert.deepEqual(value, { search: '', status: null, limit: 50, offset: 0 });
});

test('parseCameraQuery valida estado, búsqueda y paginación', () => {
  const ok = parseCameraQuery({ search: ' patio ', status: 'enabled', limit: '10', offset: '20' });
  assert.deepEqual(ok.errors, []);
  assert.deepEqual(ok.value, { search: 'patio', status: 'enabled', limit: 10, offset: 20 });

  const wrongStatus = parseCameraQuery({ status: 'activo' });
  assert.equal(wrongStatus.value, null);
  assert.equal(wrongStatus.errors[0].field, 'status');

  const wrongLimit = parseCameraQuery({ limit: '500' });
  assert.equal(wrongLimit.value, null);
  assert.equal(wrongLimit.errors[0].field, 'limit');
});
