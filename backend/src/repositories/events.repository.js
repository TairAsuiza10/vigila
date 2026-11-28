/**
 * Acceso a datos de eventos (incidencias manuales).
 */

const EVENT_COLUMNS = `
  e.id,
  e.camera_id,
  c.name AS camera_name,
  e.recording_id,
  rec.title AS recording_title,
  e.title,
  e.description,
  e.event_type,
  e.severity,
  e.status,
  e.occurred_at,
  e.created_by,
  creator.name AS created_by_name,
  e.updated_by,
  editor.name AS updated_by_name,
  e.created_at,
  e.updated_at
`;

const EVENT_JOINS = `
  JOIN cameras c ON c.id = e.camera_id
  LEFT JOIN recordings rec ON rec.id = e.recording_id
  LEFT JOIN users creator ON creator.id = e.created_by
  LEFT JOIN users editor ON editor.id = e.updated_by
`;

/**
 * @param {Record<string, unknown>} row
 * @returns {object}
 */
function mapEvent(row) {
  return {
    id: row.id,
    cameraId: row.camera_id,
    cameraName: row.camera_name,
    recordingId: row.recording_id,
    recordingTitle: row.recording_title ?? null,
    title: row.title,
    description: row.description ?? null,
    type: row.event_type,
    severity: row.severity,
    status: row.status,
    occurredAt: new Date(row.occurred_at).toISOString(),
    createdBy: row.created_by,
    createdByName: row.created_by_name ?? null,
    updatedBy: row.updated_by,
    updatedByName: row.updated_by_name ?? null,
    createdAt: new Date(row.created_at).toISOString(),
    updatedAt: new Date(row.updated_at).toISOString(),
  };
}

/**
 * @param {string} value
 * @returns {string}
 */
function escapeLike(value) {
  return value.replace(/[\\%_]/g, '\\$&');
}

/**
 * @param {import('pg').Pool} pool
 * @param {{
 *   search: string,
 *   cameraId: string | null,
 *   recordingId: string | null,
 *   type: string | null,
 *   severity: string | null,
 *   status: string | null,
 *   from: string | null,
 *   to: string | null,
 *   limit: number,
 *   offset: number,
 * }} filters
 */
export async function listEvents(pool, filters) {
  const conditions = [];
  const params = [];

  if (filters.search) {
    params.push(`%${escapeLike(filters.search)}%`);
    conditions.push(
      `(e.title ILIKE $${params.length} ESCAPE '\\' OR e.description ILIKE $${params.length} ESCAPE '\\')`,
    );
  }

  const directFilters = [
    ['e.camera_id', filters.cameraId],
    ['e.recording_id', filters.recordingId],
    ['e.event_type', filters.type],
    ['e.severity', filters.severity],
    ['e.status', filters.status],
  ];

  for (const [column, value] of directFilters) {
    if (value) {
      params.push(value);
      conditions.push(`${column} = $${params.length}`);
    }
  }

  if (filters.from) {
    params.push(filters.from);
    conditions.push(
      filters.from.length === 10
        ? `e.occurred_at >= $${params.length}::date`
        : `e.occurred_at >= $${params.length}::timestamptz`,
    );
  }

  if (filters.to) {
    params.push(filters.to);
    conditions.push(
      filters.to.length === 10
        ? `e.occurred_at < ($${params.length}::date + interval '1 day')`
        : `e.occurred_at <= $${params.length}::timestamptz`,
    );
  }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const pageParams = [...params, filters.limit, filters.offset];

  const [page, filtered, stats] = await Promise.all([
    pool.query(
      `SELECT ${EVENT_COLUMNS}
       FROM events e
       ${EVENT_JOINS}
       ${where}
       ORDER BY e.occurred_at DESC, e.created_at DESC, e.id ASC
       LIMIT $${params.length + 1}
       OFFSET $${params.length + 2}`,
      pageParams,
    ),
    pool.query(`SELECT count(*)::int AS filtered FROM events e ${where}`, params),
    pool.query(
      `SELECT
         count(*)::int AS total,
         count(*) FILTER (WHERE status = 'pending')::int AS pending,
         count(*) FILTER (WHERE status = 'in_review')::int AS in_review,
         count(*) FILTER (WHERE status = 'resolved')::int AS resolved,
         count(*) FILTER (WHERE severity = 'critical' AND status <> 'resolved')::int AS critical
       FROM events`,
    ),
  ]);

  return {
    events: page.rows.map(mapEvent),
    meta: {
      total: stats.rows[0]?.total ?? 0,
      pending: stats.rows[0]?.pending ?? 0,
      inReview: stats.rows[0]?.in_review ?? 0,
      resolved: stats.rows[0]?.resolved ?? 0,
      critical: stats.rows[0]?.critical ?? 0,
      filtered: filtered.rows[0]?.filtered ?? 0,
      limit: filters.limit,
      offset: filters.offset,
    },
  };
}

/**
 * @param {import('pg').Pool} pool
 * @param {string} id
 * @returns {Promise<object | null>}
 */
export async function findEventById(pool, id) {
  const { rows } = await pool.query(
    `SELECT ${EVENT_COLUMNS}
     FROM events e
     ${EVENT_JOINS}
     WHERE e.id = $1`,
    [id],
  );

  return rows[0] ? mapEvent(rows[0]) : null;
}

/**
 * @param {import('pg').Pool} pool
 * @param {{
 *   cameraId: string,
 *   recordingId: string | null,
 *   title: string,
 *   description: string | null,
 *   type: string,
 *   severity: string,
 *   status: string,
 *   occurredAt: string,
 *   createdBy: string,
 * }} event
 * @returns {Promise<string>}
 */
export async function insertEvent(pool, event) {
  const { rows } = await pool.query(
    `INSERT INTO events
       (camera_id, recording_id, title, description, event_type, severity, status, occurred_at, created_by, updated_by)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $9)
     RETURNING id`,
    [
      event.cameraId,
      event.recordingId,
      event.title,
      event.description,
      event.type,
      event.severity,
      event.status,
      event.occurredAt,
      event.createdBy,
    ],
  );

  return rows[0].id;
}

/**
 * @param {import('pg').Pool} pool
 * @param {string} id
 * @param {{
 *   cameraId?: string,
 *   recordingId?: string | null,
 *   title?: string,
 *   description?: string | null,
 *   type?: string,
 *   severity?: string,
 *   status?: string,
 *   occurredAt?: string,
 *   updatedBy: string,
 * }} changes
 * @returns {Promise<object | null>}
 */
export async function updateEventById(pool, id, changes) {
  const assignments = [];
  const params = [id];

  const mapping = [
    ['camera_id', 'cameraId'],
    ['recording_id', 'recordingId'],
    ['title', 'title'],
    ['description', 'description'],
    ['event_type', 'type'],
    ['severity', 'severity'],
    ['status', 'status'],
    ['occurred_at', 'occurredAt'],
  ];

  for (const [column, key] of mapping) {
    if (changes[key] !== undefined) {
      params.push(changes[key]);
      assignments.push(`${column} = $${params.length}`);
    }
  }

  params.push(changes.updatedBy);
  assignments.push(`updated_by = $${params.length}`);
  assignments.push('updated_at = now()');

  const { rows } = await pool.query(
    `UPDATE events SET ${assignments.join(', ')} WHERE id = $1 RETURNING id`,
    params,
  );

  return rows[0] ? findEventById(pool, id) : null;
}

/**
 * @param {import('pg').Pool} pool
 * @param {string} id
 * @returns {Promise<{ id: string, title: string } | null>}
 */
export async function deleteEventById(pool, id) {
  const { rows } = await pool.query(
    'DELETE FROM events WHERE id = $1 RETURNING id, title',
    [id],
  );

  return rows[0] ?? null;
}
