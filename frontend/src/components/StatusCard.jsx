const STATUS_LABELS = {
  loading: 'Comprobando',
  online: 'Conectado',
  offline: 'Sin conexión',
};

/**
 * Formatea una fecha local en hora legible (es-PE, 24 h).
 *
 * @param {Date | null} date
 * @returns {string}
 */
function formatTime(date) {
  if (!date) {
    return '—';
  }

  return date.toLocaleTimeString('es-PE', { hour12: false });
}

/**
 * Tarjeta que muestra el estado real de la conexión con el backend.
 *
 * @param {{
 *   status: 'loading' | 'online' | 'offline',
 *   data: object | null,
 *   error: string | null,
 *   latencyMs: number | null,
 *   checkedAt: Date | null,
 *   onRetry: () => void,
 * }} props
 */
export default function StatusCard({ status, data, error, latencyMs, checkedAt, onRetry }) {
  const isLoading = status === 'loading';

  return (
    <section className={`status-card status-card--${status}`} aria-live="polite">
      <header className="status-card__header">
        <h2 className="status-card__title">Estado del sistema</h2>
        <span className="status-badge">
          <span className="status-badge__dot" aria-hidden="true" />
          {STATUS_LABELS[status]}
        </span>
      </header>

      {isLoading && (
        <div className="status-card__body status-card__body--loading" role="status">
          <span className="spinner" aria-hidden="true" />
          <p>Comprobando conexión con el backend…</p>
        </div>
      )}

      {status === 'online' && data && (
        <div className="status-card__body">
          <p className="status-card__message">El frontend se comunica correctamente con la API.</p>

          <dl className="status-grid">
            <div className="status-grid__item">
              <dt>Servicio</dt>
              <dd>{data.service}</dd>
            </div>
            <div className="status-grid__item">
              <dt>Versión</dt>
              <dd>{data.version}</dd>
            </div>
            <div className="status-grid__item">
              <dt>Entorno</dt>
              <dd>{data.environment}</dd>
            </div>
            <div className="status-grid__item">
              <dt>Uptime del backend</dt>
              <dd>{data.uptimeSeconds} s</dd>
            </div>
            <div className="status-grid__item">
              <dt>Latencia</dt>
              <dd>{latencyMs} ms</dd>
            </div>
            <div className="status-grid__item">
              <dt>Hora del servidor</dt>
              <dd>{data.timestamp ? new Date(data.timestamp).toLocaleTimeString('es-PE', { hour12: false }) : '—'}</dd>
            </div>
          </dl>
        </div>
      )}

      {status === 'offline' && (
        <div className="status-card__body" role="alert">
          <p className="status-card__message status-card__message--error">
            No se pudo verificar la conexión con el backend.
          </p>
          <p className="status-card__error">{error}</p>
          <p className="status-card__hint">
            Inicia el backend con <code>cd backend</code> y <code>npm run dev</code>, y vuelve a intentarlo.
          </p>
        </div>
      )}

      <footer className="status-card__footer">
        <p className="status-card__meta">Última comprobación: {formatTime(checkedAt)}</p>
        <button type="button" className="button" onClick={onRetry} disabled={isLoading}>
          {isLoading ? 'Comprobando…' : 'Reintentar'}
        </button>
      </footer>
    </section>
  );
}
