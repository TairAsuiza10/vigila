/**
 * Validación de cámaras. Funciones puras, sin acceso a base de datos,
 * reutilizables desde las pruebas con node:test.
 */

export const CAMERA_STATUSES = ['enabled', 'disabled'];

export const CAMERA_LIMITS = {
  nameMin: 2,
  nameMax: 120,
  locationMin: 2,
  locationMax: 160,
  descriptionMax: 500,
  listDefault: 50,
  listMax: 100,
  offsetMax: 1_000_000,
};

export const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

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
 * Valida el cuerpo de creación o edición de una cámara.
 *
 * @param {unknown} payload Cuerpo recibido por la API.
 * @param {{ defaultStatus?: 'enabled' | 'disabled' }} [options]
 * @returns {{
 *   value: { name: string, location: string, description: string | null, status: string } | null,
 *   errors: Array<{ field: string, message: string }>,
 * }}
 */
export function validateCameraInput(payload, { defaultStatus } = {}) {
  if (!isPlainObject(payload)) {
    return {
      value: null,
      errors: [{ field: 'body', message: 'El cuerpo debe ser un objeto JSON.' }],
    };
  }

  const errors = [];
  const value = {};

  const name = typeof payload.name === 'string' ? payload.name.trim() : null;

  if (name === null || name.length === 0) {
    errors.push({ field: 'name', message: 'El nombre es obligatorio.' });
  } else if (name.length < CAMERA_LIMITS.nameMin || name.length > CAMERA_LIMITS.nameMax) {
    errors.push({
      field: 'name',
      message: `El nombre debe tener entre ${CAMERA_LIMITS.nameMin} y ${CAMERA_LIMITS.nameMax} caracteres.`,
    });
  } else {
    value.name = name;
  }

  const location = typeof payload.location === 'string' ? payload.location.trim() : null;

  if (location === null || location.length === 0) {
    errors.push({ field: 'location', message: 'La ubicación es obligatoria.' });
  } else if (
    location.length < CAMERA_LIMITS.locationMin ||
    location.length > CAMERA_LIMITS.locationMax
  ) {
    errors.push({
      field: 'location',
      message: `La ubicación debe tener entre ${CAMERA_LIMITS.locationMin} y ${CAMERA_LIMITS.locationMax} caracteres.`,
    });
  } else {
    value.location = location;
  }

  if (payload.description === undefined || payload.description === null) {
    value.description = null;
  } else if (typeof payload.description !== 'string') {
    errors.push({ field: 'description', message: 'La descripción debe ser texto.' });
  } else {
    const description = payload.description.trim();

    if (description.length > CAMERA_LIMITS.descriptionMax) {
      errors.push({
        field: 'description',
        message: `La descripción no puede superar los ${CAMERA_LIMITS.descriptionMax} caracteres.`,
      });
    } else {
      value.description = description.length === 0 ? null : description;
    }
  }

  if (payload.status === undefined || payload.status === null || payload.status === '') {
    if (defaultStatus) {
      value.status = defaultStatus;
    } else {
      errors.push({ field: 'status', message: 'El estado es obligatorio.' });
    }
  } else if (!CAMERA_STATUSES.includes(payload.status)) {
    errors.push({
      field: 'status',
      message: 'El estado debe ser "enabled" o "disabled".',
    });
  } else {
    value.status = payload.status;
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
 * Valida los filtros de listado: búsqueda, estado y paginación.
 *
 * @param {Record<string, unknown>} query
 * @returns {{
 *   value: { search: string, status: string | null, limit: number, offset: number },
 *   errors: Array<{ field: string, message: string }>,
 * }}
 */
export function parseCameraQuery(query = {}) {
  const errors = [];
  const value = {
    search: '',
    status: null,
    limit: CAMERA_LIMITS.listDefault,
    offset: 0,
  };

  if (query.search !== undefined) {
    if (typeof query.search !== 'string') {
      errors.push({ field: 'search', message: 'La búsqueda debe ser texto.' });
    } else {
      const search = query.search.trim();

      if (search.length > CAMERA_LIMITS.nameMax) {
        errors.push({
          field: 'search',
          message: `La búsqueda no puede superar los ${CAMERA_LIMITS.nameMax} caracteres.`,
        });
      } else {
        value.search = search;
      }
    }
  }

  if (query.status !== undefined && query.status !== '') {
    if (typeof query.status !== 'string' || !CAMERA_STATUSES.includes(query.status)) {
      errors.push({
        field: 'status',
        message: 'El filtro de estado debe ser "enabled" o "disabled".',
      });
    } else {
      value.status = query.status;
    }
  }

  value.limit = parseIntegerQuery(
    query.limit,
    { min: 1, max: CAMERA_LIMITS.listMax, fallback: CAMERA_LIMITS.listDefault },
    'limit',
    errors,
  );

  value.offset = parseIntegerQuery(
    query.offset,
    { min: 0, max: CAMERA_LIMITS.offsetMax, fallback: 0 },
    'offset',
    errors,
  );

  return { value: errors.length === 0 ? value : null, errors };
}
