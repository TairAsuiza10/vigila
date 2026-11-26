import { Menu } from 'lucide-react';
import { useLocation } from 'react-router';
import { findNavItemByPath } from '../config/navigation.js';
import BackendStatusPill from '../components/system/BackendStatusPill.jsx';

/**
 * Barra superior con sección actual, acceso al menú móvil y estado del backend.
 *
 * @param {{
 *   onOpenMobile: () => void,
 *   mobileOpen: boolean,
 *   menuButtonRef: import('react').RefObject<HTMLButtonElement>,
 * }} props
 */
export default function Topbar({ onOpenMobile, mobileOpen, menuButtonRef }) {
  const { pathname } = useLocation();
  const currentItem = findNavItemByPath(pathname);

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
      </div>
    </header>
  );
}
