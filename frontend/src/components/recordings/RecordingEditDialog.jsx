import { useState } from 'react';
import { Save } from 'lucide-react';
import {
  fromDateTimeLocalValue,
  RECORDING_LIMITS,
  toDateTimeLocalValue,
} from '../../utils/recordings.js';
import Modal from '../ui/Modal.jsx';

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Diálogo para editar los metadatos editables de una grabación (título, cámara y fecha).
 *
 * @param {{
 *   recording: object,
 *   cameras: Array<object>,
 *   onClose: () => void,
 *   onSubmit: (values: { title: string, cameraId: string, recordedAt: string }) => Promise<void>,
 * }} props
 */
export default function RecordingEditDialog({ recording, cameras, onClose, onSubmit }) {
  const [title, setTitle] = useState(recording.title ?? '');
  const [cameraId, setCameraId] = useState(recording.cameraId ?? '');
  const [recordedAt, setRecordedAt] = useState(() =>
    toDateTimeLocalValue(recording.recordedAt),
  );
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  function validate() {
    const nextErrors = {};
    const cleanTitle = title.trim();

    if (cleanTitle.length === 0) {
      nextErrors.title = 'El título es obligatorio.';
    } else if (cleanTitle.length > RECORDING_LIMITS.titleMax) {
      nextErrors.title = `El título no puede superar los ${RECORDING_LIMITS.titleMax} caracteres.`;
    }

    if (!UUID_PATTERN.test(cameraId)) {
      nextErrors.cameraId = 'Selecciona una cámara válida.';
    }

    const isoDate = fromDateTimeLocalValue(recordedAt);

    if (!isoDate) {
      nextErrors.recordedAt = 'Indica una fecha de grabación válida.';
    }

    return { errors: nextErrors, cleanTitle, isoDate };
  }

  /**
   * @param {import('react').FormEvent<HTMLFormElement>} event
   */
  async function handleSubmit(event) {
    event.preventDefault();

    const validation = validate();

    if (Object.keys(validation.errors).length > 0) {
      setErrors(validation.errors);
      setServerError(null);
      return;
    }

    setSubmitting(true);
    setServerError(null);

    try {
      await onSubmit({
        title: validation.cleanTitle,
        cameraId,
        recordedAt: validation.isoDate,
      });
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
        setServerError(error.message ?? 'No se pudieron guardar los cambios.');
      }

      setSubmitting(false);
    }
  }

  return (
    <Modal
      title="Editar grabación"
      description="Actualiza el título, la cámara asociada o la fecha de grabación."
      onClose={submitting ? () => {} : onClose}
      footer={
        <>
          <button type="button" className="button" onClick={onClose} disabled={submitting}>
            Cancelar
          </button>
          <button
            type="submit"
            form="recording-edit-form"
            className="button button--primary"
            disabled={submitting}
          >
            <Save size={15} aria-hidden="true" />
            {submitting ? 'Guardando…' : 'Guardar cambios'}
          </button>
        </>
      }
    >
      <form id="recording-edit-form" className="form" onSubmit={handleSubmit} noValidate>
        {serverError ? (
          <p className="inline-alert inline-alert--danger" role="alert">
            {serverError}
          </p>
        ) : null}

        <div className="field">
          <label className="field__label" htmlFor="recording-edit-title">
            Título
          </label>
          <input
            id="recording-edit-title"
            className="input"
            type="text"
            value={title}
            maxLength={RECORDING_LIMITS.titleMax}
            onChange={(event) => {
              setTitle(event.target.value);
              setErrors((previous) => ({ ...previous, title: undefined }));
            }}
            disabled={submitting}
            required
          />
          {errors.title ? <p className="field__error">{errors.title}</p> : null}
        </div>

        <div className="field">
          <label className="field__label" htmlFor="recording-edit-camera">
            Cámara asociada
          </label>
          <select
            id="recording-edit-camera"
            className="input select"
            value={cameraId}
            onChange={(event) => {
              setCameraId(event.target.value);
              setErrors((previous) => ({ ...previous, cameraId: undefined }));
            }}
            disabled={submitting}
            required
          >
            <option value="">Selecciona una cámara</option>
            {cameras.map((camera) => (
              <option key={camera.id} value={camera.id}>
                {camera.name} ({camera.location})
              </option>
            ))}
          </select>
          {errors.cameraId ? <p className="field__error">{errors.cameraId}</p> : null}
        </div>

        <div className="field">
          <label className="field__label" htmlFor="recording-edit-date">
            Fecha de grabación
          </label>
          <input
            id="recording-edit-date"
            className="input"
            type="datetime-local"
            value={recordedAt}
            onChange={(event) => {
              setRecordedAt(event.target.value);
              setErrors((previous) => ({ ...previous, recordedAt: undefined }));
            }}
            disabled={submitting}
            required
          />
          {errors.recordedAt ? <p className="field__error">{errors.recordedAt}</p> : null}
        </div>
      </form>
    </Modal>
  );
}
