// Glutfeld: Logik des Koppelduells. Ohne DOM, deterministisch aus rng.
// Regel: Ein gelegter Kristall kippt angrenzende gegnerische Kristalle mit kleinerer Stärke.
const RADIUS = 2;
const DIRS = [[1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1]];
const HOME_EDGE = 4;    // Heimvorteil in Stufen: Motte ist klein, aber warm
const FROZEN_PAIRS = 2; // gerade Anzahl vereister Zellen -> ungerade Spielfläche -> kein Patt

// Feste Zellgeometrie, Index 0..18. Liegt punktsymmetrisch: Gegenüber von i ist 18 - i.
export const CELLS = [];
for (let r = -RADIUS; r <= RADIUS; r++) {
  for (let q = -RADIUS; q <= RADIUS; q++) {
    if (Math.abs(q + r) <= RADIUS) CELLS.push({ q, r });
  }
}
export const NEIGHBORS = CELLS.map(({ q, r }) =>
  DIRS.map(([dq, dr]) => CELLS.findIndex((c) => c.q === q + dq && c.r === r + dr)).filter((i) => i >= 0));

export const other = (side) => (side === 'warm' ? 'kalt' : 'warm');
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// Vorteile aus dem Stufenabstand. edge > 0: diese Seite ist die stärkere Maschine.
function perks(edge) {
  return {
    crystals: 1 + (edge >= 6 ? 1 : 0),
    // Gewichte für Stärke 1, 2, 3 beim Nachziehen
    odds: [clamp(0.40 - edge * 0.018, 0.18, 0.55), 0.35, clamp(0.25 + edge * 0.018, 0.12, 0.47)],
  };
}

function draw(rng, odds) {
  const x = rng.next() * (odds[0] + odds[1] + odds[2]);
  return x < odds[0] ? 1 : x < odds[0] + odds[1] ? 2 : 3;
}

/** Zieht nach, aber nie so, dass die Auslage nur aus Einsern besteht. */
function drawFor(rng, odds, others) {
  const hopeless = others.length === 2 && others.every((s) => s === 1);
  let s = draw(rng, odds);
  while (hopeless && s === 1) s = draw(rng, odds);
  return s;
}
function drawHand(rng, odds) {
  const hand = [];
  while (hand.length < 3) hand.push(drawFor(rng, odds, hand));
  return hand;
}

export function createDuel({ playerTier = 0, enemyTier = 1, charges = 0, rng }) {
  const cells = CELLS.map(({ q, r }) => ({ q, r, owner: null, strength: 0, frozen: false }));
  const last = cells.length - 1;
  const half = rng.shuffle([...Array(last / 2).keys()]);
  for (let i = 0; i < FROZEN_PAIRS; i++) {
    const c = half.pop();
    cells[c].frozen = cells[last - c].frozen = true;
  }
  const edge = clamp(enemyTier - playerTier, -8, 8);
  const perk = { warm: perks(HOME_EDGE - edge), kalt: perks(edge - HOME_EDGE) };
  const free = rng.shuffle(cells.map((_, i) => i).filter((i) => !cells[i].frozen));
  for (const side of ['warm', 'kalt']) {
    for (let i = 0; i < perk[side].crystals; i++) {
      Object.assign(cells[free.pop()], { owner: side, strength: i === 0 ? 2 : 1 });
    }
  }
  const starter = rng.chance(0.5) ? 'warm' : 'kalt';
  return {
    cells, playerTier, enemyTier, rng, perk, starter, charges,
    hands: { warm: drawHand(rng, perk.warm.odds), kalt: drawHand(rng, perk.kalt.odds) },
    turn: starter, moves: 0, over: false, winner: null,
  };
}

export function score(state) {
  const s = { warm: 0, kalt: 0 };
  for (const c of state.cells) if (c.owner) s[c.owner]++;
  return s;
}

/** Welche Zellen würden kippen, wenn side dort einen Kristall dieser Stärke legt? */
export function flipsFor(state, cellIndex, strength, side = state.turn) {
  const foe = other(side);
  return NEIGHBORS[cellIndex].filter((i) => state.cells[i].owner === foe && state.cells[i].strength < strength);
}

const isFree = (c) => !!c && !c.frozen && !c.owner;

export function legalMoves(state) {
  if (state.over) return [];
  const out = [];
  state.hands[state.turn].forEach((_, hand) => {
    state.cells.forEach((c, cell) => { if (isFree(c)) out.push({ hand, cell }); });
  });
  return out;
}

/** Führt den Zug der Seite state.turn aus. Rückgabe {side, cell, strength, flips} oder null bei ungültigem Zug. */
export function play(state, handIndex, cellIndex) {
  const side = state.turn;
  const strength = state.hands[side][handIndex];
  if (state.over || !strength || !isFree(state.cells[cellIndex])) return null;
  const flips = flipsFor(state, cellIndex, strength, side);
  Object.assign(state.cells[cellIndex], { owner: side, strength });
  for (const i of flips) state.cells[i].owner = side;
  const rest = state.hands[side].filter((_, i) => i !== handIndex);
  state.hands[side][handIndex] = drawFor(state.rng, state.perk[side].odds, rest);
  state.moves++;
  if (state.cells.some(isFree)) {
    state.turn = other(side);
  } else {
    const s = score(state);
    state.over = true;
    state.winner = s.warm === s.kalt ? 'tie' : s.warm > s.kalt ? 'warm' : 'kalt';
  }
  return { side, cell: cellIndex, strength, flips };
}

const canCharge = (state) => !state.over && state.turn === 'warm' && state.charges > 0;

const sum = (hand) => hand.reduce((a, b) => a + b, 0);

/** Eine Ladung tauscht die ganze eigene Auslage. Schwache Auslagen werden dabei sicher besser. */
export function swapHand(state) {
  if (!canCharge(state)) return false;
  state.charges--;
  const goal = Math.min(sum(state.hands.warm) + 1, 6);
  do state.hands.warm = drawHand(state.rng, state.perk.warm.odds); while (sum(state.hands.warm) < goal);
  return true;
}

/** Eine Ladung hebt einen eigenen Kristall um eine Stärke, höchstens auf 3. */
export function upgrade(state, handIndex) {
  if (!canCharge(state) || !(state.hands.warm[handIndex] < 3)) return false;
  state.charges--;
  state.hands.warm[handIndex]++;
  return true;
}

/** Beste Kipp-Ausbeute der Gegenseite nach einem gedachten Zug. */
function bestReply(state, side) {
  const foe = other(side);
  const top = Math.max(...state.hands[foe]);
  let best = 0;
  state.cells.forEach((c, i) => { if (isFree(c)) best = Math.max(best, flipsFor(state, i, top, foe).length); });
  return best;
}

/** KI für state.turn. Niedrige Stufen übersehen viel, hohe rechnen die Antwort mit ein. */
export function aiMove(state) {
  const moves = legalMoves(state);
  if (!moves.length) return null;
  const side = state.turn;
  const skill = clamp((side === 'kalt' ? state.enemyTier : state.playerTier) / 9, 0, 1);
  const { rng } = state;
  if (rng.chance(0.7 * (1 - skill) ** 0.45)) return rng.pick(moves);
  const noise = 3 * (1 - skill) + 0.05;
  let best = null, bestValue = -Infinity;
  for (const m of moves) {
    const strength = state.hands[side][m.hand];
    const flips = flipsFor(state, m.cell, strength, side);
    // Zug denken, Antwort prüfen, zurücknehmen
    const c = state.cells[m.cell];
    c.owner = side; c.strength = strength;
    for (const i of flips) state.cells[i].owner = side;
    const threat = bestReply(state, side);
    c.owner = null; c.strength = 0;
    for (const i of flips) state.cells[i].owner = other(side);
    // starke Kristalle nicht ohne Ertrag verschwenden
    const value = flips.length - threat * 0.85 * skill - strength * 0.12 * skill + rng.next() * noise;
    if (value > bestValue) { bestValue = value; best = m; }
  }
  return best;
}
