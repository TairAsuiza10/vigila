import { formatTimestamp } from './format.js';
import { fromDateTimeLocalValue, toDateTimeLocalValue } from './recordings.js';

export const EVENT_TYPE_OPTIONS = [
  { value: 'intrusion', label: 'Intrusión' },
  { value: 'motion', label: 'Movimiento' },
  { value: 'technical', label: 'Fallo técnico' },
  { value: 'maintenance', label: 'Mantenimiento' },
  { value: 'other', label: 'Otro' },
];

export const EVENT_SEVERITY_OPTIONS = [
  { value: 'low', label: 'Baja' },
  { value: 'medium', label: 'Media' },
  { value: 'high', label: 'Alta' },
  { value: 'critical', label: 'Crítica' },
];

export const EVENT_STATUS_OPTIONS = [
  { value: 'pending', label: 'Pendiente' },
  { value: 'in_review', label: 'En revisión' },
  { value: 'resolved', label: 'Resuelto' },
];

export const EVENT_LIMITS = {
  titleMin: 3,
  titleMax: 180,
  descriptionMax: 2000,
  listPageSize: 25,
};

/**
 * @param {string | null | undefined} type
 * @returns {string}
 */
export function eventTypeLabel(type) {
  return EVENT_TYPE_OPTIONS.find((option) => option.value === type)?.label ?? 'Desconocido';
}

/**
 * @param {string | null | undefined} status
 * @returns {{ label: string, tone: 'neutral' | 'success' | 'warning' | 'danger' }}
 */
export function describeEventStatus(status) {
  switch (status) {
    case 'pending':
      return { label: 'Pendiente', tone: 'warning' };
    case 'in_review':
      return { label: 'En revisión', tone: 'neutral' };
    case 'resolved':
      return { label: 'Resuelto', tone: 'success' };
    default:
      return { label: 'Desconocido', tone: 'neutral' };
  }
}

/**
 * @param {string | null | undefined} severity
 * @returns {{ label: string, tone: 'neutral' | 'success' | 'warning' | 'danger' }}
 */
export function describeEventSeverity(severity) {
  switch (severity) {
    case 'low':
      return { label: 'Baja', tone: 'neutral' };
    case 'medium':
      return { label: 'Media', tone: 'warning' };
    case 'high':
      return { label: 'Alta', tone: 'danger' };
    case 'critical':
      return { label: 'Crítica', tone: 'danger' };
    default:
      return { label: 'Desconocida', tone: 'neutral' };
  }
}

/**
 * @param {object | null} [event]
 * @returns {{
 *   cameraId: string, recordingId: string, title: string, description: string,
 *   type: string, severity: string, status: string, occurredAt: string,
 * }}
 */
export function createEventForm(event = null) {
  return {
    cameraId: event?.cameraId ?? '',
    recordingId: event?.recordingId ?? '',
    title: event?.title ?? '',
    description: event?.description ?? '',
    type: event?.type ?? 'motion',
    severity: event?.severity ?? 'medium',
    status: event?.status ?? 'pending',
    occurredAt: toDateTimeLocalValue(event?.occurredAt ?? new Date()),
  };
}

/**
 * @param {ReturnType<typeof createEventForm>} form
 * @returns {{ values: object | null, errors: Record<string, string>, valid: boolean }}
 */
export function validateEventForm(form) {
  const errors = {};
  const title = typeof form.title === 'string' ? form.title.trim() : '';
  const description = typeof form.description === 'string' ? form.description.trim() : '';
  const occurredAt = fromDateTimeLocalValue(form.occurredAt);

  if (title.length < EVENT_LIMITS.titleMin) {
    errors.title = `El título debe tener al menos ${EVENT_LIMITS.titleMin} caracteres.`;
  } else if (title.length > EVENT_LIMITS.titleMax) {
    errors.title = `El título no puede superar los ${EVENT_LIMITS.titleMax} caracteres.`;
  }

  if (description.length > EVENT_LIMITS.descriptionMax) {
    errors.description = `La descripción no puede superar los ${EVENT_LIMITS.descriptionMax} caracteres.`;
  }

  if (!form.cameraId) {
    errors.cameraId = 'Selecciona una cámara.';
  }

  if (!EVENT_TYPE_OPTIONS.some((option) => option.value === form.type)) {
    errors.type = 'Selecciona un tipo válido.';
  }

  if (!EVENT_SEVERITY_OPTIONS.some((option) => option.value === form.severity)) {
    errors.severity = 'Selecciona una severidad válida.';
  }

  if (!EVENT_STATUS_OPTIONS.some((option) => option.value === form.status)) {
    errors.status = 'Selecciona un estado válido.';
  }

  if (!occurredAt) {
    errors.occurredAt = 'Indica una fecha válida.';
  }

  const valid = Object.keys(errors).length === 0;

  return {
    values: valid
      ? {
          cameraId: form.cameraId,
          recordingId: form.recordingId || null,
          title,
          description: description === '' ? null : description,
          type: form.type,
          severity: form.severity,
          status: form.status,
          occurredAt,
        }
      : null,
    errors,
    valid,
  };
}

export { formatTimestamp };
