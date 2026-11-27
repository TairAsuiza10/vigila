import { Link } from 'react-router';
import { Film, RefreshCw } from 'lucide-react';
import VideoChannel from '../components/dashboard/VideoChannel.jsx';
import PageHeader from '../components/ui/PageHeader.jsx';
import StatusBadge from '../components/ui/StatusBadge.jsx';
import { ROUTES } from '../config/navigation.js';
import { useCameras } from '../hooks/useCameras.js';
import { useChannelAssignments } from '../hooks/useChannelAssignments.js';
import { useRecordings } from '../hooks/useRecordings.js';

/**
 * Monitor de videovigilancia con cuatro canales independientes para
 * reproducir grabaciones locales de prueba (sin transmisión en directo).
 */
export default function MonitorPage() {
  const { cameras } = useCameras({ limit: 100 });
  const { status, recordings, error, reload } = useRecordings({
    status: 'ready',
    limit: 100,
  });
  const { channels, assign, clear } = useChannelAssignments();

  const assignedCount = channels.filter((channel) => channel.recordingId !== '').length;

  return (
    <div className="page">
      <PageHeader
        eyebrow="Monitoreo"
        title="Monitor de cámaras"
        description="Cuadrícula de cuatro canales independientes para reproducir grabaciones locales de prueba. No representa transmisiones en directo."
        badge={<StatusBadge tone="info">Grabaciones locales</StatusBadge>}
        actions={
          <button
            type="button"
            className="button"
            onClick={reload}
            disabled={status === 'loading'}
          >
            <RefreshCw
              size={14}
              className={status === 'loading' ? 'spin' : undefined}
              aria-hidden="true"
            />
            Actualizar lista
          </button>
        }
      />

      <section className="panel" aria-labelledby="monitor-grid-title">
        <header className="panel__header">
          <h2 id="monitor-grid-title" className="panel__title">
            Rejilla de 4 canales
          </h2>
          <span className="panel__meta">
            {assignedCount} de 4 canales con grabación asignada · {recordings.length} grabaciones
            listas
          </span>
        </header>

        <div className="panel__body">
          {status === 'error' ? (
            <div className="inline-alert inline-alert--danger" role="alert">
              <p>{error}</p>
              <button type="button" className="button" onClick={reload}>
                Reintentar
              </button>
            </div>
          ) : null}

          <div className="channel-grid">
            {channels.map((channel) => (
              <VideoChannel
                key={channel.channelId}
                label={`Canal ${channel.channelId}`}
                channel={channel}
                cameras={cameras}
                recordings={recordings}
                onAssign={assign}
                onClear={clear}
              />
            ))}
          </div>

          <p className="inline-note">
            <Film size={14} aria-hidden="true" />{' '}
            Los canales reproducen archivos almacenados localmente en{' '}
            <code>storage/recordings/</code> mediante HTML5 video. No hay conexión con cámaras
            físicas ni transmisión en directo.{' '}
            {recordings.length === 0 ? (
              <Link className="text-link" to={ROUTES.recordings}>
                Importar videos en Grabaciones
              </Link>
            ) : null}
          </p>
        </div>
      </section>
    </div>
  );
}
