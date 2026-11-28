import { AppError, validationError } from '../errors/app-error.js';
import { hashPassword } from '../auth/passwords.js';
import { isUuid } from '../validators/camera.validator.js';
import {
  parseUserQuery,
  validatePasswordReset,
  validateUserCreate,
  validateUserUpdate,
} from '../validators/user.validator.js';
import {
  findUserById,
  insertUser,
  listUsers,
} from '../repositories/users.repository.js';
import { updateUserAccount, resetUserPassword } from '../services/users.service.js';
import { describeUserChanges, recordAudit } from '../services/audit.service.js';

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
  return new AppError(400, 'INVALID_USER_ID', 'El identificador de usuario no es válido.');
}

/**
 * @returns {AppError}
 */
function notFoundError() {
  return new AppError(404, 'USER_NOT_FOUND', 'El usuario no existe.');
}

/**
 * GET /api/users
 */
export async function listUsersHandler(req, res) {
  const { value, errors } = parseUserQuery(req.query);

  if (errors.length > 0) {
    throw validationError(errors);
  }

  const { users, meta } = await listUsers(getPoolFrom(req), value);
  res.status(200).json({ data: users, meta });
}

/**
 * GET /api/users/:id
 */
export async function getUserHandler(req, res) {
  if (!isUuid(req.params.id)) {
    throw invalidIdError();
  }

  const user = await findUserById(getPoolFrom(req), req.params.id);

  if (!user) {
    throw notFoundError();
  }

  res.status(200).json({ data: user });
}

/**
 * POST /api/users
 */
export async function createUserHandler(req, res) {
  const { value, errors } = validateUserCreate(req.body);

  if (errors.length > 0) {
    throw validationError(errors);
  }

  const pool = getPoolFrom(req);
  const passwordHash = await hashPassword(value.password, {
    rounds: req.app.locals.auth.bcryptRounds,
  });
  const user = await insertUser(pool, { ...value, passwordHash });

  await recordAudit(pool, {
    user: req.auth.user,
    action: 'user.create',
    resourceType: 'user',
    resourceId: user.id,
    details: `rol=${user.role}, activo=${user.active}`,
  });

  res.location(`/api/users/${user.id}`);
  res.status(201).json({ data: user });
}

/**
 * PATCH /api/users/:id
 */
export async function updateUserHandler(req, res) {
  if (!isUuid(req.params.id)) {
    throw invalidIdError();
  }

  const { value, errors } = validateUserUpdate(req.body);

  if (errors.length > 0) {
    throw validationError(errors);
  }

  const result = await updateUserAccount(getPoolFrom(req), req.params.id, value);

  if (!result) {
    throw notFoundError();
  }

  await recordAudit(getPoolFrom(req), {
    user: req.auth.user,
    action: 'user.update',
    resourceType: 'user',
    resourceId: result.user.id,
    details: describeUserChanges(value),
  });

  res.status(200).json({
    data: result.user,
    revokedSessions: result.revokedSessions,
  });
}

/**
 * PATCH /api/users/:id/password
 */
export async function resetUserPasswordHandler(req, res) {
  if (!isUuid(req.params.id)) {
    throw invalidIdError();
  }

  const { value, errors } = validatePasswordReset(req.body);

  if (errors.length > 0) {
    throw validationError(errors);
  }

  const pool = getPoolFrom(req);
  const passwordHash = await hashPassword(value.password, {
    rounds: req.app.locals.auth.bcryptRounds,
  });
  const result = await resetUserPassword(pool, req.params.id, passwordHash);

  if (!result) {
    throw notFoundError();
  }

  await recordAudit(pool, {
    user: req.auth.user,
    action: 'user.password_reset',
    resourceType: 'user',
    resourceId: result.user.id,
    details: `sesiones revocadas=${result.revokedSessions}`,
  });

  res.status(200).json({
    data: result.user,
    revokedSessions: result.revokedSessions,
  });
}
