import { RefreshCw } from 'lucide-react';
import { useBackendStatus } from '../../context/BackendStatusContext.jsx';
import { formatLatency, formatTimestamp, formatUptime, PLACEHOLDER } from '../../utils/format.js';
import StatusBadge from '../ui/StatusBadge.jsx';

const STATE_BADGE = {
  loading: { tone: 'warning', label: 'Comprobando' },
  online: { tone: 'success', label: 'Conectado' },
  offline: { tone: 'danger', label: 'Sin conexión' },
};

/**
 * Panel de detalle del estado del backend con datos reales de /api/health.
 * Reutiliza el estado compartido y la función de reintento del contexto.
 */
export default function SystemStatusPanel() {
  const { status, data, error, latencyMs, checkedAt, retry } = useBackendStatus();
  const badge = STATE_BADGE[status];
  const isLoading = status === 'loading';

  return (
    <section className="panel" aria-labelledby="system-status-title">
      <header className="panel__header">
        <h2 id="system-status-title" className="panel__title">
          Estado del backend
        </h2>
        <StatusBadge tone={badge.tone}>{badge.label}</StatusBadge>
      </header>

      <div className="panel__body">
        {status === 'offline' ? (
          <p className="inline-alert inline-alert--danger" role="alert">
            {error ?? 'No se pudo contactar con el backend.'}
          </p>
        ) : null}

        <dl className="data-list">
          <div className="data-list__row">
            <dt>Servicio</dt>
            <dd>{data?.service ?? PLACEHOLDER}</dd>
          </div>
          <div className="data-list__row">
            <dt>Versión</dt>
            <dd>{data?.version ?? PLACEHOLDER}</dd>
          </div>
          <div className="data-list__row">
            <dt>Entorno</dt>
            <dd>{data?.environment ?? PLACEHOLDER}</dd>
          </div>
          <div className="data-list__row">
            <dt>Uptime</dt>
            <dd>{formatUptime(data?.uptimeSeconds)}</dd>
          </div>
          <div className="data-list__row">
            <dt>Latencia</dt>
            <dd>{formatLatency(latencyMs)}</dd>
          </div>
          <div className="data-list__row">
            <dt>Hora del servidor</dt>
            <dd>
              {data?.timestamp ? (
                <time dateTime={data.timestamp}>{formatTimestamp(data.timestamp)}</time>
              ) : (
                PLACEHOLDER
              )}
            </dd>
          </div>
          <div className="data-list__row">
            <dt>Última comprobación</dt>
            <dd>
              {checkedAt ? (
                <time dateTime={checkedAt.toISOString()}>{formatTimestamp(checkedAt)}</time>
              ) : (
                PLACEHOLDER
              )}
            </dd>
          </div>
          <div className="data-list__row">
            <dt>Endpoint</dt>
            <dd>
              <code>GET /api/health</code>
            </dd>
          </div>
        </dl>

        <button type="button" className="button button--primary" onClick={retry} disabled={isLoading}>
          <RefreshCw size={15} aria-hidden="true" className={isLoading ? 'spin' : undefined} />
          {isLoading ? 'Comprobando…' : 'Reintentar'}
        </button>
      </div>
    </section>
  );
}
