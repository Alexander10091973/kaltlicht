import test from 'node:test';
import assert from 'node:assert/strict';
import { makeRng } from '../src/rng.js';
import { CELLS, NEIGHBORS, createDuel, legalMoves, play, aiMove, flipsFor, score, swapHand, upgrade } from '../src/duel.js';

// Einfacher Mensch-Ersatz: nimmt immer den Zug, der jetzt am meisten kippt.
function greedy(state, rng) {
  let best = [], top = -1;
  for (const m of legalMoves(state)) {
    const n = flipsFor(state, m.cell, state.hands[state.turn][m.hand]).length;
    if (n > top) { top = n; best = []; }
    if (n === top) best.push(m);
  }
  return rng.pick(best);
}
function run(seed, playerTier, enemyTier) {
  const state = createDuel({ playerTier, enemyTier, rng: makeRng(seed) });
  const rng = makeRng(seed + 777777);
  const log = [];
  while (!state.over) {
    const m = state.turn === 'warm' ? greedy(state, rng) : aiMove(state);
    log.push(play(state, m.hand, m.cell));
  }
  return { state, log };
}
export function winrate(playerTier, enemyTier, n = 1500) {
  let wins = 0;
  for (let i = 0; i < n; i++) wins += run(i * 7919 + 13, playerTier, enemyTier).state.winner === 'warm';
  return wins / n;
}

test('Feld hat 19 Zellen mit gegenseitigen Nachbarn', () => {
  assert.equal(CELLS.length, 19);
  assert.equal(NEIGHBORS[9].length, 6);
  NEIGHBORS.forEach((list, i) => list.forEach((j) => assert.ok(NEIGHBORS[j].includes(i))));
});

test('nur schwächere angrenzende Gegner kippen', () => {
  const s = createDuel({ playerTier: 0, enemyTier: 1, rng: makeRng(1) });
  for (const c of s.cells) Object.assign(c, { owner: null, strength: 0, frozen: false });
  const [a, b, c] = NEIGHBORS[9];
  Object.assign(s.cells[a], { owner: 'kalt', strength: 1 });
  Object.assign(s.cells[b], { owner: 'kalt', strength: 2 });
  Object.assign(s.cells[c], { owner: 'warm', strength: 1 });
  s.turn = 'warm';
  s.hands.warm = [2, 1, 3];
  assert.deepEqual(play(s, 0, 9).flips, [a]);
  assert.equal(s.cells[a].owner, 'warm');
  assert.equal(s.cells[a].strength, 1);
  assert.equal(s.cells[b].owner, 'kalt');
  assert.equal(s.turn, 'kalt');
  assert.equal(play(s, 0, 9), null, 'belegte Zelle');
  assert.equal(play(s, 5, 0), null, 'kein solcher Kristall');
  s.cells[0].frozen = true;
  assert.equal(play(s, 0, 0), null, 'vereiste Zelle');
});

test('gleicher Seed, gleiches Duell; aiMove verändert das Feld nicht', () => {
  assert.deepEqual(run(42, 0, 5).log, run(42, 0, 5).log);
  const s = createDuel({ playerTier: 0, enemyTier: 8, rng: makeRng(3) });
  const before = JSON.stringify([s.cells, s.hands]);
  aiMove(s);
  assert.equal(JSON.stringify([s.cells, s.hands]), before);
});

test('jedes Duell endet kurz, voll und ohne Patt', () => {
  for (let i = 0; i < 300; i++) {
    const { state, log } = run(i, i % 9, 1 + (i % 8));
    assert.ok(log.length <= 13);
    assert.ok(['warm', 'kalt'].includes(state.winner));
    const s = score(state);
    assert.equal(s.warm + s.kalt, 15);
    assert.deepEqual(legalMoves(state), []);
    assert.equal(aiMove(state), null);
    assert.equal(play(state, 0, 0), null);
  }
});

test('Stufenabstand zählt, bleibt aber schlagbar', () => {
  const within = (p, e, lo, hi) => {
    const w = winrate(p, e);
    assert.ok(w > lo && w < hi, `Stufe ${p} gegen ${e}: ${w}`);
    return w;
  };
  within(0, 1, 0.75, 0.92);
  within(0, 3, 0.5, 0.72);
  within(0, 4, 0.46, 0.68);
  within(0, 6, 0.3, 0.5);
  const low = within(0, 8, 0.15, 0.35);
  assert.ok(winrate(4, 8) > low + 0.1);
  assert.ok(winrate(7, 8) > low + 0.2);
});

test('nie drei Einser auf der Hand', () => {
  for (let i = 0; i < 400; i++) {
    const s = createDuel({ playerTier: 0, enemyTier: 1 + (i % 10), charges: 3, rng: makeRng(i) });
    const fair = () => { for (const side of ['warm', 'kalt']) assert.ok(s.hands[side].some((c) => c > 1), `Seed ${i}: ${s.hands[side]}`); };
    fair();
    while (!s.over) {
      if (s.turn === 'warm' && s.charges) swapHand(s);
      fair();
      const m = aiMove(s);
      play(s, m.hand, m.cell);
      fair();
    }
  }
});

test('Ladungen tauschen oder werten auf, nur am eigenen Zug und nur solange der Vorrat reicht', () => {
  const s = createDuel({ charges: 2, rng: makeRng(5) });
  s.turn = 'kalt';
  assert.equal(swapHand(s), false);
  s.turn = 'warm';
  s.hands.warm = [1, 2, 3];
  assert.equal(upgrade(s, 2), false);
  assert.equal(s.charges, 2);
  assert.equal(upgrade(s, 0), true);
  assert.deepEqual(s.hands.warm, [2, 2, 3]);
  s.hands.warm = [1, 2, 1];
  assert.equal(swapHand(s), true);
  assert.ok(s.hands.warm.reduce((a, b) => a + b) > 4);
  assert.equal(s.charges, 0);
  assert.equal(upgrade(s, 0), false);
});
