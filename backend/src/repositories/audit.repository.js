/**
 * Auditoría de acciones. Nunca almacena contraseñas, tokens ni cuerpos completos.
 */

/**
 * @param {import('pg').Pool} pool
 * @param {{
 *   userId: string | null,
 *   actorEmail: string | null,
 *   actorRole: string | null,
 *   action: string,
 *   resourceType: string,
 *   resourceId: string | null,
 *   details: string | null,
 * }} entry
 * @returns {Promise<void>}
 */
export async function insertAudit(pool, entry) {
  await pool.query(
    `INSERT INTO audit_log
       (user_id, actor_email, actor_role, action, resource_type, resource_id, details)
     VALUES ($1, $2, $3, $4, $5, $6, $7)`,
    [
      entry.userId,
      entry.actorEmail,
      entry.actorRole,
      entry.action,
      entry.resourceType,
      entry.resourceId,
      entry.details,
    ],
  );
}

/**
 * @param {Record<string, unknown>} row
 * @returns {object}
 */
function mapAudit(row) {
  return {
    id: Number(row.id),
    userId: row.user_id,
    actorEmail: row.actor_email,
    actorRole: row.actor_role,
    action: row.action,
    resourceType: row.resource_type,
    resourceId: row.resource_id,
    details: row.details,
    createdAt: new Date(row.created_at).toISOString(),
  };
}

/**
 * @param {import('pg').Pool} pool
 * @param {{
 *   search: string,
 *   action: string | null,
 *   userId: string | null,
 *   from: string | null,
 *   to: string | null,
 *   limit: number,
 *   offset: number,
 * }} filters
 */
export async function listAudit(pool, { search, action, userId, from, to, limit, offset }) {
  const conditions = [];
  const params = [];

  if (search) {
    params.push(`%${search.replace(/[\\%_]/g, '\\$&')}%`);
    conditions.push(
      `(a.action ILIKE $${params.length} ESCAPE '\\' OR a.actor_email ILIKE $${params.length} ESCAPE '\\' OR coalesce(a.resource_id, '') ILIKE $${params.length} ESCAPE '\\')`,
    );
  }

  if (action) {
    params.push(action);
    conditions.push(`a.action = $${params.length}`);
  }

  if (userId) {
    params.push(userId);
    conditions.push(`a.user_id = $${params.length}`);
  }

  if (from) {
    params.push(from);
    conditions.push(
      from.length === 10
        ? `a.created_at >= $${params.length}::date`
        : `a.created_at >= $${params.length}::timestamptz`,
    );
  }

  if (to) {
    params.push(to);
    conditions.push(
      to.length === 10
        ? `a.created_at < ($${params.length}::date + interval '1 day')`
        : `a.created_at <= $${params.length}::timestamptz`,
    );
  }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const pageParams = [...params, limit, offset];

  const [page, filtered] = await Promise.all([
    pool.query(
      `SELECT a.*
       FROM audit_log a
       ${where}
       ORDER BY a.created_at DESC, a.id DESC
       LIMIT $${params.length + 1}
       OFFSET $${params.length + 2}`,
      pageParams,
    ),
    pool.query(`SELECT count(*)::int AS filtered FROM audit_log a ${where}`, params),
  ]);

  return {
    entries: page.rows.map(mapAudit),
    meta: {
      filtered: filtered.rows[0]?.filtered ?? 0,
      limit,
      offset,
    },
  };
}
