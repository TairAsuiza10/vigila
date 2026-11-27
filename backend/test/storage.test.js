import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import { parseRangeHeader } from '../src/controllers/recordings.controller.js';
import { resolveWithin } from '../src/storage/storage.js';

test('resolveWithin acepta rutas internas y devuelve una ruta absoluta', () => {
  const base = path.resolve('storage');

  assert.equal(
    resolveWithin(base, 'recordings/video.mp4'),
    path.join(base, 'recordings', 'video.mp4'),
  );
  assert.equal(resolveWithin(base, 'thumbnails/foto.jpg'), path.join(base, 'thumbnails', 'foto.jpg'));
});

test('resolveWithin rechaza rutas absolutas, vacías y con path traversal', () => {
  const base = path.resolve('storage');

  assert.throws(() => resolveWithin(base, '../secreto.mp4'), /sale del directorio/);
  assert.throws(() => resolveWithin(base, 'recordings/../../secreto.mp4'), /sale del directorio/);
  assert.throws(() => resolveWithin(base, path.resolve('C:/Windows/system.ini')), /absoluta/);
  assert.throws(() => resolveWithin(base, ''), /vacía/);
  assert.throws(() => resolveWithin(base, '\u0000.mp4'), /caracteres nulos/);
});

test('parseRangeHeader interpreta rangos abiertos, cerrados y sufijos', () => {
  assert.deepEqual(parseRangeHeader('bytes=0-99', 1000), { start: 0, end: 99 });
  assert.deepEqual(parseRangeHeader('bytes=100-', 1000), { start: 100, end: 999 });
  assert.deepEqual(parseRangeHeader('bytes=-100', 1000), { start: 900, end: 999 });
  assert.deepEqual(parseRangeHeader('bytes=900-500', 1000), null);
  assert.deepEqual(parseRangeHeader('bytes=1000-', 1000), null);
  assert.deepEqual(parseRangeHeader('bytes=0-99,200-299', 1000), null);
  assert.deepEqual(parseRangeHeader('items=0-99', 1000), null);
  assert.deepEqual(parseRangeHeader('bytes=-', 1000), null);
  assert.deepEqual(parseRangeHeader(undefined, 1000), null);
  assert.deepEqual(parseRangeHeader('bytes=0-0', 0), null);
});
