import { AppError } from '../errors/app-error.js';
import {
  findUserById,
  lockActiveAdmins,
  updateUserById,
  updateUserPassword,
} from '../repositories/users.repository.js';
import { revokeSessionsForUser } from '../repositories/sessions.repository.js';

const LAST_ADMIN_MESSAGE =
  'No se puede desactivar ni degradar al último administrador activo del sistema.';

/**
 * Actualiza una cuenta dentro de una transacción y protege al último admin.
 * Al desactivar una cuenta se revocan todas sus sesiones.
 *
 * @param {import('pg').Pool} pool
 * @param {string} id
 * @param {object} changes
 * @returns {Promise<object | null>}
 */
export async function updateUserAccount(pool, id, changes) {
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const { rows } = await client.query(
      'SELECT id, role, active FROM users WHERE id = $1 FOR UPDATE',
      [id],
    );

    const target = rows[0];

    if (!target) {
      await client.query('ROLLBACK');
      return null;
    }

    const removesActiveAdmin =
      target.role === 'admin' &&
      target.active === true &&
      ((changes.role !== undefined && changes.role !== 'admin') || changes.active === false);

    if (removesActiveAdmin) {
      const activeAdmins = await lockActiveAdmins(client);

      if (activeAdmins.length <= 1) {
        throw new AppError(409, 'LAST_ADMIN', LAST_ADMIN_MESSAGE);
      }
    }

    await updateUserById(client, id, changes);

    let revokedSessions = 0;

    if (changes.active === false) {
      revokedSessions = await revokeSessionsForUser(client, id);
    }

    await client.query('COMMIT');

    const user = await findUserById(pool, id);
    return user ? { user, revokedSessions } : null;
  } catch (error) {
    try {
      await client.query('ROLLBACK');
    } catch {
      // La transacción ya pudo haberse revertido por el error original.
    }

    throw error;
  } finally {
    client.release();
  }
}

/**
 * Restablece administrativamente una contraseña y revoca todas las sesiones.
 *
 * @param {import('pg').Pool} pool
 * @param {string} id
 * @param {string} passwordHash
 * @returns {Promise<{ user: object, revokedSessions: number } | null>}
 */
export async function resetUserPassword(pool, id, passwordHash) {
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const { rows } = await client.query('SELECT id FROM users WHERE id = $1 FOR UPDATE', [id]);

    if (!rows[0]) {
      await client.query('ROLLBACK');
      return null;
    }

    await updateUserPassword(client, id, passwordHash);
    const revokedSessions = await revokeSessionsForUser(client, id);
    await client.query('COMMIT');

    const user = await findUserById(pool, id);
    return user ? { user, revokedSessions } : null;
  } catch (error) {
    try {
      await client.query('ROLLBACK');
    } catch {
      // La transacción ya pudo haberse revertido por el error original.
    }

    throw error;
  } finally {
    client.release();
  }
}
