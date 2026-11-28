import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { once } from 'node:events';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import process from 'node:process';
import { after, before, beforeEach, test } from 'node:test';
import { createApp } from '../src/app.js';
import { loadEnvFile } from '../src/config/env.js';
import { runMigrations } from '../src/db/migrate.js';
import { createPool } from '../src/db/pool.js';
import { checkTool, runCommand } from '../src/media/media-tools.js';
import { createStorage, ensureStorageDirs } from '../src/storage/storage.js';
import { recoverStaleRecordings } from '../src/services/recording-queue.js';
import { ApiClient, seedUser } from '../test-support/auth-client.js';

loadEnvFile();

const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL?.trim();
const MIGRATIONS_DIRECTORY = path.resolve(process.cwd(), '../database/migrations');
const FFMPEG_PATH = process.env.FFMPEG_PATH?.trim() || 'ffmpeg';
const FFPROBE_PATH = process.env.FFPROBE_PATH?.trim() || 'ffprobe';

/**
 * Las pruebas de integración solo se ejecutan contra la base aislada
 * "vigila_test". Cualquier otro nombre se omite para no tocar datos de desarrollo.
 *
 * @param {string | undefined} url
 * @returns {boolean}
 */
function isIsolatedTestDatabase(url) {
  if (!url) {
    return false;
  }

  try {
    const { pathname } = new URL(url);
    return decodeURIComponent(pathname.replace(/^\/+/, '')) === 'vigila_test';
  } catch {
    return false;
  }
}

const canRun = isIsolatedTestDatabase(TEST_DATABASE_URL);
const ffmpeg = canRun ? await checkTool(FFMPEG_PATH) : { available: false };
const ffprobe = canRun ? await checkTool(FFPROBE_PATH) : { available: false };
const canRunMedia = canRun && ffmpeg.available && ffprobe.available;

const skip = !canRun
  ? 'Define TEST_DATABASE_URL (base de datos aislada) para ejecutar las pruebas de integración.'
  : !canRunMedia
    ? 'FFmpeg y FFprobe deben estar disponibles para las pruebas de grabaciones.'
    : false;

if (process.env.CI === 'true' && !canRun) {
  throw new Error('En CI, TEST_DATABASE_URL debe apuntar exclusivamente a la base vigila_test.');
}

if (process.env.CI === 'true' && !canRunMedia) {
  throw new Error('En CI, FFmpeg y FFprobe deben estar instalados para las pruebas de grabaciones.');
}

let pool;
let server;
let baseUrl;
let tempRoot;
let storage;
let sampleVideo;
let sampleMatroska;
let client;

before(async () => {
  if (!canRunMedia) {
    return;
  }

  tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), 'vigila-recordings-test-'));
  storage = createStorage({ storageRoot: tempRoot, maxUploadBytes: 5 * 1024 * 1024 });

  const samplePath = path.join(tempRoot, 'muestra.mp4');
  const matroskaPath = path.join(tempRoot, 'muestra.mkv');

  await runCommand(
    FFMPEG_PATH,
    [
      '-hide_banner',
      '-loglevel',
      'error',
      '-y',
      '-f',
      'lavfi',
      '-i',
      'testsrc2=size=160x90:rate=10:duration=1',
      '-pix_fmt',
      'yuv420p',
      '-c:v',
      'libx264',
      '-movflags',
      '+faststart',
      samplePath,
    ],
    { timeoutMs: 30_000 },
  );

  await runCommand(
    FFMPEG_PATH,
    [
      '-hide_banner',
      '-loglevel',
      'error',
      '-y',
      '-f',
      'lavfi',
      '-i',
      'testsrc2=size=160x90:rate=10:duration=1',
      '-pix_fmt',
      'yuv420p',
      '-c:v',
      'libx264',
      matroskaPath,
    ],
    { timeoutMs: 30_000 },
  );

  sampleVideo = await fs.readFile(samplePath);
  sampleMatroska = await fs.readFile(matroskaPath);

  pool = createPool({ connectionString: TEST_DATABASE_URL, configured: true });
  await runMigrations(pool, { directory: MIGRATIONS_DIRECTORY, log: () => {} });

  server = createApp({
    pool,
    storage,
    mediaTools: { ffmpegPath: FFMPEG_PATH, ffprobePath: FFPROBE_PATH },
  }).listen(0, '127.0.0.1');

  await once(server, 'listening');
  baseUrl = `http://127.0.0.1:${server.address().port}`;

  await seedUser(pool, {
    email: 'admin-recordings@vigila.test',
    name: 'Admin grabaciones',
    password: 'ClaveSegura123',
    role: 'admin',
  });

  client = new ApiClient(baseUrl);
  const login = await client.login('admin-recordings@vigila.test', 'ClaveSegura123');
  assert.equal(login.status, 200);
});

beforeEach(async () => {
  if (pool) {
    await pool.query('TRUNCATE TABLE events, recordings, cameras');
  }
});

after(async () => {
  if (server) {
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }

  if (pool) {
    await pool.end();
  }

  if (tempRoot) {
    await fs.rm(tempRoot, { recursive: true, force: true });
  }
});

/**
 * @param {string} route
 * @param {RequestInit} [options]
 */
async function request(route, options) {
  return client.request(route, {
    ...options,
    headers: {
      ...(options?.body && typeof options.body === 'string'
        ? { 'Content-Type': 'application/json' }
        : {}),
      ...options?.headers,
    },
  });
}

/**
 * @param {string} [name]
 * @returns {Promise<object>}
 */
async function createCamera(name = 'Entrada principal') {
  const response = await request('/api/cameras', {
    method: 'POST',
    body: JSON.stringify({ name, location: 'Puerta 1', status: 'enabled' }),
  });

  assert.equal(response.status, 201);
  return (await response.json()).data;
}

/**
 * @param {{
 *   cameraId: string,
 *   bytes?: Buffer,
 *   fileName?: string,
 *   title?: string,
 *   recordedAt?: string,
 * }} options
 */
async function uploadRecording({
  cameraId,
  bytes = sampleVideo,
  fileName = 'prueba.mp4',
  title,
  recordedAt = '2026-11-20T10:00:00.000Z',
}) {
  const form = new FormData();
  form.append('cameraId', cameraId);
  form.append('recordedAt', recordedAt);

  if (title !== undefined) {
    form.append('title', title);
  }

  form.append('video', new Blob([bytes], { type: 'video/mp4' }), fileName);

  return request('/api/recordings', { method: 'POST', body: form });
}

/**
 * @param {string} id
 * @param {number} [timeoutMs]
 */
async function waitForProcessing(id, timeoutMs = 30_000) {
  const startedAt = Date.now();

  while (Date.now() - startedAt < timeoutMs) {
    const response = await request(`/api/recordings/${id}`);
    assert.equal(response.status, 200);

    const { data } = await response.json();

    if (data.status !== 'processing') {
      return data;
    }

    await new Promise((resolve) => setTimeout(resolve, 200));
  }

  throw new Error('La grabación no terminó de procesarse dentro del tiempo esperado.');
}

/**
 * @returns {Promise<object>}
 */
async function createReadyRecording() {
  const camera = await createCamera();
  const response = await uploadRecording({ cameraId: camera.id, title: 'Grabación de prueba' });

  assert.equal(response.status, 202);
  const { data } = await response.json();

  const ready = await waitForProcessing(data.id);
  assert.equal(ready.status, 'ready');

  return { camera, recording: ready };
}

test('POST /api/recordings registra, procesa y devuelve metadatos reales', { skip }, async () => {
  const camera = await createCamera();
  const response = await uploadRecording({ cameraId: camera.id, title: '  Patio  ' });

  assert.equal(response.status, 202);
  assert.match(response.headers.get('location') ?? '', /^\/api\/recordings\/[0-9a-f-]{36}$/);

  const { data } = await response.json();

  assert.equal(data.title, 'Patio');
  assert.equal(data.originalName, 'prueba.mp4');
  assert.equal(data.status, 'processing');
  assert.equal(data.recordedAt, '2026-11-20T10:00:00.000Z');

  const ready = await waitForProcessing(data.id);

  assert.equal(ready.status, 'ready');
  assert.equal(ready.format, 'mp4');
  assert.equal(ready.mimeType, 'video/mp4');
  assert.equal(ready.width, 160);
  assert.equal(ready.height, 90);
  assert.ok(ready.durationSeconds >= 0.9);
  assert.ok(ready.sizeBytes > 0);
  assert.equal(ready.thumbnailUrl, `/api/recordings/${data.id}/thumbnail`);
  assert.equal(ready.videoUrl, `/api/recordings/${data.id}/video`);
  assert.equal(JSON.stringify(ready).includes('storagePath'), false);
});

test('POST /api/recordings convierte formatos no compatibles y elimina el original', { skip }, async () => {
  const camera = await createCamera();
  const response = await uploadRecording({
    cameraId: camera.id,
    bytes: sampleMatroska,
    fileName: 'muestra.mkv',
    title: 'Conversión MKV',
  });

  assert.equal(response.status, 202);
  const { data } = await response.json();
  const ready = await waitForProcessing(data.id);

  assert.equal(ready.status, 'ready');
  assert.equal(ready.format, 'mp4');
  assert.equal(ready.mimeType, 'video/mp4');

  const files = await fs.readdir(storage.recordingsDir);
  assert.ok(files.includes(`${data.id}.mp4`));
  assert.equal(files.some((name) => name.endsWith('.mkv')), false);

  const video = await request(ready.videoUrl, { headers: { Range: 'bytes=0-49' } });
  assert.equal(video.status, 206);
  assert.equal(video.headers.get('content-type'), 'video/mp4');
  await video.arrayBuffer();
});

test('GET /api/recordings busca y filtra por cámara, fecha y estado', { skip }, async () => {
  const first = await createReadyRecording();
  const secondCamera = await createCamera('Almacén');

  const secondUpload = await uploadRecording({
    cameraId: secondCamera.id,
    title: 'Otra grabación',
    recordedAt: '2026-10-01T08:00:00.000Z',
  });
  await waitForProcessing((await secondUpload.json()).data.id);

  const list = await request('/api/recordings?limit=10');
  const body = await list.json();

  assert.equal(list.status, 200);
  assert.equal(body.data.length, 2);
  assert.equal(body.meta.total, 2);
  assert.equal(body.meta.ready >= 1, true);
  assert.ok(body.meta.totalSizeBytes > 0);

  const byCamera = await request(`/api/recordings?cameraId=${first.camera.id}`);
  const byCameraBody = await byCamera.json();
  assert.equal(byCameraBody.data.length, 1);
  assert.equal(byCameraBody.data[0].cameraId, first.camera.id);

  const bySearch = await request('/api/recordings?search=otra');
  assert.equal((await bySearch.json()).data.length, 1);

  const byDate = await request('/api/recordings?from=2026-11-01&to=2026-11-30');
  assert.equal((await byDate.json()).data.length, 1);

  const byStatus = await request('/api/recordings?status=ready');
  assert.ok((await byStatus.json()).data.length >= 1);
});

test('GET /api/recordings/:id/video sirve el archivo y respeta HTTP Range', { skip }, async () => {
  const { recording } = await createReadyRecording();

  const full = await request(recording.videoUrl);
  assert.equal(full.status, 200);
  assert.equal(full.headers.get('accept-ranges'), 'bytes');
  assert.equal(Number(full.headers.get('content-length')) > 0, true);
  assert.equal(full.headers.get('content-type'), 'video/mp4');
  await full.arrayBuffer();

  const partial = await request(recording.videoUrl, {
    headers: { Range: 'bytes=0-99' },
  });
  assert.equal(partial.status, 206);
  assert.equal(partial.headers.get('content-range'), `bytes 0-99/${Number(full.headers.get('content-length'))}`);
  assert.equal(partial.headers.get('content-length'), '100');

  const bytes = new Uint8Array(await partial.arrayBuffer());
  assert.equal(bytes.length, 100);

  const invalid = await request(recording.videoUrl, {
    headers: { Range: 'bytes=999999-' },
  });
  assert.equal(invalid.status, 416);
  assert.match(invalid.headers.get('content-range') ?? '', /^bytes \*\/\d+$/);
});

test('GET /api/recordings/:id/video y la miniatura exigen autenticación', { skip }, async () => {
  const { recording } = await createReadyRecording();

  const video = await fetch(`${baseUrl}${recording.videoUrl}`);
  assert.equal(video.status, 401);

  const thumbnail = await fetch(`${baseUrl}${recording.thumbnailUrl}`);
  assert.equal(thumbnail.status, 401);

  const authenticated = await request(recording.videoUrl, {
    headers: { Range: 'bytes=0-9' },
  });
  assert.equal(authenticated.status, 206);
  await authenticated.arrayBuffer();
});

test('GET /api/recordings/:id/thumbnail sirve la miniatura generada', { skip }, async () => {
  const { recording } = await createReadyRecording();

  const response = await request(recording.thumbnailUrl);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('content-type'), 'image/jpeg');
  assert.ok(Number(response.headers.get('content-length')) > 0);
  await response.arrayBuffer();
});

test('PATCH /api/recordings/:id edita título, cámara y fecha', { skip }, async () => {
  const { recording } = await createReadyRecording();
  const otherCamera = await createCamera('Patio');

  const response = await request(`/api/recordings/${recording.id}`, {
    method: 'PATCH',
    body: JSON.stringify({
      title: 'Título actualizado',
      cameraId: otherCamera.id,
      recordedAt: '2026-11-22T15:30:00.000Z',
    }),
  });

  assert.equal(response.status, 200);
  const { data } = await response.json();

  assert.equal(data.title, 'Título actualizado');
  assert.equal(data.cameraId, otherCamera.id);
  assert.equal(data.cameraName, 'Patio');
  assert.equal(data.recordedAt, '2026-11-22T15:30:00.000Z');

  const invalid = await request(`/api/recordings/${recording.id}`, {
    method: 'PATCH',
    body: JSON.stringify({ title: '' }),
  });
  assert.equal(invalid.status, 400);
  assert.equal((await invalid.json()).code, 'VALIDATION_ERROR');
});

test('DELETE /api/recordings/:id elimina la fila y los archivos asociados', { skip }, async () => {
  const { recording } = await createReadyRecording();

  const filesBefore = (await fs.readdir(storage.recordingsDir)).length;
  const thumbsBefore = (await fs.readdir(storage.thumbnailsDir)).length;

  const deleted = await request(`/api/recordings/${recording.id}`, { method: 'DELETE' });
  assert.equal(deleted.status, 204);

  const missing = await request(`/api/recordings/${recording.id}`);
  assert.equal(missing.status, 404);

  assert.equal((await fs.readdir(storage.recordingsDir)).length, filesBefore - 1);
  assert.equal((await fs.readdir(storage.thumbnailsDir)).length, thumbsBefore - 1);
});

test('una cámara con grabaciones no puede eliminarse hasta gestionarlas', { skip }, async () => {
  const { camera, recording } = await createReadyRecording();

  const blocked = await request(`/api/cameras/${camera.id}`, { method: 'DELETE' });
  assert.equal(blocked.status, 409);
  assert.equal((await blocked.json()).code, 'CAMERA_HAS_RECORDINGS');

  await request(`/api/recordings/${recording.id}`, { method: 'DELETE' });

  const deleted = await request(`/api/cameras/${camera.id}`, { method: 'DELETE' });
  assert.equal(deleted.status, 204);
});

test('rechaza archivos sin video, con formato no permitido o contenido falso', { skip }, async () => {
  const camera = await createCamera();

  const missing = await request('/api/recordings', { method: 'POST', body: new FormData() });
  assert.equal(missing.status, 400);
  assert.equal((await missing.json()).code, 'VIDEO_REQUIRED');

  const unsupportedForm = new FormData();
  unsupportedForm.append('cameraId', camera.id);
  unsupportedForm.append('video', new Blob([Buffer.from('texto')], { type: 'text/plain' }), 'nota.txt');

  const unsupported = await request('/api/recordings', {
    method: 'POST',
    body: unsupportedForm,
  });
  assert.equal(unsupported.status, 400);
  assert.equal((await unsupported.json()).code, 'UNSUPPORTED_VIDEO_FORMAT');

  const fakeForm = new FormData();
  fakeForm.append('cameraId', camera.id);
  fakeForm.append('video', new Blob([Buffer.from('contenido falso')], { type: 'video/mp4' }), 'falso.mp4');

  const fake = await request('/api/recordings', { method: 'POST', body: fakeForm });
  assert.equal(fake.status, 400);
  assert.equal((await fake.json()).code, 'INVALID_VIDEO_CONTENT');

  const largeForm = new FormData();
  largeForm.append('cameraId', camera.id);
  largeForm.append(
    'video',
    new Blob([Buffer.alloc(5 * 1024 * 1024 + 1)], { type: 'video/mp4' }),
    'grande.mp4',
  );

  const large = await request('/api/recordings', { method: 'POST', body: largeForm });
  assert.equal(large.status, 413);
  assert.equal((await large.json()).code, 'VIDEO_TOO_LARGE');

  assert.deepEqual(await fs.readdir(storage.tempDir), []);
});

test('GET /api/health/media informa FFmpeg, FFprobe y el almacenamiento real', { skip }, async () => {
  const response = await request('/api/health/media');

  assert.equal(response.status, 200);

  const body = await response.json();

  assert.equal(body.status, 'ok');
  assert.equal(body.media.ffmpeg.available, true);
  assert.equal(body.media.ffprobe.available, true);
  assert.equal(typeof body.media.ffmpeg.version, 'string');
  assert.equal(body.storage.writable, true);
  assert.equal(typeof body.storage.recordingsCount, 'number');
  assert.equal(JSON.stringify(body).includes(tempRoot), false);
});

test('GET /api/recordings/:id diferencia identificador inválido y grabación inexistente', { skip }, async () => {
  const invalid = await request('/api/recordings/no-es-uuid');
  assert.equal(invalid.status, 400);
  assert.equal((await invalid.json()).code, 'INVALID_RECORDING_ID');

  const missing = await request('/api/recordings/3f2504e0-4f89-41d3-9a0c-0305e82c3301');
  assert.equal(missing.status, 404);
  assert.equal((await missing.json()).code, 'RECORDING_NOT_FOUND');
});

/**
 * @param {string} cameraId
 * @param {number} ageMinutes
 * @returns {Promise<string>}
 */
async function insertProcessingRecording(cameraId, ageMinutes) {
  await ensureStorageDirs(storage);
  const name = `recuperacion-${crypto.randomUUID()}.mp4`;
  await fs.writeFile(path.join(storage.recordingsDir, name), sampleVideo);

  const { rows } = await pool.query(
    `INSERT INTO recordings
       (camera_id, title, original_name, storage_path, format, mime_type,
        size_bytes, status, recorded_at, updated_at)
     VALUES ($1, 'Recuperación', 'recuperacion.mp4', $2, 'mp4', 'video/mp4',
             $3, 'processing', now(), now() - make_interval(mins => $4))
     RETURNING id`,
    [cameraId, `recordings/${name}`, sampleVideo.length, ageMinutes],
  );

  return rows[0].id;
}

test('recupera una grabación interrumpida que quedó en processing', { skip }, async () => {
  const camera = await createCamera();
  const id = await insertProcessingRecording(camera.id, 60);

  const recovered = await recoverStaleRecordings({
    pool,
    storage,
    tools: { ffmpegPath: FFMPEG_PATH, ffprobePath: FFPROBE_PATH },
    olderThanMinutes: 1,
  });

  assert.ok(recovered >= 1);
  const ready = await waitForProcessing(id);
  assert.equal(ready.status, 'ready');
  assert.equal(ready.thumbnailUrl, `/api/recordings/${id}/thumbnail`);
});

test('la recuperación no interfiere con un procesamiento reciente', { skip }, async () => {
  const camera = await createCamera();
  const id = await insertProcessingRecording(camera.id, 0);

  const recovered = await recoverStaleRecordings({
    pool,
    storage,
    tools: { ffmpegPath: FFMPEG_PATH, ffprobePath: FFPROBE_PATH },
    olderThanMinutes: 1,
  });

  assert.equal(recovered, 0);
  const { rows } = await pool.query('SELECT status FROM recordings WHERE id = $1', [id]);
  assert.equal(rows[0].status, 'processing');
});
