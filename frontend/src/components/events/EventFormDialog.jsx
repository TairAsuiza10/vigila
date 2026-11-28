import { useState } from 'react';
import { Save } from 'lucide-react';
import { useRecordings } from '../../hooks/useRecordings.js';
import {
  EVENT_LIMITS,
  EVENT_SEVERITY_OPTIONS,
  EVENT_STATUS_OPTIONS,
  EVENT_TYPE_OPTIONS,
  createEventForm,
  validateEventForm,
} from '../../utils/events.js';
import Modal from '../ui/Modal.jsx';

/**
 * Formulario de registro y edición de eventos.
 *
 * @param {{
 *   event: object | null,
 *   cameras: Array<object>,
 *   onClose: () => void,
 *   onSubmit: (values: object) => Promise<void>,
 * }} props
 */
export default function EventFormDialog({ event, cameras, onClose, onSubmit }) {
  const isEditing = Boolean(event);
  const [form, setForm] = useState(() => createEventForm(event));
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const { recordings } = useRecordings({
    cameraId: form.cameraId || null,
    status: 'ready',
    limit: 100,
  });

  const availableRecordings = form.cameraId
    ? recordings.filter((recording) => recording.cameraId === form.cameraId)
    : [];

  function handleChange(target) {
    const { name, value, type, checked } = target;
    const nextValue = type === 'checkbox' ? checked : value;

    setForm((previous) => {
      const next = { ...previous, [name]: nextValue };

      if (name === 'cameraId') {
        const stillMatches = availableRecordings.some(
          (recording) => recording.id === previous.recordingId && recording.cameraId === nextValue,
        );
        next.recordingId = stillMatches ? previous.recordingId : '';
      }

      return next;
    });

    setErrors((previous) => {
      const next = { ...previous };
      delete next[name];
      return next;
    });
  }

  async function handleSubmit(submitEvent) {
    submitEvent.preventDefault();
    const validation = validateEventForm(form);

    if (!validation.valid) {
      setErrors(validation.errors);
      setServerError(null);
      return;
    }

    setSubmitting(true);
    setServerError(null);

    try {
      await onSubmit(validation.values);
    } catch (error) {
      const fieldErrors = {};

      for (const detail of error.details ?? []) {
        if (detail?.field && detail?.message) {
          fieldErrors[detail.field] = detail.message;
        }
      }

      if (Object.keys(fieldErrors).length > 0) {
        setErrors(fieldErrors);
      } else {
        setServerError(error.message ?? 'No se pudo guardar el evento.');
      }

      setSubmitting(false);
    }
  }

  return (
    <Modal
      title={isEditing ? 'Editar evento' : 'Registrar evento'}
      description="Incidencia registrada manualmente. No hay detección automática ni inteligencia artificial."
      size="wide"
      onClose={submitting ? () => {} : onClose}
      footer={
        <>
          <button type="button" className="button" onClick={onClose} disabled={submitting}>
            Cancelar
          </button>
          <button
            type="submit"
            form="event-form"
            className="button button--primary"
            disabled={submitting}
          >
            <Save size={15} aria-hidden="true" />
            {submitting ? 'Guardando…' : isEditing ? 'Guardar cambios' : 'Registrar evento'}
          </button>
        </>
      }
    >
      <form id="event-form" className="form" onSubmit={handleSubmit} noValidate>
        {serverError ? (
          <p className="inline-alert inline-alert--danger" role="alert">
            {serverError}
          </p>
        ) : null}

        <div className="form-row">
          <div className="field">
            <label className="field__label" htmlFor="event-camera">
              Cámara <span className="field__required">*</span>
            </label>
            <select
              id="event-camera"
              className="input select"
              name="cameraId"
              value={form.cameraId}
              onChange={(changeEvent) => handleChange(changeEvent.target)}
              disabled={submitting}
              aria-invalid={errors.cameraId ? 'true' : undefined}
            >
              <option value="">Selecciona una cámara</option>
              {cameras.map((camera) => (
                <option key={camera.id} value={camera.id}>
                  {camera.name} · {camera.location}
                </option>
              ))}
            </select>
            {errors.cameraId ? <p className="field__error">{errors.cameraId}</p> : null}
          </div>

          <div className="field">
            <label className="field__label" htmlFor="event-recording">
              Grabación asociada <span className="field__optional">(opcional)</span>
            </label>
            <select
              id="event-recording"
              className="input select"
              name="recordingId"
              value={form.recordingId}
              onChange={(changeEvent) => handleChange(changeEvent.target)}
              disabled={submitting || availableRecordings.length === 0}
            >
              <option value="">Sin grabación</option>
              {availableRecordings.map((recording) => (
                <option key={recording.id} value={recording.id}>
                  {recording.title}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="field">
          <label className="field__label" htmlFor="event-title">
            Título <span className="field__required">*</span>
          </label>
          <input
            id="event-title"
            className="input"
            name="title"
            type="text"
            value={form.title}
            maxLength={EVENT_LIMITS.titleMax}
            onChange={(changeEvent) => handleChange(changeEvent.target)}
            disabled={submitting}
            required
            aria-invalid={errors.title ? 'true' : undefined}
          />
          {errors.title ? <p className="field__error">{errors.title}</p> : null}
        </div>

        <div className="field">
          <label className="field__label" htmlFor="event-description">
            Descripción <span className="field__optional">(opcional)</span>
          </label>
          <textarea
            id="event-description"
            className="input textarea"
            name="description"
            rows={3}
            value={form.description}
            maxLength={EVENT_LIMITS.descriptionMax}
            onChange={(changeEvent) => handleChange(changeEvent.target)}
            disabled={submitting}
            aria-invalid={errors.description ? 'true' : undefined}
          />
          {errors.description ? <p className="field__error">{errors.description}</p> : null}
        </div>

        <div className="form-row form-row--three">
          <div className="field">
            <label className="field__label" htmlFor="event-type">
              Tipo
            </label>
            <select
              id="event-type"
              className="input select"
              name="type"
              value={form.type}
              onChange={(changeEvent) => handleChange(changeEvent.target)}
              disabled={submitting}
            >
              {EVENT_TYPE_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label className="field__label" htmlFor="event-severity">
              Severidad
            </label>
            <select
              id="event-severity"
              className="input select"
              name="severity"
              value={form.severity}
              onChange={(changeEvent) => handleChange(changeEvent.target)}
              disabled={submitting}
            >
              {EVENT_SEVERITY_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label className="field__label" htmlFor="event-status">
              Estado
            </label>
            <select
              id="event-status"
              className="input select"
              name="status"
              value={form.status}
              onChange={(changeEvent) => handleChange(changeEvent.target)}
              disabled={submitting}
            >
              {EVENT_STATUS_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="field">
          <label className="field__label" htmlFor="event-occurred-at">
            Fecha del evento <span className="field__required">*</span>
          </label>
          <input
            id="event-occurred-at"
            className="input"
            name="occurredAt"
            type="datetime-local"
            value={form.occurredAt}
            onChange={(changeEvent) => handleChange(changeEvent.target)}
            disabled={submitting}
            required
            aria-invalid={errors.occurredAt ? 'true' : undefined}
          />
          {errors.occurredAt ? <p className="field__error">{errors.occurredAt}</p> : null}
        </div>
      </form>
    </Modal>
  );
}
