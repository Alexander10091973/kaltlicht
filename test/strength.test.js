import test from 'node:test';
import assert from 'node:assert/strict';
import { diamonds, compare, ratings } from '../src/strength.js';
import { ROBOTS, ROBOT_IDS } from '../src/robots.js';

test('Rauten steigen mit der Stufe', () => {
  const sums = ROBOT_IDS.map((id) => diamonds(id).reduce((a, b) => a + b, 0));
  assert.deepEqual(sums, ROBOT_IDS.map((id) => ROBOTS[id].tier / 2));
});

test('Vergleich hängt vom eigenen Körper ab', () => {
  assert.equal(compare('hirsch', 'motte'), 'stronger');
  assert.equal(compare('assel', 'motte'), 'similar');
  assert.equal(compare('assel', 'hirsch'), 'weaker');
});

test('Werte liegen zwischen 0 und 1', () => {
  for (const id of ROBOT_IDS) for (const v of Object.values(ratings(id))) assert.ok(v >= 0 && v <= 1, id);
});
