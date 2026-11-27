import { Cctv, Film, ListChecks, Video } from 'lucide-react';
import PageHeader from '../components/ui/PageHeader.jsx';
import StatCard from '../components/ui/StatCard.jsx';
import VideoChannel from '../components/dashboard/VideoChannel.jsx';
import RecentEventsPanel from '../components/dashboard/RecentEventsPanel.jsx';
import InfrastructurePanel from '../components/dashboard/InfrastructurePanel.jsx';
import { useCameraSummary } from '../hooks/useCameraSummary.js';

const CHANNELS = ['Canal 1', 'Canal 2', 'Canal 3', 'Canal 4'];

const PENDING_HINT = 'Pendiente de integración';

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

export default function DashboardPage() {
  const cameraSummary = useCameraSummary();
  const indicators = buildCameraIndicators(cameraSummary);

  return (
    <div className="dashboard">
      <PageHeader
        eyebrow="Centro de gestión"
        title="Dashboard"
        description="Vista general del estado operativo de VIGILA. Los indicadores de cámaras se obtienen de PostgreSQL; eventos y grabaciones siguen pendientes."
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
        <StatCard label="Incidencias" hint={PENDING_HINT} icon={ListChecks} />
        <StatCard label="Grabaciones" hint={PENDING_HINT} icon={Film} />
      </section>

      <div className="dashboard__columns">
        <section className="dashboard__channels" aria-labelledby="channels-title">
          <div className="section-heading">
            <h2 id="channels-title" className="section-heading__title">
              Canales de videovigilancia
            </h2>
            <span className="section-heading__meta">4 canales · sin fuente configurada</span>
          </div>

          <div className="channel-grid">
            {CHANNELS.map((channel) => (
              <VideoChannel key={channel} label={channel} />
            ))}
          </div>
        </section>

        <aside className="dashboard__aside" aria-label="Eventos e infraestructura">
          <RecentEventsPanel />
          <InfrastructurePanel />
        </aside>
      </div>
    </div>
  );
}
