import { ListChecks, Loader2 } from 'lucide-react';
import { Link } from 'react-router';
import { ROUTES } from '../../config/navigation.js';
import { describeEventSeverity, eventTypeLabel } from '../../utils/events.js';
import { formatTimestamp } from '../../utils/format.js';
import StatusBadge from '../ui/StatusBadge.jsx';

/**
 * Panel de eventos recientes. Recibe los datos del dashboard para evitar
 * una segunda solicitud al mismo endpoint.
 *
 * @param {{ events: Array<object>, status: string, error: string | null }} props
 */
export default function RecentEventsPanel({ events = [], status = 'loading', error = null }) {
  return (
    <section className="panel" aria-labelledby="recent-events-title">
      <header className="panel__header">
        <h2 id="recent-events-title" className="panel__title">
          Eventos recientes
        </h2>
        <Link className="text-link" to={ROUTES.events}>
          Ver todos
        </Link>
      </header>

      <div className="panel__body">
        {status === 'loading' && events.length === 0 ? (
          <div className="panel__body--empty" role="status">
            <Loader2 size={20} className="spin" aria-hidden="true" />
            <p className="empty-state__text">Cargando eventos…</p>
          </div>
        ) : null}

        {status === 'error' ? (
          <div className="inline-alert inline-alert--danger" role="alert">
            {error}
          </div>
        ) : null}

        {status === 'ready' && events.length === 0 ? (
          <div className="panel__body--empty">
            <ListChecks size={22} aria-hidden="true" />
            <p className="empty-state__title">Sin eventos registrados</p>
            <p className="empty-state__text">
              Las incidencias registradas manualmente aparecerán aquí.
            </p>
          </div>
        ) : null}

        {events.length > 0 ? (
          <ul className="recent-events">
            {events.map((event) => {
              const severity = describeEventSeverity(event.severity);

              return (
                <li key={event.id} className="recent-event">
                  <div className="recent-event__main">
                    <p className="recent-event__title" title={event.title}>
                      {event.title}
                    </p>
                    <p className="recent-event__meta">
                      {event.cameraName} · {eventTypeLabel(event.type)}
                    </p>
                  </div>
                  <div className="recent-event__side">
                    <StatusBadge tone={severity.tone}>{severity.label}</StatusBadge>
                    <time className="recent-event__time" dateTime={event.occurredAt}>
                      {formatTimestamp(event.occurredAt)}
                    </time>
                  </div>
                </li>
              );
            })}
          </ul>
        ) : null}
      </div>
    </section>
  );
}
