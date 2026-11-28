import { Database, RefreshCw } from 'lucide-react';
import { useBackendStatus } from '../../context/BackendStatusContext.jsx';
import { formatLatency, formatTimestamp, PLACEHOLDER } from '../../utils/format.js';
import StatusBadge from '../ui/StatusBadge.jsx';

const STATE_BADGE = {
  loading: { tone: 'warning', label: 'Comprobando' },
  online: { tone: 'success', label: 'Conectado' },
  offline: { tone: 'danger', label: 'Sin conexión' },
};

/**
 * Estado real de PostgreSQL con los datos de /api/health/database.
 * No muestra credenciales: solo motor, versión, latencia y hora de comprobación.
 */
export default function DatabaseStatusPanel() {
  const { database } = useBackendStatus();
  const badge = STATE_BADGE[database.status];
  const isLoading = database.status === 'loading';

  return (
    <section className="panel" aria-labelledby="database-status-title">
      <header className="panel__header">
        <h2 id="database-status-title" className="panel__title">
          Base de datos PostgreSQL
        </h2>
        <div className="panel__header-meta">
          <Database size={15} aria-hidden="true" className="panel__header-icon" />
          <StatusBadge tone={badge.tone}>{badge.label}</StatusBadge>
        </div>
      </header>

      <div className="panel__body">
        {database.status === 'offline' ? (
          <p className="inline-alert inline-alert--danger" role="alert">
            {database.error ?? 'No se pudo comprobar la conexión con PostgreSQL.'}
          </p>
        ) : null}

        <dl className="data-list">
          <div className="data-list__row">
            <dt>Motor</dt>
            <dd>PostgreSQL · base vigila</dd>
          </div>
          <div className="data-list__row">
            <dt>Versión del servidor</dt>
            <dd>{database.serverVersion ?? PLACEHOLDER}</dd>
          </div>
          <div className="data-list__row">
            <dt>Latencia de comprobación</dt>
            <dd>{formatLatency(database.latencyMs)}</dd>
          </div>
          <div className="data-list__row">
            <dt>Última comprobación</dt>
            <dd>
              {database.checkedAt ? (
                <time dateTime={database.checkedAt.toISOString()}>
                  {formatTimestamp(database.checkedAt)}
                </time>
              ) : (
                PLACEHOLDER
              )}
            </dd>
          </div>
          <div className="data-list__row">
            <dt>Tablas gestionadas</dt>
            <dd>cameras · schema_migrations</dd>
          </div>
          <div className="data-list__row">
            <dt>Endpoint</dt>
            <dd>
              <code>GET /api/health/database</code>
            </dd>
          </div>
        </dl>

        <button
          type="button"
          className="button button--primary"
          onClick={database.retry}
          disabled={isLoading}
        >
          <RefreshCw size={15} aria-hidden="true" className={isLoading ? 'spin' : undefined} />
          {isLoading ? 'Comprobando…' : 'Reintentar conexión'}
        </button>
      </div>
    </section>
  );
}
