import { useEffect, useState } from 'react';
import { Loader2, Plus, RefreshCw, Search, X } from 'lucide-react';
import CameraFormDialog from '../components/cameras/CameraFormDialog.jsx';
import CameraTable from '../components/cameras/CameraTable.jsx';
import ConfirmDialog from '../components/cameras/ConfirmDialog.jsx';
import PageHeader from '../components/ui/PageHeader.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useCameras } from '../hooks/useCameras.js';
import {
  createCamera,
  deleteCamera,
  updateCamera,
} from '../services/cameraService.js';

const SEARCH_DEBOUNCE_MS = 300;
const NOTICE_TIMEOUT_MS = 4500;

/**
 * Vista funcional de gestión de cámaras simuladas.
 * Los estados administrativos no representan conectividad ni transmisión real.
 */
export default function CamerasPage() {
  const { canWrite } = useAuth();
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const { status, cameras, meta, error, reload } = useCameras({
    search,
    status: statusFilter || null,
  });

  const [dialog, setDialog] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [notice, setNotice] = useState(null);

  useEffect(() => {
    const timer = setTimeout(() => setSearch(searchInput.trim()), SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    if (!notice) {
      return undefined;
    }

    const timer = setTimeout(() => setNotice(null), NOTICE_TIMEOUT_MS);
    return () => clearTimeout(timer);
  }, [notice]);

  const hasFilters = search !== '' || statusFilter !== '';
  const isInitialLoading = status === 'loading' && !meta;
  const isRefreshing = status === 'loading' && Boolean(meta);
  const summary = meta
    ? `${meta.total} registradas · ${meta.enabled} habilitadas · ${meta.disabled} deshabilitadas`
    : 'Sin datos';

  async function handleSubmit(values) {
    if (dialog?.mode === 'edit') {
      await updateCamera(dialog.camera.id, values);
      setNotice({ tone: 'success', message: 'Cámara actualizada correctamente.' });
    } else {
      await createCamera(values);
      setNotice({ tone: 'success', message: 'Cámara registrada correctamente.' });
    }

    setDialog(null);
    reload();
  }

  async function handleDelete() {
    await deleteCamera(deleteTarget.id);
    setDeleteTarget(null);
    setNotice({ tone: 'success', message: 'Cámara eliminada correctamente.' });
    reload();
  }

  function clearFilters() {
    setSearchInput('');
    setSearch('');
    setStatusFilter('');
  }

  return (
    <div className="page">
      <PageHeader
        eyebrow="Monitoreo"
        title="Gestión de cámaras"
        description="Registro administrativo de las cámaras simuladas. El estado habilitado o deshabilitado no implica una transmisión activa."
        actions={
          canWrite ? (
            <button
              type="button"
              className="button button--primary"
              onClick={() => setDialog({ mode: 'create' })}
            >
              <Plus size={15} aria-hidden="true" />
              Nueva cámara
            </button>
          ) : null
        }
      />

      <section className="panel" aria-labelledby="camera-list-title">
        <header className="panel__header">
          <h2 id="camera-list-title" className="panel__title">
            Cámaras registradas
          </h2>
          <span className="panel__meta">{summary}</span>
        </header>

        <div className="panel__body">
          <div className="toolbar">
            <div className="field field--search">
              <label className="field__label" htmlFor="camera-search">
                Buscar
              </label>
              <div className="input-group">
                <Search className="input-group__icon" size={15} aria-hidden="true" />
                <input
                  id="camera-search"
                  className="input"
                  type="search"
                  value={searchInput}
                  onChange={(event) => setSearchInput(event.target.value)}
                  placeholder="Nombre, ubicación o descripción"
                  autoComplete="off"
                />
              </div>
            </div>

            <div className="field field--select">
              <label className="field__label" htmlFor="camera-status-filter">
                Estado
              </label>
              <select
                id="camera-status-filter"
                className="input select"
                value={statusFilter}
                onChange={(event) => setStatusFilter(event.target.value)}
              >
                <option value="">Todos</option>
                <option value="enabled">Habilitadas</option>
                <option value="disabled">Deshabilitadas</option>
              </select>
            </div>

            {hasFilters ? (
              <button type="button" className="button button--ghost" onClick={clearFilters}>
                <X size={15} aria-hidden="true" />
                Limpiar filtros
              </button>
            ) : null}
          </div>

          <div className="list-status" role="status" aria-live="polite">
            {isInitialLoading ? (
              <span className="list-status__loading">
                <Loader2 size={15} aria-hidden="true" className="spin" />
                Cargando cámaras…
              </span>
            ) : null}

            {isRefreshing ? (
              <span className="list-status__loading">
                <Loader2 size={15} aria-hidden="true" className="spin" />
                Actualizando…
              </span>
            ) : null}

            {meta && !isInitialLoading ? (
              <span>
                Mostrando {cameras.length} de {meta.filtered} cámaras
                {hasFilters ? ' (filtro aplicado)' : ''}.
              </span>
            ) : null}
          </div>

          {status === 'error' ? (
            <div className="inline-alert inline-alert--danger" role="alert">
              <p>{error}</p>
              <button type="button" className="button button--ghost" onClick={reload}>
                <RefreshCw size={15} aria-hidden="true" />
                Reintentar
              </button>
            </div>
          ) : null}

          {status !== 'error' && meta && cameras.length === 0 ? (
            <div className="empty-state">
              <p className="empty-state__title">
                {hasFilters ? 'No hay cámaras que coincidan con el filtro' : 'Aún no hay cámaras registradas'}
              </p>
              <p className="empty-state__text">
                {hasFilters
                  ? 'Prueba con otro término de búsqueda o restablece los filtros.'
                  : 'Registra la primera cámara simulada para comenzar el inventario.'}
              </p>
              {hasFilters ? (
                <button type="button" className="button" onClick={clearFilters}>
                  Limpiar filtros
                </button>
              ) : canWrite ? (
                <button
                  type="button"
                  className="button button--primary"
                  onClick={() => setDialog({ mode: 'create' })}
                >
                  <Plus size={15} aria-hidden="true" />
                  Registrar primera cámara
                </button>
              ) : null}
            </div>
          ) : null}

          {cameras.length > 0 ? (
            <CameraTable
              cameras={cameras}
              onEdit={canWrite ? (camera) => setDialog({ mode: 'edit', camera }) : undefined}
              onDelete={canWrite ? (camera) => setDeleteTarget(camera) : undefined}
            />
          ) : null}
        </div>
      </section>

      {dialog ? (
        <CameraFormDialog
          camera={dialog.mode === 'edit' ? dialog.camera : null}
          onClose={() => setDialog(null)}
          onSubmit={handleSubmit}
        />
      ) : null}

      {deleteTarget ? (
        <ConfirmDialog
          title="Eliminar cámara"
          message={
            <>
              ¿Confirmas la eliminación de <strong>{deleteTarget.name}</strong>? Esta acción no se
              puede deshacer.
            </>
          }
          confirmLabel="Eliminar cámara"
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
