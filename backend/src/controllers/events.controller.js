import { AppError, validationError } from '../errors/app-error.js';
import { isUuid } from '../validators/camera.validator.js';
import { parseEventQuery, validateEventCreate, validateEventUpdate } from '../validators/event.validator.js';
import { findCameraById } from '../repositories/cameras.repository.js';
import { findRecordingById } from '../repositories/recordings.repository.js';
import {
  deleteEventById,
  findEventById,
  insertEvent,
  listEvents,
  updateEventById,
} from '../repositories/events.repository.js';
import { recordAudit } from '../services/audit.service.js';

/**
 * @param {import('express').Request} req
 * @returns {import('pg').Pool}
 */
function getPoolFrom(req) {
  return req.app.locals.pool;
}

/**
 * @returns {AppError}
 */
function invalidIdError() {
  return new AppError(400, 'INVALID_EVENT_ID', 'El identificador del evento no es válido.');
}

/**
 * @returns {AppError}
 */
function notFoundError() {
  return new AppError(404, 'EVENT_NOT_FOUND', 'El evento no existe.');
}

/**
 * Comprueba que la cámara y la grabación existen y pertenecen a la misma cámara.
 *
 * @param {import('pg').Pool} pool
 * @param {{ cameraId: string, recordingId: string | null }} associations
 */
async function assertAssociations(pool, { cameraId, recordingId }) {
  const camera = await findCameraById(pool, cameraId);

  if (!camera) {
    throw new AppError(404, 'CAMERA_NOT_FOUND', 'La cámara seleccionada no existe.');
  }

  if (recordingId) {
    const recording = await findRecordingById(pool, recordingId);

    if (!recording) {
      throw new AppError(404, 'RECORDING_NOT_FOUND', 'La grabación seleccionada no existe.');
    }

    if (recording.cameraId !== cameraId) {
      throw new AppError(
        400,
        'RECORDING_CAMERA_MISMATCH',
        'La grabación seleccionada pertenece a otra cámara.',
      );
    }
  }
}

/**
 * GET /api/events
 */
export async function listEventsHandler(req, res) {
  const { value, errors } = parseEventQuery(req.query);

  if (errors.length > 0) {
    throw validationError(errors);
  }

  const { events, meta } = await listEvents(getPoolFrom(req), value);
  res.status(200).json({ data: events, meta });
}

/**
 * GET /api/events/:id
 */
export async function getEventHandler(req, res) {
  if (!isUuid(req.params.id)) {
    throw invalidIdError();
  }

  const event = await findEventById(getPoolFrom(req), req.params.id);

  if (!event) {
    throw notFoundError();
  }

  res.status(200).json({ data: event });
}

/**
 * POST /api/events
 */
export async function createEventHandler(req, res) {
  const { value, errors } = validateEventCreate(req.body);

  if (errors.length > 0) {
    throw validationError(errors);
  }

  const pool = getPoolFrom(req);
  await assertAssociations(pool, value);

  const eventId = await insertEvent(pool, {
    ...value,
    createdBy: req.auth.user.id,
  });

  const event = await findEventById(pool, eventId);

  await recordAudit(pool, {
    user: req.auth.user,
    action: 'event.create',
    resourceType: 'event',
    resourceId: eventId,
    details: `${event.type}/${event.severity}/${event.status}`,
  });

  res.location(`/api/events/${eventId}`);
  res.status(201).json({ data: event });
}

/**
 * PATCH /api/events/:id
 */
export async function updateEventHandler(req, res) {
  if (!isUuid(req.params.id)) {
    throw invalidIdError();
  }

  const { value, errors } = validateEventUpdate(req.body);

  if (errors.length > 0) {
    throw validationError(errors);
  }

  const pool = getPoolFrom(req);
  const existing = await findEventById(pool, req.params.id);

  if (!existing) {
    throw notFoundError();
  }

  const cameraId = value.cameraId ?? existing.cameraId;
  const recordingId =
    value.recordingId !== undefined ? value.recordingId : existing.recordingId;

  await assertAssociations(pool, { cameraId, recordingId });

  const event = await updateEventById(pool, req.params.id, {
    ...value,
    updatedBy: req.auth.user.id,
  });

  await recordAudit(pool, {
    user: req.auth.user,
    action: 'event.update',
    resourceType: 'event',
    resourceId: req.params.id,
    details: `estado=${event.status}, severidad=${event.severity}`,
  });

  res.status(200).json({ data: event });
}

/**
 * DELETE /api/events/:id
 */
export async function deleteEventHandler(req, res) {
  if (!isUuid(req.params.id)) {
    throw invalidIdError();
  }

  const pool = getPoolFrom(req);
  const deleted = await deleteEventById(pool, req.params.id);

  if (!deleted) {
    throw notFoundError();
  }

  await recordAudit(pool, {
    user: req.auth.user,
    action: 'event.delete',
    resourceType: 'event',
    resourceId: deleted.id,
    details: `título=${deleted.title}`,
  });

  res.status(204).end();
}
