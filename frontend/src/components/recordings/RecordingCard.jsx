import { AlertTriangle, Film, Loader2, Pencil, Play, Trash2 } from 'lucide-react';
import {
  describeRecordingStatus,
  formatDuration,
  formatFileSize,
  formatResolution,
} from '../../utils/recordings.js';
import { formatTimestamp, PLACEHOLDER } from '../../utils/format.js';
import StatusBadge from '../ui/StatusBadge.jsx';

/**
 * Tarjeta de una grabación local con miniatura, metadatos y acciones.
 *
 * @param {{
 *   recording: object,
 *   onPlay: (recording: object) => void,
 *   onEdit: (recording: object) => void,
 *   onDelete: (recording: object) => void,
 * }} props
 */
export default function RecordingCard({ recording, canWrite = true, onPlay, onEdit, onDelete }) {
  const status = describeRecordingStatus(recording.status);
  const isReady = recording.status === 'ready';

  return (
    <article className={`recording-card recording-card--${recording.status}`}>
      <div className="recording-card__preview">
        {recording.thumbnailUrl ? (
          <img
            className="recording-card__thumbnail"
            src={recording.thumbnailUrl}
            alt={`Miniatura de ${recording.title}`}
            loading="lazy"
          />
        ) : (
          <span className="recording-card__placeholder" aria-hidden="true">
            {recording.status === 'processing' ? (
              <Loader2 size={26} className="spin" />
            ) : (
              <Film size={26} />
            )}
          </span>
        )}

        <div className="recording-card__overlay">
          <StatusBadge tone={status.tone}>{status.label}</StatusBadge>
          <span className="recording-card__duration">
            {formatDuration(recording.durationSeconds)}
          </span>
        </div>
      </div>

      <div className="recording-card__body">
        <div className="recording-card__heading">
          <h3 className="recording-card__title" title={recording.title}>
            {recording.title}
          </h3>
          <p className="recording-card__camera">{recording.cameraName}</p>
        </div>

        <dl className="recording-card__meta">
          <div>
            <dt>Fecha</dt>
            <dd>
              <time dateTime={recording.recordedAt}>{formatTimestamp(recording.recordedAt)}</time>
            </dd>
          </div>
          <div>
            <dt>Resolución</dt>
            <dd>{formatResolution(recording.width, recording.height)}</dd>
          </div>
          <div>
            <dt>Tamaño</dt>
            <dd>{formatFileSize(recording.sizeBytes)}</dd>
          </div>
          <div>
            <dt>Formato</dt>
            <dd>{recording.format ? recording.format.toUpperCase() : PLACEHOLDER}</dd>
          </div>
        </dl>

        {recording.status === 'processing' ? (
          <p className="recording-card__note" role="status">
            <Loader2 size={13} className="spin" aria-hidden="true" />
            Procesando metadatos y miniatura…
          </p>
        ) : null}

        {recording.status === 'failed' ? (
          <p className="recording-card__note recording-card__note--danger" role="alert">
            <AlertTriangle size={13} aria-hidden="true" />
            {recording.errorMessage ?? 'No se pudo procesar el video.'}
          </p>
        ) : null}

        <div className="recording-card__actions">
          <button
            type="button"
            className="button button--primary"
            onClick={() => onPlay(recording)}
            disabled={!isReady}
            aria-label={`Reproducir ${recording.title}`}
          >
            <Play size={14} aria-hidden="true" />
            Reproducir
          </button>
          {canWrite ? (
            <>
              <button
                type="button"
                className="icon-button"
                onClick={() => onEdit(recording)}
                aria-label={`Editar ${recording.title}`}
                title="Editar metadatos"
              >
                <Pencil size={15} aria-hidden="true" />
              </button>
              <button
                type="button"
                className="icon-button icon-button--danger"
                onClick={() => onDelete(recording)}
                aria-label={`Eliminar ${recording.title}`}
                title="Eliminar"
              >
                <Trash2 size={15} aria-hidden="true" />
              </button>
            </>
          ) : null}
        </div>
      </div>
    </article>
  );
}
