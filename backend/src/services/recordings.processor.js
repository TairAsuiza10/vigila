import fs from 'node:fs/promises';
import {
  createThumbnail,
  probeVideo,
  transcodeToMp4,
} from '../media/media-tools.js';
import {
  BROWSER_VIDEO_CODECS,
  BROWSER_VIDEO_FORMATS,
} from '../media/video-file.js';
import {
  findRecordingInternalById,
  updateRecordingProcessing,
} from '../repositories/recordings.repository.js';
import { removeFileQuietly, resolveWithin } from '../storage/storage.js';

/**
 * Traduce un fallo interno a un mensaje breve y seguro para la interfaz.
 * Nunca se guardan rutas, stderr ni detalles del sistema.
 *
 * @param {any} error
 * @returns {string}
 */
function describeProcessingError(error) {
  switch (error?.code) {
    case 'TOOL_NOT_FOUND':
      return 'No se encontró FFmpeg o FFprobe en el sistema. Revisa la configuración.';
    case 'PROCESS_TIMEOUT':
      return 'El procesamiento del video excedió el tiempo máximo permitido.';
    case 'NO_VIDEO_STREAM':
      return 'El archivo no contiene una pista de video válida.';
    case 'INVALID_PROBE_OUTPUT':
      return 'No se pudieron leer los metadatos del video.';
    default:
      return 'No se pudo procesar el video. Elimínalo e inténtalo de nuevo.';
  }
}

/**
 * Procesa una grabación en segundo plano: valida el contenido con FFprobe,
 * convierte formatos no compatibles con el navegador, genera la miniatura y
 * actualiza la fila al estado final.
 *
 * @param {{
 *   pool: import('pg').Pool,
 *   storage: import('../storage/storage.js').StorageConfig,
 *   tools: { ffmpegPath: string, ffprobePath: string },
 *   id: string,
 * }} options
 * @returns {Promise<void>}
 */
export async function processRecording({ pool, storage, tools, id }) {
  const recording = await findRecordingInternalById(pool, id);

  if (!recording || recording.status !== 'processing') {
    return;
  }

  const originalPath = resolveWithin(storage.root, recording.storagePath);
  let currentPath = originalPath;
  let generatedPath = null;
  const thumbnailPath = `thumbnails/${id}.jpg`;
  const thumbnailAbsolute = resolveWithin(storage.root, thumbnailPath);

  try {
    const probe = await probeVideo(currentPath, tools.ffprobePath);

    let format = recording.format;
    let mimeType = recording.mimeType;
    let storagePath = recording.storagePath;
    let sizeBytes = recording.sizeBytes;

    const needsConversion =
      !BROWSER_VIDEO_FORMATS.includes(format) ||
      (probe.codec !== null && !BROWSER_VIDEO_CODECS.includes(probe.codec));

    if (needsConversion) {
      const convertedRelativePath = `recordings/${id}.mp4`;
      const convertedPath = resolveWithin(storage.root, convertedRelativePath);

      // El original se conserva hasta que la fila apunte al archivo convertido.
      generatedPath = convertedPath;
      await transcodeToMp4(currentPath, convertedPath, tools.ffmpegPath);

      const stats = await fs.stat(convertedPath);

      currentPath = convertedPath;
      storagePath = convertedRelativePath;
      format = 'mp4';
      mimeType = 'video/mp4';
      sizeBytes = stats.size;
    }

    const thumbnailSecond =
      probe.durationSeconds !== null && probe.durationSeconds > 0
        ? Math.min(1, probe.durationSeconds / 2)
        : 0;

    await createThumbnail(currentPath, thumbnailAbsolute, tools.ffmpegPath, thumbnailSecond);

    // Si la grabación se eliminó mientras se procesaba, no dejar archivos huérfanos.
    const stillExists = await findRecordingInternalById(pool, id);

    if (!stillExists) {
      await removeFileQuietly(generatedPath);
      await removeFileQuietly(thumbnailAbsolute);
      return;
    }

    await updateRecordingProcessing(pool, id, {
      status: 'ready',
      errorMessage: null,
      durationSeconds: probe.durationSeconds,
      width: probe.width,
      height: probe.height,
      storagePath,
      thumbnailPath,
      format,
      mimeType,
      sizeBytes,
    });

    generatedPath = null;
  } catch (error) {
    console.error(
      `[VIGILA] Procesamiento fallido para la grabación ${id}:`,
      error?.code ?? error?.message ?? 'sin detalle',
    );

    await removeFileQuietly(generatedPath);
    await removeFileQuietly(thumbnailAbsolute);

    await updateRecordingProcessing(pool, id, {
      status: 'failed',
      errorMessage: describeProcessingError(error),
    });

    return;
  }

  // La fila ya es válida: el archivo original solo se elimina tras una conversión.
  if (currentPath !== originalPath) {
    try {
      await removeFileQuietly(originalPath);
    } catch (error) {
      console.error(
        `[VIGILA] No se pudo eliminar el archivo original de ${id}:`,
        error?.code ?? error?.message ?? 'sin detalle',
      );
    }
  }
}
