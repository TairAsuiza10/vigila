import { useState } from 'react';
import { LogOut, Menu } from 'lucide-react';
import { useLocation } from 'react-router';
import { findNavItemByPath } from '../config/navigation.js';
import { useAuth } from '../context/AuthContext.jsx';
import { roleLabel } from '../utils/roles.js';
import BackendStatusPill from '../components/system/BackendStatusPill.jsx';

/**
 * Barra superior con sección actual, usuario autenticado y cierre de sesión.
 *
 * @param {{
 *   onOpenMobile: () => void,
 *   mobileOpen: boolean,
 *   menuButtonRef: import('react').RefObject<HTMLButtonElement>,
 * }} props
 */
export default function Topbar({ onOpenMobile, mobileOpen, menuButtonRef }) {
  const { pathname } = useLocation();
  const { user, logout } = useAuth();
  const [loggingOut, setLoggingOut] = useState(false);
  const currentItem = findNavItemByPath(pathname);

  async function handleLogout() {
    setLoggingOut(true);

    try {
      await logout();
    } finally {
      setLoggingOut(false);
    }
  }

  return (
    <header className="topbar">
      <button
        ref={menuButtonRef}
        type="button"
        className="icon-button topbar__menu-button"
        onClick={onOpenMobile}
        aria-label="Abrir menú de navegación"
        aria-controls="app-sidebar"
        aria-expanded={mobileOpen}
      >
        <Menu size={20} aria-hidden="true" />
      </button>

      <p className="topbar__section">{currentItem?.label ?? 'Página no encontrada'}</p>

      <div className="topbar__actions">
        <BackendStatusPill />

        {user ? (
          <div className="topbar__user" title={`${user.email} · ${roleLabel(user.role)}`}>
            <span className="topbar__user-name">{user.name}</span>
            <span className="topbar__user-role">{roleLabel(user.role)}</span>
          </div>
        ) : null}

        <button
          type="button"
          className="button button--ghost topbar__logout"
          onClick={handleLogout}
          disabled={loggingOut}
        >
          <LogOut size={15} aria-hidden="true" />
          {loggingOut ? 'Saliendo…' : 'Cerrar sesión'}
        </button>
      </div>
    </header>
  );
}
