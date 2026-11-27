/**
 * Formateadores y validaciones puras del módulo de grabaciones.
 * Sin React ni acceso al DOM, para poder probarlas con node:test.
 */

export const RECORDING_LIMITS = {
  titleMax: 180,
  listPageSize: 24,
};

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * @param {unknown} seconds
 * @returns {string}
 */
export function formatDuration(seconds) {
  if (typeof seconds !== 'number' || !Number.isFinite(seconds) || seconds < 0) {
    return '—';
  }

  const total = Math.round(seconds);
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const remaining = total % 60;

  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, '0')}:${String(remaining).padStart(2, '0')}`;
  }

  return `${minutes}:${String(remaining).padStart(2, '0')}`;
}

/**
 * @param {unknown} bytes
 * @returns {string}
 */
export function formatFileSize(bytes) {
  if (typeof bytes !== 'number' || !Number.isFinite(bytes) || bytes < 0) {
    return '—';
  }

  if (bytes < 1024) {
    return `${Math.round(bytes)} B`;
  }

  const units = ['KB', 'MB', 'GB', 'TB'];
  let value = bytes / 1024;
  let unit = 0;

  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit += 1;
  }

  const decimals = value >= 100 ? 0 : value >= 10 ? 1 : 2;
  return `${value.toFixed(decimals)} ${units[unit]}`;
}

/**
 * @param {unknown} width
 * @param {unknown} height
 * @returns {string}
 */
export function formatResolution(width, height) {
  if (
    typeof width !== 'number' ||
    typeof height !== 'number' ||
    !Number.isInteger(width) ||
    !Number.isInteger(height) ||
    width <= 0 ||
    height <= 0
  ) {
    return '—';
  }

  return `${width} × ${height}`;
}

/**
 * Convierte una fecha ISO a un valor compatible con <input type="datetime-local">.
 *
 * @param {string | Date | null | undefined} value
 * @returns {string}
 */
export function toDateTimeLocalValue(value) {
  if (value === null || value === undefined || value === '') {
    return '';
  }

  const date = value instanceof Date ? value : new Date(value);

  if (Number.isNaN(date.getTime())) {
    return '';
  }

  const pad = (number) => String(number).padStart(2, '0');

  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours(),
  )}:${pad(date.getMinutes())}`;
}

/**
 * @param {string} value Valor de datetime-local.
 * @returns {string | null} Fecha ISO o null si no es válida.
 */
export function fromDateTimeLocalValue(value) {
  if (typeof value !== 'string' || value.trim() === '') {
    return null;
  }

  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

/**
 * @param {string | null | undefined} status
 * @returns {{ label: string, tone: 'success' | 'warning' | 'danger' | 'neutral' }}
 */
export function describeRecordingStatus(status) {
  switch (status) {
    case 'ready':
      return { label: 'Disponible', tone: 'success' };
    case 'processing':
      return { label: 'Procesando', tone: 'warning' };
    case 'failed':
      return { label: 'Con error', tone: 'danger' };
    default:
      return { label: 'Desconocido', tone: 'neutral' };
  }
}

/**
 * @param {object | null} recording
 * @returns {{ title: string, cameraId: string, recordedAt: string }}
 */
export function createRecordingForm(recording) {
  return {
    title: recording?.title ?? '',
    cameraId: recording?.cameraId ?? '',
    recordedAt: toDateTimeLocalValue(recording?.recordedAt ?? new Date()),
  };
}

/**
 * @param {{ title: string, cameraId: string, recordedAt: string }} form
 * @returns {{
 *   values: { title: string, cameraId: string, recordedAt: string } | null,
 *   errors: Record<string, string>,
 *   valid: boolean,
 * }}
 */
export function validateRecordingForm(form) {
  const errors = {};
  const title = typeof form?.title === 'string' ? form.title.trim() : '';
  const cameraId = typeof form?.cameraId === 'string' ? form.cameraId.trim() : '';
  const recordedAt = fromDateTimeLocalValue(form?.recordedAt ?? '');

  if (title === '') {
    errors.title = 'El título es obligatorio.';
  } else if (title.length > RECORDING_LIMITS.titleMax) {
    errors.title = `El título no puede superar los ${RECORDING_LIMITS.titleMax} caracteres.`;
  }

  if (!UUID_PATTERN.test(cameraId)) {
    errors.cameraId = 'Selecciona una cámara válida.';
  }

  if (!recordedAt) {
    errors.recordedAt = 'Indica una fecha de grabación válida.';
  }

  const valid = Object.keys(errors).length === 0;

  return {
    values: valid ? { title, cameraId, recordedAt } : null,
    errors,
    valid,
  };
}
