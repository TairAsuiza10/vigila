import { useEffect, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  X,
} from 'lucide-react';
import ConfirmDialog from '../components/cameras/ConfirmDialog.jsx';
import PageHeader from '../components/ui/PageHeader.jsx';
import PasswordResetDialog from '../components/users/PasswordResetDialog.jsx';
import UserFormDialog from '../components/users/UserFormDialog.jsx';
import UserTable from '../components/users/UserTable.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useUsers } from '../hooks/useUsers.js';
import {
  createUser,
  resetUserPassword,
  updateUser,
} from '../services/userService.js';
import { USER_LIMITS, USER_ROLE_OPTIONS } from '../utils/users.js';

const SEARCH_DEBOUNCE_MS = 300;
const NOTICE_TIMEOUT_MS = 4500;

/**
 * Administración de cuentas y roles. Solo accesible para administradores.
 */
export default function UsersPage() {
  const { user: currentUser, refresh } = useAuth();
  const [searchInput, setSearchInput] = useState('');
  const [query, setQuery] = useState({ search: '', role: '', active: '', offset: 0 });

  const { status, users, meta, error, reload } = useUsers({
    search: query.search,
    role: query.role || null,
    active: query.active === '' ? null : query.active === 'true',
    limit: USER_LIMITS.listPageSize,
    offset: query.offset,
  });

  const [dialog, setDialog] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [resetTarget, setResetTarget] = useState(null);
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
        : Math.floor((meta.filtered - 1) / USER_LIMITS.listPageSize) * USER_LIMITS.listPageSize;

    if (query.offset > maxOffset) {
      setQuery((previous) => ({ ...previous, offset: maxOffset }));
    }
  }, [status, meta, query.offset]);

  const hasFilters = query.search !== '' || query.role !== '' || query.active !== '';
  const isInitialLoading = status === 'loading' && !meta;
  const filteredTotal = meta?.filtered ?? 0;
  const totalPages = Math.max(1, Math.ceil(filteredTotal / USER_LIMITS.listPageSize));
  const currentPage = Math.min(
    totalPages,
    Math.floor(query.offset / USER_LIMITS.listPageSize) + 1,
  );
  const hasPreviousPage = query.offset > 0;
  const hasNextPage = query.offset + USER_LIMITS.listPageSize < filteredTotal;

  const summary = meta
    ? `${meta.total} cuentas · ${meta.active} activas · ${meta.inactive} desactivadas · ${meta.admins} administradores activos`
    : 'Sin datos';

  function updateFilter(patch) {
    setQuery((previous) => ({ ...previous, ...patch, offset: 0 }));
  }

  function clearFilters() {
    setSearchInput('');
    setQuery({ search: '', role: '', active: '', offset: 0 });
  }

  async function handleSubmit(values) {
    if (dialog?.mode === 'edit') {
      await updateUser(dialog.user.id, values);
      setNotice({ tone: 'success', message: 'Usuario actualizado correctamente.' });

      if (dialog.user.id === currentUser?.id) {
        await refresh();
      }
    } else {
      await createUser(values);
      setNotice({ tone: 'success', message: 'Usuario creado correctamente.' });
    }

    setDialog(null);
    reload();
  }

  async function handleToggleActive() {
    const target = deleteTarget;
    await updateUser(target.id, { active: false });
    setDeleteTarget(null);
    setNotice({ tone: 'success', message: 'Cuenta desactivada y sesiones revocadas.' });

    if (target.id === currentUser?.id) {
      await refresh();
    }

    reload();
  }

  async function handleActivate(user) {
    try {
      await updateUser(user.id, { active: true });
      setNotice({ tone: 'success', message: 'Cuenta activada correctamente.' });
      reload();
    } catch (error) {
      setNotice({
        tone: 'danger',
        message: error.message ?? 'No se pudo activar la cuenta.',
      });
    }
  }

  async function handleResetPassword(password) {
    const target = resetTarget;
    const result = await resetUserPassword(target.id, password);
    setResetTarget(null);

    if (target.id === currentUser?.id) {
      setNotice({
        tone: 'success',
        message: 'Contraseña actualizada. Vuelve a iniciar sesión.',
      });
      await refresh();
      return;
    }

    setNotice({
      tone: 'success',
      message: `Contraseña restablecida. Sesiones revocadas: ${result.revokedSessions}.`,
    });
    reload();
  }

  return (
    <div className="page">
      <PageHeader
        eyebrow="Administración"
        title="Usuarios"
        description="Cuentas, roles y permisos. El último administrador activo no puede desactivarse ni degradarse."
        actions={
          <button
            type="button"
            className="button button--primary"
            onClick={() => setDialog({ mode: 'create' })}
          >
            <Plus size={15} aria-hidden="true" />
            Nuevo usuario
          </button>
        }
      />

      <section className="panel" aria-labelledby="user-list-title">
        <header className="panel__header">
          <h2 id="user-list-title" className="panel__title">
            Cuentas registradas
          </h2>
          <span className="panel__meta">{summary}</span>
        </header>

        <div className="panel__body">
          <div className="toolbar">
            <div className="field field--search">
              <label className="field__label" htmlFor="user-search">
                Buscar
              </label>
              <div className="input-group">
                <Search className="input-group__icon" size={15} aria-hidden="true" />
                <input
                  id="user-search"
                  className="input"
                  type="search"
                  value={searchInput}
                  onChange={(event) => setSearchInput(event.target.value)}
                  placeholder="Nombre o correo"
                  autoComplete="off"
                />
              </div>
            </div>

            <div className="field field--select">
              <label className="field__label" htmlFor="user-role-filter">
                Rol
              </label>
              <select
                id="user-role-filter"
                className="input select"
                value={query.role}
                onChange={(event) => updateFilter({ role: event.target.value })}
              >
                <option value="">Todos</option>
                {USER_ROLE_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="field field--select">
              <label className="field__label" htmlFor="user-active-filter">
                Estado
              </label>
              <select
                id="user-active-filter"
                className="input select"
                value={query.active}
                onChange={(event) => updateFilter({ active: event.target.value })}
              >
                <option value="">Todos</option>
                <option value="true">Activas</option>
                <option value="false">Desactivadas</option>
              </select>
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
              <p>Cargando usuarios…</p>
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

          {status === 'ready' && users.length === 0 ? (
            <div className="state-box">
              <p>
                {hasFilters
                  ? 'Ningún usuario coincide con los filtros aplicados.'
                  : 'No hay usuarios registrados.'}
              </p>
              {hasFilters ? (
                <button type="button" className="button" onClick={clearFilters}>
                  Limpiar filtros
                </button>
              ) : null}
            </div>
          ) : null}

          {users.length > 0 ? (
            <UserTable
              users={users}
              currentUserId={currentUser?.id ?? null}
              onEdit={(user) => setDialog({ mode: 'edit', user })}
              onToggleActive={(user) =>
                user.active ? setDeleteTarget(user) : handleActivate(user)
              }
              onResetPassword={setResetTarget}
            />
          ) : null}

          {filteredTotal > USER_LIMITS.listPageSize ? (
            <nav className="pagination" aria-label="Paginación de usuarios">
              <button
                type="button"
                className="button"
                onClick={() =>
                  setQuery((previous) => ({
                    ...previous,
                    offset: Math.max(0, previous.offset - USER_LIMITS.listPageSize),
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
                    offset: previous.offset + USER_LIMITS.listPageSize,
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
        <UserFormDialog
          user={dialog.mode === 'edit' ? dialog.user : null}
          onClose={() => setDialog(null)}
          onSubmit={handleSubmit}
        />
      ) : null}

      {resetTarget ? (
        <PasswordResetDialog
          user={resetTarget}
          onClose={() => setResetTarget(null)}
          onSubmit={handleResetPassword}
        />
      ) : null}

      {deleteTarget ? (
        <ConfirmDialog
          title="Desactivar cuenta"
          message={
            <p>
              ¿Confirmas desactivar a <strong>{deleteTarget.name}</strong>? Se revocarán todas
              sus sesiones activas.
            </p>
          }
          confirmLabel="Desactivar cuenta"
          onCancel={() => setDeleteTarget(null)}
          onConfirm={handleToggleActive}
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
