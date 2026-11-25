import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parsePort } from '../src/config/env.js';

test('parsePort usa 3000 cuando PORT no está definido', () => {
  assert.equal(parsePort(undefined), 3000);
  assert.equal(parsePort(''), 3000);
  assert.equal(parsePort('   '), 3000);
});

test('parsePort acepta puertos válidos', () => {
  assert.equal(parsePort('3000'), 3000);
  assert.equal(parsePort(' 8080 '), 8080);
  assert.equal(parsePort('1'), 1);
  assert.equal(parsePort('65535'), 65535);
});

test('parsePort rechaza valores no numéricos', () => {
  assert.throws(() => parsePort('abc'), /PORT inválido/);
  assert.throws(() => parsePort('30.5'), /PORT inválido/);
  assert.throws(() => parsePort('-1'), /PORT inválido/);
});

test('parsePort rechaza puertos fuera del rango 1-65535', () => {
  assert.throws(() => parsePort('0'), /rango 1-65535/);
  assert.throws(() => parsePort('65536'), /rango 1-65535/);
});
