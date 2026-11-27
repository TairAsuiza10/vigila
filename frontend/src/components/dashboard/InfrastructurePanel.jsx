import { Link } from 'react-router';
import { Database, HardDrive, Shield, Video } from 'lucide-react';
import { useBackendStatus } from '../../context/BackendStatusContext.jsx';
import { ROUTES } from '../../config/navigation.js';
import { formatLatency, formatTimestamp, formatUptime, PLACEHOLDER } from '../../utils/format.js';
import StatusBadge from '../ui/StatusBadge.jsx';

const STATUS_BADGE = {
  loading: { tone: 'warning', label: 'Comprobando' },
  online: { tone: 'success', label: 'Conectado' },
  offline: { tone: 'danger', label: 'Sin conexión' },
};

const PENDING_INTEGRATIONS = [
  {
    id: 'media',
    title: 'Procesamiento multimedia',
    detail: 'FFmpeg y FFprobe 9.1 instalados · sin integración con la API',
    icon: Video,
  },
  {
    id: 'storage',
    title: 'Almacenamiento local',
    detail: 'Carpeta storage/ reservada · sin gestor de archivos',
    icon: HardDrive,
  },
  {
    id: 'auth',
    title: 'Autenticación',
    detail: 'No implementada en esta etapa',
    icon: Shield,
  },
];

/**
 * Estado de la infraestructura local: el backend y PostgreSQL se consultan en
 * tiempo real; el resto de integraciones se declara como pendiente.
 */
export default function InfrastructurePanel() {
  const { status, data, latencyMs, checkedAt, database } = useBackendStatus();
  const backendBadge = STATUS_BADGE[status];
  const databaseBadge = STATUS_BADGE[database.status];

  return (
    <section className="panel" aria-labelledby="infrastructure-title">
      <header className="panel__header">
        <h2 id="infrastructure-title" className="panel__title">
          Infraestructura local
        </h2>
        <StatusBadge tone={backendBadge.tone}>{backendBadge.label}</StatusBadge>
      </header>

      <div className="panel__body">
        <ul className="infra-list">
          <li className="infra-item">
            <span className="infra-item__icon" aria-hidden="true">
              <span className={`status-dot status-dot--${backendBadge.tone}`} />
            </span>
            <div className="infra-item__text">
              <p className="infra-item__title">API backend (Express)</p>
              <p className="infra-item__detail">
                {status === 'online'
                  ? `v${data?.version ?? PLACEHOLDER} · ${data?.environment ?? PLACEHOLDER} · uptime ${formatUptime(
                      data?.uptimeSeconds,
                    )} · ${formatLatency(latencyMs)}${checkedAt ? ` · Comprobado: ${formatTimestamp(checkedAt)}` : ''}`
                  : checkedAt
                    ? `Sin conexión · Último intento: ${formatTimestamp(checkedAt)}`
                    : 'Sin datos: se requiere conexión con /api/health'}
              </p>
            </div>
          </li>

          <li className="infra-item">
            <span className="infra-item__icon" aria-hidden="true">
              <Database size={15} />
            </span>
            <div className="infra-item__text">
              <p className="infra-item__title">PostgreSQL</p>
              <p className="infra-item__detail">
                {database.status === 'online'
                  ? `v${database.serverVersion ?? PLACEHOLDER} · latencia ${formatLatency(
                      database.latencyMs,
                    )}${database.checkedAt ? ` · Comprobado: ${formatTimestamp(database.checkedAt)}` : ''}`
                  : database.status === 'loading'
                    ? 'Comprobando conexión con la base de datos…'
                    : (database.error ?? 'Sin conexión con la base de datos local.')}
              </p>
            </div>
            <StatusBadge tone={databaseBadge.tone}>{databaseBadge.label}</StatusBadge>
          </li>

          {PENDING_INTEGRATIONS.map(({ id, title, detail, icon: Icon }) => (
            <li key={id} className="infra-item">
              <span className="infra-item__icon" aria-hidden="true">
                <Icon size={15} />
              </span>
              <div className="infra-item__text">
                <p className="infra-item__title">{title}</p>
                <p className="infra-item__detail">{detail}</p>
              </div>
              <StatusBadge tone={id === 'auth' ? 'neutral' : 'warning'}>
                {id === 'auth' ? 'No implementada' : 'Pendiente de integración'}
              </StatusBadge>
            </li>
          ))}
        </ul>

        <Link className="text-link" to={ROUTES.settings}>
          Ver configuración del sistema
        </Link>
      </div>
    </section>
  );
}
