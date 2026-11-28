import { useCallback, useEffect, useRef, useState } from 'react';
import { Outlet } from 'react-router';
import Sidebar from './Sidebar.jsx';
import Topbar from './Topbar.jsx';

const STORAGE_KEY = 'vigila:sidebar-collapsed';

/**
 * Lee el estado contraído del menú, tolerando navegadores sin localStorage.
 *
 * @returns {boolean}
 */
function readCollapsedPreference() {
  try {
    return window.localStorage.getItem(STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

/**
 * Layout principal: menú lateral, barra superior y contenido de la ruta activa.
 */
export default function AppLayout() {
  const [collapsed, setCollapsed] = useState(readCollapsedPreference);
  const [mobileOpen, setMobileOpen] = useState(false);
  const menuButtonRef = useRef(null);
  const sidebarRef = useRef(null);

  const toggleCollapse = useCallback(() => {
    setCollapsed((previous) => !previous);
  }, []);

  const closeMobile = useCallback(() => {
    setMobileOpen(false);
    menuButtonRef.current?.focus();
  }, []);

  const handleNavigate = useCallback(() => {
    setMobileOpen(false);
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, collapsed ? '1' : '0');
    } catch {
      // Sin almacenamiento disponible: la preferencia solo dura la sesión.
    }
  }, [collapsed]);

  useEffect(() => {
    if (!mobileOpen) {
      return undefined;
    }

    const firstControl = sidebarRef.current?.querySelector('a, button');
    firstControl?.focus();

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        closeMobile();
        return;
      }

      if (event.key !== 'Tab') {
        return;
      }

      const focusables = sidebarRef.current?.querySelectorAll(
        'a[href], button:not([disabled])',
      );

      if (!focusables || focusables.length === 0) {
        return;
      }

      const first = focusables[0];
      const last = focusables[focusables.length - 1];

      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [mobileOpen, closeMobile]);

  return (
    <div className={`app-shell${collapsed ? ' app-shell--collapsed' : ''}`}>
      <a className="skip-link" href="#contenido">
        Saltar al contenido
      </a>

      <Sidebar
        collapsed={collapsed}
        mobileOpen={mobileOpen}
        onToggleCollapse={toggleCollapse}
        onCloseMobile={closeMobile}
        onNavigate={handleNavigate}
        sidebarRef={sidebarRef}
      />

      {mobileOpen ? (
        <button
          type="button"
          className="sidebar-overlay"
          onClick={closeMobile}
          aria-label="Cerrar menú de navegación"
          tabIndex={-1}
        />
      ) : null}

      <div className="app-column" inert={mobileOpen ? '' : undefined}>
        <Topbar
          onOpenMobile={() => setMobileOpen(true)}
          mobileOpen={mobileOpen}
          menuButtonRef={menuButtonRef}
        />

        <main id="contenido" className="app-main" tabIndex={-1}>
          <Outlet />
        </main>
      </div>
    </div>
  );
}
