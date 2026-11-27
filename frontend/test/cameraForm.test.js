import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  describeCameraStatus,
  createCameraForm,
  validateCameraForm,
} from '../src/utils/cameraForm.js';

test('createCameraForm parte de un formulario vacío con estado deshabilitado', () => {
  assert.deepEqual(createCameraForm(), {
    name: '',
    location: '',
    description: '',
    status: 'disabled',
  });
});

test('createCameraForm rellena los datos de una cámara existente', () => {
  const form = createCameraForm({
    name: 'Entrada',
    location: 'Puerta 1',
    description: 'Simulada',
    status: 'enabled',
  });

  assert.deepEqual(form, {
    name: 'Entrada',
    location: 'Puerta 1',
    description: 'Simulada',
    status: 'enabled',
  });
});

test('validateCameraForm acepta datos válidos y normaliza los textos', () => {
  const { values, errors, valid } = validateCameraForm({
    name: '  Entrada principal ',
    location: ' Puerta 1 ',
    description: '   ',
    status: 'enabled',
  });

  assert.equal(valid, true);
  assert.deepEqual(errors, {});
  assert.deepEqual(values, {
    name: 'Entrada principal',
    location: 'Puerta 1',
    description: null,
    status: 'enabled',
  });
});

test('validateCameraForm exige nombre y ubicación', () => {
  const { values, errors, valid } = validateCameraForm({ name: '', location: '  ' });

  assert.equal(valid, false);
  assert.equal(values, null);
  assert.deepEqual(Object.keys(errors).sort(), ['location', 'name']);
});

test('validateCameraForm rechaza textos demasiado cortos', () => {
  const { errors } = validateCameraForm({ name: 'A', location: 'B' });

  assert.match(errors.name, /al menos 2 caracteres/);
  assert.match(errors.location, /al menos 2 caracteres/);
});

test('validateCameraForm respeta los límites de longitud del backend', () => {
  const { errors } = validateCameraForm({
    name: 'x'.repeat(121),
    location: 'y'.repeat(161),
    description: 'z'.repeat(501),
  });

  assert.deepEqual(Object.keys(errors).sort(), ['description', 'location', 'name']);
  assert.match(errors.name, /120/);
  assert.match(errors.location, /160/);
  assert.match(errors.description, /500/);
});

test('validateCameraForm fuerza un estado administrativo conocido', () => {
  const { values } = validateCameraForm({
    name: 'Patio',
    location: 'Exterior',
    status: 'online',
  });

  assert.equal(values.status, 'disabled');
});

test('describeCameraStatus traduce el estado administrativo', () => {
  assert.deepEqual(describeCameraStatus('enabled'), { label: 'Habilitada', tone: 'success' });
  assert.deepEqual(describeCameraStatus('disabled'), { label: 'Deshabilitada', tone: 'neutral' });
  assert.deepEqual(describeCameraStatus(undefined), { label: 'Deshabilitada', tone: 'neutral' });
});
