import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../src/game.js';
import { distances, blocksMove } from '../src/world.js';
import { createDuel, legalMoves, play, aiMove, flipsFor, swapHand } from '../src/duel.js';
import { ROBOTS } from '../src/robots.js';
import { makeRng } from '../src/rng.js';

const IDLE = { mx: 0, my: 0, fire: false, aim: null, couple: false, use: false };

function fightDuel(game, rng) {
  const state = createDuel({ playerTier: ROBOTS[game.player.id].tier + (game.player.crystal ? 4 : 0), charges: game.player.charges, enemyTier: ROBOTS[game.duel.enemy.id].tier, rng });
  while (!state.over) {
    if (state.turn === 'warm') {
      if (state.hands.warm.reduce((a, b) => a + b) <= 4) swapHand(state);
      const hand = state.hands.warm;
      const best = legalMoves(state).map((m) => ({ m, v: flipsFor(state, m.cell, hand[m.hand]).length + rng.next() * 0.1 })).sort((a, b) => b.v - a.v)[0].m;
      play(state, best.hand, best.cell);
    } else { const m = aiMove(state); play(state, m.hand, m.cell); }
  }
  game.player.charges = state.charges;
  game.resolveDuel(state.winner);
}

/** Einfacher Bot: läuft zur nächsten Maschine, koppelt an stärkere, schießt, heilt, wechselt Sektionen. */
export function playBot(seed, maxTime = 3000) {
  const game = new Game({ seed }), rng = makeRng(seed);
  const log = { time: 0, stuck: 0, duels: 0 };
  let path = [], retarget = 0, last = { x: 0, y: 0 }, still = 0;
  while (!game.over && game.time < maxTime) {
    if (game.duel) { log.duels++; fightDuel(game, rng); continue; }
    const p = game.player, l = game.level, spec = ROBOTS[p.id];
    const input = { ...IDLE };
    retarget -= 1 / 60;
    if (retarget <= 0) {
      retarget = 0.4;
      const from = distances(l, Math.floor(p.x), Math.floor(p.y));
      const cost = (o) => from[Math.floor(o.y) * l.w + Math.floor(o.x)];
      const needWell = p.hp < spec.hp * 0.5 || (p.id !== 'motte' && p.heat < 14);
      const wells = l.wells.filter((w) => w.charge > 0.3).sort((a, b) => cost(a) - cost(b));
      let goal;
      if (needWell && wells.length) goal = wells[0];
      else if (l.robots.length) goal = l.robots.slice().sort((a, b) => cost(a) - cost(b))[0];
      else {
        const hop = new Map([[game.levelId, null]]), queue = [game.levelId];
        for (const id of queue) for (const s of game.levels[id].shafts) if (!hop.has(s.link)) { hop.set(s.link, id); queue.push(s.link); }
        let next = queue.find((id) => !game.levels[id].cleared);
        while (hop.get(next) !== game.levelId) next = hop.get(next);
        goal = l.shafts.find((s) => s.link === next);
        if (game.context?.shaft?.link === next) input.use = true;
      }
      path = [];
      const to = distances(l, Math.floor(goal.x), Math.floor(goal.y));
      let c = Math.floor(p.y) * l.w + Math.floor(p.x);
      while (to[c] > 0) { c = [c - 1, c + 1, c - l.w, c + l.w].find((n) => to[n] === to[c] - 1); path.push({ x: (c % l.w) + 0.5, y: Math.floor(c / l.w) + 0.5 }); }
    }
    while (path.length && Math.hypot(path[0].x - p.x, path[0].y - p.y) < 0.2) path.shift();
    const prey = game.nearest(3, false);
    if (prey && (ROBOTS[prey.id].tier > spec.tier || p.heat < 10)) input.couple = true;
    const target = spec.weapon.range ? game.nearest(spec.weapon.range, true) : null;
    if (target) input.fire = true;
    const items = p.items;
    const pick = (id) => items.indexOf(id) >= 0 && (input.item = items.indexOf(id));
    const near = l.robots.filter((r) => game.canSee(r) && Math.hypot(r.x - p.x, r.y - p.y) < 6);
    if (p.hp < spec.hp * 0.4) pick('zelle');
    else if (near.length > 1 && p.shield === 0) pick('schild') || pick('impuls') || pick('koeder');
    if (input.couple && !p.crystal && input.item === undefined) pick('kristall');
    if (game.context?.kind === 'service' || game.context?.kind === 'core') input.use = true;
    if (path.length) { input.mx = path[0].x - p.x; input.my = path[0].y - p.y; const d = Math.hypot(input.mx, input.my) || 1; input.mx /= d; input.my /= d; }
    game.update(1 / 60, input);
    game.events.length = 0;
    assert.ok(Number.isFinite(p.x) && Number.isFinite(p.hp));
    assert.ok(!blocksMove(game.level.tiles[Math.floor(p.y) * game.level.w + Math.floor(p.x)]), 'Spieler in der Wand');
    still = path.length && Math.hypot(p.x - last.x, p.y - last.y) < 0.002 ? still + 1 / 60 : 0;
    last = { x: p.x, y: p.y };
    log.stuck = Math.max(log.stuck, still);
  }
  return { over: game.over, time: Math.round(game.time), left: game.remaining, score: game.score, cleared: game.levels.filter((l) => l.cleared).length, ...{ duels: log.duels, stuck: +log.stuck.toFixed(1) } };
}

test('Bot kommt voran und bleibt nirgends hängen', () => {
  const runs = [1, 2, 3, 4].map((s) => playBot(s));
  for (const r of runs) assert.ok(r.stuck < 6, JSON.stringify(r));
  assert.ok(runs.some((r) => r.cleared >= 1), JSON.stringify(runs));
});

test('Spielstand lässt sich verlustfrei speichern', () => {
  const a = new Game({ seed: 5 });
  for (let i = 0; i < 300; i++) a.update(1 / 60, { ...IDLE, mx: 1 });
  const save = JSON.parse(JSON.stringify(a.toSave()));
  const b = new Game({ save });
  assert.deepEqual(JSON.parse(JSON.stringify(b.toSave())), save);
});

test('verlorener Körper wirft auf Motte zurück, erst dann droht das Ende', () => {
  const g = new Game({ seed: 3 });
  g.duel = { enemy: g.level.robots[0] };
  g.resolveDuel('warm');
  assert.notEqual(g.player.id, 'motte');
  g.player.safe = 0;
  g.hurtPlayer(9999);
  assert.equal(g.player.id, 'motte');
  assert.equal(g.over, null);
  for (const left of [1, 0]) {
    g.player.safe = 0;
    g.hurtPlayer(9999);
    assert.equal(g.player.sparks, left);
    assert.equal(g.over, null);
  }
  g.player.safe = 0;
  g.hurtPlayer(9999);
  assert.equal(g.over, 'lost');
});

test('Kernkammer öffnet nur für den richtigen Körper und schwächt die Leitmaschine', () => {
  const g = new Game({ seed: 8 });
  g.levelId = 3;
  const l = g.level, p = g.player, boss = l.robots.find((r) => r.boss);
  const side = l.gate.vertical ? [1, 0] : [0, 1];
  l.robots = [boss];
  Object.assign(boss, { stun: 999 });
  const stand = (o, dx, dy) => Object.assign(p, { x: o.x + 0.5 + dx, y: o.y + 0.5 + dy, safe: 9 });
  stand(l.gate, side[0], side[1]);
  g.update(1 / 60, IDLE);
  assert.equal(l.gate.open, false);
  assert.ok(g.sealed(boss));
  Object.assign(p, { id: l.gate.body, hp: 50, heat: 50 });
  g.update(1 / 60, IDLE);
  assert.equal(l.gate.open, true);
  stand(l.core, 0, 1.1);
  g.update(1 / 60, IDLE);
  assert.equal(g.context.kind, 'core');
  const before = boss.hp;
  g.update(1 / 60, { ...IDLE, use: true });
  assert.ok(!g.sealed(boss) && boss.hp < before);
  const again = new Game({ save: JSON.parse(JSON.stringify(g.toSave())) });
  assert.ok(again.level.gate.open && again.level.core.used && again.level.robots[0].boss);
});

test('Biene schaltet die Dienstkonsole frei, der Vorteil gilt einmal', () => {
  const g = new Game({ seed: 4 });
  g.level.robots.forEach((r) => { r.stun = 999; });
  const s = g.level.services[0];
  for (let i = 0; i < 60 * 90 && s.active === 0; i++) { g.player.safe = 9; g.update(1 / 60, IDLE); }
  assert.ok(s.active > 0 && s.gift);
  s.gift = 'schild';
  Object.assign(g.player, { x: s.x + 0.5, y: s.y + 1.6 });
  g.update(1 / 60, IDLE);
  g.update(1 / 60, { ...IDLE, use: true });
  assert.equal(g.player.shield, 60);
  assert.ok(g.player.reveal > 40);
  assert.equal(s.active, 0);
});

test('Riss versetzt, Gegenstände wirken genau einmal', () => {
  const g = new Game({ seed: 6 });
  g.levelId = 2;
  g.level.robots.forEach((r) => { r.stun = 999; });
  const rift = g.level.traps[0], p = g.player;
  Object.assign(p, { x: rift.x + 0.5, y: rift.y + 0.5, items: ['schild', 'koeder'] });
  g.update(1 / 60, IDLE);
  assert.deepEqual([Math.floor(p.x), Math.floor(p.y)], [rift.to.x, rift.to.y]);
  g.update(1 / 60, { ...IDLE, item: 0 });
  assert.equal(p.shield, 40);
  g.update(1 / 60, { ...IDLE, item: 0 });
  assert.ok(g.level.decoy);
  assert.equal(p.items.length, 0);
});
