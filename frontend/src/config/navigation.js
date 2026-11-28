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
  audit: '/auditoria',
  settings: '/configuracion',
};

export const HOME_ROUTE = ROUTES.dashboard;
export const NOT_FOUND_ROUTE = '*';
export const LOGIN_ROUTE = '/login';
export const ACCESS_DENIED_ROUTE = '/acceso-denegado';

export const ALL_ROLES = ['admin', 'operator', 'observer'];

/** Iconos permitidos en el menú lateral (nombres de Lucide React). */
export const ALLOWED_ICONS = [
  'LayoutDashboard',
  'MonitorPlay',
  'Cctv',
  'Film',
  'ListChecks',
  'Users',
  'ScrollText',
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
        roles: ALL_ROLES,
        end: true,
      },
      {
        id: 'monitor',
        path: ROUTES.monitor,
        label: 'Monitor',
        description: 'Canales de videovigilancia',
        icon: 'MonitorPlay',
        roles: ALL_ROLES,
      },
      {
        id: 'cameras',
        path: ROUTES.cameras,
        label: 'Cámaras',
        description: 'Registro y asignación de canales',
        icon: 'Cctv',
        roles: ALL_ROLES,
      },
      {
        id: 'recordings',
        path: ROUTES.recordings,
        label: 'Grabaciones',
        description: 'Archivos de video almacenados',
        icon: 'Film',
        roles: ALL_ROLES,
      },
      {
        id: 'events',
        path: ROUTES.events,
        label: 'Eventos',
        description: 'Registro de incidencias',
        icon: 'ListChecks',
        roles: ALL_ROLES,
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
        roles: ['admin'],
      },
      {
        id: 'audit',
        path: ROUTES.audit,
        label: 'Auditoría',
        description: 'Registro de acciones del sistema',
        icon: 'ScrollText',
        roles: ['admin'],
      },
      {
        id: 'settings',
        path: ROUTES.settings,
        label: 'Configuración',
        description: 'Estado técnico e integraciones',
        icon: 'Settings',
        roles: ['admin', 'operator'],
      },
    ],
  },
];

/** Lista plana de todos los ítems de navegación, en el orden del menú. */
export const NAV_ITEMS = NAVIGATION_GROUPS.flatMap((group) => group.items);

/**
 * Comprueba si un rol puede ver un ítem. Sin rol solo se ven ítems públicos.
 *
 * @param {{ roles?: string[] }} item
 * @param {string | null | undefined} role
 * @returns {boolean}
 */
export function canAccessNavItem(item, role) {
  if (!role) {
    return false;
  }

  return !Array.isArray(item.roles) || item.roles.includes(role);
}

/**
 * Filtra los grupos según el rol y elimina los grupos vacíos.
 *
 * @param {string | null | undefined} role
 * @returns {Array<{ id: string, label: string, items: Array<object> }>}
 */
export function filterNavigationGroups(role) {
  return NAVIGATION_GROUPS.map((group) => ({
    ...group,
    items: group.items.filter((item) => canAccessNavItem(item, role)),
  })).filter((group) => group.items.length > 0);
}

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
