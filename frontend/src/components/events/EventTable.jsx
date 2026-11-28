import { Pencil, Trash2 } from 'lucide-react';
import { formatTimestamp } from '../../utils/format.js';
import {
  describeEventSeverity,
  describeEventStatus,
  eventTypeLabel,
} from '../../utils/events.js';
import StatusBadge from '../ui/StatusBadge.jsx';

/**
 * Tabla de eventos (incidencias manuales).
 *
 * @param {{
 *   events: Array<object>,
 *   canWrite: boolean,
 *   onEdit: (event: object) => void,
 *   onDelete: (event: object) => void,
 * }} props
 */
export default function EventTable({ events, canWrite, onEdit, onDelete }) {
  return (
    <div className="table-wrapper">
      <table className="data-table">
        <caption className="visually-hidden">Eventos registrados en VIGILA</caption>
        <thead>
          <tr>
            <th scope="col">Evento</th>
            <th scope="col">Cámara</th>
            <th scope="col">Severidad</th>
            <th scope="col">Estado</th>
            <th scope="col">Ocurrió</th>
            <th scope="col">Registrado por</th>
            {canWrite ? (
              <th scope="col" className="data-table__actions-header">
                Acciones
              </th>
            ) : null}
          </tr>
        </thead>
        <tbody>
          {events.map((event) => {
            const severity = describeEventSeverity(event.severity);
            const status = describeEventStatus(event.status);

            return (
              <tr key={event.id}>
                <th scope="row" className="data-table__event-title">
                  <span>{event.title}</span>
                  <span className="data-table__subtitle">
                    {eventTypeLabel(event.type)}
                    {event.recordingTitle ? ` · ${event.recordingTitle}` : ''}
                  </span>
                </th>
                <td>{event.cameraName}</td>
                <td>
                  <StatusBadge tone={severity.tone}>{severity.label}</StatusBadge>
                </td>
                <td>
                  <StatusBadge tone={status.tone}>{status.label}</StatusBadge>
                </td>
                <td className="data-table__date">
                  <time dateTime={event.occurredAt}>{formatTimestamp(event.occurredAt)}</time>
                </td>
                <td>{event.createdByName ?? '—'}</td>
                {canWrite ? (
                  <td>
                    <div className="table-actions">
                      <button
                        type="button"
                        className="icon-button"
                        onClick={() => onEdit(event)}
                        aria-label={`Editar ${event.title}`}
                        title="Editar evento"
                      >
                        <Pencil size={15} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        className="icon-button icon-button--danger"
                        onClick={() => onDelete(event)}
                        aria-label={`Eliminar ${event.title}`}
                        title="Eliminar evento"
                      >
                        <Trash2 size={15} aria-hidden="true" />
                      </button>
                    </div>
                  </td>
                ) : null}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
