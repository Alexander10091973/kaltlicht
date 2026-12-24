import test from 'node:test';
import assert from 'node:assert/strict';
import { LANGUAGES, FALLBACK } from '../src/lang/index.js';
import { ROBOT_IDS, HELPER_IDS, ITEMS, CHARGE } from '../src/robots.js';

const flat = (node, path = '') => (typeof node === 'object'
  ? Object.entries(node).flatMap(([k, v]) => flat(v, path ? `${path}.${k}` : k)) : [[path, node]]);
const holes = (s) => [...s.matchAll(/\{\w+\}/g)].map((m) => m[0]).sort().join();

test('alle Sprachen haben dieselben Schlüssel und Platzhalter', () => {
  const ref = new Map(flat(LANGUAGES[FALLBACK]));
  for (const [code, lang] of Object.entries(LANGUAGES)) {
    const own = new Map(flat(lang));
    assert.deepEqual([...own.keys()].sort(), [...ref.keys()].sort(), code);
    for (const [k, v] of own) assert.equal(holes(v), holes(ref.get(k)), `${code}: ${k}`);
    for (const id of [...ROBOT_IDS, ...HELPER_IDS]) assert.equal(lang.robots[id].length, 2);
    for (const id of [...ITEMS, CHARGE]) assert.equal(lang.items[id].length, 2);
    assert.equal(lang.sections.length, 12);
  }
});

test('jedes Hilfethema hat Titel und Einträge aus Stichwort und Text', () => {
  for (const [code, lang] of Object.entries(LANGUAGES)) {
    for (const [id, topic] of Object.entries(lang.help)) {
      assert.ok(topic.title && (topic.intro || topic.entries), `${code}: ${id}`);
      for (const e of Object.values(topic.entries ?? {})) assert.equal(e.length, 2, `${code}: ${id}`);
    }
  }
});
