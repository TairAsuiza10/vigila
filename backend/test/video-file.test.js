import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  detectContainer,
  getFileExtension,
  validateVideoFile,
} from '../src/media/video-file.js';

const MP4_HEADER = Buffer.concat([
  Buffer.from([0x00, 0x00, 0x00, 0x18]),
  Buffer.from('ftypisom'),
  Buffer.alloc(8),
]);

const MATROSKA_HEADER = Buffer.concat([
  Buffer.from([0x1a, 0x45, 0xdf, 0xa3]),
  Buffer.alloc(12),
]);

const AVI_HEADER = Buffer.concat([Buffer.from('RIFF'), Buffer.alloc(4), Buffer.from('AVI ')]);
const UNKNOWN_HEADER = Buffer.from('esto no es un video real');

test('obtiene extensiones en minúsculas y descarta nombres sin extensión', () => {
  assert.equal(getFileExtension('Grabacion.MP4'), 'mp4');
  assert.equal(getFileExtension('archivo.final.webm'), 'webm');
  assert.equal(getFileExtension('sin-extension'), '');
  assert.equal(getFileExtension('.mp4'), '');
  assert.equal(getFileExtension('termina.'), '');
  assert.equal(getFileExtension(null), '');
});

test('detecta los contenedores por su firma binaria', () => {
  assert.equal(detectContainer(MP4_HEADER), 'isobmff');
  assert.equal(detectContainer(MATROSKA_HEADER), 'matroska');
  assert.equal(detectContainer(AVI_HEADER), 'avi');
  assert.equal(detectContainer(UNKNOWN_HEADER), null);
  assert.equal(detectContainer(Buffer.alloc(4)), null);
});

test('acepta un video con extensión y contenido coherentes', () => {
  const { value, error } = validateVideoFile({
    originalName: 'prueba.mp4',
    sizeBytes: 1024,
    header: MP4_HEADER,
    maxBytes: 10_000,
  });

  assert.equal(error, null);
  assert.deepEqual(value, {
    extension: 'mp4',
    container: 'isobmff',
    mimeType: 'video/mp4',
  });
});

test('rechaza extensiones no permitidas y archivos vacíos', () => {
  const unsupported = validateVideoFile({
    originalName: 'documento.txt',
    sizeBytes: 10,
    header: UNKNOWN_HEADER,
    maxBytes: 10_000,
  });
  assert.equal(unsupported.value, null);
  assert.equal(unsupported.error.code, 'UNSUPPORTED_VIDEO_FORMAT');

  const empty = validateVideoFile({
    originalName: 'prueba.mp4',
    sizeBytes: 0,
    header: MP4_HEADER,
    maxBytes: 10_000,
  });
  assert.equal(empty.error.code, 'EMPTY_VIDEO');
});

test('rechaza contenido que no corresponde a la extensión', () => {
  const { value, error } = validateVideoFile({
    originalName: 'falso.mp4',
    sizeBytes: 1024,
    header: UNKNOWN_HEADER,
    maxBytes: 10_000,
  });

  assert.equal(value, null);
  assert.equal(error.code, 'INVALID_VIDEO_CONTENT');
});

test('rechaza archivos que superan el límite configurado', () => {
  const { value, error } = validateVideoFile({
    originalName: 'grande.webm',
    sizeBytes: 20_000,
    header: MATROSKA_HEADER,
    maxBytes: 10_000,
  });

  assert.equal(value, null);
  assert.equal(error.code, 'VIDEO_TOO_LARGE');
  assert.match(error.message, /0 MB/);
});
