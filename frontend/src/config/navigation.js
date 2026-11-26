/**
 * Fuente única de verdad para la navegación y las rutas de la aplicación.
 * Este módulo es JavaScript puro (sin JSX ni dependencias) para poder probarlo
 * con node:test. Los iconos se referencian por nombre y se resuelven en components/icons.js.
 */

export const ROUTES = {
  dashboard: '/',
  monitor: '/monitor',
  cameras: '/camaras',
  recordings: '/grabaciones',
  events: '/eventos',
  users: '/usuarios',
  settings: '/configuracion',
};

export const HOME_ROUTE = ROUTES.dashboard;
export const NOT_FOUND_ROUTE = '*';

/** Iconos permitidos en el menú lateral (nombres de Lucide React). */
export const ALLOWED_ICONS = [
  'LayoutDashboard',
  'MonitorPlay',
  'Cctv',
  'Film',
  'ListChecks',
  'Users',
  'Settings',
];

export const NAVIGATION_GROUPS = [
  {
    id: 'monitoring',
    label: 'Monitoreo',
    items: [
      {
        id: 'dashboard',
        path: ROUTES.dashboard,
        label: 'Dashboard',
        description: 'Resumen del centro de gestión',
        icon: 'LayoutDashboard',
        end: true,
      },
      {
        id: 'monitor',
        path: ROUTES.monitor,
        label: 'Monitor',
        description: 'Canales de videovigilancia',
        icon: 'MonitorPlay',
      },
      {
        id: 'cameras',
        path: ROUTES.cameras,
        label: 'Cámaras',
        description: 'Registro y asignación de canales',
        icon: 'Cctv',
      },
      {
        id: 'recordings',
        path: ROUTES.recordings,
        label: 'Grabaciones',
        description: 'Archivos de video almacenados',
        icon: 'Film',
      },
      {
        id: 'events',
        path: ROUTES.events,
        label: 'Eventos',
        description: 'Registro de incidencias',
        icon: 'ListChecks',
      },
    ],
  },
  {
    id: 'administration',
    label: 'Administración',
    items: [
      {
        id: 'users',
        path: ROUTES.users,
        label: 'Usuarios',
        description: 'Cuentas y permisos del sistema',
        icon: 'Users',
      },
      {
        id: 'settings',
        path: ROUTES.settings,
        label: 'Configuración',
        description: 'Estado técnico e integraciones',
        icon: 'Settings',
      },
    ],
  },
];

/** Lista plana de todos los ítems de navegación, en el orden del menú. */
export const NAV_ITEMS = NAVIGATION_GROUPS.flatMap((group) => group.items);

/**
 * Devuelve el ítem de navegación que corresponde a una ruta.
 * Para rutas desconocidas devuelve undefined (caso 404).
 *
 * @param {string} pathname Ruta actual, por ejemplo "/camaras".
 * @returns {(typeof NAV_ITEMS)[number] | undefined}
 */
export function findNavItemByPath(pathname) {
  return NAV_ITEMS.find((item) => item.path === pathname);
}
