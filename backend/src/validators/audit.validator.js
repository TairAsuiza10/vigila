/**
 * Validación de filtros de auditoría.
 */

import { isUuid } from './camera.validator.js';

export const AUDIT_LIMITS = {
  searchMax: 254,
  actionMax: 80,
  listDefault: 50,
  listMax: 200,
  offsetMax: 1_000_000,
};

const DATE_ONLY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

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
    return Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== text
      ? null
      : text;
  }

  const date = new Date(text);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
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
 *     search: string, action: string | null, userId: string | null,
 *     from: string | null, to: string | null, limit: number, offset: number,
 *   } | null,
 *   errors: Array<{ field: string, message: string }>,
 * }}
 */
export function parseAuditQuery(query = {}) {
  const errors = [];
  const value = {
    search: '',
    action: null,
    userId: null,
    from: null,
    to: null,
    limit: AUDIT_LIMITS.listDefault,
    offset: 0,
  };

  if (query.search !== undefined) {
    if (typeof query.search !== 'string') {
      errors.push({ field: 'search', message: 'La búsqueda debe ser texto.' });
    } else {
      const search = query.search.trim();

      if (search.length > AUDIT_LIMITS.searchMax) {
        errors.push({
          field: 'search',
          message: `La búsqueda no puede superar los ${AUDIT_LIMITS.searchMax} caracteres.`,
        });
      } else {
        value.search = search;
      }
    }
  }

  if (query.action !== undefined && query.action !== '') {
    if (typeof query.action !== 'string' || query.action.length > AUDIT_LIMITS.actionMax) {
      errors.push({ field: 'action', message: 'La acción del filtro no es válida.' });
    } else {
      value.action = query.action.trim();
    }
  }

  if (query.userId !== undefined && query.userId !== '') {
    if (!isUuid(query.userId)) {
      errors.push({ field: 'userId', message: 'El usuario del filtro no es válido.' });
    } else {
      value.userId = query.userId;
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
    { min: 1, max: AUDIT_LIMITS.listMax, fallback: AUDIT_LIMITS.listDefault },
    'limit',
    errors,
  );

  value.offset = parseIntegerQuery(
    query.offset,
    { min: 0, max: AUDIT_LIMITS.offsetMax, fallback: 0 },
    'offset',
    errors,
  );

  return { value: errors.length === 0 ? value : null, errors };
}
