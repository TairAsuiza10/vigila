import crypto from 'node:crypto';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import { AppError, validationError } from '../errors/app-error.js';
import { findCameraById } from '../repositories/cameras.repository.js';
import {
  deleteRecordingById,
  findRecordingById,
  findRecordingInternalById,
  insertRecording,
  listRecordings,
  updateRecordingById,
} from '../repositories/recordings.repository.js';
import { processRecording } from '../services/recordings.processor.js';
import { recordAudit } from '../services/audit.service.js';
import {
  ensureStorageDirs,
  moveFile,
  removeFileQuietly,
  resolveWithin,
} from '../storage/storage.js';
import { validateVideoFile } from '../media/video-file.js';
import {
  isUuid,
  parseRecordingQuery,
  validateRecordingUpdate,
  validateRecordingUploadFields,
} from '../validators/recording.validator.js';

/**
 * @param {import('express').Request} req
 * @returns {import('pg').Pool}
 */
function getPoolFrom(req) {
  return req.app.locals.pool;
}

/**
 * @param {import('express').Request} req
 * @returns {{
 *   storage: import('../storage/storage.js').StorageConfig,
 *   tools: { ffmpegPath: string, ffprobePath: string },
 * }}
 */
function getMediaContext(req) {
  return {
    storage: req.app.locals.storage,
    tools: req.app.locals.mediaTools,
  };
}

/**
 * @returns {AppError}
 */
function invalidIdError() {
  return new AppError(
    400,
    'INVALID_RECORDING_ID',
    'El identificador de la grabación no es válido.',
  );
}

/**
 * @returns {AppError}
 */
function notFoundError() {
  return new AppError(404, 'RECORDING_NOT_FOUND', 'La grabación no existe.');
}

/**
 * Lee los primeros bytes del archivo para comprobar su firma real.
 *
 * @param {string} filePath
 * @returns {Promise<Buffer>}
 */
async function readHeader(filePath) {
  const handle = await fsp.open(filePath, 'r');

  try {
    const buffer = Buffer.alloc(16);
    const { bytesRead } = await handle.read(buffer, 0, buffer.length, 0);
    return buffer.subarray(0, bytesRead);
  } finally {
    await handle.close();
  }
}

/**
 * Elimina un archivo almacenado sin permitir rutas fuera de storage/.
 *
 * @param {import('../storage/storage.js').StorageConfig} storage
 * @param {string | null} relativePath
 * @returns {Promise<void>}
 */
async function removeStoredFile(storage, relativePath) {
  if (!relativePath) {
    return;
  }

  try {
    await removeFileQuietly(resolveWithin(storage.root, relativePath));
  } catch (error) {
    console.error(
      '[VIGILA] No se pudo eliminar un archivo de grabación:',
      error.code ?? error.message,
    );
  }
}

/**
 * Interpreta el encabezado Range de una solicitud de video.
 *
 * @param {string | undefined} header
 * @param {number} size Tamaño total del archivo en bytes.
 * @returns {{ start: number, end: number } | null} null si el rango no es válido.
 */
export function parseRangeHeader(header, size) {
  if (typeof header !== 'string' || !Number.isInteger(size) || size <= 0) {
    return null;
  }

  const match = /^bytes=(\d*)-(\d*)$/.exec(header.trim());

  if (!match) {
    return null;
  }

  const [, rawStart, rawEnd] = match;

  if (rawStart === '' && rawEnd === '') {
    return null;
  }

  let start;
  let end;

  if (rawStart === '') {
    const suffixLength = Number(rawEnd);

    if (!Number.isSafeInteger(suffixLength) || suffixLength <= 0) {
      return null;
    }

    start = Math.max(0, size - suffixLength);
    end = size - 1;
  } else {
    start = Number(rawStart);

    if (!Number.isSafeInteger(start) || start >= size) {
      return null;
    }

    end = rawEnd === '' ? size - 1 : Number(rawEnd);

    if (!Number.isSafeInteger(end) || end < start) {
      return null;
    }

    end = Math.min(end, size - 1);
  }

  return { start, end };
}

/**
 * GET /api/recordings
 *
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 */
export async function listRecordingsHandler(req, res) {
  const { value, errors } = parseRecordingQuery(req.query);

  if (errors.length > 0) {
    throw validationError(errors);
  }

  const { recordings, meta } = await listRecordings(getPoolFrom(req), value);

  res.status(200).json({ data: recordings, meta });
}

/**
 * GET /api/recordings/:id
 *
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 */
export async function getRecordingHandler(req, res) {
  if (!isUuid(req.params.id)) {
    throw invalidIdError();
  }

  const recording = await findRecordingById(getPoolFrom(req), req.params.id);

  if (!recording) {
    throw notFoundError();
  }

  res.status(200).json({ data: recording });
}

/**
 * POST /api/recordings
 * Responde 202: el archivo queda registrado y se procesa en segundo plano.
 *
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 */
export async function createRecordingHandler(req, res) {
  const pool = getPoolFrom(req);
  const { storage, tools } = getMediaContext(req);
  const file = req.file;

  if (!file) {
    throw new AppError(
      400,
      'VIDEO_REQUIRED',
      'Adjunta un archivo de video en el campo "video".',
    );
  }

  let finalPath = null;
  let inserted = false;

  try {
    const fileValidation = validateVideoFile({
      originalName: file.originalname,
      sizeBytes: file.size,
      header: await readHeader(file.path),
      maxBytes: storage.maxUploadBytes,
    });

    if (fileValidation.error) {
      const status = fileValidation.error.code === 'VIDEO_TOO_LARGE' ? 413 : 400;
      throw new AppError(status, fileValidation.error.code, fileValidation.error.message);
    }

    const fields = validateRecordingUploadFields(req.body, {
      originalName: file.originalname,
    });

    if (fields.errors.length > 0) {
      throw validationError(fields.errors);
    }

    const camera = await findCameraById(pool, fields.value.cameraId);

    if (!camera) {
      throw new AppError(
        404,
        'CAMERA_NOT_FOUND',
        'La cámara seleccionada no existe.',
      );
    }

    const internalName = `${crypto.randomUUID()}.${fileValidation.value.extension}`;
    const storagePath = `recordings/${internalName}`;

    await ensureStorageDirs(storage);
    finalPath = resolveWithin(storage.root, storagePath);
    await moveFile(file.path, finalPath);

    const recordingId = await insertRecording(pool, {
      cameraId: fields.value.cameraId,
      title: fields.value.title,
      originalName: fields.value.originalName,
      storagePath,
      format: fileValidation.value.extension,
      mimeType: fileValidation.value.mimeType,
      sizeBytes: file.size,
      recordedAt: fields.value.recordedAt,
    });

    inserted = true;

    const recording = await findRecordingById(pool, recordingId);

    // El procesamiento no bloquea la respuesta; la vista consulta el estado.
    void processRecording({ pool, storage, tools, id: recordingId }).catch((error) => {
      console.error(
        `[VIGILA] No se pudo iniciar el procesamiento de ${recordingId}:`,
        error?.message ?? 'sin detalle',
      );
    });

    await recordAudit(pool, {
      user: req.auth.user,
      action: 'recording.create',
      resourceType: 'recording',
      resourceId: recordingId,
      details: `cámara=${fields.value.cameraId}`,
    });

    res.location(`/api/recordings/${recordingId}`);
    res.status(202).json({ data: recording });
  } catch (error) {
    await removeFileQuietly(file.path);

    if (!inserted) {
      await removeFileQuietly(finalPath);
    }

    throw error;
  }
}

/**
 * PATCH /api/recordings/:id
 *
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 */
export async function updateRecordingHandler(req, res) {
  if (!isUuid(req.params.id)) {
    throw invalidIdError();
  }

  const { value, errors } = validateRecordingUpdate(req.body);

  if (errors.length > 0) {
    throw validationError(errors);
  }

  const pool = getPoolFrom(req);
  const existing = await findRecordingById(pool, req.params.id);

  if (!existing) {
    throw notFoundError();
  }

  if (value.cameraId) {
    const camera = await findCameraById(pool, value.cameraId);

    if (!camera) {
      throw new AppError(404, 'CAMERA_NOT_FOUND', 'La cámara seleccionada no existe.');
    }
  }

  const recording = await updateRecordingById(pool, req.params.id, value);

  if (!recording) {
    throw notFoundError();
  }

  await recordAudit(pool, {
    user: req.auth.user,
    action: 'recording.update',
    resourceType: 'recording',
    resourceId: recording.id,
    details: `cámara=${recording.cameraId}`,
  });

  res.status(200).json({ data: recording });
}

/**
 * DELETE /api/recordings/:id
 *
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 */
export async function deleteRecordingHandler(req, res) {
  if (!isUuid(req.params.id)) {
    throw invalidIdError();
  }

  const pool = getPoolFrom(req);
  const { storage } = getMediaContext(req);
  const deleted = await deleteRecordingById(pool, req.params.id);

  if (!deleted) {
    throw notFoundError();
  }

  // La fila se elimina primero: si falla el borrado físico, el archivo queda
  // huérfano, pero nunca una grabación apunta a un archivo inexistente.
  // También se limpian las rutas derivadas del id que el procesador pudo crear
  // mientras la eliminación se ejecutaba. El Set evita borrar dos veces la misma ruta.
  const fileCandidates = new Set(
    [
      deleted.storagePath,
      deleted.thumbnailPath,
      `recordings/${req.params.id}.mp4`,
      `thumbnails/${req.params.id}.jpg`,
    ].filter(Boolean),
  );

  await Promise.all(
    [...fileCandidates].map((relativePath) => removeStoredFile(storage, relativePath)),
  );

  await recordAudit(pool, {
    user: req.auth.user,
    action: 'recording.delete',
    resourceType: 'recording',
    resourceId: req.params.id,
    details: null,
  });

  res.status(204).end();
}

/**
 * GET /api/recordings/:id/video
 * Sirve el archivo con soporte de HTTP Range para que el reproductor pueda
 * buscar dentro del video sin descargarlo completo.
 *
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 */
export async function streamRecordingVideoHandler(req, res) {
  if (!isUuid(req.params.id)) {
    throw invalidIdError();
  }

  const recording = await findRecordingInternalById(getPoolFrom(req), req.params.id);

  if (!recording) {
    throw notFoundError();
  }

  if (recording.status !== 'ready') {
    throw new AppError(
      409,
      'RECORDING_NOT_READY',
      'La grabación todavía se está procesando o no está disponible.',
    );
  }

  const { storage } = getMediaContext(req);
  const filePath = resolveWithin(storage.root, recording.storagePath);

  let stats;

  try {
    stats = await fsp.stat(filePath);
  } catch (error) {
    if (error.code === 'ENOENT') {
      throw new AppError(
        404,
        'RECORDING_FILE_NOT_FOUND',
        'El archivo de la grabación no está disponible en el almacenamiento local.',
      );
    }

    throw error;
  }

  const size = stats.size;
  const rangeHeader = req.headers.range;
  const range = rangeHeader ? parseRangeHeader(rangeHeader, size) : null;

  if (rangeHeader && !range) {
    res
      .status(416)
      .set('Content-Range', `bytes */${size}`)
      .json({
        status: 'error',
        code: 'INVALID_RANGE',
        message: 'El rango solicitado no es válido para este archivo.',
      });
    return;
  }

  const start = range?.start ?? 0;
  const end = range?.end ?? size - 1;

  res.status(range ? 206 : 200);
  res.set({
    'Accept-Ranges': 'bytes',
    'Content-Type': recording.mimeType,
    'Content-Length': String(end - start + 1),
    'Cache-Control': 'private, max-age=0',
  });

  if (range) {
    res.set('Content-Range', `bytes ${start}-${end}/${size}`);
  }

  const stream = fs.createReadStream(filePath, { start, end });

  stream.on('error', (error) => {
    if (!res.headersSent) {
      res.status(500).json({
        status: 'error',
        code: 'INTERNAL_ERROR',
        message: 'Error interno del servidor.',
      });
      return;
    }

    res.destroy(error);
  });

  stream.pipe(res);
}

/**
 * GET /api/recordings/:id/thumbnail
 *
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 */
export async function getRecordingThumbnailHandler(req, res) {
  if (!isUuid(req.params.id)) {
    throw invalidIdError();
  }

  const recording = await findRecordingInternalById(getPoolFrom(req), req.params.id);

  if (!recording) {
    throw notFoundError();
  }

  if (!recording.thumbnailPath) {
    throw new AppError(
      404,
      'THUMBNAIL_NOT_FOUND',
      'La grabación todavía no tiene una miniatura disponible.',
    );
  }

  const { storage } = getMediaContext(req);
  const filePath = resolveWithin(storage.root, recording.thumbnailPath);

  let stats;

  try {
    stats = await fsp.stat(filePath);
  } catch {
    throw new AppError(
      404,
      'THUMBNAIL_NOT_FOUND',
      'La miniatura no está disponible en el almacenamiento local.',
    );
  }

  res.status(200);
  res.set({
    'Content-Type': 'image/jpeg',
    'Content-Length': String(stats.size),
    'Cache-Control': 'private, max-age=3600',
  });

  const stream = fs.createReadStream(filePath);

  stream.on('error', () => {
    if (!res.headersSent) {
      res.status(404).json({
        status: 'error',
        code: 'THUMBNAIL_NOT_FOUND',
        message: 'La miniatura no está disponible.',
      });
      return;
    }

    res.destroy();
  });

  stream.pipe(res);
}
