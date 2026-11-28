/**
 * Validación de eventos (incidencias manuales). Funciones puras y testeables.
 */

import { isUuid } from './camera.validator.js';

export const EVENT_TYPES = ['intrusion', 'motion', 'technical', 'maintenance', 'other'];
export const EVENT_SEVERITIES = ['low', 'medium', 'high', 'critical'];
export const EVENT_STATUSES = ['pending', 'in_review', 'resolved'];

export const EVENT_TYPE_LABELS = {
  intrusion: 'Intrusión',
  motion: 'Movimiento',
  technical: 'Fallo técnico',
  maintenance: 'Mantenimiento',
  other: 'Otro',
};

export const EVENT_SEVERITY_LABELS = {
  low: 'Baja',
  medium: 'Media',
  high: 'Alta',
  critical: 'Crítica',
};

export const EVENT_STATUS_LABELS = {
  pending: 'Pendiente',
  in_review: 'En revisión',
  resolved: 'Resuelto',
};

export const EVENT_LIMITS = {
  titleMin: 3,
  titleMax: 180,
  descriptionMax: 2000,
  searchMax: 180,
  listDefault: 25,
  listMax: 100,
  offsetMax: 1_000_000,
};

const DATE_ONLY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/**
 * @param {unknown} value
 * @returns {boolean}
 */
function isPlainObject(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * @param {unknown} value
 * @returns {string | null}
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

  return normalizeDate(text);
}

/**
 * @param {unknown} payload
 * @returns {{ value: object | null, errors: Array<{ field: string, message: string }> }}
 */
export function validateEventCreate(payload) {
  if (!isPlainObject(payload)) {
    return { value: null, errors: [{ field: 'body', message: 'El cuerpo debe ser un objeto JSON.' }] };
  }

  const errors = [];
  const title = typeof payload.title === 'string' ? payload.title.trim() : '';

  if (title.length < EVENT_LIMITS.titleMin || title.length > EVENT_LIMITS.titleMax) {
    errors.push({
      field: 'title',
      message: `El título debe tener entre ${EVENT_LIMITS.titleMin} y ${EVENT_LIMITS.titleMax} caracteres.`,
    });
  }

  let description = null;

  if (payload.description !== undefined && payload.description !== null) {
    if (typeof payload.description !== 'string') {
      errors.push({ field: 'description', message: 'La descripción debe ser texto.' });
    } else {
      const clean = payload.description.trim();

      if (clean.length > EVENT_LIMITS.descriptionMax) {
        errors.push({
          field: 'description',
          message: `La descripción no puede superar los ${EVENT_LIMITS.descriptionMax} caracteres.`,
        });
      } else {
        description = clean === '' ? null : clean;
      }
    }
  }

  if (!isUuid(payload.cameraId)) {
    errors.push({ field: 'cameraId', message: 'Selecciona una cámara válida.' });
  }

  let recordingId = null;

  if (payload.recordingId !== undefined && payload.recordingId !== null && payload.recordingId !== '') {
    if (!isUuid(payload.recordingId)) {
      errors.push({ field: 'recordingId', message: 'La grabación seleccionada no es válida.' });
    } else {
      recordingId = payload.recordingId;
    }
  }

  if (!EVENT_TYPES.includes(payload.type)) {
    errors.push({
      field: 'type',
      message: `El tipo debe ser uno de: ${EVENT_TYPES.join(', ')}.`,
    });
  }

  if (!EVENT_SEVERITIES.includes(payload.severity)) {
    errors.push({
      field: 'severity',
      message: `La severidad debe ser: ${EVENT_SEVERITIES.join(', ')}.`,
    });
  }

  const status = payload.status ?? 'pending';

  if (!EVENT_STATUSES.includes(status)) {
    errors.push({
      field: 'status',
      message: `El estado debe ser: ${EVENT_STATUSES.join(', ')}.`,
    });
  }

  const occurredAt = normalizeDate(payload.occurredAt ?? new Date());

  if (!occurredAt) {
    errors.push({ field: 'occurredAt', message: 'La fecha del evento no es válida.' });
  }

  return {
    value:
      errors.length === 0
        ? {
            cameraId: payload.cameraId,
            recordingId,
            title,
            description,
            type: payload.type,
            severity: payload.severity,
            status,
            occurredAt,
          }
        : null,
    errors,
  };
}

/**
 * @param {unknown} payload
 * @returns {{ value: object | null, errors: Array<{ field: string, message: string }> }}
 */
export function validateEventUpdate(payload) {
  if (!isPlainObject(payload)) {
    return { value: null, errors: [{ field: 'body', message: 'El cuerpo debe ser un objeto JSON.' }] };
  }

  const errors = [];
  const value = {};

  if (payload.title !== undefined) {
    const title = typeof payload.title === 'string' ? payload.title.trim() : '';

    if (title.length < EVENT_LIMITS.titleMin || title.length > EVENT_LIMITS.titleMax) {
      errors.push({
        field: 'title',
        message: `El título debe tener entre ${EVENT_LIMITS.titleMin} y ${EVENT_LIMITS.titleMax} caracteres.`,
      });
    } else {
      value.title = title;
    }
  }

  if (payload.description !== undefined) {
    if (payload.description !== null && typeof payload.description !== 'string') {
      errors.push({ field: 'description', message: 'La descripción debe ser texto.' });
    } else {
      const clean = typeof payload.description === 'string' ? payload.description.trim() : '';

      if (clean.length > EVENT_LIMITS.descriptionMax) {
        errors.push({
          field: 'description',
          message: `La descripción no puede superar los ${EVENT_LIMITS.descriptionMax} caracteres.`,
        });
      } else {
        value.description = clean === '' ? null : clean;
      }
    }
  }

  if (payload.cameraId !== undefined) {
    if (!isUuid(payload.cameraId)) {
      errors.push({ field: 'cameraId', message: 'Selecciona una cámara válida.' });
    } else {
      value.cameraId = payload.cameraId;
    }
  }

  if (payload.recordingId !== undefined) {
    if (payload.recordingId === null || payload.recordingId === '') {
      value.recordingId = null;
    } else if (!isUuid(payload.recordingId)) {
      errors.push({ field: 'recordingId', message: 'La grabación seleccionada no es válida.' });
    } else {
      value.recordingId = payload.recordingId;
    }
  }

  if (payload.type !== undefined) {
    if (!EVENT_TYPES.includes(payload.type)) {
      errors.push({ field: 'type', message: `El tipo debe ser uno de: ${EVENT_TYPES.join(', ')}.` });
    } else {
      value.type = payload.type;
    }
  }

  if (payload.severity !== undefined) {
    if (!EVENT_SEVERITIES.includes(payload.severity)) {
      errors.push({
        field: 'severity',
        message: `La severidad debe ser: ${EVENT_SEVERITIES.join(', ')}.`,
      });
    } else {
      value.severity = payload.severity;
    }
  }

  if (payload.status !== undefined) {
    if (!EVENT_STATUSES.includes(payload.status)) {
      errors.push({
        field: 'status',
        message: `El estado debe ser: ${EVENT_STATUSES.join(', ')}.`,
      });
    } else {
      value.status = payload.status;
    }
  }

  if (payload.occurredAt !== undefined) {
    const occurredAt = normalizeDate(payload.occurredAt);

    if (!occurredAt) {
      errors.push({ field: 'occurredAt', message: 'La fecha del evento no es válida.' });
    } else {
      value.occurredAt = occurredAt;
    }
  }

  if (Object.keys(value).length === 0 && errors.length === 0) {
    errors.push({
      field: 'body',
      message: 'Indica al menos un campo para actualizar.',
    });
  }

  return { value: errors.length === 0 ? value : null, errors };
}

/**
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
 * @param {Record<string, unknown>} query
 * @returns {{
 *   value: {
 *     search: string, cameraId: string | null, recordingId: string | null,
 *     type: string | null, severity: string | null, status: string | null,
 *     from: string | null, to: string | null, limit: number, offset: number,
 *   } | null,
 *   errors: Array<{ field: string, message: string }>,
 * }}
 */
export function parseEventQuery(query = {}) {
  const errors = [];
  const value = {
    search: '',
    cameraId: null,
    recordingId: null,
    type: null,
    severity: null,
    status: null,
    from: null,
    to: null,
    limit: EVENT_LIMITS.listDefault,
    offset: 0,
  };

  if (query.search !== undefined) {
    if (typeof query.search !== 'string') {
      errors.push({ field: 'search', message: 'La búsqueda debe ser texto.' });
    } else {
      const search = query.search.trim();

      if (search.length > EVENT_LIMITS.searchMax) {
        errors.push({
          field: 'search',
          message: `La búsqueda no puede superar los ${EVENT_LIMITS.searchMax} caracteres.`,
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

  if (query.recordingId !== undefined && query.recordingId !== '') {
    if (!isUuid(query.recordingId)) {
      errors.push({ field: 'recordingId', message: 'La grabación del filtro no es válida.' });
    } else {
      value.recordingId = query.recordingId;
    }
  }

  if (query.type !== undefined && query.type !== '') {
    if (!EVENT_TYPES.includes(query.type)) {
      errors.push({ field: 'type', message: 'El tipo del filtro no es válido.' });
    } else {
      value.type = query.type;
    }
  }

  if (query.severity !== undefined && query.severity !== '') {
    if (!EVENT_SEVERITIES.includes(query.severity)) {
      errors.push({ field: 'severity', message: 'La severidad del filtro no es válida.' });
    } else {
      value.severity = query.severity;
    }
  }

  if (query.status !== undefined && query.status !== '') {
    if (!EVENT_STATUSES.includes(query.status)) {
      errors.push({ field: 'status', message: 'El estado del filtro no es válido.' });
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
    { min: 1, max: EVENT_LIMITS.listMax, fallback: EVENT_LIMITS.listDefault },
    'limit',
    errors,
  );

  value.offset = parseIntegerQuery(
    query.offset,
    { min: 0, max: EVENT_LIMITS.offsetMax, fallback: 0 },
    'offset',
    errors,
  );

  return { value: errors.length === 0 ? value : null, errors };
}
