import { Cctv, Film, ListChecks, Video } from 'lucide-react';
import PageHeader from '../components/ui/PageHeader.jsx';
import StatCard from '../components/ui/StatCard.jsx';
import VideoChannel from '../components/dashboard/VideoChannel.jsx';
import RecentEventsPanel from '../components/dashboard/RecentEventsPanel.jsx';
import InfrastructurePanel from '../components/dashboard/InfrastructurePanel.jsx';

const CHANNELS = ['Canal 1', 'Canal 2', 'Canal 3', 'Canal 4'];

const PENDING_HINT = 'Pendiente de integración';

export default function DashboardPage() {
  return (
    <div className="dashboard">
      <PageHeader
        eyebrow="Centro de gestión"
        title="Dashboard"
        description="Vista general del estado operativo de VIGILA. Los indicadores se habilitarán a medida que se integren las fuentes de datos."
      />

      <section className="stat-grid" aria-label="Indicadores del sistema">
        <StatCard label="Cámaras registradas" hint={PENDING_HINT} icon={Cctv} />
        <StatCard label="Cámaras activas" hint={PENDING_HINT} icon={Video} />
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
