import { AppError, validationError } from '../errors/app-error.js';
import { getBcryptRounds, hashPassword } from '../auth/passwords.js';
import { insertUser } from '../repositories/users.repository.js';
import { validateUserCreate } from '../validators/user.validator.js';

/**
 * Crea el primer administrador de forma transaccional y se niega si ya existe
 * un administrador activo. No usa credenciales predeterminadas.
 *
 * @param {import('pg').Pool} pool
 * @param {{ name: string, email: string, password: string, rounds?: number }} input
 * @returns {Promise<object>}
 */
export async function createFirstAdmin(pool, { name, email, password, rounds }) {
  const { value, errors } = validateUserCreate({
    name,
    email,
    password,
    role: 'admin',
    active: true,
  });

  if (errors.length > 0) {
    throw validationError(errors);
  }

  const client = await pool.connect();

  try {
    await client.query('BEGIN');
    // Serializa intentos concurrentes de creación del primer administrador.
    await client.query("SELECT pg_advisory_xact_lock(hashtext('vigila_first_admin'))");

    const { rows } = await client.query(
      "SELECT count(*)::int AS total FROM users WHERE role = 'admin' AND active = true",
    );

    if (rows[0].total > 0) {
      throw new AppError(
        409,
        'ADMIN_ALREADY_EXISTS',
        'Ya existe al menos un administrador activo. Crea nuevas cuentas desde la vista Usuarios.',
      );
    }

    const passwordHash = await hashPassword(value.password, {
      rounds: rounds ?? getBcryptRounds(),
    });
    const user = await insertUser(client, { ...value, passwordHash });

    await client.query('COMMIT');
    return user;
  } catch (error) {
    try {
      await client.query('ROLLBACK');
    } catch {
      // La transacción pudo revertirse por el error original.
    }

    throw error;
  } finally {
    client.release();
  }
}
