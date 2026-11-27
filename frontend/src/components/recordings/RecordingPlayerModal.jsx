import { formatTimestamp, PLACEHOLDER } from '../../utils/format.js';
import {
  formatDuration,
  formatFileSize,
  formatResolution,
} from '../../utils/recordings.js';
import Modal from '../ui/Modal.jsx';

/**
 * Reproductor modal de una grabación local mediante HTML5 video con soporte HTTP Range.
 *
 * @param {{
 *   recording: object,
 *   onClose: () => void,
 * }} props
 */
export default function RecordingPlayerModal({ recording, onClose }) {
  return (
    <Modal
      title={recording.title}
      description={`${recording.cameraName ?? 'Cámara desconocida'} · Grabación local de prueba (no es transmisión en directo)`}
      size="wide"
      onClose={onClose}
      footer={
        <button type="button" className="button" onClick={onClose}>
          Cerrar
        </button>
      }
    >
      <div className="player-modal">
        <div className="player-modal__frame">
          <video
            className="player-modal__video"
            src={recording.videoUrl}
            poster={recording.thumbnailUrl ?? undefined}
            controls
            preload="metadata"
            playsInline
          >
            Tu navegador no admite la reproducción de video HTML5.
          </video>
        </div>

        <dl className="recording-card__meta">
          <div>
            <dt>Fecha de grabación</dt>
            <dd>{formatTimestamp(recording.recordedAt)}</dd>
          </div>
          <div>
            <dt>Duración</dt>
            <dd>{formatDuration(recording.durationSeconds)}</dd>
          </div>
          <div>
            <dt>Resolución</dt>
            <dd>{formatResolution(recording.width, recording.height)}</dd>
          </div>
          <div>
            <dt>Tamaño y formato</dt>
            <dd>
              {formatFileSize(recording.sizeBytes)} ·{' '}
              {recording.format ? recording.format.toUpperCase() : PLACEHOLDER}
            </dd>
          </div>
        </dl>
      </div>
    </Modal>
  );
}
