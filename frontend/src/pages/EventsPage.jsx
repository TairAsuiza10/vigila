import { useEffect, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  ListChecks,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  X,
} from 'lucide-react';
import ConfirmDialog from '../components/cameras/ConfirmDialog.jsx';
import EventFormDialog from '../components/events/EventFormDialog.jsx';
import EventTable from '../components/events/EventTable.jsx';
import PageHeader from '../components/ui/PageHeader.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useCameras } from '../hooks/useCameras.js';
import { useEvents } from '../hooks/useEvents.js';
import { createEvent, deleteEvent, updateEvent } from '../services/eventService.js';
import {
  EVENT_LIMITS,
  EVENT_SEVERITY_OPTIONS,
  EVENT_STATUS_OPTIONS,
  EVENT_TYPE_OPTIONS,
} from '../utils/events.js';

const SEARCH_DEBOUNCE_MS = 300;
const NOTICE_TIMEOUT_MS = 4500;

/**
 * @param {string} dateValue
 * @param {'start' | 'end'} boundary
 * @returns {string}
 */
function toDateBoundaryIso(dateValue, boundary) {
  if (!dateValue) {
    return '';
  }

  const time = boundary === 'start' ? '00:00:00.000' : '23:59:59.999';
  const parsed = new Date(`${dateValue}T${time}`);
  return Number.isNaN(parsed.getTime()) ? '' : parsed.toISOString();
}

/**
 * Gestión de incidencias registradas manualmente.
 */
export default function EventsPage() {
  const { canWrite } = useAuth();
  const [searchInput, setSearchInput] = useState('');
  const [query, setQuery] = useState({
    search: '',
    cameraId: '',
    type: '',
    severity: '',
    status: '',
    from: '',
    to: '',
    offset: 0,
  });

  const { cameras } = useCameras({ limit: 100 });
  const { status, events, meta, error, reload } = useEvents({
    search: query.search,
    cameraId: query.cameraId || null,
    type: query.type || null,
    severity: query.severity || null,
    status: query.status || null,
    from: toDateBoundaryIso(query.from, 'start'),
    to: toDateBoundaryIso(query.to, 'end'),
    limit: EVENT_LIMITS.listPageSize,
    offset: query.offset,
  });

  const [dialog, setDialog] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [notice, setNotice] = useState(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      const value = searchInput.trim();
      setQuery((previous) =>
        previous.search === value ? previous : { ...previous, search: value, offset: 0 },
      );
    }, SEARCH_DEBOUNCE_MS);

    return () => clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    if (!notice) {
      return undefined;
    }

    const timer = setTimeout(() => setNotice(null), NOTICE_TIMEOUT_MS);
    return () => clearTimeout(timer);
  }, [notice]);

  useEffect(() => {
    if (status !== 'ready' || !meta) {
      return;
    }

    const maxOffset =
      meta.filtered === 0
        ? 0
        : Math.floor((meta.filtered - 1) / EVENT_LIMITS.listPageSize) * EVENT_LIMITS.listPageSize;

    if (query.offset > maxOffset) {
      setQuery((previous) => ({ ...previous, offset: maxOffset }));
    }
  }, [status, meta, query.offset]);

  const hasFilters = Object.entries(query).some(([key, value]) => key !== 'offset' && value !== '');
  const isInitialLoading = status === 'loading' && !meta;
  const filteredTotal = meta?.filtered ?? 0;
  const totalPages = Math.max(1, Math.ceil(filteredTotal / EVENT_LIMITS.listPageSize));
  const currentPage = Math.min(
    totalPages,
    Math.floor(query.offset / EVENT_LIMITS.listPageSize) + 1,
  );
  const hasPreviousPage = query.offset > 0;
  const hasNextPage = query.offset + EVENT_LIMITS.listPageSize < filteredTotal;

  const summary = meta
    ? `${meta.total} eventos · ${meta.pending} pendientes · ${meta.inReview} en revisión · ${meta.resolved} resueltos`
    : 'Sin datos';

  function updateFilter(patch) {
    setQuery((previous) => ({ ...previous, ...patch, offset: 0 }));
  }

  function clearFilters() {
    setSearchInput('');
    setQuery({
      search: '',
      cameraId: '',
      type: '',
      severity: '',
      status: '',
      from: '',
      to: '',
      offset: 0,
    });
  }

  async function handleSubmit(values) {
    if (dialog?.mode === 'edit') {
      await updateEvent(dialog.event.id, values);
      setNotice({ tone: 'success', message: 'Evento actualizado correctamente.' });
    } else {
      await createEvent(values);
      setNotice({ tone: 'success', message: 'Evento registrado correctamente.' });
    }

    setDialog(null);
    reload();
  }

  async function handleDelete() {
    await deleteEvent(deleteTarget.id);
    setDeleteTarget(null);
    setNotice({ tone: 'success', message: 'Evento eliminado correctamente.' });
    reload();
  }

  return (
    <div className="page">
      <PageHeader
        eyebrow="Monitoreo"
        title="Registro de eventos"
        description="Incidencias registradas manualmente y asociadas a cámaras simuladas y, opcionalmente, a grabaciones locales. No hay detección automática ni inteligencia artificial."
        actions={
          canWrite ? (
            <button
              type="button"
              className="button button--primary"
              onClick={() => setDialog({ mode: 'create' })}
            >
              <Plus size={15} aria-hidden="true" />
              Registrar evento
            </button>
          ) : null
        }
      />

      <section className="panel" aria-labelledby="event-list-title">
        <header className="panel__header">
          <h2 id="event-list-title" className="panel__title">
            Eventos registrados
          </h2>
          <span className="panel__meta">{summary}</span>
        </header>

        <div className="panel__body">
          <div className="toolbar">
            <div className="field field--search">
              <label className="field__label" htmlFor="event-search">
                Buscar
              </label>
              <div className="input-group">
                <Search className="input-group__icon" size={15} aria-hidden="true" />
                <input
                  id="event-search"
                  className="input"
                  type="search"
                  value={searchInput}
                  onChange={(event) => setSearchInput(event.target.value)}
                  placeholder="Título o descripción"
                  autoComplete="off"
                />
              </div>
            </div>

            <div className="field field--select">
              <label className="field__label" htmlFor="event-camera-filter">
                Cámara
              </label>
              <select
                id="event-camera-filter"
                className="input select"
                value={query.cameraId}
                onChange={(event) => updateFilter({ cameraId: event.target.value })}
              >
                <option value="">Todas</option>
                {cameras.map((camera) => (
                  <option key={camera.id} value={camera.id}>
                    {camera.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="field field--select">
              <label className="field__label" htmlFor="event-type-filter">
                Tipo
              </label>
              <select
                id="event-type-filter"
                className="input select"
                value={query.type}
                onChange={(event) => updateFilter({ type: event.target.value })}
              >
                <option value="">Todos</option>
                {EVENT_TYPE_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="field field--select">
              <label className="field__label" htmlFor="event-severity-filter">
                Severidad
              </label>
              <select
                id="event-severity-filter"
                className="input select"
                value={query.severity}
                onChange={(event) => updateFilter({ severity: event.target.value })}
              >
                <option value="">Todas</option>
                {EVENT_SEVERITY_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="field field--select">
              <label className="field__label" htmlFor="event-status-filter">
                Estado
              </label>
              <select
                id="event-status-filter"
                className="input select"
                value={query.status}
                onChange={(event) => updateFilter({ status: event.target.value })}
              >
                <option value="">Todos</option>
                {EVENT_STATUS_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="field field--date">
              <label className="field__label" htmlFor="event-from-filter">
                Desde
              </label>
              <input
                id="event-from-filter"
                className="input"
                type="date"
                value={query.from}
                onChange={(event) => updateFilter({ from: event.target.value })}
              />
            </div>

            <div className="field field--date">
              <label className="field__label" htmlFor="event-to-filter">
                Hasta
              </label>
              <input
                id="event-to-filter"
                className="input"
                type="date"
                value={query.to}
                onChange={(event) => updateFilter({ to: event.target.value })}
              />
            </div>

            {hasFilters ? (
              <button type="button" className="button button--ghost" onClick={clearFilters}>
                <X size={15} aria-hidden="true" />
                Limpiar
              </button>
            ) : null}

            <button type="button" className="button" onClick={() => reload()}>
              <RefreshCw
                size={15}
                className={status === 'loading' ? 'spin' : undefined}
                aria-hidden="true"
              />
              Actualizar
            </button>
          </div>

          {isInitialLoading ? (
            <div className="state-box" role="status">
              <Loader2 size={20} className="spin" aria-hidden="true" />
              <p>Cargando eventos desde PostgreSQL…</p>
            </div>
          ) : null}

          {status === 'error' ? (
            <div className="inline-alert inline-alert--danger" role="alert">
              <p>{error}</p>
              <button type="button" className="button" onClick={() => reload()}>
                Reintentar
              </button>
            </div>
          ) : null}

          {status === 'ready' && events.length === 0 ? (
            <div className="state-box">
              <ListChecks size={24} aria-hidden="true" />
              <p>
                {hasFilters
                  ? 'Ningún evento coincide con los filtros aplicados.'
                  : 'No hay eventos registrados todavía.'}
              </p>
              {hasFilters ? (
                <button type="button" className="button" onClick={clearFilters}>
                  Limpiar filtros
                </button>
              ) : null}
            </div>
          ) : null}

          {events.length > 0 ? (
            <EventTable
              events={events}
              canWrite={canWrite}
              onEdit={(event) => setDialog({ mode: 'edit', event })}
              onDelete={setDeleteTarget}
            />
          ) : null}

          {filteredTotal > EVENT_LIMITS.listPageSize ? (
            <nav className="pagination" aria-label="Paginación de eventos">
              <button
                type="button"
                className="button"
                onClick={() =>
                  setQuery((previous) => ({
                    ...previous,
                    offset: Math.max(0, previous.offset - EVENT_LIMITS.listPageSize),
                  }))
                }
                disabled={!hasPreviousPage || status === 'loading'}
              >
                <ChevronLeft size={14} aria-hidden="true" />
                Anterior
              </button>
              <span className="pagination__status">
                Página {currentPage} de {totalPages} · {filteredTotal} resultados
              </span>
              <button
                type="button"
                className="button"
                onClick={() =>
                  setQuery((previous) => ({
                    ...previous,
                    offset: previous.offset + EVENT_LIMITS.listPageSize,
                  }))
                }
                disabled={!hasNextPage || status === 'loading'}
              >
                Siguiente
                <ChevronRight size={14} aria-hidden="true" />
              </button>
            </nav>
          ) : null}
        </div>
      </section>

      {dialog ? (
        <EventFormDialog
          event={dialog.mode === 'edit' ? dialog.event : null}
          cameras={cameras}
          onClose={() => setDialog(null)}
          onSubmit={handleSubmit}
        />
      ) : null}

      {deleteTarget ? (
        <ConfirmDialog
          title="Eliminar evento"
          message={
            <p>
              ¿Confirmas la eliminación de <strong>{deleteTarget.title}</strong>? Esta acción no
              se puede deshacer.
            </p>
          }
          confirmLabel="Eliminar evento"
          onCancel={() => setDeleteTarget(null)}
          onConfirm={handleDelete}
        />
      ) : null}

      <div className="toast-container" aria-live="polite">
        {notice ? (
          <div className={`toast toast--${notice.tone}`} role="status">
            {notice.message}
          </div>
        ) : null}
      </div>
    </div>
  );
}
