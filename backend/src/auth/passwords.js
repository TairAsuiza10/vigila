import bcrypt from 'bcryptjs';

const DEFAULT_ROUNDS = 12;
const MIN_ROUNDS = 10;
const MAX_ROUNDS = 14;

/**
 * Coste de bcrypt configurable. Se mantiene en un rango seguro.
 *
 * @param {NodeJS.ProcessEnv} [env]
 * @returns {number}
 */
export function getBcryptRounds(env = process.env) {
  const parsed = Number(env.BCRYPT_ROUNDS);

  if (!Number.isInteger(parsed) || parsed < MIN_ROUNDS || parsed > MAX_ROUNDS) {
    return DEFAULT_ROUNDS;
  }

  return parsed;
}

/**
 * Genera un hash bcrypt. Nunca se registra la contraseña original.
 *
 * @param {string} password
 * @param {{ rounds?: number }} [options]
 * @returns {Promise<string>}
 */
export async function hashPassword(password, { rounds } = {}) {
  return bcrypt.hash(password, rounds ?? getBcryptRounds());
}

/**
 * Compara una contraseña con su hash. Devuelve false ante datos inválidos.
 *
 * @param {string} password
 * @param {string} passwordHash
 * @returns {Promise<boolean>}
 */
export async function verifyPassword(password, passwordHash) {
  if (typeof password !== 'string' || typeof passwordHash !== 'string' || passwordHash === '') {
    return false;
  }

  try {
    return await bcrypt.compare(password, passwordHash);
  } catch {
    return false;
  }
}
