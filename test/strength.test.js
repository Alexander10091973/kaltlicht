import test from 'node:test';
import assert from 'node:assert/strict';
import { diamonds, compare, ratings } from '../src/strength.js';
import { ROBOT_IDS } from '../src/robots.js';

test('Rauten steigen mit der Stufe', () => {
  const sums = ROBOT_IDS.map((id) => diamonds(id).reduce((a, b) => a + b, 0));
  assert.deepEqual(sums, [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4]);
});

test('Vergleich hängt vom eigenen Körper ab', () => {
  assert.equal(compare('hirsch', 'motte'), 'stronger');
  assert.equal(compare('assel', 'motte'), 'similar');
  assert.equal(compare('assel', 'hirsch'), 'weaker');
});

test('Werte liegen zwischen 0 und 1', () => {
  for (const id of ROBOT_IDS) for (const v of Object.values(ratings(id))) assert.ok(v >= 0 && v <= 1, id);
});
