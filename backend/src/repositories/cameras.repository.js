/**
 * Acceso a datos de cámaras.
 * Todas las consultas son parametrizadas: los valores del usuario nunca se
 * concatenan en el texto SQL.
 */

const CAMERA_COLUMNS = 'id, name, location, description, status, created_at, updated_at';

/**
 * @param {Record<string, unknown>} row
 * @returns {{
 *   id: string,
 *   name: string,
 *   location: string,
 *   description: string | null,
 *   status: 'enabled' | 'disabled',
 *   createdAt: string,
 *   updatedAt: string,
 * }}
 */
function mapCamera(row) {
  return {
    id: row.id,
    name: row.name,
    location: row.location,
    description: row.description,
    status: row.status,
    createdAt: new Date(row.created_at).toISOString(),
    updatedAt: new Date(row.updated_at).toISOString(),
  };
}

/**
 * Escapa los comodines de LIKE para que la búsqueda sea literal.
 *
 * @param {string} value
 * @returns {string}
 */
function escapeLike(value) {
  return value.replace(/[\\%_]/g, '\\$&');
}

/**
 * Lista cámaras con búsqueda, filtro por estado y paginación.
 *
 * @param {import('pg').Pool} pool
 * @param {{ search?: string, status?: string | null, limit: number, offset: number }} filters
 */
export async function listCameras(pool, { search = '', status = null, limit, offset }) {
  const conditions = [];
  const params = [];

  if (search) {
    params.push(`%${escapeLike(search)}%`);
    conditions.push(
      `(name ILIKE $${params.length} ESCAPE '\\' OR location ILIKE $${params.length} ESCAPE '\\' OR coalesce(description, '') ILIKE $${params.length} ESCAPE '\\')`,
    );
  }

  if (status) {
    params.push(status);
    conditions.push(`status = $${params.length}`);
  }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  const pageParams = [...params, limit, offset];
  const pageSql = `
    SELECT ${CAMERA_COLUMNS}
    FROM cameras
    ${where}
    ORDER BY created_at DESC, id ASC
    LIMIT $${params.length + 1}
    OFFSET $${params.length + 2}
  `;

  const filteredSql = `SELECT count(*)::int AS filtered FROM cameras ${where}`;
  const statsSql = `
    SELECT
      count(*)::int AS total,
      count(*) FILTER (WHERE status = 'enabled')::int AS enabled,
      count(*) FILTER (WHERE status = 'disabled')::int AS disabled
    FROM cameras
  `;

  const [page, filtered, stats] = await Promise.all([
    pool.query(pageSql, pageParams),
    pool.query(filteredSql, params),
    pool.query(statsSql),
  ]);

  return {
    cameras: page.rows.map(mapCamera),
    meta: {
      total: stats.rows[0]?.total ?? 0,
      enabled: stats.rows[0]?.enabled ?? 0,
      disabled: stats.rows[0]?.disabled ?? 0,
      filtered: filtered.rows[0]?.filtered ?? 0,
      limit,
      offset,
    },
  };
}

/**
 * @param {import('pg').Pool} pool
 * @param {string} id
 * @returns {Promise<ReturnType<typeof mapCamera> | null>}
 */
export async function findCameraById(pool, id) {
  const { rows } = await pool.query(
    `SELECT ${CAMERA_COLUMNS} FROM cameras WHERE id = $1`,
    [id],
  );

  return rows[0] ? mapCamera(rows[0]) : null;
}

/**
 * @param {import('pg').Pool} pool
 * @param {{ name: string, location: string, description: string | null, status: string }} camera
 * @returns {Promise<ReturnType<typeof mapCamera>>}
 */
export async function insertCamera(pool, camera) {
  const { rows } = await pool.query(
    `INSERT INTO cameras (name, location, description, status)
     VALUES ($1, $2, $3, $4)
     RETURNING ${CAMERA_COLUMNS}`,
    [camera.name, camera.location, camera.description, camera.status],
  );

  return mapCamera(rows[0]);
}

/**
 * Actualiza una cámara completa y refresca updated_at.
 *
 * @param {import('pg').Pool} pool
 * @param {string} id
 * @param {{ name: string, location: string, description: string | null, status: string }} camera
 * @returns {Promise<ReturnType<typeof mapCamera> | null>}
 */
export async function updateCameraById(pool, id, camera) {
  const { rows } = await pool.query(
    `UPDATE cameras
     SET name = $2,
         location = $3,
         description = $4,
         status = $5,
         updated_at = now()
     WHERE id = $1
     RETURNING ${CAMERA_COLUMNS}`,
    [id, camera.name, camera.location, camera.description, camera.status],
  );

  return rows[0] ? mapCamera(rows[0]) : null;
}

/**
 * @param {import('pg').Pool} pool
 * @param {string} id
 * @returns {Promise<boolean>} true si la cámara existía y fue eliminada.
 */
export async function deleteCameraById(pool, id) {
  const { rowCount } = await pool.query('DELETE FROM cameras WHERE id = $1', [id]);
  return rowCount > 0;
}
