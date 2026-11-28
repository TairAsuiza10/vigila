import {
  Cctv,
  Film,
  LayoutDashboard,
  ListChecks,
  MonitorPlay,
  ScrollText,
  Settings,
  Users,
} from 'lucide-react';

/**
 * Mapa nombre → componente de Lucide para los iconos de navegación.
 * Debe mantenerse alineado con ALLOWED_ICONS de config/navigation.js.
 */
export const NAV_ICONS = {
  LayoutDashboard,
  MonitorPlay,
  Cctv,
  Film,
  ListChecks,
  Users,
  ScrollText,
  Settings,
};

/**
 * Resuelve un icono de navegación por nombre.
 *
 * @param {string} name
 * @returns {import('react').ComponentType<{ size?: number, 'aria-hidden'?: boolean }>}
 */
export function getNavIcon(name) {
  return NAV_ICONS[name] ?? LayoutDashboard;
}
