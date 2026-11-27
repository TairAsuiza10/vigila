import { useEffect, useRef, useState } from 'react';
import {
  CameraOff,
  Maximize2,
  Pause,
  Play,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { formatDuration } from '../../utils/recordings.js';

/**
 * Canal de videovigilancia para reproducir grabaciones locales de prueba.
 * Nunca simula transmisiones en directo.
 *
 * @param {{
 *   label: string,
 *   channel?: { channelId: number, cameraId: string, recordingId: string },
 *   cameras?: Array<object>,
 *   recordings?: Array<object>,
 *   onAssign?: (channelId: number, patch: { cameraId?: string, recordingId?: string }) => void,
 *   onClear?: (channelId: number) => void,
 * }} props
 */
export default function VideoChannel({
  label,
  channel,
  cameras = [],
  recordings = [],
  onAssign,
  onClear,
}) {
  const videoRef = useRef(null);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [volume, setVolume] = useState(0.8);

  const selectedCameraId = channel?.cameraId ?? '';
  const selectedRecordingId = channel?.recordingId ?? '';

  const availableRecordings = selectedCameraId
    ? recordings.filter((item) => item.cameraId === selectedCameraId)
    : recordings;

  const activeRecording =
    recordings.find((item) => item.id === selectedRecordingId) ?? null;

  useEffect(() => {
    setPlaying(false);
  }, [activeRecording?.id]);

  useEffect(() => {
    const video = videoRef.current;

    if (!video) {
      return;
    }

    video.muted = muted;
    video.volume = volume;
  }, [muted, volume, activeRecording?.id]);

  function handleCameraChange(event) {
    if (!channel || !onAssign) {
      return;
    }

    const nextCameraId = event.target.value;
    const currentStillMatches =
      !nextCameraId ||
      recordings.some(
        (item) => item.id === selectedRecordingId && item.cameraId === nextCameraId,
      );

    onAssign(channel.channelId, {
      cameraId: nextCameraId,
      recordingId: currentStillMatches ? selectedRecordingId : '',
    });
  }

  function handleRecordingChange(event) {
    if (!channel || !onAssign) {
      return;
    }

    const nextRecordingId = event.target.value;
    const matched = recordings.find((item) => item.id === nextRecordingId);

    onAssign(channel.channelId, {
      cameraId: matched ? matched.cameraId : selectedCameraId,
      recordingId: nextRecordingId,
    });
  }

  async function togglePlay() {
    const video = videoRef.current;

    if (!video) {
      return;
    }

    if (video.paused || video.ended) {
      try {
        await video.play();
      } catch {
        // El navegador puede bloquear la reproducción automática sin interacción previa.
      }
    } else {
      video.pause();
    }
  }

  function toggleMute() {
    setMuted((previous) => !previous);
  }

  function handleVolumeChange(event) {
    const nextVolume = Number(event.target.value);
    setVolume(nextVolume);

    if (nextVolume > 0 && muted) {
      setMuted(false);
    }
  }

  async function handleFullscreen() {
    const video = videoRef.current;

    if (!video || typeof video.requestFullscreen !== 'function') {
      return;
    }

    try {
      await video.requestFullscreen();
    } catch {
      // Ignorado si el navegador rechaza pantalla completa.
    }
  }

  const interactive = Boolean(channel && onAssign);
  const hasAssignment = Boolean(selectedCameraId || selectedRecordingId);

  return (
    <article className="channel">
      <header className="channel__header">
        <span className="channel__label">{label}</span>
        <span className={`channel__state ${activeRecording ? 'channel__state--local' : ''}`}>
          {activeRecording ? 'Grabación local' : 'Sin grabación'}
        </span>
      </header>

      <div className={`channel__viewport${activeRecording ? ' channel__viewport--active' : ''}`}>
        {activeRecording ? (
          <video
            ref={videoRef}
            className="channel__video"
            src={activeRecording.videoUrl}
            poster={activeRecording.thumbnailUrl ?? undefined}
            controls
            preload="metadata"
            playsInline
            onPlay={() => setPlaying(true)}
            onPause={() => setPlaying(false)}
            onEnded={() => setPlaying(false)}
          >
            Tu navegador no admite la reproducción de video HTML5.
          </video>
        ) : (
          <div className="channel__empty">
            <CameraOff size={24} aria-hidden="true" />
            <p>
              {recordings.length === 0
                ? 'Sin grabaciones listas para reproducir'
                : 'Selecciona una grabación local para este canal'}
            </p>
          </div>
        )}
      </div>

      {activeRecording ? (
        <div className="channel__controls">
          <button
            type="button"
            className="icon-button"
            onClick={togglePlay}
            aria-label={playing ? `Pausar ${label}` : `Reproducir ${label}`}
            title={playing ? 'Pausar' : 'Reproducir'}
          >
            {playing ? <Pause size={14} aria-hidden="true" /> : <Play size={14} aria-hidden="true" />}
          </button>

          <button
            type="button"
            className="icon-button"
            onClick={toggleMute}
            aria-label={muted ? `Activar sonido en ${label}` : `Silenciar ${label}`}
            title={muted ? 'Activar sonido' : 'Silenciar'}
          >
            {muted || volume === 0 ? (
              <VolumeX size={14} aria-hidden="true" />
            ) : (
              <Volume2 size={14} aria-hidden="true" />
            )}
          </button>

          <input
            className="channel__volume"
            type="range"
            min="0"
            max="1"
            step="0.05"
            value={muted ? 0 : volume}
            onChange={handleVolumeChange}
            aria-label={`Volumen de ${label}`}
          />

          <span className="channel__meta-time" title={activeRecording.title}>
            {formatDuration(activeRecording.durationSeconds)}
          </span>

          <button
            type="button"
            className="icon-button"
            onClick={handleFullscreen}
            aria-label={`Pantalla completa en ${label}`}
            title="Pantalla completa"
          >
            <Maximize2 size={14} aria-hidden="true" />
          </button>
        </div>
      ) : null}

      {interactive ? (
        <div className="channel__selectors">
          <select
            className="input select select--compact"
            aria-label={`Cámara para ${label}`}
            value={selectedCameraId}
            onChange={handleCameraChange}
          >
            <option value="">Todas las cámaras</option>
            {cameras.map((camera) => (
              <option key={camera.id} value={camera.id}>
                {camera.name}
              </option>
            ))}
          </select>

          <select
            className="input select select--compact"
            aria-label={`Grabación para ${label}`}
            value={selectedRecordingId}
            onChange={handleRecordingChange}
            disabled={availableRecordings.length === 0}
          >
            <option value="">
              {availableRecordings.length === 0
                ? 'Sin grabaciones disponibles'
                : 'Seleccionar grabación…'}
            </option>
            {availableRecordings.map((recording) => (
              <option key={recording.id} value={recording.id}>
                {recording.title} ({formatDuration(recording.durationSeconds)})
              </option>
            ))}
          </select>

          {hasAssignment && onClear ? (
            <button
              type="button"
              className="icon-button"
              onClick={() => onClear(channel.channelId)}
              aria-label={`Quitar asignación de ${label}`}
              title="Quitar grabación"
            >
              <X size={14} aria-hidden="true" />
            </button>
          ) : null}
        </div>
      ) : null}
    </article>
  );
}
