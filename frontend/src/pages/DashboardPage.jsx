import { Link } from 'react-router';
import { Cctv, Film, ListChecks, Video } from 'lucide-react';
import PageHeader from '../components/ui/PageHeader.jsx';
import StatCard from '../components/ui/StatCard.jsx';
import VideoChannel from '../components/dashboard/VideoChannel.jsx';
import RecentEventsPanel from '../components/dashboard/RecentEventsPanel.jsx';
import InfrastructurePanel from '../components/dashboard/InfrastructurePanel.jsx';
import { ROUTES } from '../config/navigation.js';
import { useCameras } from '../hooks/useCameras.js';
import { useChannelAssignments } from '../hooks/useChannelAssignments.js';
import { useEvents } from '../hooks/useEvents.js';
import { useRecordings } from '../hooks/useRecordings.js';
import { formatFileSize } from '../utils/recordings.js';

/**
 * Indicadores del inventario de cámaras obtenidos de PostgreSQL.
 *
 * @param {{ status: string, summary: object | null }} cameraSummary
 * @returns {{ registered: { value: string, hint: string }, enabled: { value: string, hint: string } }}
 */
function buildCameraIndicators({ status, summary }) {
  if (status === 'ready' && summary) {
    return {
      registered: {
        value: String(summary.total),
        hint: 'Registradas en PostgreSQL',
      },
      enabled: {
        value: String(summary.enabled),
        hint: 'Estado administrativo · sin transmisión',
      },
    };
  }

  if (status === 'loading') {
    return {
      registered: { value: '—', hint: 'Consultando PostgreSQL…' },
      enabled: { value: '—', hint: 'Consultando PostgreSQL…' },
    };
  }

  return {
    registered: { value: '—', hint: 'No disponible · revisa PostgreSQL' },
    enabled: { value: '—', hint: 'No disponible · revisa PostgreSQL' },
  };
}

/**
 * Indicador real de grabaciones almacenadas en PostgreSQL y storage/recordings/.
 *
 * @param {{ status: string, summary: object | null }} recordingSummary
 * @returns {{ value: string, hint: string }}
 */
function buildRecordingIndicator({ status, summary }) {
  if (status === 'ready' && summary) {
    return {
      value: String(summary.total),
      hint: `${summary.ready} listas · ${formatFileSize(summary.totalSizeBytes)}`,
    };
  }

  if (status === 'loading') {
    return { value: '—', hint: 'Consultando grabaciones…' };
  }

  return { value: '—', hint: 'No disponible · revisa PostgreSQL' };
}

/**
 * Indicador real de eventos pendientes.
 *
 * @param {{ status: string, summary: object | null }} eventSummary
 * @returns {{ value: string, hint: string }}
 */
function buildEventIndicator({ status, summary }) {
  if (status === 'ready' && summary) {
    return {
      value: String(summary.pending + summary.inReview),
      hint: `${summary.total} registrados · ${summary.critical} críticos sin resolver`,
    };
  }

  if (status === 'loading') {
    return { value: '—', hint: 'Consultando eventos…' };
  }

  return { value: '—', hint: 'No disponible · revisa PostgreSQL' };
}

export default function DashboardPage() {
  const cameraData = useCameras({ limit: 100 });
  const recordingData = useRecordings({ status: 'ready', limit: 100 });
  const eventData = useEvents({ limit: 5 });
  const { channels, assign, clear } = useChannelAssignments();

  const indicators = buildCameraIndicators({
    status: cameraData.status,
    summary: cameraData.meta,
  });
  const recordingIndicator = buildRecordingIndicator({
    status: recordingData.status,
    summary: recordingData.meta,
  });
  const eventIndicator = buildEventIndicator({
    status: eventData.status,
    summary: eventData.meta,
  });
  const assignedCount = channels.filter((channel) => channel.recordingId !== '').length;

  return (
    <div className="dashboard">
      <PageHeader
        eyebrow="Centro de gestión"
        title="Dashboard"
        description="Vista general de VIGILA. Cámaras, grabaciones, eventos, almacenamiento y estado multimedia reflejan datos reales de PostgreSQL y del backend local."
      />

      <section className="stat-grid" aria-label="Indicadores del sistema">
        <StatCard
          label="Cámaras registradas"
          value={indicators.registered.value}
          hint={indicators.registered.hint}
          icon={Cctv}
        />
        <StatCard
          label="Cámaras habilitadas"
          value={indicators.enabled.value}
          hint={indicators.enabled.hint}
          icon={Video}
        />
        <StatCard
          label="Eventos abiertos"
          value={eventIndicator.value}
          hint={eventIndicator.hint}
          icon={ListChecks}
        />
        <StatCard
          label="Grabaciones"
          value={recordingIndicator.value}
          hint={recordingIndicator.hint}
          icon={Film}
        />
      </section>

      <div className="dashboard__columns">
        <section className="dashboard__channels" aria-labelledby="channels-title">
          <div className="section-heading">
            <h2 id="channels-title" className="section-heading__title">
              Canales de videovigilancia
            </h2>
            <span className="section-heading__meta">
              {assignedCount} de 4 con grabación local ·{' '}
              <Link className="text-link" to={ROUTES.monitor}>
                Abrir monitor
              </Link>
            </span>
          </div>

          <div className="channel-grid">
            {channels.map((channel) => (
              <VideoChannel
                key={channel.channelId}
                label={`Canal ${channel.channelId}`}
                channel={channel}
                cameras={cameraData.cameras}
                recordings={recordingData.recordings}
                onAssign={assign}
                onClear={clear}
              />
            ))}
          </div>
        </section>

        <aside className="dashboard__aside" aria-label="Eventos e infraestructura">
          <RecentEventsPanel
            events={eventData.events}
            status={eventData.status}
            error={eventData.error}
          />
          <InfrastructurePanel />
        </aside>
      </div>
    </div>
  );
}
