import { AppError, validationError } from '../errors/app-error.js';
import {
  isUuid,
  parseCameraQuery,
  validateCameraInput,
} from '../validators/camera.validator.js';
import {
  deleteCameraById,
  findCameraById,
  insertCamera,
  listCameras,
  updateCameraById,
} from '../repositories/cameras.repository.js';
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
  return new AppError(
    400,
    'INVALID_CAMERA_ID',
    'El identificador de la cámara no es válido.',
  );
}

/**
 * @returns {AppError}
 */
function notFoundError() {
  return new AppError(404, 'CAMERA_NOT_FOUND', 'La cámara no existe.');
}

/**
 * GET /api/cameras
 *
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 */
export async function listCamerasHandler(req, res) {
  const { value, errors } = parseCameraQuery(req.query);

  if (errors.length > 0) {
    throw validationError(errors);
  }

  const { cameras, meta } = await listCameras(getPoolFrom(req), value);

  res.status(200).json({ data: cameras, meta });
}

/**
 * GET /api/cameras/:id
 *
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 */
export async function getCameraHandler(req, res) {
  if (!isUuid(req.params.id)) {
    throw invalidIdError();
  }

  const camera = await findCameraById(getPoolFrom(req), req.params.id);

  if (!camera) {
    throw notFoundError();
  }

  res.status(200).json({ data: camera });
}

/**
 * POST /api/cameras
 *
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 */
export async function createCameraHandler(req, res) {
  const { value, errors } = validateCameraInput(req.body, { defaultStatus: 'disabled' });

  if (errors.length > 0) {
    throw validationError(errors);
  }

  const camera = await insertCamera(getPoolFrom(req), value);

  await recordAudit(getPoolFrom(req), {
    user: req.auth.user,
    action: 'camera.create',
    resourceType: 'camera',
    resourceId: camera.id,
    details: `estado=${camera.status}`,
  });

  res.location(`/api/cameras/${camera.id}`);
  res.status(201).json({ data: camera });
}

/**
 * PUT /api/cameras/:id
 *
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 */
export async function updateCameraHandler(req, res) {
  if (!isUuid(req.params.id)) {
    throw invalidIdError();
  }

  const { value, errors } = validateCameraInput(req.body);

  if (errors.length > 0) {
    throw validationError(errors);
  }

  const camera = await updateCameraById(getPoolFrom(req), req.params.id, value);

  if (!camera) {
    throw notFoundError();
  }

  await recordAudit(getPoolFrom(req), {
    user: req.auth.user,
    action: 'camera.update',
    resourceType: 'camera',
    resourceId: camera.id,
    details: `estado=${camera.status}`,
  });

  res.status(200).json({ data: camera });
}

/**
 * DELETE /api/cameras/:id
 *
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 */
export async function deleteCameraHandler(req, res) {
  if (!isUuid(req.params.id)) {
    throw invalidIdError();
  }

  const deleted = await deleteCameraById(getPoolFrom(req), req.params.id);

  if (!deleted) {
    throw notFoundError();
  }

  await recordAudit(getPoolFrom(req), {
    user: req.auth.user,
    action: 'camera.delete',
    resourceType: 'camera',
    resourceId: req.params.id,
    details: null,
  });

  res.status(204).end();
}
