import { getMediaConfig } from '../config/env.js';
import { processRecording } from './recordings.processor.js';

/**
 * Cola en memoria que limita los FFmpeg simultáneos y evita procesar dos veces
 * la misma grabación en el mismo proceso.
 *
 * @param {{
 *   concurrency?: number,
 *   worker: (job: object) => Promise<void>,
 * }} options
 */
export function createRecordingQueue({ concurrency = 1, worker }) {
  const limit = Math.max(1, Math.min(4, Number(concurrency) || 1));
  const pending = [];
  const activeIds = new Set();
  let running = 0;
  let stopped = false;
  let idleResolvers = [];

  function settleIdle() {
    if (running === 0 && pending.length === 0) {
      for (const resolve of idleResolvers) {
        resolve();
      }

      idleResolvers = [];
    }
  }

  function schedule() {
    if (stopped) {
      return;
    }

    while (running < limit && pending.length > 0) {
      const job = pending.shift();
      activeIds.add(job.id);
      running += 1;

      Promise.resolve()
        .then(() => worker(job))
        .catch((error) => {
          console.error(
            `[VIGILA] Trabajo multimedia ${job.id} falló en la cola:`,
            error?.message ?? 'sin detalle',
          );
        })
        .finally(() => {
          running -= 1;
          activeIds.delete(job.id);
          schedule();
          settleIdle();
        });
    }
  }

  return {
    /**
     * @param {{ id: string }} job
     * @returns {Promise<boolean>} true si se encoló.
     */
    async enqueue(job) {
      if (stopped) {
        return false;
      }

      if (
        !job?.id ||
        activeIds.has(job.id) ||
        pending.some((queued) => queued.id === job.id)
      ) {
        return false;
      }

      pending.push(job);
      schedule();
      return true;
    },

    /** @returns {Promise<void>} */
    whenIdle() {
      if (running === 0 && pending.length === 0) {
        return Promise.resolve();
      }

      return new Promise((resolve) => {
        idleResolvers.push(resolve);
      });
    },

    /**
     * Deja de aceptar trabajos y espera a que terminen los activos.
     * Los pendientes quedan para la recuperación del siguiente arranque.
     *
     * @param {number} [timeoutMs]
     * @returns {Promise<{ active: number, discarded: number }>}
     */
    async shutdown(timeoutMs = 4000) {
      stopped = true;
      const discarded = pending.length;
      pending.length = 0;
      settleIdle();

      const drain = this.whenIdle();
      await Promise.race([
        drain,
        new Promise((resolve) => {
          const timer = setTimeout(resolve, Math.max(0, timeoutMs));
          timer.unref?.();
        }),
      ]);

      return { active: activeIds.size, discarded };
    },

    get activeCount() {
      return activeIds.size;
    },

    get pendingCount() {
      return pending.length;
    },

    get concurrency() {
      return limit;
    },
  };
}

/** @type {ReturnType<typeof createRecordingQueue> | null} */
let sharedQueue = null;

/**
 * Cola compartida por el proceso, configurada con FFMPEG_CONCURRENCY.
 *
 * @returns {ReturnType<typeof createRecordingQueue>}
 */
export function getRecordingQueue() {
  if (!sharedQueue) {
    const media = getMediaConfig();

    sharedQueue = createRecordingQueue({
      concurrency: media.ffmpegConcurrency,
      worker: (job) => processRecording(job),
    });
  }

  return sharedQueue;
}

/**
 * @param {object} job
 * @returns {Promise<boolean>}
 */
export function enqueueRecording(job) {
  return getRecordingQueue().enqueue(job);
}

/**
 * Detiene la cola compartida y espera brevemente a los trabajos activos.
 *
 * @param {number} [timeoutMs]
 */
export async function stopRecordingQueue(timeoutMs) {
  return getRecordingQueue().shutdown(timeoutMs);
}

/**
 * Reencola grabaciones que quedaron en "processing" por un cierre inesperado.
 * El umbral evita interferir con un trabajo que acaba de comenzar.
 *
 * @param {{
 *   pool: import('pg').Pool,
 *   storage: import('../storage/storage.js').StorageConfig,
 *   tools: { ffmpegPath: string, ffprobePath: string },
 *   olderThanMinutes?: number,
 *   enqueue?: (job: object) => Promise<boolean>,
 * }} options
 * @returns {Promise<number>} Número de grabaciones reencoladas.
 */
export async function recoverStaleRecordings({
  pool,
  storage,
  tools,
  olderThanMinutes,
  enqueue = enqueueRecording,
}) {
  const minutes = olderThanMinutes ?? getMediaConfig().processingStaleMinutes;
  const { rows } = await pool.query(
    `SELECT id
     FROM recordings
     WHERE status = 'processing'
       AND updated_at < now() - make_interval(mins => $1::int)
     ORDER BY created_at ASC
     LIMIT 100`,
    [minutes],
  );

  let recovered = 0;

  for (const row of rows) {
    const queued = await enqueue({ pool, storage, tools, id: row.id });

    if (queued) {
      recovered += 1;
    }
  }

  return recovered;
}
