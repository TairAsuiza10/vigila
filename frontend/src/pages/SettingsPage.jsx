import PageHeader from '../components/ui/PageHeader.jsx';
import SystemStatusPanel from '../components/system/SystemStatusPanel.jsx';
import StatusBadge from '../components/ui/StatusBadge.jsx';

const INTEGRATIONS = [
  {
    id: 'backend',
    name: 'API backend',
    detail: 'Node.js + Express 5 · 127.0.0.1:3000',
    state: 'En ejecución',
    tone: 'success',
  },
  {
    id: 'database',
    name: 'PostgreSQL',
    detail: '18.3 instalado · puerto 5433',
    state: 'Pendiente de integración',
    tone: 'warning',
  },
  {
    id: 'media',
    name: 'FFmpeg / FFprobe',
    detail: '9.1 instalado localmente',
    state: 'Pendiente de integración',
    tone: 'warning',
  },
  {
    id: 'storage',
    name: 'Almacenamiento local',
    detail: 'Carpeta storage/ reservada',
    state: 'Pendiente de integración',
    tone: 'warning',
  },
  {
    id: 'auth',
    name: 'Autenticación',
    detail: 'Sin sesiones ni permisos',
    state: 'No implementada',
    tone: 'neutral',
  },
];

export default function SettingsPage() {
  return (
    <div className="page">
      <PageHeader
        eyebrow="Administración"
        title="Configuración del sistema"
        description="Estado técnico de los servicios locales y de las integraciones previstas."
      />

      <div className="settings-grid">
        <SystemStatusPanel />

        <section className="panel" aria-labelledby="integrations-title">
          <header className="panel__header">
            <h2 id="integrations-title" className="panel__title">
              Integraciones
            </h2>
          </header>

          <div className="panel__body">
            <ul className="integration-list">
              {INTEGRATIONS.map((integration) => (
                <li key={integration.id} className="integration-item">
                  <div className="integration-item__text">
                    <p className="integration-item__name">{integration.name}</p>
                    <p className="integration-item__detail">{integration.detail}</p>
                  </div>
                  <StatusBadge tone={integration.tone}>{integration.state}</StatusBadge>
                </li>
              ))}
            </ul>

            <p className="inline-note">
              El estado del backend es el único dato obtenido en tiempo real, mediante
              <code>GET /api/health</code>. El resto de integraciones muestra la
              configuración del equipo, no una conexión activa.
            </p>
          </div>
        </section>
      </div>

      <section className="panel" aria-labelledby="environment-title">
        <header className="panel__header">
          <h2 id="environment-title" className="panel__title">
            Variables de entorno del backend
          </h2>
        </header>

        <div className="panel__body">
          <ul className="feature-list">
            <li>
              <code>PORT</code>: puerto HTTP del backend. Valor por defecto <code>3000</code>.
            </li>
            <li>
              <code>HOST</code>: interfaz de red. Valor por defecto <code>127.0.0.1</code>.
            </li>
          </ul>
          <p className="inline-note">
            Los valores se leen del archivo <code>backend/.env</code> cuando existe; el
            servidor funciona sin él. No se muestran credenciales en la interfaz.
          </p>
        </div>
      </section>
    </div>
  );
}
