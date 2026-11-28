import assert from 'node:assert/strict';
import { test } from 'node:test';
import { formatLatency, formatTimestamp, formatUptime, PLACEHOLDER } from '../src/utils/format.js';

test('formatUptime convierte segundos en un texto breve', () => {
  assert.equal(formatUptime(0), '0 s');
  assert.equal(formatUptime(45), '45 s');
  assert.equal(formatUptime(125), '2 min 5 s');
  assert.equal(formatUptime(7325), '2 h 2 min');
});

test('formatUptime devuelve el marcador cuando el valor no es válido', () => {
  for (const value of [null, undefined, Number.NaN, -1, '10']) {
    assert.equal(formatUptime(value), PLACEHOLDER);
  }
});

test('formatTimestamp formatea fechas válidas y descarta las inválidas', () => {
  const formatted = formatTimestamp('2026-11-25T17:40:52Z');
  assert.equal(typeof formatted, 'string');
  assert.ok(formatted.length > 0);
  assert.notEqual(formatted, PLACEHOLDER);

  for (const value of [null, undefined, '', 'no-es-una-fecha', new Date('invalid')]) {
    assert.equal(formatTimestamp(value), PLACEHOLDER);
  }
});

test('formatLatency redondea milisegundos y valida la entrada', () => {
  assert.equal(formatLatency(0), '0 ms');
  assert.equal(formatLatency(12.6), '13 ms');
  assert.equal(formatLatency(1500), '1500 ms');

  for (const value of [null, undefined, Number.NaN, -5]) {
    assert.equal(formatLatency(value), PLACEHOLDER);
  }
});

test('el marcador de dato ausente es un guion', () => {
  assert.equal(PLACEHOLDER, '—');
});
