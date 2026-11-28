import { useEffect, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Loader2,
  RefreshCw,
  ScrollText,
  Search,
  X,
} from 'lucide-react';
import PageHeader from '../components/ui/PageHeader.jsx';
import { useAudit } from '../hooks/useAudit.js';
import { formatTimestamp, PLACEHOLDER } from '../utils/format.js';
import StatusBadge from '../components/ui/StatusBadge.jsx';

const PAGE_SIZE = 50;

const ACTION_OPTIONS = [
  'auth.login',
  'auth.login_failed',
  'auth.logout',
  'user.create',
  'user.update',
  'user.password_reset',
  'camera.create',
  'camera.update',
  'camera.delete',
  'recording.create',
  'recording.update',
  'recording.delete',
  'event.create',
  'event.update',
  'event.delete',
];

function toDateBoundaryIso(dateValue, boundary) {
  if (!dateValue) {
    return '';
  }

  const time = boundary === 'start' ? '00:00:00.000' : '23:59:59.999';
  const parsed = new Date(`${dateValue}T${time}`);
  return Number.isNaN(parsed.getTime()) ? '' : parsed.toISOString();
}

/**
 * Vista de auditoría. Solo administradores; el backend vuelve a comprobarlo.
 */
export default function AuditPage() {
  const [searchInput, setSearchInput] = useState('');
  const [query, setQuery] = useState({ search: '', action: '', from: '', to: '', offset: 0 });

  const { status, entries, meta, error, reload } = useAudit({
    search: query.search,
    action: query.action || null,
    from: toDateBoundaryIso(query.from, 'start'),
    to: toDateBoundaryIso(query.to, 'end'),
    limit: PAGE_SIZE,
    offset: query.offset,
  });

  useEffect(() => {
    const timer = setTimeout(() => {
      const value = searchInput.trim();
      setQuery((previous) =>
        previous.search === value ? previous : { ...previous, search: value, offset: 0 },
      );
    }, 300);

    return () => clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    if (status !== 'ready' || !meta) {
      return;
    }

    const maxOffset =
      meta.filtered === 0 ? 0 : Math.floor((meta.filtered - 1) / PAGE_SIZE) * PAGE_SIZE;

    if (query.offset > maxOffset) {
      setQuery((previous) => ({ ...previous, offset: maxOffset }));
    }
  }, [status, meta, query.offset]);

  const hasFilters =
    query.search !== '' || query.action !== '' || query.from !== '' || query.to !== '';
  const filteredTotal = meta?.filtered ?? 0;
  const totalPages = Math.max(1, Math.ceil(filteredTotal / PAGE_SIZE));
  const currentPage = Math.min(totalPages, Math.floor(query.offset / PAGE_SIZE) + 1);
  const hasPreviousPage = query.offset > 0;
  const hasNextPage = query.offset + PAGE_SIZE < filteredTotal;

  function updateFilter(patch) {
    setQuery((previous) => ({ ...previous, ...patch, offset: 0 }));
  }

  function clearFilters() {
    setSearchInput('');
    setQuery({ search: '', action: '', from: '', to: '', offset: 0 });
  }

  return (
    <div className="page">
      <PageHeader
        eyebrow="Administración"
        title="Auditoría"
        description="Registro de acciones relevantes: usuario, acción, recurso y fecha. No almacena contraseñas ni tokens."
      />

      <section className="panel" aria-labelledby="audit-list-title">
        <header className="panel__header">
          <h2 id="audit-list-title" className="panel__title">
            Registro de actividad
          </h2>
          <span className="panel__meta">
            {meta ? `${filteredTotal} registros` : 'Sin datos'}
          </span>
        </header>

        <div className="panel__body">
          <div className="toolbar">
            <div className="field field--search">
              <label className="field__label" htmlFor="audit-search">
                Buscar
              </label>
              <div className="input-group">
                <Search className="input-group__icon" size={15} aria-hidden="true" />
                <input
                  id="audit-search"
                  className="input"
                  type="search"
                  value={searchInput}
                  onChange={(event) => setSearchInput(event.target.value)}
                  placeholder="Acción, correo o recurso"
                  autoComplete="off"
                />
              </div>
            </div>

            <div className="field field--select">
              <label className="field__label" htmlFor="audit-action-filter">
                Acción
              </label>
              <select
                id="audit-action-filter"
                className="input select"
                value={query.action}
                onChange={(event) => updateFilter({ action: event.target.value })}
              >
                <option value="">Todas</option>
                {ACTION_OPTIONS.map((action) => (
                  <option key={action} value={action}>
                    {action}
                  </option>
                ))}
              </select>
            </div>

            <div className="field field--date">
              <label className="field__label" htmlFor="audit-from">
                Desde
              </label>
              <input
                id="audit-from"
                className="input"
                type="date"
                value={query.from}
                onChange={(event) => updateFilter({ from: event.target.value })}
              />
            </div>

            <div className="field field--date">
              <label className="field__label" htmlFor="audit-to">
                Hasta
              </label>
              <input
                id="audit-to"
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

          {status === 'loading' && !meta ? (
            <div className="state-box" role="status">
              <Loader2 size={20} className="spin" aria-hidden="true" />
              <p>Cargando auditoría…</p>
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

          {status === 'ready' && entries.length === 0 ? (
            <div className="state-box">
              <ScrollText size={24} aria-hidden="true" />
              <p>No hay registros de auditoría para los filtros aplicados.</p>
            </div>
          ) : null}

          {entries.length > 0 ? (
            <div className="table-wrapper">
              <table className="data-table">
                <caption className="visually-hidden">Registro de auditoría</caption>
                <thead>
                  <tr>
                    <th scope="col">Fecha</th>
                    <th scope="col">Usuario</th>
                    <th scope="col">Acción</th>
                    <th scope="col">Recurso</th>
                    <th scope="col">Detalle</th>
                  </tr>
                </thead>
                <tbody>
                  {entries.map((entry) => (
                    <tr key={entry.id}>
                      <td className="data-table__date">
                        <time dateTime={entry.createdAt}>
                          {formatTimestamp(entry.createdAt)}
                        </time>
                      </td>
                      <th scope="row">
                        <span className="data-table__event-title">
                          <span>{entry.actorEmail ?? 'Sistema'}</span>
                          <span className="data-table__subtitle">
                            {entry.actorRole ?? 'sin rol'}
                          </span>
                        </span>
                      </th>
                      <td>
                        <StatusBadge tone={entry.action.startsWith('auth.login_failed') ? 'danger' : 'neutral'}>
                          {entry.action}
                        </StatusBadge>
                      </td>
                      <td>
                        {entry.resourceType}
                        {entry.resourceId ? (
                          <span className="data-table__subtitle">{entry.resourceId}</span>
                        ) : null}
                      </td>
                      <td className="data-table__description">{entry.details ?? PLACEHOLDER}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}

          {filteredTotal > PAGE_SIZE ? (
            <nav className="pagination" aria-label="Paginación de auditoría">
              <button
                type="button"
                className="button"
                onClick={() =>
                  setQuery((previous) => ({
                    ...previous,
                    offset: Math.max(0, previous.offset - PAGE_SIZE),
                  }))
                }
                disabled={!hasPreviousPage || status === 'loading'}
              >
                <ChevronLeft size={14} aria-hidden="true" />
                Anterior
              </button>
              <span className="pagination__status">
                Página {currentPage} de {totalPages}
              </span>
              <button
                type="button"
                className="button"
                onClick={() =>
                  setQuery((previous) => ({ ...previous, offset: previous.offset + PAGE_SIZE }))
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
    </div>
  );
}
