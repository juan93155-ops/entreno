import test from 'node:test';
import assert from 'node:assert/strict';
import { parseNumber, toKg, fromKg } from '../../app/js/core/units.js';

test('acepta coma o punto decimal y rechaza lo que no es un número válido', () => {
  assert.equal(parseNumber('22,5'), 22.5);
  assert.equal(parseNumber(' 22.5 '), 22.5);
  assert.equal(parseNumber('0'), 0);
  for (const bad of ['', ' ', '-3', 'abc', '1,2,3', '1e9', 'Infinity']) assert.equal(parseNumber(bad), null, bad);
});

test('convierte entre libras y kilos sin perder el valor escrito', () => {
  assert.equal(fromKg(toKg(45, 'lb'), 'lb'), 45);
  assert.equal(fromKg(toKg(22.5, 'kg'), 'kg'), 22.5);
  assert.equal(fromKg(100, 'lb'), 220.5);
  assert.equal(toKg(40, 'kg'), 40);
});
