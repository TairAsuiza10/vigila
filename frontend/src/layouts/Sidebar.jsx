import { NavLink } from 'react-router';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { HOME_ROUTE, filterNavigationGroups } from '../config/navigation.js';
import { getNavIcon } from '../components/icons.js';
import { useAuth } from '../context/AuthContext.jsx';

/**
 * Enlace de navegación con estado activo y etiqueta accesible.
 */
function SidebarLink({ item, collapsed, onNavigate }) {
  const Icon = getNavIcon(item.icon);

  return (
    <NavLink
      to={item.path}
      end={item.end}
      className={({ isActive }) => `nav-link${isActive ? ' nav-link--active' : ''}`}
      onClick={onNavigate}
      aria-label={collapsed ? item.label : undefined}
      title={collapsed ? item.label : undefined}
    >
      <Icon size={18} aria-hidden="true" className="nav-link__icon" />
      <span className="nav-link__label">{item.label}</span>
    </NavLink>
  );
}

/**
 * Menú lateral con agrupación por secciones, modo contraído y modo móvil.
 *
 * @param {{
 *   collapsed: boolean,
 *   mobileOpen: boolean,
 *   onToggleCollapse: () => void,
 *   onCloseMobile: () => void,
 *   onNavigate: () => void,
 *   sidebarRef: import('react').RefObject<HTMLElement>,
 * }} props
 */
export default function Sidebar({
  collapsed,
  mobileOpen,
  onToggleCollapse,
  onCloseMobile,
  onNavigate,
  sidebarRef,
}) {
  const { role } = useAuth();
  const groups = filterNavigationGroups(role);

  const className = [
    'sidebar',
    collapsed ? 'sidebar--collapsed' : '',
    mobileOpen ? 'sidebar--mobile-open' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <aside id="app-sidebar" ref={sidebarRef} className={className} aria-label="Navegación principal">
      <div className="sidebar__brand">
        <NavLink to={HOME_ROUTE} className="brand" onClick={onNavigate}>
          <span className="brand__mark" aria-hidden="true">
            V
          </span>
          <span className="brand__text">VIGILA</span>
        </NavLink>

        <button
          type="button"
          className="icon-button sidebar__mobile-close"
          onClick={onCloseMobile}
          aria-label="Cerrar menú de navegación"
        >
          <X size={18} aria-hidden="true" />
        </button>
      </div>

      <nav className="sidebar__nav">
        {groups.map((group) => (
          <section key={group.id} className="nav-group" aria-labelledby={`nav-group-${group.id}`}>
            <h2 id={`nav-group-${group.id}`} className="nav-group__title">
              {collapsed ? <span className="visually-hidden">{group.label}</span> : group.label}
            </h2>

            <ul className="nav-list">
              {group.items.map((item) => (
                <li key={item.id}>
                  <SidebarLink item={item} collapsed={collapsed} onNavigate={onNavigate} />
                </li>
              ))}
            </ul>
          </section>
        ))}
      </nav>

      <div className="sidebar__footer">
        <button
          type="button"
          className="collapse-button"
          onClick={onToggleCollapse}
          aria-expanded={!collapsed}
          aria-controls="app-sidebar"
          aria-label={collapsed ? 'Expandir menú lateral' : 'Contraer menú lateral'}
        >
          {collapsed ? (
            <ChevronRight size={16} aria-hidden="true" />
          ) : (
            <>
              <ChevronLeft size={16} aria-hidden="true" />
              <span>Contraer menú</span>
            </>
          )}
        </button>

        <p className="sidebar__meta">VIGILA · v0.1.0</p>
      </div>
    </aside>
  );
}
