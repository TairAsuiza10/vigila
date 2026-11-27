import PageHeader from '../components/ui/PageHeader.jsx';
import SystemStatusPanel from '../components/system/SystemStatusPanel.jsx';
import DatabaseStatusPanel from '../components/system/DatabaseStatusPanel.jsx';
import StatusBadge from '../components/ui/StatusBadge.jsx';
import { useBackendStatus } from '../context/BackendStatusContext.jsx';

/**
 * Construye la lista de integraciones. Backend y PostgreSQL reflejan el estado
 * real; las demás muestran la configuración del equipo.
 *
 * @param {{
 *   status: 'loading' | 'online' | 'offline',
 *   serverVersion: string | null,
 * }} database
 */
function buildIntegrations(database) {
  const databaseState = {
    loading: { state: 'Comprobando', tone: 'warning' },
    online: { state: 'Conectado', tone: 'success' },
    offline: { state: 'Sin conexión', tone: 'danger' },
  }[database.status];

  return [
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
      detail: database.connected
        ? `v${database.serverVersion ?? '18'} · 127.0.0.1:5433 · base vigila`
        : '127.0.0.1:5433 · base vigila',
      state: databaseState.state,
      tone: databaseState.tone,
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
}

export default function SettingsPage() {
  const { database } = useBackendStatus();
  const integrations = buildIntegrations(database);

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
              {integrations.map((integration) => (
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
              El backend y PostgreSQL se comprueban en tiempo real mediante
              <code>GET /api/health</code> y <code>GET /api/health/database</code>. El resto de
              integraciones muestra la configuración del equipo, no una conexión activa.
            </p>
          </div>
        </section>
      </div>

      <DatabaseStatusPanel />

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
            <li>
              <code>DB_HOST</code>, <code>DB_PORT</code>, <code>DB_NAME</code> y{' '}
              <code>DB_USER</code>: conexión con PostgreSQL local (por defecto{' '}
              <code>127.0.0.1</code>, <code>5433</code>, <code>vigila</code>,{' '}
              <code>vigila_app</code>).
            </li>
            <li>
              <code>DB_PASSWORD</code>: contraseña del rol de aplicación. Solo se lee desde{' '}
              <code>backend/.env</code> y nunca se muestra en la interfaz.
            </li>
            <li>
              <code>TEST_DATABASE_URL</code>: base aislada para las pruebas de integración.
            </li>
          </ul>
          <p className="inline-note">
            Los valores se leen del archivo <code>backend/.env</code> cuando existe; el servidor
            funciona sin él, aunque las funciones de base de datos requieren configurarlo. No se
            muestran credenciales en la interfaz.
          </p>
        </div>
      </section>
    </div>
  );
}
