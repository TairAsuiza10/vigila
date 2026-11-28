import { Link } from 'react-router';
import { Database, HardDrive, ScrollText, Shield, Video } from 'lucide-react';
import { ROUTES } from '../../config/navigation.js';
import { useBackendStatus } from '../../context/BackendStatusContext.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { useMediaHealth } from '../../hooks/useMediaHealth.js';
import { formatLatency, formatTimestamp, formatUptime, PLACEHOLDER } from '../../utils/format.js';
import { formatFileSize } from '../../utils/recordings.js';
import { roleLabel } from '../../utils/roles.js';
import StatusBadge from '../ui/StatusBadge.jsx';

const STATUS_BADGE = {
  loading: { tone: 'warning', label: 'Comprobando' },
  online: { tone: 'success', label: 'Conectado' },
  offline: { tone: 'danger', label: 'Sin conexión' },
};

/**
 * @param {{ status: string, data: object | null, error: string | null }} mediaHealth
 * @returns {{ badge: { tone: string, label: string }, detail: string }}
 */
function buildMediaRow(mediaHealth) {
  if (mediaHealth.status === 'loading') {
    return {
      badge: { tone: 'warning', label: 'Comprobando' },
      detail: 'Verificando FFmpeg y FFprobe…',
    };
  }

  if (mediaHealth.status === 'error' || !mediaHealth.data) {
    return {
      badge: { tone: 'danger', label: 'Sin datos' },
      detail: mediaHealth.error ?? 'No se pudo consultar /api/health/media.',
    };
  }

  const { ffmpeg, ffprobe } = mediaHealth.data.media;
  const bothReady = ffmpeg.available && ffprobe.available;
  const oneReady = ffmpeg.available || ffprobe.available;

  return {
    badge: {
      tone: bothReady ? 'success' : oneReady ? 'warning' : 'danger',
      label: bothReady ? 'Disponible' : oneReady ? 'Parcial' : 'No disponible',
    },
    detail: `FFmpeg: ${ffmpeg.available ? (ffmpeg.version ?? 'disponible') : 'ausente'} · FFprobe: ${
      ffprobe.available ? (ffprobe.version ?? 'disponible') : 'ausente'
    }`,
  };
}

/**
 * @param {{ status: string, data: object | null, error: string | null }} mediaHealth
 * @returns {{ badge: { tone: string, label: string }, detail: string }}
 */
function buildStorageRow(mediaHealth) {
  if (mediaHealth.status === 'loading') {
    return {
      badge: { tone: 'warning', label: 'Comprobando' },
      detail: 'Calculando espacio en storage/recordings/…',
    };
  }

  if (mediaHealth.status === 'error' || !mediaHealth.data) {
    return {
      badge: { tone: 'danger', label: 'Sin datos' },
      detail: 'Requiere conexión con el backend.',
    };
  }

  const { storage } = mediaHealth.data;
  const freeText =
    storage.availableBytes !== null
      ? ` · ${formatFileSize(storage.availableBytes)} libres`
      : '';

  return {
    badge: {
      tone: storage.writable ? 'success' : 'danger',
      label: storage.writable ? 'Operativo' : 'Solo lectura',
    },
    detail: `${storage.recordingsCount} archivos (${formatFileSize(
      storage.recordingsSizeBytes,
    )})${freeText}`,
  };
}

/**
 * Estado de la infraestructura local: backend, PostgreSQL, FFmpeg/FFprobe y
 * almacenamiento se consultan en tiempo real; autenticación sigue pendiente.
 */
export default function InfrastructurePanel() {
  const { status, data, latencyMs, checkedAt, database } = useBackendStatus();
  const { user } = useAuth();
  const mediaHealth = useMediaHealth();
  const backendBadge = STATUS_BADGE[status];
  const databaseBadge = STATUS_BADGE[database.status];
  const mediaRow = buildMediaRow(mediaHealth);
  const storageRow = buildStorageRow(mediaHealth);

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

          <li className="infra-item">
            <span className="infra-item__icon" aria-hidden="true">
              <Video size={15} />
            </span>
            <div className="infra-item__text">
              <p className="infra-item__title">Procesamiento multimedia</p>
              <p className="infra-item__detail">{mediaRow.detail}</p>
            </div>
            <StatusBadge tone={mediaRow.badge.tone}>{mediaRow.badge.label}</StatusBadge>
          </li>

          <li className="infra-item">
            <span className="infra-item__icon" aria-hidden="true">
              <HardDrive size={15} />
            </span>
            <div className="infra-item__text">
              <p className="infra-item__title">Almacenamiento local</p>
              <p className="infra-item__detail">{storageRow.detail}</p>
            </div>
            <StatusBadge tone={storageRow.badge.tone}>{storageRow.badge.label}</StatusBadge>
          </li>

          <li className="infra-item">
            <span className="infra-item__icon" aria-hidden="true">
              <Shield size={15} />
            </span>
            <div className="infra-item__text">
              <p className="infra-item__title">Sesión y autenticación</p>
              <p className="infra-item__detail">
                {user
                  ? `${user.name} · ${user.email} · cookie HttpOnly con CSRF y expiración`
                  : 'Sin sesión activa'}
              </p>
            </div>
            <StatusBadge tone={user ? 'success' : 'warning'}>
              {user ? roleLabel(user.role) : 'Sin sesión'}
            </StatusBadge>
          </li>

          <li className="infra-item">
            <span className="infra-item__icon" aria-hidden="true">
              <ScrollText size={15} />
            </span>
            <div className="infra-item__text">
              <p className="infra-item__title">Auditoría</p>
              <p className="infra-item__detail">
                Acciones de sesión, usuarios, cámaras, grabaciones y eventos registradas en
                PostgreSQL.
              </p>
            </div>
            <StatusBadge tone="success">Activa</StatusBadge>
          </li>
        </ul>

        {user && user.role !== 'observer' ? (
          <Link className="text-link" to={ROUTES.settings}>
            Ver configuración del sistema
          </Link>
        ) : null}
      </div>
    </section>
  );
}
