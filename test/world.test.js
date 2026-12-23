import test from 'node:test';
import assert from 'node:assert/strict';
import { makeStation, distances, tileAt, blocksMove, LINKS } from '../src/world.js';
import { T } from '../src/tiles.js';

test('jede Anlage ist vollständig begehbar und sinnvoll bestückt', () => {
  for (let seed = 1; seed <= 150; seed++) {
    const station = makeStation(seed);
    assert.equal(station.length, 8);
    for (const level of station) {
      const where = `Seed ${seed}, Sektion ${level.id}`;
      const dist = distances(level, level.shafts[0].x, level.shafts[0].y);
      level.tiles.forEach((tile, i) => { if (!blocksMove(tile)) assert.ok(dist[i] >= 0, `${where}: Kachel ${i} unerreichbar`); });
      assert.equal(level.shafts.length, LINKS.filter((l) => l.includes(level.id)).length, where);
      assert.ok(level.wells.length >= 1, `${where}: keine Quelle`);
      assert.ok(level.crew.length >= 5, where);
      for (const d of level.doors) {
        const flank = d.vertical ? [[0, -1], [0, 1]] : [[-1, 0], [1, 0]];
        for (const [dx, dy] of flank) assert.equal(tileAt(level, d.x + dx, d.y + dy), T.WALL, `${where}: Tür ohne Wand`);
      }
    }
  }
});

test('gleicher Seed, gleiche Anlage', () => {
  assert.deepEqual(makeStation(42), makeStation(42));
});
