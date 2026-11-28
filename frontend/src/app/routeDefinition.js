import { NAV_ITEMS, NOT_FOUND_ROUTE } from '../config/navigation.js';

/**
 * Definición declarativa de rutas, derivada de navigation.js.
 * Mantiene una única fuente de verdad y permite probar el contrato de rutas
 * sin depender de JSX.
 */

export const NOT_FOUND_ROUTE_ID = 'not-found';

export const ROUTE_DEFINITIONS = NAV_ITEMS.map((item) => ({
  id: item.id,
  path: item.path,
  element: item.id,
  label: item.label,
  roles: item.roles,
}));

export const ROUTE_DEFINITION_404 = {
  id: NOT_FOUND_ROUTE_ID,
  path: NOT_FOUND_ROUTE,
  element: NOT_FOUND_ROUTE_ID,
  label: 'Página no encontrada',
};

export const ALL_ROUTE_DEFINITIONS = [...ROUTE_DEFINITIONS, ROUTE_DEFINITION_404];

/**
 * Rutas hijas del layout, con la ruta raíz expresada como índice.
 *
 * @returns {Array<{ path?: string, index?: boolean, element: string }>}
 */
export function getLayoutChildRoutes() {
  return ALL_ROUTE_DEFINITIONS.map((definition) =>
    definition.path === '/'
      ? { index: true, element: definition.element, roles: definition.roles }
      : {
          path: definition.path.replace(/^\//, ''),
          element: definition.element,
          roles: definition.roles,
        },
  );
}
