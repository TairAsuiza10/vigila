import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  parseEventQuery,
  validateEventCreate,
  validateEventUpdate,
} from '../src/validators/event.validator.js';

const CAMERA_ID = '3f2504e0-4f89-41d3-9a0c-0305e82c3301';
const RECORDING_ID = '7c9e6679-7425-40de-944b-e07fc1f90ae7';

test('valida la creación de un evento con valores por defecto', () => {
  const { value, errors } = validateEventCreate({
    cameraId: CAMERA_ID,
    title: '  Movimiento en el patio ',
    type: 'motion',
    severity: 'high',
  });

  assert.deepEqual(errors, []);
  assert.equal(value.title, 'Movimiento en el patio');
  assert.equal(value.status, 'pending');
  assert.equal(value.recordingId, null);
  assert.ok(!Number.isNaN(Date.parse(value.occurredAt)));
});

test('rechaza tipos, severidades y estados inválidos', () => {
  const { value, errors } = validateEventCreate({
    cameraId: 'no-uuid',
    recordingId: 'no-uuid',
    title: 'x',
    type: 'fuego',
    severity: 'extrema',
    status: 'abierto',
    occurredAt: 'fecha-rota',
  });

  assert.equal(value, null);
  assert.deepEqual(errors.map((error) => error.field).sort(), [
    'cameraId',
    'occurredAt',
    'recordingId',
    'severity',
    'status',
    'title',
    'type',
  ]);
});

test('valida la edición parcial de eventos', () => {
  const valid = validateEventUpdate({
    status: 'resolved',
    severity: 'critical',
    recordingId: RECORDING_ID,
    description: '  Atendido  ',
  });

  assert.deepEqual(valid.errors, []);
  assert.equal(valid.value.status, 'resolved');
  assert.equal(valid.value.description, 'Atendido');

  const empty = validateEventUpdate({});
  assert.equal(empty.value, null);
  assert.equal(empty.errors[0].field, 'body');

  const invalid = validateEventUpdate({ type: 'x', severity: 'y', status: 'z' });
  assert.equal(invalid.value, null);
});

test('parseEventQuery valida filtros y paginación', () => {
  const valid = parseEventQuery({
    search: ' patio ',
    cameraId: CAMERA_ID,
    recordingId: RECORDING_ID,
    type: 'intrusion',
    severity: 'critical',
    status: 'pending',
    from: '2026-11-01',
    to: '2026-11-30',
    limit: '10',
    offset: '5',
  });

  assert.deepEqual(valid.errors, []);
  assert.equal(valid.value.search, 'patio');
  assert.equal(valid.value.from, '2026-11-01');
  assert.equal(valid.value.limit, 10);

  const invalid = parseEventQuery({
    cameraId: 'x',
    type: 'fuego',
    severity: 'extrema',
    status: 'abierto',
    from: '2026-02-30',
    limit: '500',
  });

  assert.equal(invalid.value, null);
  assert.deepEqual(invalid.errors.map((error) => error.field).sort(), [
    'cameraId',
    'from',
    'limit',
    'severity',
    'status',
    'type',
  ]);
});
