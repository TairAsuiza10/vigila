import PageHeader from '../components/ui/PageHeader.jsx';
import VideoChannel from '../components/dashboard/VideoChannel.jsx';
import StatusBadge from '../components/ui/StatusBadge.jsx';

const CHANNELS = ['Canal 1', 'Canal 2', 'Canal 3', 'Canal 4'];

export default function MonitorPage() {
  return (
    <div className="page">
      <PageHeader
        eyebrow="Monitoreo"
        title="Monitor de cámaras"
        description="Espacio reservado para la visualización de los canales de videovigilancia."
        badge={<StatusBadge tone="warning">En desarrollo</StatusBadge>}
      />

      <section className="panel" aria-labelledby="monitor-grid-title">
        <header className="panel__header">
          <h2 id="monitor-grid-title" className="panel__title">
            Rejilla de canales
          </h2>
          <span className="panel__meta">Sin fuente de video configurada</span>
        </header>

        <div className="panel__body">
          <div className="channel-grid">
            {CHANNELS.map((channel) => (
              <VideoChannel key={channel} label={channel} />
            ))}
          </div>

          <p className="inline-note">
            La visualización en directo no forma parte de esta etapa. La reproducción futura
            utilizará archivos de video de prueba almacenados localmente.
          </p>
        </div>
      </section>
    </div>
  );
}
