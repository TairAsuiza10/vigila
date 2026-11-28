import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { parseRangeHeader } from '../src/controllers/recordings.controller.js';
import {
  cleanupTempUploads,
  createStorage,
  ensureStorageDirs,
  resolveWithin,
} from '../src/storage/storage.js';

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

test('cleanupTempUploads elimina solo subidas antiguas de storage/tmp', async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'vigila-temp-cleanup-'));
  const storage = createStorage({ storageRoot: root, maxUploadBytes: 1024 });
  const now = Date.now();

  try {
    await ensureStorageDirs(storage);
    const oldFile = path.join(storage.tempDir, 'upload-old.bin');
    const newFile = path.join(storage.tempDir, 'upload-new.bin');
    const otherFile = path.join(storage.tempDir, 'nota.txt');

    await fs.writeFile(oldFile, 'antiguo');
    await fs.writeFile(newFile, 'nuevo');
    await fs.writeFile(otherFile, 'otro');
    await fs.utimes(oldFile, new Date(now - 3 * 3600 * 1000), new Date(now - 3 * 3600 * 1000));

    const result = await cleanupTempUploads(storage, { olderThanMs: 3600 * 1000, now });

    assert.deepEqual(result, { removed: 1, kept: 1 });
    await assert.rejects(fs.stat(oldFile), /ENOENT/);
    await fs.stat(newFile);
    await fs.stat(otherFile);
  } finally {
    await fs.rm(root, { recursive: true, force: true });
  }
});
