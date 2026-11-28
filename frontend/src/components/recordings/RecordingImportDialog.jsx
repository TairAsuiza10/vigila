import { useState } from 'react';
import { Upload } from 'lucide-react';
import {
  fromDateTimeLocalValue,
  RECORDING_LIMITS,
  toDateTimeLocalValue,
} from '../../utils/recordings.js';
import Modal from '../ui/Modal.jsx';

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * @param {File} file
 * @returns {string}
 */
function titleFromFile(file) {
  const dot = file.name.lastIndexOf('.');
  const base = dot > 0 ? file.name.slice(0, dot) : file.name;
  return base.replace(/[_-]+/g, ' ').trim().slice(0, RECORDING_LIMITS.titleMax);
}

/**
 * Diálogo de importación de un video local asociado a una cámara.
 *
 * @param {{
 *   cameras: Array<object>,
 *   onClose: () => void,
 *   onSubmit: (
 *     values: { file: File, cameraId: string, title: string, recordedAt: string },
 *     options: { onProgress: (fraction: number) => void },
 *   ) => Promise<void>,
 * }} props
 */
export default function RecordingImportDialog({ cameras, onClose, onSubmit }) {
  const [file, setFile] = useState(null);
  const [cameraId, setCameraId] = useState('');
  const [title, setTitle] = useState('');
  const [titleTouched, setTitleTouched] = useState(false);
  const [recordedAt, setRecordedAt] = useState(() => toDateTimeLocalValue(new Date()));
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [progress, setProgress] = useState(0);

  /**
   * @param {import('react').ChangeEvent<HTMLInputElement>} event
   */
  function handleFileChange(event) {
    const selected = event.target.files?.[0] ?? null;
    setFile(selected);
    setErrors((previous) => {
      const next = { ...previous };
      delete next.file;
      return next;
    });

    if (selected && !titleTouched) {
      setTitle(titleFromFile(selected));
    }
  }

  function validate() {
    const nextErrors = {};
    const cleanTitle = title.trim();

    if (!file) {
      nextErrors.file = 'Selecciona un archivo de video.';
    }

    if (!UUID_PATTERN.test(cameraId)) {
      nextErrors.cameraId = 'Selecciona la cámara de la grabación.';
    }

    if (cleanTitle.length > RECORDING_LIMITS.titleMax) {
      nextErrors.title = `El título no puede superar los ${RECORDING_LIMITS.titleMax} caracteres.`;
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
    setProgress(0);
    setServerError(null);

    try {
      await onSubmit(
        {
          file,
          cameraId,
          title: validation.cleanTitle,
          recordedAt: validation.isoDate,
        },
        { onProgress: setProgress },
      );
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
        setServerError(error.message ?? 'No se pudo importar el video.');
      }

      setSubmitting(false);
    }
  }

  return (
    <Modal
      title="Importar grabación"
      description="El archivo se copia a storage/recordings. FFprobe y FFmpeg procesan los metadatos y la miniatura en segundo plano."
      onClose={submitting ? () => {} : onClose}
      footer={
        <>
          <button type="button" className="button" onClick={onClose} disabled={submitting}>
            Cancelar
          </button>
          <button
            type="submit"
            form="recording-import-form"
            className="button button--primary"
            disabled={submitting}
          >
            <Upload size={15} aria-hidden="true" />
            {submitting ? 'Subiendo…' : 'Importar video'}
          </button>
        </>
      }
    >
      <form id="recording-import-form" className="form" onSubmit={handleSubmit} noValidate>
        {serverError ? (
          <p className="inline-alert inline-alert--danger" role="alert">
            {serverError}
          </p>
        ) : null}

        <div className="field">
          <label className="field__label" htmlFor="recording-file">
            Archivo de video <span className="field__required">*</span>
          </label>
          <input
            id="recording-file"
            className="input"
            type="file"
            accept=".mp4,.m4v,.mov,.webm,.mkv,.avi,video/mp4,video/webm,video/quicktime,video/x-matroska,video/x-msvideo"
            onChange={handleFileChange}
            disabled={submitting}
            aria-invalid={errors.file ? 'true' : undefined}
            aria-describedby={errors.file ? 'recording-file-error' : 'recording-file-hint'}
          />
          {errors.file ? (
            <p id="recording-file-error" className="field__error">
              {errors.file}
            </p>
          ) : (
            <p id="recording-file-hint" className="field__hint">
              Formatos: MP4, M4V, MOV, WebM, MKV o AVI. El límite de tamaño lo define el
              backend (250 MB por defecto).
            </p>
          )}
        </div>

        <div className="field">
          <label className="field__label" htmlFor="recording-camera">
            Cámara <span className="field__required">*</span>
          </label>
          <select
            id="recording-camera"
            className="input select"
            value={cameraId}
            onChange={(event) => {
              setCameraId(event.target.value);
              setErrors((previous) => ({ ...previous, cameraId: undefined }));
            }}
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
          {cameras.length === 0 ? (
            <p className="field__hint">
              No hay cámaras registradas. Crea una en la vista Cámaras antes de importar.
            </p>
          ) : null}
        </div>

        <div className="field">
          <label className="field__label" htmlFor="recording-title">
            Título <span className="field__optional">(opcional)</span>
          </label>
          <input
            id="recording-title"
            className="input"
            type="text"
            value={title}
            maxLength={RECORDING_LIMITS.titleMax}
            onChange={(event) => {
              setTitle(event.target.value);
              setTitleTouched(true);
              setErrors((previous) => ({ ...previous, title: undefined }));
            }}
            disabled={submitting}
            placeholder="Se usa el nombre del archivo"
            aria-invalid={errors.title ? 'true' : undefined}
          />
          {errors.title ? <p className="field__error">{errors.title}</p> : null}
        </div>

        <div className="field">
          <label className="field__label" htmlFor="recording-date">
            Fecha de grabación <span className="field__required">*</span>
          </label>
          <input
            id="recording-date"
            className="input"
            type="datetime-local"
            value={recordedAt}
            onChange={(event) => {
              setRecordedAt(event.target.value);
              setErrors((previous) => ({ ...previous, recordedAt: undefined }));
            }}
            disabled={submitting}
            aria-invalid={errors.recordedAt ? 'true' : undefined}
          />
          {errors.recordedAt ? <p className="field__error">{errors.recordedAt}</p> : null}
        </div>

        {submitting ? (
          <div className="upload-progress">
            <div className="upload-progress__label">
              <span>Subiendo archivo…</span>
              <span>{Math.round(progress * 100)} %</span>
            </div>
            <div
              className="upload-progress__track"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(progress * 100)}
            >
              <span
                className="upload-progress__bar"
                style={{ width: `${Math.round(progress * 100)}%` }}
              />
            </div>
            <p className="field__hint">
              Al completar la subida, el procesamiento continúa en segundo plano.
            </p>
          </div>
        ) : null}
      </form>
    </Modal>
  );
}
