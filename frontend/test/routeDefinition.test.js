import assert from 'node:assert/strict';
import { test } from 'node:test';
import { NAV_ITEMS, NOT_FOUND_ROUTE } from '../src/config/navigation.js';
import {
  ALL_ROUTE_DEFINITIONS,
  NOT_FOUND_ROUTE_ID,
  ROUTE_DEFINITIONS,
  getLayoutChildRoutes,
} from '../src/app/routeDefinition.js';

test('existe una definición de ruta por cada ítem de navegación', () => {
  assert.equal(ROUTE_DEFINITIONS.length, NAV_ITEMS.length);

  for (const item of NAV_ITEMS) {
    const definition = ROUTE_DEFINITIONS.find((route) => route.path === item.path);
    assert.ok(definition, `falta la ruta declarada para ${item.id}`);
    assert.equal(definition.element, item.id);
    assert.equal(definition.label, item.label);
  }
});

test('la definición 404 es única y usa el comodín', () => {
  const catchAll = ALL_ROUTE_DEFINITIONS.filter((route) => route.path === NOT_FOUND_ROUTE);

  assert.equal(catchAll.length, 1);
  assert.equal(catchAll[0].id, NOT_FOUND_ROUTE_ID);
  assert.equal(catchAll[0].element, NOT_FOUND_ROUTE_ID);
});

test('no hay rutas ni identificadores duplicados', () => {
  const paths = ALL_ROUTE_DEFINITIONS.map((route) => route.path);
  const ids = ALL_ROUTE_DEFINITIONS.map((route) => route.id);

  assert.equal(new Set(paths).size, paths.length);
  assert.equal(new Set(ids).size, ids.length);
});

test('las rutas hijas convierten la raíz en índice y el resto en rutas relativas', () => {
  const children = getLayoutChildRoutes();

  assert.equal(children.length, ALL_ROUTE_DEFINITIONS.length);

  const indexRoute = children.find((child) => child.index === true);
  assert.ok(indexRoute, 'debe existir una ruta índice para el dashboard');
  assert.equal(indexRoute.element, 'dashboard');

  for (const child of children) {
    if (child.index === true) {
      continue;
    }

    assert.equal(typeof child.path, 'string');
    assert.ok(!child.path.startsWith('/'), 'las rutas hijas deben ser relativas');
    assert.ok(child.path.length > 0);
  }

  const catchAllChild = children.find((child) => child.path === NOT_FOUND_ROUTE);
  assert.ok(catchAllChild, 'el 404 debe declararse dentro del layout');
  assert.equal(catchAllChild.element, NOT_FOUND_ROUTE_ID);
});

test('el dashboard conserva el orden como primera ruta hija', () => {
  const children = getLayoutChildRoutes();
  assert.equal(children[0].element, 'dashboard');
});
