import { ListChecks } from 'lucide-react';

/**
 * Panel de eventos recientes sin fuente de datos.
 * No inventa eventos ni afirma que no existan: indica que falta la integración.
 */
export default function RecentEventsPanel() {
  return (
    <section className="panel" aria-labelledby="recent-events-title">
      <header className="panel__header">
        <h2 id="recent-events-title" className="panel__title">
          Eventos recientes
        </h2>
        <span className="status-badge status-badge--warning">Pendiente de integración</span>
      </header>

      <div className="panel__body panel__body--empty">
        <ListChecks size={22} aria-hidden="true" />
        <p className="empty-state__title">Sin datos disponibles</p>
        <p className="empty-state__text">
          El registro de eventos se mostrará cuando se integre la base de datos. Todavía no
          hay una fuente de datos conectada.
        </p>
      </div>
    </section>
  );
}
