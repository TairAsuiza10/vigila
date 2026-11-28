/**
 * Acceso a datos de grabaciones.
 * Todas las consultas son parametrizadas: los valores del usuario nunca se
 * concatenan en el texto SQL. Las rutas internas no se devuelven en la API.
 */

const RECORDING_COLUMNS = `
  r.id,
  r.camera_id,
  c.name AS camera_name,
  r.title,
  r.original_name,
  r.storage_path,
  r.thumbnail_path,
  r.format,
  r.mime_type,
  r.size_bytes,
  r.duration_seconds,
  r.width,
  r.height,
  r.status,
  r.error_message,
  r.recorded_at,
  r.created_at,
  r.updated_at
`;

/**
 * @param {Record<string, unknown>} row
 * @returns {object}
 */
function mapRecording(row) {
  const id = row.id;

  return {
    id,
    cameraId: row.camera_id,
    cameraName: row.camera_name,
    title: row.title,
    originalName: row.original_name,
    format: row.format,
    mimeType: row.mime_type,
    sizeBytes: Number(row.size_bytes),
    durationSeconds: row.duration_seconds === null ? null : Number(row.duration_seconds),
    width: row.width ?? null,
    height: row.height ?? null,
    status: row.status,
    errorMessage: row.error_message ?? null,
    recordedAt: new Date(row.recorded_at).toISOString(),
    createdAt: new Date(row.created_at).toISOString(),
    updatedAt: new Date(row.updated_at).toISOString(),
    videoUrl: `/api/recordings/${id}/video`,
    thumbnailUrl: row.thumbnail_path ? `/api/recordings/${id}/thumbnail` : null,
  };
}

/**
 * Versión interna con las rutas de almacenamiento, para el procesador y el
 * borrado de archivos. Nunca se envía directamente al cliente.
 *
 * @param {Record<string, unknown>} row
 * @returns {object}
 */
function mapInternalRecording(row) {
  return {
    ...mapRecording(row),
    storagePath: row.storage_path,
    thumbnailPath: row.thumbnail_path,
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
 * Lista grabaciones con búsqueda, cámara, fechas, estado y paginación.
 *
 * @param {import('pg').Pool} pool
 * @param {{
 *   search: string,
 *   cameraId: string | null,
 *   from: string | null,
 *   to: string | null,
 *   status: string | null,
 *   limit: number,
 *   offset: number,
 * }} filters
 */
export async function listRecordings(
  pool,
  { search, cameraId, from, to, status, limit, offset },
) {
  const conditions = [];
  const params = [];

  if (search) {
    params.push(`%${escapeLike(search)}%`);
    conditions.push(
      `(r.title ILIKE $${params.length} ESCAPE '\\' OR r.original_name ILIKE $${params.length} ESCAPE '\\')`,
    );
  }

  if (cameraId) {
    params.push(cameraId);
    conditions.push(`r.camera_id = $${params.length}`);
  }

  if (status) {
    params.push(status);
    conditions.push(`r.status = $${params.length}`);
  }

  if (from) {
    params.push(from);
    conditions.push(
      from.length === 10
        ? `r.recorded_at >= $${params.length}::date`
        : `r.recorded_at >= $${params.length}::timestamptz`,
    );
  }

  if (to) {
    params.push(to);
    conditions.push(
      to.length === 10
        ? `r.recorded_at < ($${params.length}::date + interval '1 day')`
        : `r.recorded_at <= $${params.length}::timestamptz`,
    );
  }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  const pageParams = [...params, limit, offset];
  const pageSql = `
    SELECT ${RECORDING_COLUMNS}
    FROM recordings r
    JOIN cameras c ON c.id = r.camera_id
    ${where}
    ORDER BY r.recorded_at DESC, r.created_at DESC, r.id ASC
    LIMIT $${params.length + 1}
    OFFSET $${params.length + 2}
  `;

  const filteredSql = `SELECT count(*)::int AS filtered FROM recordings r ${where}`;
  const statsSql = `
    SELECT
      count(*)::int AS total,
      count(*) FILTER (WHERE status = 'ready')::int AS ready,
      count(*) FILTER (WHERE status = 'processing')::int AS processing,
      count(*) FILTER (WHERE status = 'failed')::int AS failed,
      coalesce(sum(size_bytes), 0)::bigint AS total_size
    FROM recordings
  `;

  const [page, filtered, stats] = await Promise.all([
    pool.query(pageSql, pageParams),
    pool.query(filteredSql, params),
    pool.query(statsSql),
  ]);

  return {
    recordings: page.rows.map(mapRecording),
    meta: {
      total: stats.rows[0]?.total ?? 0,
      ready: stats.rows[0]?.ready ?? 0,
      processing: stats.rows[0]?.processing ?? 0,
      failed: stats.rows[0]?.failed ?? 0,
      totalSizeBytes: Number(stats.rows[0]?.total_size ?? 0),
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
export async function findRecordingById(pool, id) {
  const { rows } = await pool.query(
    `SELECT ${RECORDING_COLUMNS}
     FROM recordings r
     JOIN cameras c ON c.id = r.camera_id
     WHERE r.id = $1`,
    [id],
  );

  return rows[0] ? mapRecording(rows[0]) : null;
}

/**
 * @param {import('pg').Pool} pool
 * @param {string} id
 * @returns {Promise<object | null>} Grabación con rutas internas.
 */
export async function findRecordingInternalById(pool, id) {
  const { rows } = await pool.query(
    `SELECT ${RECORDING_COLUMNS}
     FROM recordings r
     JOIN cameras c ON c.id = r.camera_id
     WHERE r.id = $1`,
    [id],
  );

  return rows[0] ? mapInternalRecording(rows[0]) : null;
}

/**
 * Registra una grabación en estado "processing" antes de leer sus metadatos.
 *
 * @param {import('pg').Pool} pool
 * @param {{
 *   cameraId: string,
 *   title: string,
 *   originalName: string,
 *   storagePath: string,
 *   format: string,
 *   mimeType: string,
 *   sizeBytes: number,
 *   recordedAt: string,
 * }} recording
 * @returns {Promise<string>} Identificador de la grabación creada.
 */
export async function insertRecording(pool, recording) {
  const { rows } = await pool.query(
    `INSERT INTO recordings (
       camera_id, title, original_name, storage_path, format, mime_type,
       size_bytes, status, recorded_at
     )
     VALUES ($1, $2, $3, $4, $5, $6, $7, 'processing', $8)
     RETURNING id`,
    [
      recording.cameraId,
      recording.title,
      recording.originalName,
      recording.storagePath,
      recording.format,
      recording.mimeType,
      recording.sizeBytes,
      recording.recordedAt,
    ],
  );

  return rows[0].id;
}

/**
 * Actualiza los campos editables por el usuario.
 *
 * @param {import('pg').Pool} pool
 * @param {string} id
 * @param {{ title?: string, cameraId?: string, recordedAt?: string }} changes
 * @returns {Promise<object | null>}
 */
export async function updateRecordingById(pool, id, changes) {
  const assignments = [];
  const params = [id];

  if (changes.title !== undefined) {
    params.push(changes.title);
    assignments.push(`title = $${params.length}`);
  }

  if (changes.cameraId !== undefined) {
    params.push(changes.cameraId);
    assignments.push(`camera_id = $${params.length}`);
  }

  if (changes.recordedAt !== undefined) {
    params.push(changes.recordedAt);
    assignments.push(`recorded_at = $${params.length}`);
  }

  assignments.push('updated_at = now()');

  const { rows } = await pool.query(
    `UPDATE recordings
     SET ${assignments.join(', ')}
     WHERE id = $1
     RETURNING id`,
    params,
  );

  return rows[0] ? findRecordingById(pool, id) : null;
}

/**
 * Actualiza el resultado del procesamiento multimedia.
 *
 * @param {import('pg').Pool} pool
 * @param {string} id
 * @param {{
 *   status: 'ready' | 'failed',
 *   errorMessage?: string | null,
 *   durationSeconds?: number | null,
 *   width?: number | null,
 *   height?: number | null,
 *   storagePath?: string,
 *   thumbnailPath?: string | null,
 *   format?: string,
 *   mimeType?: string,
 *   sizeBytes?: number,
 * }} result
 * @returns {Promise<void>}
 */
export async function updateRecordingProcessing(pool, id, result) {
  const assignments = ['status = $2', 'updated_at = now()'];
  const params = [id, result.status];

  const fields = [
    ['error_message', 'errorMessage'],
    ['duration_seconds', 'durationSeconds'],
    ['width', 'width'],
    ['height', 'height'],
    ['storage_path', 'storagePath'],
    ['thumbnail_path', 'thumbnailPath'],
    ['format', 'format'],
    ['mime_type', 'mimeType'],
    ['size_bytes', 'sizeBytes'],
  ];

  for (const [column, key] of fields) {
    if (result[key] !== undefined) {
      params.push(result[key]);
      assignments.push(`${column} = $${params.length}`);
    }
  }

  await pool.query(
    `UPDATE recordings SET ${assignments.join(', ')} WHERE id = $1`,
    params,
  );
}

/**
 * Elimina la fila y devuelve las rutas de los archivos asociados.
 *
 * @param {import('pg').Pool} pool
 * @param {string} id
 * @returns {Promise<{ storagePath: string, thumbnailPath: string | null } | null>}
 */
export async function deleteRecordingById(pool, id) {
  const { rows } = await pool.query(
    'DELETE FROM recordings WHERE id = $1 RETURNING storage_path, thumbnail_path',
    [id],
  );

  if (!rows[0]) {
    return null;
  }

  return {
    storagePath: rows[0].storage_path,
    thumbnailPath: rows[0].thumbnail_path ?? null,
  };
}
