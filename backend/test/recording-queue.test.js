import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  createRecordingQueue,
  recoverStaleRecordings,
} from '../src/services/recording-queue.js';

/** Espera a que se ejecuten las microtareas pendientes de la cola. */
function tick() {
  return new Promise((resolve) => setImmediate(resolve));
}

test('la cola limita la concurrencia y evita duplicados', async () => {
  const started = [];
  const releases = [];
  let active = 0;
  let maxActive = 0;

  const queue = createRecordingQueue({
    concurrency: 2,
    worker: (job) =>
      new Promise((resolve) => {
        active += 1;
        maxActive = Math.max(maxActive, active);
        started.push(job.id);
        releases.push(() => {
          active -= 1;
          resolve();
        });
      }),
  });

  assert.equal(await queue.enqueue({ id: 'a' }), true);
  assert.equal(await queue.enqueue({ id: 'b' }), true);
  assert.equal(await queue.enqueue({ id: 'c' }), true);
  assert.equal(await queue.enqueue({ id: 'a' }), false);

  await tick();
  assert.deepEqual(started, ['a', 'b']);
  assert.equal(maxActive, 2);
  assert.equal(queue.activeCount, 2);
  assert.equal(queue.pendingCount, 1);

  releases[0]();
  await tick();
  assert.deepEqual(started, ['a', 'b', 'c']);
  assert.equal(queue.pendingCount, 0);

  releases[1]();
  releases[2]();
  await queue.whenIdle();
  assert.equal(queue.activeCount, 0);
});

test('el cierre deja de aceptar trabajos y descarta los pendientes', async () => {
  let release;
  const queue = createRecordingQueue({
    concurrency: 1,
    worker: () =>
      new Promise((resolve) => {
        release = resolve;
      }),
  });

  await queue.enqueue({ id: 'activo' });
  await queue.enqueue({ id: 'pendiente' });
  await tick();

  const closing = queue.shutdown(1000);
  assert.equal(await queue.enqueue({ id: 'nuevo' }), false);
  release();

  const result = await closing;
  assert.equal(result.discarded, 1);
  assert.equal(result.active, 0);
});

test('la recuperación reencola solo grabaciones obsoletas consultadas', async () => {
  const queries = [];
  const enqueued = [];
  const pool = {
    query: async (sql, params) => {
      queries.push({ sql, params });
      return { rows: [{ id: 'uno' }, { id: 'dos' }] };
    },
  };

  const recovered = await recoverStaleRecordings({
    pool,
    storage: { root: 'tmp' },
    tools: { ffmpegPath: 'ffmpeg', ffprobePath: 'ffprobe' },
    olderThanMinutes: 5,
    enqueue: async (job) => {
      enqueued.push(job.id);
      return true;
    },
  });

  assert.equal(recovered, 2);
  assert.deepEqual(enqueued, ['uno', 'dos']);
  assert.deepEqual(queries[0].params, [5]);
  assert.match(queries[0].sql, /status = 'processing'/);
});
