import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  ALLOWED_ICONS,
  HOME_ROUTE,
  NAV_ITEMS,
  NAVIGATION_GROUPS,
  NOT_FOUND_ROUTE,
  ROUTES,
  canAccessNavItem,
  filterNavigationGroups,
  findNavItemByPath,
} from '../src/config/navigation.js';

test('la navegación agrupa ocho módulos en Monitoreo y Administración', () => {
  assert.deepEqual(
    NAVIGATION_GROUPS.map((group) => group.label),
    ['Monitoreo', 'Administración'],
  );

  assert.equal(NAV_ITEMS.length, 8);
  assert.deepEqual(
    NAV_ITEMS.map((item) => item.id),
    ['dashboard', 'monitor', 'cameras', 'recordings', 'events', 'users', 'audit', 'settings'],
  );
});

test('todas las rutas son absolutas y no se repiten', () => {
  const paths = NAV_ITEMS.map((item) => item.path);
  const uniquePaths = new Set(paths);

  assert.equal(uniquePaths.size, paths.length);

  for (const path of paths) {
    assert.ok(path.startsWith('/'), `la ruta "${path}" debe empezar con "/"`);
  }
});

test('el dashboard es la ruta inicial del menú', () => {
  assert.equal(HOME_ROUTE, '/');
  assert.equal(NAV_ITEMS[0].path, '/');
  assert.equal(NAV_ITEMS[0].end, true, 'la ruta raíz requiere coincidencia exacta en NavLink');
});

test('cada ítem tiene etiqueta, descripción e icono permitido', () => {
  for (const item of NAV_ITEMS) {
    assert.ok(item.label.length > 0, `${item.id} debe tener etiqueta`);
    assert.ok(item.description.length > 0, `${item.id} debe tener descripción`);
    assert.ok(
      ALLOWED_ICONS.includes(item.icon),
      `el icono "${item.icon}" de ${item.id} no está en ALLOWED_ICONS`,
    );
  }
});

test('ROUTES coincide con las rutas declaradas en el menú', () => {
  for (const item of NAV_ITEMS) {
    assert.equal(ROUTES[item.id], item.path);
  }
});

test('findNavItemByPath resuelve rutas conocidas y devuelve undefined en el resto', () => {
  assert.equal(findNavItemByPath('/camaras')?.id, 'cameras');
  assert.equal(findNavItemByPath('/')?.id, 'dashboard');
  assert.equal(findNavItemByPath('/ruta-inexistente'), undefined);
});

test('la ruta comodín del 404 es independiente del menú', () => {
  assert.equal(NOT_FOUND_ROUTE, '*');
  assert.ok(!NAV_ITEMS.some((item) => item.path === NOT_FOUND_ROUTE));
});

test('cada rol ve únicamente los módulos permitidos', () => {
  const admin = filterNavigationGroups('admin').flatMap((group) => group.items.map((item) => item.id));
  const operator = filterNavigationGroups('operator').flatMap((group) =>
    group.items.map((item) => item.id),
  );
  const observer = filterNavigationGroups('observer').flatMap((group) =>
    group.items.map((item) => item.id),
  );

  assert.ok(admin.includes('users') && admin.includes('audit'));
  assert.equal(operator.includes('users'), false);
  assert.equal(operator.includes('audit'), false);
  assert.ok(operator.includes('events'));
  assert.deepEqual(observer, ['dashboard', 'monitor', 'cameras', 'recordings', 'events']);

  assert.equal(canAccessNavItem({ roles: ['admin'] }, 'operator'), false);
  assert.equal(canAccessNavItem({ roles: ['admin'] }, 'admin'), true);
  assert.equal(canAccessNavItem({ roles: ['admin'] }, null), false);
});
