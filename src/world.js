// Erzeugt die Anlage Kaltgrund: zwölf Sektionen aus Räumen, Gängen, Türen und Schächten.
// Ohne DOM. Gleicher Seed ergibt gleiche Anlage.
import { makeRng } from './rng.js';
import { T } from './tiles.js';
import { ITEMS, CHARGE } from './robots.js';

export const LINKS = [[0, 1], [1, 2], [1, 3], [2, 4], [3, 4], [4, 5], [3, 6], [5, 7], [6, 7], [7, 8], [7, 9], [8, 10], [9, 10], [10, 11]];

// corridor: Neigung zu Gängen, open: breite Durchbrüche, drop: fehlende Räume, crates: Kistendichte
// hazards: Reihen mit Entladungen, traps: Risse, boss + gate: Leitmaschine und der Körper, der ihre Kernkammer öffnet
const PLANS = [
  { w: 26, h: 20, corridor: 0.4, open: 0.3, drop: 0.1, crates: 0.03, hazards: 1, traps: 0,
    crew: ['assel', 'assel', 'assel', 'grille', 'grille', 'grille'] },
  { w: 30, h: 24, corridor: 0.3, open: 0.5, drop: 0.1, crates: 0.05, hazards: 2, traps: 0,
    crew: ['assel', 'assel', 'grille', 'grille', 'krabbe', 'krabbe', 'grille', 'assel'] },
  { w: 34, h: 24, corridor: 0.7, open: 0.1, drop: 0.2, crates: 0.03, hazards: 3, traps: 1, snail: true,
    crew: ['assel', 'grille', 'grille', 'krabbe', 'krabbe', 'egel', 'egel', 'krabbe'] },
  { w: 32, h: 26, corridor: 0.4, open: 0.4, drop: 0.15, crates: 0.06, hazards: 3, traps: 1, boss: 'igel', gate: 'krabbe',
    crew: ['assel', 'grille', 'krabbe', 'krabbe', 'egel', 'egel', 'hornisse'] },
  { w: 38, h: 26, corridor: 0.8, open: 0.1, drop: 0.2, crates: 0.05, hazards: 4, traps: 2,
    crew: ['grille', 'krabbe', 'egel', 'egel', 'hornisse', 'hornisse', 'spinne', 'dachs'] },
  { w: 40, h: 28, corridor: 0.3, open: 0.6, drop: 0.15, crates: 0.03, hazards: 4, traps: 1, snail: true,
    crew: ['krabbe', 'egel', 'hornisse', 'hornisse', 'dachs', 'dachs', 'spinne', 'igel'] },
  { w: 38, h: 32, corridor: 0.5, open: 0.3, drop: 0.25, crates: 0.06, hazards: 5, traps: 2,
    crew: ['egel', 'hornisse', 'dachs', 'dachs', 'igel', 'luchs', 'spinne', 'gecko'] },
  { w: 42, h: 30, corridor: 0.5, open: 0.4, drop: 0.2, crates: 0.03, hazards: 4, traps: 2, boss: 'hirsch', gate: 'luchs',
    crew: ['hornisse', 'dachs', 'dachs', 'spinne', 'luchs', 'luchs', 'gecko', 'igel'] },
  { w: 40, h: 32, corridor: 0.7, open: 0.2, drop: 0.2, crates: 0.08, hazards: 6, traps: 2, snail: true,
    crew: ['dachs', 'igel', 'gecko', 'luchs', 'luchs', 'spinne', 'hirsch', 'wisent'] },
  { w: 42, h: 34, corridor: 0.2, open: 0.7, drop: 0.3, crates: 0.04, hazards: 5, traps: 3,
    crew: ['hornisse', 'gecko', 'gecko', 'luchs', 'spinne', 'hirsch', 'wisent', 'igel'] },
  { w: 46, h: 30, corridor: 0.9, open: 0.1, drop: 0.2, crates: 0.03, hazards: 7, traps: 3, snail: true,
    crew: ['luchs', 'gecko', 'gecko', 'hirsch', 'hirsch', 'wisent', 'spinne', 'igel'] },
  { w: 46, h: 36, corridor: 0.5, open: 0.5, drop: 0.2, crates: 0.03, hazards: 6, traps: 2, boss: 'mammut', gate: 'hirsch',
    crew: ['luchs', 'luchs', 'gecko', 'igel', 'hirsch', 'hirsch', 'wisent', 'wisent'] },
];

export const tileAt = (level, x, y) => (x < 0 || y < 0 || x >= level.w || y >= level.h ? T.VOID : level.tiles[y * level.w + x]);
export const blocksMove = (tile) => tile === T.WALL || tile === T.VOID || tile === T.CRATE || tile === T.CONSOLE || tile === T.SERVICE || tile === T.GATE;
export const doorAt = (level, x, y) => level.doors.find((d) => d.x === x && d.y === y);

/** Schrittabstände von (x,y) über begehbare Kacheln; -1 = unerreichbar. */
export function distances(level, x, y) {
  const dist = new Int16Array(level.w * level.h).fill(-1);
  const queue = [y * level.w + x];
  dist[queue[0]] = 0;
  for (let i = 0; i < queue.length; i++) {
    const c = queue[i];
    for (const n of [c - 1, c + 1, c - level.w, c + level.w]) {
      if (dist[n] !== -1 || blocksMove(level.tiles[n] ?? T.VOID)) continue;
      dist[n] = dist[c] + 1;
      queue.push(n);
    }
  }
  return dist;
}

function splitRooms(rng, plan) {
  const rooms = [];
  const cut = (x, y, w, h, depth) => {
    const canX = w >= 11, canY = h >= 11;
    const big = w > 13 || h > 11;
    if ((!canX && !canY) || (!big && rng.chance(0.55))) { rooms.push({ x, y, w, h }); return; }
    const alongX = canX && (!canY || w > h * 1.2 || (h <= w * 1.2 && rng.chance(0.5)));
    const size = alongX ? w : h;
    const gap = depth < 3 && size >= 15 && rng.chance(plan.corridor) ? 4 : 1; // Wand + 2 Gang + Wand
    const first = rng.int(5, size - gap - 5);
    if (alongX) {
      cut(x, y, first, h, depth + 1);
      if (gap === 4) rooms.push({ x: x + first + 1, y, w: 2, h, corridor: true });
      cut(x + first + gap, y, w - first - gap, h, depth + 1);
    } else {
      cut(x, y, w, first, depth + 1);
      if (gap === 4) rooms.push({ x, y: y + first + 1, w, h: 2, corridor: true });
      cut(x, y + first + gap, w, h - first - gap, depth + 1);
    }
  };
  cut(1, 1, plan.w - 2, plan.h - 2, 0);
  return rooms;
}

function connected(count, edges, gone) {
  const seen = new Set();
  const start = [...Array(count).keys()].find((i) => !gone.has(i));
  const stack = [start];
  while (stack.length) {
    const a = stack.pop();
    if (seen.has(a)) continue;
    seen.add(a);
    for (const e of edges) {
      if (e.a === a && !gone.has(e.b)) stack.push(e.b);
      if (e.b === a && !gone.has(e.a)) stack.push(e.a);
    }
  }
  return seen.size === count - gone.size;
}

function makeLevel(rng, id) {
  const plan = PLANS[id];
  const { w, h } = plan;
  const level = { id, name: id, w, h, tiles: new Uint8Array(w * h).fill(T.WALL), doors: [], shafts: [], wells: [], consoles: [], services: [], hazards: [], traps: [], loot: [], helpers: [], cleared: false, warmth: 0 };
  const at = (x, y) => y * w + x;
  const rooms = splitRooms(rng, plan);
  const owner = new Int16Array(w * h).fill(-1);
  rooms.forEach((r, i) => { for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) owner[at(x, y)] = i; });

  // Wandstellen, an denen sich zwei Räume gegenüberliegen
  const edges = new Map();
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    if (owner[at(x, y)] !== -1) continue;
    const l = owner[at(x - 1, y)], r = owner[at(x + 1, y)], u = owner[at(x, y - 1)], d = owner[at(x, y + 1)];
    const vertical = l !== -1 && r !== -1 && u === -1 && d === -1;
    const horizontal = u !== -1 && d !== -1 && l === -1 && r === -1;
    if (!vertical && !horizontal) continue;
    const [a, b] = vertical ? [l, r] : [u, d];
    const key = `${a}-${b}`;
    if (!edges.has(key)) edges.set(key, { a, b, spots: [] });
    edges.get(key).spots.push({ x, y, vertical });
  }
  let links = [...edges.values()];

  // Kernkammer: ein kleiner Raum, ohne den alles andere verbunden bleibt
  let vault = -1;
  if (plan.boss) {
    const bySize = [...rooms.keys()].filter((i) => !rooms[i].corridor).sort((a, b) => rooms[a].w * rooms[a].h - rooms[b].w * rooms[b].h);
    vault = bySize.find((i) => connected(rooms.length, links, new Set([i]))) ?? -1;
    if (vault < 0) return null;
  }

  const gone = new Set(vault < 0 ? [] : [vault]);
  for (const i of rng.shuffle([...rooms.keys()])) {
    if (gone.size >= rooms.length * plan.drop || rooms[i].corridor) continue;
    gone.add(i);
    if (!connected(rooms.length, links, gone)) gone.delete(i);
  }
  const vaultLinks = links.filter((e) => (e.a === vault && !gone.has(e.b)) || (e.b === vault && !gone.has(e.a)));
  if (vault >= 0) {
    if (!vaultLinks.length) return null;
    gone.delete(vault);
  }
  links = rng.shuffle(links.filter((e) => !gone.has(e.a) && !gone.has(e.b) && e.a !== vault && e.b !== vault));
  rooms.forEach((r, i) => {
    if (gone.has(i)) return;
    for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) level.tiles[at(x, y)] = r.corridor ? T.GRATE : T.FLOOR;
  });

  // Spannbaum plus einige Rundwege
  const group = rooms.map((_, i) => i);
  const find = (i) => { while (group[i] !== i) i = group[i]; return i; };
  for (const e of links) {
    const isNew = find(e.a) !== find(e.b);
    if (!isNew && !rng.chance(0.45)) continue;
    group[find(e.a)] = find(e.b);
    const spot = rng.pick(e.spots);
    const wide = !rooms[e.a].corridor && !rooms[e.b].corridor && e.spots.length >= 5 && rng.chance(plan.open);
    if (wide) {
      const s = rng.int(1, e.spots.length - 4);
      for (const o of e.spots.slice(s, s + 3)) level.tiles[at(o.x, o.y)] = T.FLOOR;
    } else {
      level.tiles[at(spot.x, spot.y)] = T.DOOR;
      level.doors.push({ ...spot, open: 0 });
    }
  }

  if (vault >= 0) {
    const spot = rng.pick(rng.pick(vaultLinks).spots);
    level.tiles[at(spot.x, spot.y)] = T.GATE;
    level.gate = { ...spot, body: plan.gate, open: false };
    const r = rooms[vault], x = r.x + (r.w >> 1), y = r.y + (r.h >> 1);
    level.tiles[at(x, y)] = T.CONSOLE;
    level.core = { x, y, used: false };
  }
  const inVault = (x, y) => owner[at(x, y)] === vault && vault >= 0;

  // Wände ohne angrenzenden Boden verschwinden im Eis
  const solid = level.tiles.slice();
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let near = false;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const nx = x + dx, ny = y + dy;
      if (nx >= 0 && ny >= 0 && nx < w && ny < h && solid[at(nx, ny)] !== T.WALL) near = true;
    }
    if (!near) level.tiles[at(x, y)] = T.VOID;
  }

  // Einrichtung: freie Plätze, deren acht Nachbarn Boden sind
  const free = [];
  for (let y = 2; y < h - 2; y++) for (let x = 2; x < w - 2; x++) {
    let ok = true;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (level.tiles[at(x + dx, y + dy)] !== T.FLOOR) ok = false;
    if (ok && !inVault(x, y)) free.push({ x, y });
  }
  const spots = rng.shuffle(free);
  const used = [];
  const take = (gap) => {
    for (let g = gap; g >= 2; g--) {
      const i = spots.findIndex((s) => used.every((u) => Math.hypot(u.x - s.x, u.y - s.y) >= g));
      if (i >= 0) { const [s] = spots.splice(i, 1); used.push(s); return s; }
    }
    return null;
  };
  LINKS.forEach(([a, b]) => {
    if (a !== id && b !== id) return;
    const s = take(14);
    level.tiles[at(s.x, s.y)] = T.SHAFT;
    level.shafts.push({ ...s, link: a === id ? b : a });
  });
  if (id === 0) level.start = take(12);
  for (let i = 0; i < 2 + (id > 3 ? 1 : 0); i++) {
    const s = take(9);
    if (s) { level.tiles[at(s.x, s.y)] = T.WELL; level.wells.push({ ...s, charge: 1 }); }
  }

  const ref = level.shafts[0];
  const walkable = () => level.tiles.reduce((n, tile, i) => n + (blocksMove(tile) || (vault >= 0 && owner[i] === vault) ? 0 : 1), 0);
  const placeSolid = (s, tile) => {
    const old = level.tiles[at(s.x, s.y)];
    level.tiles[at(s.x, s.y)] = tile;
    if (distances(level, ref.x, ref.y).filter((d) => d >= 0).length === walkable()) return true;
    level.tiles[at(s.x, s.y)] = old;
    return false;
  };
  const con = take(6);
  if (con && placeSolid(con, T.CONSOLE)) level.consoles.push(con);
  const service = take(6);
  if (service && placeSolid(service, T.SERVICE)) level.services.push({ ...service, active: 0, busy: false, gift: null });
  let crates = Math.round(w * h * plan.crates);
  while (crates > 0 && spots.length) {
    const s = spots.pop();
    if (used.some((u) => Math.hypot(u.x - s.x, u.y - s.y) < 2)) continue;
    if (placeSolid(s, T.CRATE)) crates--;
  }

  // Entladungen: quer durch Gänge oder als Dreierreihe im Raum
  const calm = [...level.shafts, ...level.wells, ...(level.start ? [level.start] : []), ...level.doors, ...(level.gate ? [level.gate] : [])];
  const open = (x, y) => { const tile = tileAt(level, x, y); return (tile === T.FLOOR || tile === T.GRATE) && !inVault(x, y) && calm.every((c) => Math.hypot(c.x - x, c.y - y) >= 2); };
  const rows = [];
  rooms.forEach((r, i) => {
    if (gone.has(i) || i === vault) return;
    for (let n = 0; n < 6; n++) {
      const x = rng.int(r.x, r.x + r.w - 1), y = rng.int(r.y, r.y + r.h - 1);
      const upright = r.corridor ? r.h > r.w : rng.chance(0.5);
      const row = r.corridor
        ? (upright ? [{ x: r.x, y }, { x: r.x + 1, y }] : [{ x, y: r.y }, { x, y: r.y + 1 }])
        : [-1, 0, 1].map((k) => (upright ? { x: x + k, y } : { x, y: y + k }));
      if (row.every((c) => open(c.x, c.y))) rows.push(row);
    }
  });
  const placed = [];
  for (const row of rng.shuffle(rows)) {
    if (placed.length >= plan.hazards) break;
    if (placed.some((o) => Math.hypot(o[0].x - row[0].x, o[0].y - row[0].y) < 5)) continue;
    placed.push(row);
    const period = 2.8 + rng.next() * 1.4, phase = rng.next() * period;
    for (const c of row) level.hazards.push({ ...c, period, phase });
  }

  const taken = () => [...calm, ...level.hazards, ...level.traps, ...level.loot];
  const spare = () => spots.find((s) => level.tiles[at(s.x, s.y)] === T.FLOOR && taken().every((c) => Math.hypot(c.x - s.x, c.y - s.y) >= 2.5));
  // Risse versetzen an eine weit entfernte Stelle derselben Sektion
  for (let i = 0; i < plan.traps; i++) {
    const s = spare();
    if (!s) break;
    const far = distances(level, s.x, s.y);
    const goals = free.filter((f) => level.tiles[at(f.x, f.y)] === T.FLOOR && far[at(f.x, f.y)] >= 12 && open(f.x, f.y));
    if (goals.length) level.traps.push({ x: s.x, y: s.y, to: rng.pick(goals) });
    spots.splice(spots.indexOf(s), 1);
  }
  for (let i = 0; i < (id < 2 ? 2 : 3); i++) {
    const s = spare();
    if (s) level.loot.push({ id: i === 0 ? CHARGE : rng.pick(ITEMS), x: s.x, y: s.y });
  }

  // Maschinen, mit Abstand zu allen Ankunftspunkten
  const entries = [...level.shafts, ...(level.start ? [level.start] : [])];
  const fields = entries.map((e) => distances(level, e.x, e.y));
  const homes = rng.shuffle(free.filter((s) => level.tiles[at(s.x, s.y)] === T.FLOOR))
    .sort((a, b) => Math.min(8, ...fields.map((f) => f[at(b.x, b.y)])) - Math.min(8, ...fields.map((f) => f[at(a.x, a.y)])));
  level.crew = [];
  for (const type of [...plan.crew, ...(plan.boss ? [plan.boss] : [])]) {
    const i = Math.max(0, homes.findIndex((s) => level.crew.every((c) => Math.hypot(c.x - s.x, c.y - s.y) >= 3)));
    const [s] = homes.splice(i, 1);
    level.crew.push({ id: type, x: s.x, y: s.y });
  }
  if (plan.boss) level.crew[level.crew.length - 1].boss = true;
  for (const type of ['biene', ...(plan.snail ? ['schnecke'] : [])]) {
    const s = homes.pop();
    level.helpers.push({ id: type, x: s.x, y: s.y });
  }
  return level;
}

/** Zustand einer Entladung zur Spielzeit: ruhig, Vorwarnung, Entladung. */
export const ZAP = 0.7, WARN = 0.8;
export function hazardState(h, time, cleared) {
  if (cleared) return { state: 'off', k: 0 };
  const p = (time + h.phase) % h.period, idle = h.period - ZAP - WARN;
  if (p < idle) return { state: 'idle', k: p / idle };
  return p < idle + WARN ? { state: 'warn', k: (p - idle) / WARN } : { state: 'zap', k: (p - idle - WARN) / ZAP };
}

/** Öffnet die Kernkammer dauerhaft: Aus dem Siegel wird eine gewöhnliche Tür. */
export function openGate(level) {
  level.gate.open = true;
  level.tiles[level.gate.y * level.w + level.gate.x] = T.DOOR;
  level.doors.push({ x: level.gate.x, y: level.gate.y, vertical: level.gate.vertical, open: 0 });
}

export function makeStation(seed) {
  const rng = makeRng(seed);
  return PLANS.map((_, id) => {
    let level = null;
    while (!level) level = makeLevel(makeRng(rng.int(1, 2 ** 31)), id); // null: kein Platz für eine Kernkammer
    return level;
  });
}
