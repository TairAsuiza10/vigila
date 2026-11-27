/**
 * Validación de grabaciones. Funciones puras, sin acceso a base de datos,
 * reutilizables desde las pruebas con node:test.
 */

export const RECORDING_STATUSES = ['processing', 'ready', 'failed'];

export const RECORDING_LIMITS = {
  titleMin: 1,
  titleMax: 180,
  originalNameMax: 255,
  searchMax: 180,
  listDefault: 24,
  listMax: 100,
  offsetMax: 1_000_000,
};

export const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const DATE_ONLY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/**
 * @param {unknown} value
 * @returns {boolean}
 */
export function isUuid(value) {
  return typeof value === 'string' && UUID_PATTERN.test(value);
}

/**
 * @param {unknown} value
 * @returns {boolean}
 */
function isPlainObject(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Elimina cualquier ruta y caracteres de control del nombre original.
 * El nombre solo se guarda como metadato; nunca se usa para construir rutas.
 *
 * @param {unknown} value
 * @returns {string}
 */
export function sanitizeOriginalName(value) {
  if (typeof value !== 'string') {
    return '';
  }

  return value
    .replace(/^.*[\\/]/, '')
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .trim()
    .slice(0, RECORDING_LIMITS.originalNameMax);
}

/**
 * Deriva un título legible a partir del nombre del archivo.
 *
 * @param {string} originalName
 * @returns {string}
 */
export function deriveTitleFromFileName(originalName) {
  const clean = sanitizeOriginalName(originalName);
  const dot = clean.lastIndexOf('.');
  const withoutExtension = dot > 0 ? clean.slice(0, dot) : clean;
  const title = withoutExtension.replace(/[_-]+/g, ' ').trim();

  return (title || 'Grabación sin título').slice(0, RECORDING_LIMITS.titleMax);
}

/**
 * @param {unknown} value
 * @returns {string | null} Fecha ISO válida o null.
 */
function normalizeDate(value) {
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value.toISOString();
  }

  if (typeof value !== 'string' || value.trim() === '') {
    return null;
  }

  const date = new Date(value.trim());
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

/**
 * Valida los campos de texto que acompañan a la importación de un video.
 *
 * @param {unknown} payload
 * @param {{ originalName: string }} options
 * @returns {{
 *   value: { cameraId: string, title: string, recordedAt: string, originalName: string } | null,
 *   errors: Array<{ field: string, message: string }>,
 * }}
 */
export function validateRecordingUploadFields(payload, { originalName }) {
  const errors = [];
  const body = isPlainObject(payload) ? payload : {};
  const safeOriginalName = sanitizeOriginalName(originalName);

  if (safeOriginalName === '') {
    errors.push({ field: 'video', message: 'El archivo no tiene un nombre válido.' });
  }

  let cameraId = null;

  if (!isUuid(body.cameraId)) {
    errors.push({ field: 'cameraId', message: 'Selecciona una cámara válida.' });
  } else {
    cameraId = body.cameraId;
  }

  let title = null;

  if (body.title === undefined || body.title === null || String(body.title).trim() === '') {
    title = deriveTitleFromFileName(safeOriginalName);
  } else if (typeof body.title !== 'string') {
    errors.push({ field: 'title', message: 'El título debe ser texto.' });
  } else {
    const cleanTitle = body.title.trim();

    if (cleanTitle.length > RECORDING_LIMITS.titleMax) {
      errors.push({
        field: 'title',
        message: `El título no puede superar los ${RECORDING_LIMITS.titleMax} caracteres.`,
      });
    } else {
      title = cleanTitle;
    }
  }

  let recordedAt = null;

  if (body.recordedAt === undefined || body.recordedAt === null || body.recordedAt === '') {
    recordedAt = new Date().toISOString();
  } else {
    recordedAt = normalizeDate(body.recordedAt);

    if (!recordedAt) {
      errors.push({ field: 'recordedAt', message: 'La fecha de grabación no es válida.' });
    }
  }

  return {
    value:
      errors.length === 0
        ? { cameraId, title, recordedAt, originalName: safeOriginalName }
        : null,
    errors,
  };
}

/**
 * Valida la edición parcial de los metadatos de una grabación.
 *
 * @param {unknown} payload
 * @returns {{
 *   value: { title?: string, cameraId?: string, recordedAt?: string } | null,
 *   errors: Array<{ field: string, message: string }>,
 * }}
 */
export function validateRecordingUpdate(payload) {
  if (!isPlainObject(payload)) {
    return {
      value: null,
      errors: [{ field: 'body', message: 'El cuerpo debe ser un objeto JSON.' }],
    };
  }

  const errors = [];
  const value = {};

  if (payload.title !== undefined) {
    if (typeof payload.title !== 'string' || payload.title.trim() === '') {
      errors.push({ field: 'title', message: 'El título es obligatorio.' });
    } else if (payload.title.trim().length > RECORDING_LIMITS.titleMax) {
      errors.push({
        field: 'title',
        message: `El título no puede superar los ${RECORDING_LIMITS.titleMax} caracteres.`,
      });
    } else {
      value.title = payload.title.trim();
    }
  }

  if (payload.cameraId !== undefined) {
    if (!isUuid(payload.cameraId)) {
      errors.push({ field: 'cameraId', message: 'La cámara no es válida.' });
    } else {
      value.cameraId = payload.cameraId;
    }
  }

  if (payload.recordedAt !== undefined) {
    const recordedAt = normalizeDate(payload.recordedAt);

    if (!recordedAt) {
      errors.push({ field: 'recordedAt', message: 'La fecha de grabación no es válida.' });
    } else {
      value.recordedAt = recordedAt;
    }
  }

  if (Object.keys(value).length === 0 && errors.length === 0) {
    errors.push({
      field: 'body',
      message: 'Indica al menos un campo para actualizar: título, cámara o fecha.',
    });
  }

  return { value: errors.length === 0 ? value : null, errors };
}

/**
 * Interpreta un entero de la cadena de consulta.
 *
 * @param {unknown} raw
 * @param {{ min: number, max: number, fallback: number }} options
 * @param {string} field
 * @param {Array<{ field: string, message: string }>} errors
 * @returns {number}
 */
function parseIntegerQuery(raw, { min, max, fallback }, field, errors) {
  if (raw === undefined || raw === null || raw === '') {
    return fallback;
  }

  const text = typeof raw === 'string' ? raw.trim() : String(raw);

  if (!/^\d+$/.test(text)) {
    errors.push({ field, message: `${field} debe ser un número entero.` });
    return fallback;
  }

  const number = Number(text);

  if (number < min || number > max) {
    errors.push({ field, message: `${field} debe estar entre ${min} y ${max}.` });
    return fallback;
  }

  return number;
}

/**
 * Valida un filtro de fecha: YYYY-MM-DD o una fecha ISO completa.
 *
 * @param {unknown} value
 * @returns {string | null}
 */
function parseDateFilter(value) {
  if (typeof value !== 'string' || value.trim() === '') {
    return null;
  }

  const text = value.trim();

  if (DATE_ONLY_PATTERN.test(text)) {
    const date = new Date(`${text}T00:00:00.000Z`);

    if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== text) {
      return null;
    }

    return text;
  }

  const date = new Date(text);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

/**
 * Valida búsqueda, cámara, fechas, estado y paginación del listado.
 *
 * @param {Record<string, unknown>} query
 * @returns {{
 *   value: {
 *     search: string,
 *     cameraId: string | null,
 *     from: string | null,
 *     to: string | null,
 *     status: string | null,
 *     limit: number,
 *     offset: number,
 *   } | null,
 *   errors: Array<{ field: string, message: string }>,
 * }}
 */
export function parseRecordingQuery(query = {}) {
  const errors = [];
  const value = {
    search: '',
    cameraId: null,
    from: null,
    to: null,
    status: null,
    limit: RECORDING_LIMITS.listDefault,
    offset: 0,
  };

  if (query.search !== undefined) {
    if (typeof query.search !== 'string') {
      errors.push({ field: 'search', message: 'La búsqueda debe ser texto.' });
    } else {
      const search = query.search.trim();

      if (search.length > RECORDING_LIMITS.searchMax) {
        errors.push({
          field: 'search',
          message: `La búsqueda no puede superar los ${RECORDING_LIMITS.searchMax} caracteres.`,
        });
      } else {
        value.search = search;
      }
    }
  }

  if (query.cameraId !== undefined && query.cameraId !== '') {
    if (!isUuid(query.cameraId)) {
      errors.push({ field: 'cameraId', message: 'La cámara del filtro no es válida.' });
    } else {
      value.cameraId = query.cameraId;
    }
  }

  if (query.status !== undefined && query.status !== '') {
    if (!RECORDING_STATUSES.includes(query.status)) {
      errors.push({
        field: 'status',
        message: 'El estado debe ser "processing", "ready" o "failed".',
      });
    } else {
      value.status = query.status;
    }
  }

  for (const field of ['from', 'to']) {
    if (query[field] !== undefined && query[field] !== '') {
      const parsed = parseDateFilter(query[field]);

      if (!parsed) {
        errors.push({ field, message: `El filtro "${field}" no es una fecha válida.` });
      } else {
        value[field] = parsed;
      }
    }
  }

  value.limit = parseIntegerQuery(
    query.limit,
    { min: 1, max: RECORDING_LIMITS.listMax, fallback: RECORDING_LIMITS.listDefault },
    'limit',
    errors,
  );

  value.offset = parseIntegerQuery(
    query.offset,
    { min: 0, max: RECORDING_LIMITS.offsetMax, fallback: 0 },
    'offset',
    errors,
  );

  return { value: errors.length === 0 ? value : null, errors };
}
