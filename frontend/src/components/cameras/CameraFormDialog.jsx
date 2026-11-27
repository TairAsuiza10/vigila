import { useState } from 'react';
import { Save } from 'lucide-react';
import {
  CAMERA_LIMITS,
  CAMERA_STATUS_OPTIONS,
  createCameraForm,
  validateCameraForm,
} from '../../utils/cameraForm.js';
import Modal from '../ui/Modal.jsx';

/**
 * Formulario de alta y edición de cámaras.
 * Valida en el cliente antes de enviar y muestra los errores por campo.
 *
 * @param {{
 *   camera: object | null,
 *   onClose: () => void,
 *   onSubmit: (values: {
 *     name: string,
 *     location: string,
 *     description: string | null,
 *     status: string,
 *   }) => Promise<void>,
 * }} props
 */
export default function CameraFormDialog({ camera, onClose, onSubmit }) {
  const isEditing = Boolean(camera);
  const [form, setForm] = useState(() => createCameraForm(camera));
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const nameErrorId = 'camera-name-error';
  const locationErrorId = 'camera-location-error';
  const descriptionErrorId = 'camera-description-error';

  /**
   * @param {import('react').ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>} event
   */
  function handleChange(event) {
    const { name, value } = event.target;

    setForm((previous) => ({ ...previous, [name]: value }));

    if (errors[name]) {
      setErrors((previous) => {
        const next = { ...previous };
        delete next[name];
        return next;
      });
    }
  }

  /**
   * @param {import('react').FormEvent<HTMLFormElement>} event
   */
  async function handleSubmit(event) {
    event.preventDefault();

    const { values, errors: validationErrors, valid } = validateCameraForm(form);

    if (!valid) {
      setErrors(validationErrors);
      setServerError(null);
      return;
    }

    setSubmitting(true);
    setServerError(null);

    try {
      await onSubmit(values);
    } catch (requestError) {
      const fieldErrors = {};

      for (const detail of requestError.details ?? []) {
        if (detail?.field && detail?.message) {
          fieldErrors[detail.field] = detail.message;
        }
      }

      if (Object.keys(fieldErrors).length > 0) {
        setErrors(fieldErrors);
      } else {
        setServerError(requestError.message ?? 'No se pudo guardar la cámara.');
      }

      setSubmitting(false);
    }
  }

  return (
    <Modal
      title={isEditing ? 'Editar cámara' : 'Nueva cámara'}
      description={
        isEditing
          ? 'Actualiza los datos administrativos de la cámara simulada.'
          : 'Registra una cámara simulada. No se conectará ningún dispositivo físico.'
      }
      onClose={submitting ? () => {} : onClose}
      footer={
        <>
          <button type="button" className="button" onClick={onClose} disabled={submitting}>
            Cancelar
          </button>
          <button type="submit" form="camera-form" className="button button--primary" disabled={submitting}>
            <Save size={15} aria-hidden="true" />
            {submitting ? 'Guardando…' : isEditing ? 'Guardar cambios' : 'Registrar cámara'}
          </button>
        </>
      }
    >
      <form id="camera-form" className="form" onSubmit={handleSubmit} noValidate>
        {serverError ? (
          <p className="inline-alert inline-alert--danger" role="alert">
            {serverError}
          </p>
        ) : null}

        <div className="field">
          <label className="field__label" htmlFor="camera-name">
            Nombre <span className="field__required">*</span>
          </label>
          <input
            id="camera-name"
            className="input"
            name="name"
            type="text"
            value={form.name}
            onChange={handleChange}
            maxLength={CAMERA_LIMITS.nameMax}
            autoComplete="off"
            required
            aria-invalid={errors.name ? 'true' : undefined}
            aria-describedby={errors.name ? nameErrorId : undefined}
          />
          {errors.name ? (
            <p id={nameErrorId} className="field__error">
              {errors.name}
            </p>
          ) : null}
        </div>

        <div className="field">
          <label className="field__label" htmlFor="camera-location">
            Ubicación <span className="field__required">*</span>
          </label>
          <input
            id="camera-location"
            className="input"
            name="location"
            type="text"
            value={form.location}
            onChange={handleChange}
            maxLength={CAMERA_LIMITS.locationMax}
            autoComplete="off"
            required
            aria-invalid={errors.location ? 'true' : undefined}
            aria-describedby={errors.location ? locationErrorId : undefined}
          />
          {errors.location ? (
            <p id={locationErrorId} className="field__error">
              {errors.location}
            </p>
          ) : null}
        </div>

        <div className="field">
          <label className="field__label" htmlFor="camera-description">
            Descripción <span className="field__optional">(opcional)</span>
          </label>
          <textarea
            id="camera-description"
            className="input textarea"
            name="description"
            rows={3}
            value={form.description}
            onChange={handleChange}
            maxLength={CAMERA_LIMITS.descriptionMax}
            aria-invalid={errors.description ? 'true' : undefined}
            aria-describedby={errors.description ? descriptionErrorId : undefined}
          />
          {errors.description ? (
            <p id={descriptionErrorId} className="field__error">
              {errors.description}
            </p>
          ) : (
            <p className="field__hint">
              Máximo {CAMERA_LIMITS.descriptionMax} caracteres ({form.description.length}/
              {CAMERA_LIMITS.descriptionMax}).
            </p>
          )}
        </div>

        <div className="field">
          <label className="field__label" htmlFor="camera-status">
            Estado administrativo
          </label>
          <select
            id="camera-status"
            className="input select"
            name="status"
            value={form.status}
            onChange={handleChange}
          >
            {CAMERA_STATUS_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          <p className="field__hint">
            Indica si la cámara está habilitada en el registro. No implica una transmisión activa.
          </p>
        </div>
      </form>
    </Modal>
  );
}
