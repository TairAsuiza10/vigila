import { RefreshCw } from 'lucide-react';
import PageHeader from '../components/ui/PageHeader.jsx';
import SystemStatusPanel from '../components/system/SystemStatusPanel.jsx';
import DatabaseStatusPanel from '../components/system/DatabaseStatusPanel.jsx';
import StatusBadge from '../components/ui/StatusBadge.jsx';
import { useBackendStatus } from '../context/BackendStatusContext.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useMediaHealth } from '../hooks/useMediaHealth.js';
import { formatFileSize } from '../utils/recordings.js';
import { roleLabel } from '../utils/roles.js';

/**
 * Construye la lista de integraciones con estado real de backend, PostgreSQL,
 * FFmpeg/FFprobe, almacenamiento, autenticación y auditoría.
 *
 * @param {{
 *   status: 'loading' | 'online' | 'offline',
 *   serverVersion: string | null,
 * }} database
 * @param {{ status: 'loading' | 'ready' | 'error', data: object | null, error: string | null }} mediaHealth
 * @param {object | null} authUser
 */
function buildIntegrations(database, mediaHealth, authUser) {
  const databaseState = {
    loading: { state: 'Comprobando', tone: 'warning' },
    online: { state: 'Conectado', tone: 'success' },
    offline: { state: 'Sin conexión', tone: 'danger' },
  }[database.status];

  let mediaItem;
  let storageItem;

  if (mediaHealth.status === 'loading') {
    mediaItem = {
      id: 'media',
      name: 'FFmpeg / FFprobe',
      detail: 'Comprobando disponibilidad local…',
      state: 'Comprobando',
      tone: 'warning',
    };
    storageItem = {
      id: 'storage',
      name: 'Almacenamiento local',
      detail: 'Consultando carpeta storage/…',
      state: 'Comprobando',
      tone: 'warning',
    };
  } else if (mediaHealth.status === 'error' || !mediaHealth.data) {
    mediaItem = {
      id: 'media',
      name: 'FFmpeg / FFprobe',
      detail: mediaHealth.error ?? 'No se pudo consultar /api/health/media',
      state: 'Sin datos',
      tone: 'danger',
    };
    storageItem = {
      id: 'storage',
      name: 'Almacenamiento local',
      detail: 'Requiere conexión con el backend',
      state: 'Sin datos',
      tone: 'danger',
    };
  } else {
    const { ffmpeg, ffprobe } = mediaHealth.data.media;
    const { storage } = mediaHealth.data;
    const bothAvailable = ffmpeg.available && ffprobe.available;
    const someAvailable = ffmpeg.available || ffprobe.available;

    mediaItem = {
      id: 'media',
      name: 'FFmpeg / FFprobe',
      detail: `FFmpeg: ${ffmpeg.available ? (ffmpeg.version ?? 'disponible') : 'no disponible'} · FFprobe: ${
        ffprobe.available ? (ffprobe.version ?? 'disponible') : 'no disponible'
      }`,
      state: bothAvailable ? 'Disponible' : someAvailable ? 'Parcial' : 'No disponible',
      tone: bothAvailable ? 'success' : someAvailable ? 'warning' : 'danger',
    };

    const diskPart =
      storage.availableBytes !== null && storage.totalBytes !== null
        ? ` · ${formatFileSize(storage.availableBytes)} libres de ${formatFileSize(storage.totalBytes)}`
        : '';

    storageItem = {
      id: 'storage',
      name: 'Almacenamiento local',
      detail: `${storage.recordingsCount} grabaciones (${formatFileSize(
        storage.recordingsSizeBytes,
      )})${diskPart}`,
      state: storage.writable ? 'Operativo' : 'Sin permisos de escritura',
      tone: storage.writable ? 'success' : 'danger',
    };
  }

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
    mediaItem,
    storageItem,
    {
      id: 'auth',
      name: 'Autenticación y sesiones',
      detail: authUser
        ? `${authUser.name} · ${authUser.email} · rol ${roleLabel(authUser.role)} · cookie HttpOnly`
        : 'Sin sesión activa',
      state: authUser ? 'Activa' : 'Sin sesión',
      tone: authUser ? 'success' : 'warning',
    },
    {
      id: 'audit',
      name: 'Auditoría',
      detail: 'Acciones relevantes registradas en PostgreSQL sin contraseñas ni tokens',
      state: 'Activa',
      tone: 'success',
    },
    {
      id: 'csrf',
      name: 'Protección CSRF',
      detail: 'Token de doble envío para operaciones que modifican datos',
      state: 'Activa',
      tone: 'success',
    },
  ];
}

export default function SettingsPage() {
  const { database } = useBackendStatus();
  const { user } = useAuth();
  const mediaHealth = useMediaHealth();
  const integrations = buildIntegrations(database, mediaHealth, user);

  return (
    <div className="page">
      <PageHeader
        eyebrow="Administración"
        title="Configuración del sistema"
        description="Estado técnico real de los servicios locales, herramientas multimedia y almacenamiento."
        actions={
          <button
            type="button"
            className="button"
            onClick={mediaHealth.reload}
            disabled={mediaHealth.status === 'loading'}
          >
            <RefreshCw
              size={14}
              className={mediaHealth.status === 'loading' ? 'spin' : undefined}
              aria-hidden="true"
            />
            Actualizar estado
          </button>
        }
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
              Backend, PostgreSQL, FFmpeg/FFprobe y almacenamiento se comprueban en tiempo real
              mediante <code>/api/health</code>, <code>/api/health/database</code> y{' '}
              <code>/api/health/media</code>.
            </p>
          </div>
        </section>
      </div>

      <DatabaseStatusPanel />

      <section className="panel" aria-labelledby="permissions-title">
        <header className="panel__header">
          <h2 id="permissions-title" className="panel__title">
            Permisos por rol
          </h2>
        </header>

        <div className="panel__body">
          <ul className="feature-list">
            <li>
              <strong>Administrador:</strong> acceso completo, gestión de usuarios y auditoría.
            </li>
            <li>
              <strong>Operador:</strong> gestión de cámaras, grabaciones y eventos; sin
              administración de usuarios.
            </li>
            <li>
              <strong>Observador:</strong> solo lectura del dashboard, monitor, cámaras,
              grabaciones y eventos.
            </li>
          </ul>
          <p className="inline-note">
            Los permisos se comprueban en el backend en cada solicitud; ocultar un elemento en
            la interfaz no sustituye esa validación.
          </p>
        </div>
      </section>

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
              <code>STORAGE_ROOT</code> y <code>RECORDINGS_MAX_BYTES</code>: directorio raíz de
              almacenamiento y límite máximo por video (por defecto 250 MB).
            </li>
            <li>
              <code>FFMPEG_PATH</code> y <code>FFPROBE_PATH</code>: rutas o ejecutables de
              procesamiento multimedia.
            </li>
            <li>
              <code>SESSION_TTL_HOURS</code>, <code>BCRYPT_ROUNDS</code> y{' '}
              <code>COOKIE_SECURE</code>: duración de sesión, coste del hash y cookies Secure
              para HTTPS futuro.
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
