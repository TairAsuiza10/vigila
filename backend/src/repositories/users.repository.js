/**
 * Acceso a datos de usuarios. Todas las consultas son parametrizadas.
 * El hash de contraseña solo se devuelve en la búsqueda interna por correo.
 */

const USER_COLUMNS = `
  u.id,
  u.email,
  u.name,
  u.role,
  r.label AS role_label,
  u.active,
  u.last_login_at,
  u.created_at,
  u.updated_at
`;

/**
 * @param {Record<string, unknown>} row
 * @returns {object}
 */
export function mapUser(row) {
  return {
    id: row.id,
    email: row.email,
    name: row.name,
    role: row.role,
    roleLabel: row.role_label ?? row.role,
    active: Boolean(row.active),
    lastLoginAt: row.last_login_at ? new Date(row.last_login_at).toISOString() : null,
    createdAt: new Date(row.created_at).toISOString(),
    updatedAt: new Date(row.updated_at).toISOString(),
  };
}

/**
 * Escapa comodines de LIKE.
 *
 * @param {string} value
 * @returns {string}
 */
function escapeLike(value) {
  return value.replace(/[\\%_]/g, '\\$&');
}

/**
 * @param {import('pg').Pool} pool
 * @param {{ search?: string, role?: string | null, active?: boolean | null, limit: number, offset: number }} filters
 */
export async function listUsers(pool, { search, role, active, limit, offset }) {
  const conditions = [];
  const params = [];

  if (search) {
    params.push(`%${escapeLike(search)}%`);
    conditions.push(
      `(u.name ILIKE $${params.length} ESCAPE '\\' OR u.email ILIKE $${params.length} ESCAPE '\\')`,
    );
  }

  if (role) {
    params.push(role);
    conditions.push(`u.role = $${params.length}`);
  }

  if (active !== null && active !== undefined) {
    params.push(active);
    conditions.push(`u.active = $${params.length}`);
  }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const pageParams = [...params, limit, offset];

  const [page, filtered, stats] = await Promise.all([
    pool.query(
      `SELECT ${USER_COLUMNS}
       FROM users u
       JOIN roles r ON r.name = u.role
       ${where}
       ORDER BY u.created_at DESC, u.id ASC
       LIMIT $${params.length + 1}
       OFFSET $${params.length + 2}`,
      pageParams,
    ),
    pool.query(`SELECT count(*)::int AS filtered FROM users u ${where}`, params),
    pool.query(
      `SELECT
         count(*)::int AS total,
         count(*) FILTER (WHERE active)::int AS active,
         count(*) FILTER (WHERE NOT active)::int AS inactive,
         count(*) FILTER (WHERE role = 'admin' AND active)::int AS admins
       FROM users`,
    ),
  ]);

  return {
    users: page.rows.map(mapUser),
    meta: {
      total: stats.rows[0]?.total ?? 0,
      active: stats.rows[0]?.active ?? 0,
      inactive: stats.rows[0]?.inactive ?? 0,
      admins: stats.rows[0]?.admins ?? 0,
      filtered: filtered.rows[0]?.filtered ?? 0,
      limit,
      offset,
    },
  };
}

/**
 * @param {import('pg').Pool} pool
 * @param {string} id
 * @returns {Promise<object | null>}
 */
export async function findUserById(pool, id) {
  const { rows } = await pool.query(
    `SELECT ${USER_COLUMNS}
     FROM users u
     JOIN roles r ON r.name = u.role
     WHERE u.id = $1`,
    [id],
  );

  return rows[0] ? mapUser(rows[0]) : null;
}

/**
 * Búsqueda interna para autenticación; incluye el hash.
 *
 * @param {import('pg').Pool} pool
 * @param {string} email
 * @returns {Promise<(object & { passwordHash: string }) | null>}
 */
export async function findUserByEmail(pool, email) {
  const { rows } = await pool.query(
    `SELECT ${USER_COLUMNS}, u.password_hash
     FROM users u
     JOIN roles r ON r.name = u.role
     WHERE lower(btrim(u.email)) = lower(btrim($1))`,
    [email],
  );

  if (!rows[0]) {
    return null;
  }

  return { ...mapUser(rows[0]), passwordHash: rows[0].password_hash };
}

/**
 * @param {import('pg').Pool} pool
 * @param {{ email: string, name: string, passwordHash: string, role: string, active: boolean }} user
 * @returns {Promise<object>}
 */
export async function insertUser(pool, user) {
  const { rows } = await pool.query(
    `INSERT INTO users (email, name, password_hash, role, active)
     VALUES (lower(btrim($1)), $2, $3, $4, $5)
     RETURNING id`,
    [user.email, user.name, user.passwordHash, user.role, user.active],
  );

  return findUserById(pool, rows[0].id);
}

/**
 * @param {import('pg').Pool | import('pg').PoolClient} db
 * @param {string} id
 * @param {{ name?: string, email?: string, role?: string, active?: boolean }} changes
 * @returns {Promise<void>}
 */
export async function updateUserById(db, id, changes) {
  const assignments = [];
  const params = [id];

  if (changes.name !== undefined) {
    params.push(changes.name);
    assignments.push(`name = $${params.length}`);
  }

  if (changes.email !== undefined) {
    params.push(changes.email);
    assignments.push(`email = lower(btrim($${params.length}))`);
  }

  if (changes.role !== undefined) {
    params.push(changes.role);
    assignments.push(`role = $${params.length}`);
  }

  if (changes.active !== undefined) {
    params.push(changes.active);
    assignments.push(`active = $${params.length}`);
  }

  assignments.push('updated_at = now()');

  await db.query(
    `UPDATE users SET ${assignments.join(', ')} WHERE id = $1`,
    params,
  );
}

/**
 * @param {import('pg').Pool} pool
 * @param {string} id
 * @param {string} passwordHash
 * @returns {Promise<void>}
 */
export async function updateUserPassword(pool, id, passwordHash) {
  await pool.query(
    'UPDATE users SET password_hash = $2, updated_at = now() WHERE id = $1',
    [id, passwordHash],
  );
}

/**
 * @param {import('pg').Pool} pool
 * @param {string} id
 * @returns {Promise<void>}
 */
export async function touchLastLogin(pool, id) {
  await pool.query('UPDATE users SET last_login_at = now() WHERE id = $1', [id]);
}

/**
 * @param {import('pg').Pool | import('pg').PoolClient} db
 * @returns {Promise<Array<{ id: string }>>}
 */
export async function lockActiveAdmins(db) {
  const { rows } = await db.query(
    "SELECT id FROM users WHERE role = 'admin' AND active = true FOR UPDATE",
  );

  return rows;
}
