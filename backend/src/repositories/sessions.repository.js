/**
 * Sesiones persistentes. Solo se almacenan hashes SHA-256 de los tokens.
 */

/**
 * @param {import('pg').Pool} pool
 * @param {{
 *   userId: string,
 *   tokenHash: string,
 *   csrfHash: string,
 *   expiresAt: Date,
 *   userAgent: string | null,
 * }} session
 * @returns {Promise<string>}
 */
export async function createSession(pool, session) {
  const { rows } = await pool.query(
    `INSERT INTO sessions (user_id, token_hash, csrf_hash, expires_at, user_agent)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING id`,
    [session.userId, session.tokenHash, session.csrfHash, session.expiresAt, session.userAgent],
  );

  return rows[0].id;
}

/**
 * @param {import('pg').Pool} pool
 * @param {string} tokenHash
 * @returns {Promise<{
 *   sessionId: string,
 *   csrfHash: string,
 *   expiresAt: string,
 *   user: object,
 * } | null>}
 */
export async function findSessionByTokenHash(pool, tokenHash) {
  const { rows } = await pool.query(
    `SELECT
       s.id AS session_id,
       s.csrf_hash,
       s.expires_at,
       u.id,
       u.email,
       u.name,
       u.role,
       r.label AS role_label,
       u.active
     FROM sessions s
     JOIN users u ON u.id = s.user_id
     JOIN roles r ON r.name = u.role
     WHERE s.token_hash = $1
       AND s.revoked_at IS NULL
       AND s.expires_at > now()
     LIMIT 1`,
    [tokenHash],
  );

  const row = rows[0];

  if (!row) {
    return null;
  }

  return {
    sessionId: row.session_id,
    csrfHash: row.csrf_hash,
    expiresAt: new Date(row.expires_at).toISOString(),
    user: {
      id: row.id,
      email: row.email,
      name: row.name,
      role: row.role,
      roleLabel: row.role_label,
      active: Boolean(row.active),
    },
  };
}

/**
 * @param {import('pg').Pool} pool
 * @param {string} sessionId
 * @returns {Promise<void>}
 */
export async function revokeSessionById(pool, sessionId) {
  await pool.query(
    'UPDATE sessions SET revoked_at = now() WHERE id = $1 AND revoked_at IS NULL',
    [sessionId],
  );
}

/**
 * @param {import('pg').Pool | import('pg').PoolClient} db
 * @param {string} userId
 * @returns {Promise<number>} Número de sesiones revocadas.
 */
export async function revokeSessionsForUser(db, userId) {
  const { rowCount } = await db.query(
    'UPDATE sessions SET revoked_at = now() WHERE user_id = $1 AND revoked_at IS NULL',
    [userId],
  );

  return rowCount;
}

/**
 * Limpieza oportunista de sesiones expiradas o revocadas hace más de un día.
 *
 * @param {import('pg').Pool} pool
 * @returns {Promise<void>}
 */
export async function deleteStaleSessions(pool) {
  await pool.query(
    `DELETE FROM sessions
     WHERE expires_at < now() - interval '1 day'
        OR (revoked_at IS NOT NULL AND revoked_at < now() - interval '1 day')`,
  );
}
