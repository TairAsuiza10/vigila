import { useEffect, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Film,
  Loader2,
  RefreshCw,
  Search,
  Upload,
  X,
} from 'lucide-react';
import ConfirmDialog from '../components/cameras/ConfirmDialog.jsx';
import RecordingCard from '../components/recordings/RecordingCard.jsx';
import RecordingEditDialog from '../components/recordings/RecordingEditDialog.jsx';
import RecordingImportDialog from '../components/recordings/RecordingImportDialog.jsx';
import RecordingPlayerModal from '../components/recordings/RecordingPlayerModal.jsx';
import PageHeader from '../components/ui/PageHeader.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useCameras } from '../hooks/useCameras.js';
import { useRecordings } from '../hooks/useRecordings.js';
import {
  deleteRecording,
  updateRecording,
  uploadRecording,
} from '../services/recordingService.js';
import { formatFileSize, RECORDING_LIMITS } from '../utils/recordings.js';

const SEARCH_DEBOUNCE_MS = 300;
const NOTICE_TIMEOUT_MS = 4500;

/**
 * @param {string} dateValue YYYY-MM-DD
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
 * Vista funcional de grabaciones locales: importación, listado con miniaturas,
 * filtros por cámara y fecha, reproducción HTML5, edición y eliminación.
 */
export default function RecordingsPage() {
  const { canWrite } = useAuth();
  const [searchInput, setSearchInput] = useState('');
  const [query, setQuery] = useState({
    search: '',
    cameraId: '',
    from: '',
    to: '',
    offset: 0,
  });

  const { cameras } = useCameras({ limit: 100 });
  const { status, recordings, meta, error, reload } = useRecordings({
    search: query.search,
    cameraId: query.cameraId || null,
    from: toDateBoundaryIso(query.from, 'start'),
    to: toDateBoundaryIso(query.to, 'end'),
    limit: RECORDING_LIMITS.listPageSize,
    offset: query.offset,
  });

  const [importOpen, setImportOpen] = useState(false);
  const [playingRecording, setPlayingRecording] = useState(null);
  const [editingRecording, setEditingRecording] = useState(null);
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

  // Si una eliminación deja la página actual fuera de rango, retrocede a la última válida.
  useEffect(() => {
    if (status !== 'ready' || !meta) {
      return;
    }

    const maxOffset =
      meta.filtered === 0
        ? 0
        : Math.floor((meta.filtered - 1) / RECORDING_LIMITS.listPageSize) *
          RECORDING_LIMITS.listPageSize;

    if (query.offset > maxOffset) {
      setQuery((previous) => ({ ...previous, offset: maxOffset }));
    }
  }, [status, meta, query.offset]);

  const hasFilters =
    query.search !== '' || query.cameraId !== '' || query.from !== '' || query.to !== '';
  const isInitialLoading = status === 'loading' && !meta;
  const isRefreshing = status === 'loading' && Boolean(meta);
  const filteredTotal = meta?.filtered ?? 0;
  const totalPages = Math.max(1, Math.ceil(filteredTotal / RECORDING_LIMITS.listPageSize));
  const currentPage = Math.min(
    totalPages,
    Math.floor(query.offset / RECORDING_LIMITS.listPageSize) + 1,
  );
  const hasPreviousPage = query.offset > 0;
  const hasNextPage = query.offset + RECORDING_LIMITS.listPageSize < filteredTotal;

  function updateFilter(patch) {
    setQuery((previous) => ({ ...previous, ...patch, offset: 0 }));
  }

  function changePage(nextOffset) {
    setQuery((previous) => ({ ...previous, offset: Math.max(0, nextOffset) }));
  }

  const summary = meta
    ? `${meta.total} grabaciones · ${meta.ready} listas${
        meta.processing > 0 ? ` · ${meta.processing} procesando` : ''
      }${meta.failed > 0 ? ` · ${meta.failed} con error` : ''} · ${formatFileSize(
        meta.totalSizeBytes,
      )}`
    : 'Sin datos';

  async function handleImport(values, { onProgress }) {
    await uploadRecording({ ...values, onProgress });
    setImportOpen(false);
    setNotice({
      tone: 'success',
      message: 'Video importado. FFprobe y FFmpeg están procesando los metadatos.',
    });
    reload();
  }

  async function handleEdit(values) {
    await updateRecording(editingRecording.id, values);
    setEditingRecording(null);
    setNotice({ tone: 'success', message: 'Metadatos de la grabación actualizados.' });
    reload();
  }

  async function handleDelete() {
    await deleteRecording(deleteTarget.id);
    setDeleteTarget(null);
    setNotice({ tone: 'success', message: 'Grabación y archivos locales eliminados.' });
    reload();
  }

  function clearFilters() {
    setSearchInput('');
    setQuery({ search: '', cameraId: '', from: '', to: '', offset: 0 });
  }

  return (
    <div className="page">
      <PageHeader
        eyebrow="Monitoreo"
        title="Grabaciones"
        description="Videos locales asociados a cámaras simuladas, almacenados en storage/recordings/ y procesados con FFprobe y FFmpeg."
        actions={
          canWrite ? (
            <button
              type="button"
              className="button button--primary"
              onClick={() => setImportOpen(true)}
            >
              <Upload size={15} aria-hidden="true" />
              Importar video
            </button>
          ) : null
        }
      />

      <section className="panel" aria-labelledby="recording-list-title">
        <header className="panel__header">
          <h2 id="recording-list-title" className="panel__title">
            Biblioteca de grabaciones
          </h2>
          <div className="panel__header-meta">
            {isRefreshing ? (
              <Loader2 size={14} className="spin panel__header-icon" aria-label="Actualizando" />
            ) : null}
            <span className="panel__meta">{summary}</span>
          </div>
        </header>

        <div className="panel__body">
          <div className="toolbar" role="search" aria-label="Filtrar grabaciones">
            <div className="field field--search">
              <label className="sr-only" htmlFor="recordings-search">
                Buscar grabaciones
              </label>
              <div className="input-icon">
                <Search size={15} className="input-icon__icon" aria-hidden="true" />
                <input
                  id="recordings-search"
                  className="input input--with-icon"
                  type="search"
                  placeholder="Buscar por título o archivo…"
                  value={searchInput}
                  onChange={(event) => setSearchInput(event.target.value)}
                />
              </div>
            </div>

            <div className="field field--select">
              <label className="sr-only" htmlFor="recordings-camera-filter">
                Filtrar por cámara
              </label>
              <select
                id="recordings-camera-filter"
                className="input select"
                value={query.cameraId}
                onChange={(event) => updateFilter({ cameraId: event.target.value })}
              >
                <option value="">Todas las cámaras</option>
                {cameras.map((camera) => (
                  <option key={camera.id} value={camera.id}>
                    {camera.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="field field--date">
              <label className="sr-only" htmlFor="recordings-from-filter">
                Desde fecha
              </label>
              <input
                id="recordings-from-filter"
                className="input"
                type="date"
                aria-label="Desde fecha"
                value={query.from}
                onChange={(event) => updateFilter({ from: event.target.value })}
              />
            </div>

            <div className="field field--date">
              <label className="sr-only" htmlFor="recordings-to-filter">
                Hasta fecha
              </label>
              <input
                id="recordings-to-filter"
                className="input"
                type="date"
                aria-label="Hasta fecha"
                value={query.to}
                onChange={(event) => updateFilter({ to: event.target.value })}
              />
            </div>

            {hasFilters ? (
              <button type="button" className="button" onClick={clearFilters}>
                <X size={14} aria-hidden="true" />
                Limpiar
              </button>
            ) : null}

            <button
              type="button"
              className="button"
              onClick={reload}
              disabled={status === 'loading'}
            >
              <RefreshCw
                size={14}
                className={status === 'loading' ? 'spin' : undefined}
                aria-hidden="true"
              />
              Actualizar
            </button>
          </div>

          {isInitialLoading ? (
            <div className="state-box" role="status">
              <Loader2 size={20} className="spin" aria-hidden="true" />
              <p>Cargando grabaciones desde PostgreSQL…</p>
            </div>
          ) : null}

          {status === 'error' ? (
            <div className="inline-alert inline-alert--danger" role="alert">
              <p>{error}</p>
              <button type="button" className="button" onClick={reload}>
                Reintentar
              </button>
            </div>
          ) : null}

          {status === 'ready' && recordings.length === 0 ? (
            <div className="state-box">
              <Film size={24} aria-hidden="true" />
              <p>
                {hasFilters
                  ? 'Ninguna grabación coincide con los filtros aplicados.'
                  : 'No hay grabaciones registradas todavía.'}
              </p>
              {hasFilters ? (
                <button type="button" className="button" onClick={clearFilters}>
                  Limpiar filtros
                </button>
              ) : canWrite ? (
                <button
                  type="button"
                  className="button button--primary"
                  onClick={() => setImportOpen(true)}
                >
                  <Upload size={15} aria-hidden="true" />
                  Importar primer video
                </button>
              ) : null}
            </div>
          ) : null}

          {recordings.length > 0 ? (
            <div className="recording-grid">
              {recordings.map((recording) => (
                <RecordingCard
                  key={recording.id}
                  recording={recording}
                  canWrite={canWrite}
                  onPlay={setPlayingRecording}
                  onEdit={setEditingRecording}
                  onDelete={setDeleteTarget}
                />
              ))}
            </div>
          ) : null}

          {filteredTotal > RECORDING_LIMITS.listPageSize ? (
            <nav className="pagination" aria-label="Paginación de grabaciones">
              <button
                type="button"
                className="button"
                onClick={() => changePage(query.offset - RECORDING_LIMITS.listPageSize)}
                disabled={!hasPreviousPage || status === 'loading'}
              >
                <ChevronLeft size={14} aria-hidden="true" />
                Anterior
              </button>
              <span className="pagination__status" aria-live="polite">
                Página {currentPage} de {totalPages} · {filteredTotal} resultados
              </span>
              <button
                type="button"
                className="button"
                onClick={() => changePage(query.offset + RECORDING_LIMITS.listPageSize)}
                disabled={!hasNextPage || status === 'loading'}
              >
                Siguiente
                <ChevronRight size={14} aria-hidden="true" />
              </button>
            </nav>
          ) : null}
        </div>
      </section>

      {importOpen ? (
        <RecordingImportDialog
          cameras={cameras}
          onClose={() => setImportOpen(false)}
          onSubmit={handleImport}
        />
      ) : null}

      {playingRecording ? (
        <RecordingPlayerModal
          recording={playingRecording}
          onClose={() => setPlayingRecording(null)}
        />
      ) : null}

      {editingRecording ? (
        <RecordingEditDialog
          recording={editingRecording}
          cameras={cameras}
          onClose={() => setEditingRecording(null)}
          onSubmit={handleEdit}
        />
      ) : null}

      {deleteTarget ? (
        <ConfirmDialog
          title="Eliminar grabación"
          message={
            <p>
              ¿Seguro que deseas eliminar <strong>{deleteTarget.title}</strong>? Se borrará el
              registro en PostgreSQL y los archivos locales asociados en{' '}
              <code>storage/recordings/</code>.
            </p>
          }
          confirmLabel="Eliminar grabación"
          onCancel={() => setDeleteTarget(null)}
          onConfirm={handleDelete}
        />
      ) : null}

      {notice ? (
        <div className="toast-container" aria-live="polite">
          <div className={`toast toast--${notice.tone}`}>{notice.message}</div>
        </div>
      ) : null}
    </div>
  );
}
