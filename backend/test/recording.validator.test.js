import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  deriveTitleFromFileName,
  isUuid,
  parseRecordingQuery,
  sanitizeOriginalName,
  validateRecordingUpdate,
  validateRecordingUploadFields,
} from '../src/validators/recording.validator.js';

const CAMERA_ID = '3f2504e0-4f89-41d3-9a0c-0305e82c3301';

test('valida los campos de importación y deriva el título del archivo', () => {
  const { value, errors } = validateRecordingUploadFields(
    { cameraId: CAMERA_ID, recordedAt: '2026-11-20T10:30:00Z' },
    { originalName: 'prueba_patio.mp4' },
  );

  assert.deepEqual(errors, []);
  assert.equal(value.title, 'prueba patio');
  assert.equal(value.cameraId, CAMERA_ID);
  assert.equal(value.recordedAt, '2026-11-20T10:30:00.000Z');
});

test('usa la fecha actual cuando no se indica la fecha de grabación', () => {
  const before = Date.now();
  const { value, errors } = validateRecordingUploadFields(
    { cameraId: CAMERA_ID, title: '  Entrada  ' },
    { originalName: 'entrada.mp4' },
  );

  assert.deepEqual(errors, []);
  assert.equal(value.title, 'Entrada');
  assert.ok(Date.parse(value.recordedAt) >= before - 1000);
});

test('rechaza cámara inválida, título demasiado largo y fecha inválida', () => {
  const { value, errors } = validateRecordingUploadFields(
    {
      cameraId: 'no-es-uuid',
      title: 'x'.repeat(181),
      recordedAt: 'fecha-rota',
    },
    { originalName: 'video.mp4' },
  );

  assert.equal(value, null);
  assert.deepEqual(errors.map((error) => error.field).sort(), [
    'cameraId',
    'recordedAt',
    'title',
  ]);
});

test('sanitiza el nombre original y evita rutas', () => {
  assert.equal(sanitizeOriginalName('../../secreto.mp4'), 'secreto.mp4');
  assert.equal(sanitizeOriginalName('C:\\videos\\entrada.mp4'), 'entrada.mp4');
  assert.equal(sanitizeOriginalName('con\u0000trol.mp4'), 'control.mp4');
  assert.equal(deriveTitleFromFileName('mi-grabacion_final.webm'), 'mi grabacion final');
  assert.equal(deriveTitleFromFileName('video.mp4'), 'video');
});

test('valida la edición parcial de metadatos', () => {
  const valid = validateRecordingUpdate({ title: ' Nuevo título ', cameraId: CAMERA_ID });
  assert.deepEqual(valid.errors, []);
  assert.deepEqual(valid.value, { title: 'Nuevo título', cameraId: CAMERA_ID });

  const empty = validateRecordingUpdate({});
  assert.equal(empty.value, null);
  assert.equal(empty.errors[0].field, 'body');

  const invalid = validateRecordingUpdate({ title: '', recordedAt: 'no' });
  assert.equal(invalid.value, null);
  assert.deepEqual(invalid.errors.map((error) => error.field).sort(), [
    'recordedAt',
    'title',
  ]);
});

test('parseRecordingQuery aplica valores por defecto y valida filtros', () => {
  const defaults = parseRecordingQuery({});
  assert.deepEqual(defaults.errors, []);
  assert.deepEqual(defaults.value, {
    search: '',
    cameraId: null,
    from: null,
    to: null,
    status: null,
    limit: 24,
    offset: 0,
  });

  const valid = parseRecordingQuery({
    search: ' patio ',
    cameraId: CAMERA_ID,
    from: '2026-11-01',
    to: '2026-11-30',
    status: 'ready',
    limit: '10',
    offset: '5',
  });

  assert.deepEqual(valid.errors, []);
  assert.equal(valid.value.search, 'patio');
  assert.equal(valid.value.from, '2026-11-01');
  assert.equal(valid.value.to, '2026-11-30');
  assert.equal(valid.value.status, 'ready');
  assert.equal(valid.value.limit, 10);
  assert.equal(valid.value.offset, 5);
});

test('parseRecordingQuery rechaza fechas, estados y paginación inválidos', () => {
  const result = parseRecordingQuery({
    from: '2026-02-30',
    to: 'no-es-fecha',
    status: 'online',
    limit: '500',
    cameraId: 'xyz',
  });

  assert.equal(result.value, null);
  assert.deepEqual(result.errors.map((error) => error.field).sort(), [
    'cameraId',
    'from',
    'limit',
    'status',
    'to',
  ]);
});

test('isUuid acepta UUID válidos', () => {
  assert.equal(isUuid(CAMERA_ID), true);
  assert.equal(isUuid('no-es-uuid'), false);
  assert.equal(isUuid(null), false);
});
