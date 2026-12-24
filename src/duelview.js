// Glutfeld: Darstellung und Bedienung des Koppelduells (Canvas 2D, Touch zuerst).
import { t as tr } from './i18n.js';
import { CELLS, aiMove, flipsFor, legalMoves, play, score, swapHand, upgrade } from './duel.js';
import { MAX_CHARGES } from './robots.js';

const TURN_TIME = 8;
const INTRO_TIME = 0.9;
const AI_DELAY = 0.75;
const FLIP_TIME = 0.34;
const END_TIME = 2.1;
const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
const SQ3 = Math.sqrt(3);
const TAU = Math.PI * 2;

const COL = {
  bgTop: '#0d2a33', bgBottom: '#07161d', cell: '#143842', cellEdge: '#24535f',
  frost: '#4a7886', frostLine: '#a9d3de', text: '#e9f3f2', dim: '#94b4ba',
};
const SIDE = {
  warm: { fill: '#f5a637', light: '#ffd78a', dark: '#b85f17', ink: '#4a2206', cell: '#5a3b1c', edge: '#c9812c' },
  kalt: { fill: '#79cdf0', light: '#d8f4ff', dark: '#2f7fae', ink: '#0b3450', cell: '#1c4c69', edge: '#4d9fc6' },
};
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const backOut = (t) => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2;

function hexPath(ctx, x, y, r) {
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = Math.PI / 6 + (i * Math.PI) / 3;
    ctx.lineTo(x + r * Math.cos(a), y + r * Math.sin(a));
  }
  ctx.closePath();
}

function roundRect(ctx, x, y, w, h, r) {
  const k = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + k, y);
  ctx.arcTo(x + w, y, x + w, y + h, k);
  ctx.arcTo(x + w, y + h, x, y + h, k);
  ctx.arcTo(x, y + h, x, y, k);
  ctx.arcTo(x, y, x + w, y, k);
  ctx.closePath();
}

function crystalPath(ctx, side, s) {
  ctx.beginPath();
  if (side === 'warm') {
    ctx.moveTo(0, -s);
    ctx.bezierCurveTo(s * 0.42, -s * 0.62, s * 0.86, -s * 0.28, s * 0.86, s * 0.16);
    ctx.bezierCurveTo(s * 0.86, s * 0.66, s * 0.46, s * 0.92, 0, s * 0.92);
    ctx.bezierCurveTo(-s * 0.46, s * 0.92, -s * 0.86, s * 0.66, -s * 0.86, s * 0.16);
    ctx.bezierCurveTo(-s * 0.86, -s * 0.28, -s * 0.42, -s * 0.62, 0, -s);
  } else {
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6 - Math.PI / 2;
      const k = i % 2 ? 0.68 : 1.04;
      ctx.lineTo(Math.cos(a) * s * k, Math.sin(a) * s * k);
    }
  }
  ctx.closePath();
}

// Glut: runder Tropfen mit Kern. Eis: spitzer Splitter mit Schliff. Punkte = Stärke.
function drawCrystal(ctx, side, strength, x, y, r, scaleX = 1) {
  const c = SIDE[side];
  const s = r * (0.8 + strength * 0.07);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(Math.max(0.03, scaleX), 1);
  ctx.lineJoin = 'round';
  crystalPath(ctx, side, s);
  ctx.fillStyle = c.fill;
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.fillStyle = c.dark;
  ctx.globalAlpha *= 0.45;
  ctx.beginPath();
  if (side === 'warm') ctx.ellipse(s * 0.2, s * 0.62, s * 1.05, s * 0.5, -0.25, 0, TAU);
  else { ctx.moveTo(s * 1.2, -s * 1.2); ctx.lineTo(s * 1.2, s * 1.2); ctx.lineTo(-s * 1.2, s * 1.2); ctx.closePath(); }
  ctx.fill();
  ctx.restore();
  crystalPath(ctx, side, s);
  ctx.lineWidth = Math.max(1.2, s * 0.08);
  ctx.strokeStyle = c.light;
  ctx.stroke();
  // Punkte auf dunklem Plättchen, damit sie auf beiden Farben klar lesbar sind
  const pr = s * 0.125, gap = s * 0.36, cy = s * 0.1;
  ctx.fillStyle = c.ink;
  roundRect(ctx, -((strength - 1) * gap) / 2 - pr * 2, cy - pr * 2, (strength - 1) * gap + pr * 4, pr * 4, pr * 2);
  ctx.fill();
  ctx.fillStyle = '#fff';
  for (let i = 0; i < strength; i++) {
    ctx.beginPath();
    ctx.arc((i - (strength - 1) / 2) * gap, cy, pr, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

export class DuelView {
  constructor({ state, playerId, enemyId, drawRobot, audio, onDone }) {
    Object.assign(this, { state, playerId, enemyId, drawRobot, audio, onDone });
    this.t = 0;
    this.phase = 'intro'; // intro | play | end | done
    this.phaseT = 0;
    this.timeLeft = TURN_TIME;
    this.aiWait = AI_DELAY;
    this.busy = 0;          // Sperre, solange Kristalle fallen oder kippen
    this.selected = 0;
    this.hover = -1;        // Zelle unter Finger, Maus oder Tastaturzeiger
    this.drag = null;
    this.keyboard = false;
    this.notice = null;
    this.trayPop = { warm: [1, 1, 1], kalt: [1, 1, 1] };
    this.lastMove = -1;
    this.anim = state.cells.map(() => ({ placed: -9, flip: -9, from: null }));
    this.shown = score(state);
    this.sparks = [];
    this.layout = null;
    this.pressed = null; // gedrückter Ladungsknopf
  }

  get myTurn() { return this.phase === 'play' && this.state.turn === 'warm' && this.busy <= 0; }

  sound(name, opts) { this.audio?.play?.(name, opts); }

  update(dt) {
    this.t += dt;
    this.phaseT += dt;
    const target = score(this.state);
    const k = 1 - Math.exp(-dt * 9);
    for (const side of ['warm', 'kalt']) {
      this.shown[side] += (target[side] - this.shown[side]) * k;
      this.trayPop[side] = this.trayPop[side].map((v) => Math.min(1, v + dt * 4));
    }
    for (const p of this.sparks) { p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; }
    this.sparks = this.sparks.filter((p) => p.life > 0);
    if (this.notice && this.t > this.notice.until) this.notice = null;
    for (const a of this.anim) {
      if (a.sound && this.t >= a.flip) { a.sound = false; this.sound('duel_flip'); }
    }

    if (this.phase === 'intro') {
      if (this.phaseT >= INTRO_TIME) this.setPhase('play');
      return;
    }
    if (this.phase === 'end') {
      if (this.phaseT >= END_TIME) {
        this.setPhase('done');
        this.onDone?.(this.state.winner);
      }
      return;
    }
    if (this.phase !== 'play') return;
    if (this.busy > 0) {
      this.busy -= dt;
      if (this.busy <= 0 && this.state.over) {
        this.setPhase('end');
        this.sound(this.state.winner === 'warm' ? 'duel_win' : 'duel_lose');
      }
      return;
    }
    if (this.state.turn === 'kalt') {
      this.aiWait -= dt;
      if (this.aiWait <= 0) {
        const m = aiMove(this.state);
        if (m) this.commit(m.hand, m.cell);
      }
      return;
    }
    const before = Math.ceil(this.timeLeft);
    this.timeLeft -= dt;
    if (this.timeLeft <= 0) {
      const m = this.state.rng.pick(legalMoves(this.state));
      this.commit(m.hand, m.cell);
      this.say(tr('duel.timeout'), 1.8);
    } else if (this.timeLeft <= 3 && Math.ceil(this.timeLeft) < before) {
      this.sound('duel_tick');
    }
  }

  setPhase(name) { this.phase = name; this.phaseT = 0; this.drag = null; }
  say(text, seconds = 1.6) { this.notice = { text, until: this.t + seconds }; }

  commit(hand, cell) {
    const move = play(this.state, hand, cell);
    if (!move) return false;
    this.sound('duel_place');
    this.anim[cell] = { placed: this.t, flip: -9, from: null };
    move.flips.forEach((i, n) => {
      Object.assign(this.anim[i], {
        flip: this.t + 0.16 + n * 0.09, from: move.side === 'warm' ? 'kalt' : 'warm', sound: true,
      });
    });
    this.trayPop[move.side][hand] = 0;
    this.lastMove = cell;
    this.busy = 0.28 + (move.flips.length ? FLIP_TIME + move.flips.length * 0.09 : 0);
    this.timeLeft = TURN_TIME;
    this.aiWait = AI_DELAY;
    this.drag = null;
    if (!this.keyboard) this.hover = -1;
    const L = this.layout;
    if (L) {
      const p = this.cellPos(cell);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * TAU + 0.3;
        this.sparks.push({ x: p.x, y: p.y, vx: Math.cos(a) * L.s * 2.2, vy: Math.sin(a) * L.s * 2.2, life: 0.35, side: move.side });
      }
    }
    return true;
  }

  // ---------- Ladungen ----------
  useCharge(kind) {
    if (this.phase !== 'play') return;
    if (!this.myTurn) { this.say(tr('duel.notYet'), 1); return; }
    if (this.state.charges < 1) { this.say(tr('duel.noCharge')); return; }
    if (kind === 'swap') {
      swapHand(this.state);
      this.trayPop.warm = [0, 0, 0];
    } else {
      if (!upgrade(this.state, this.selected)) { this.say(tr('duel.maxed')); return; }
      this.trayPop.warm[this.selected] = 0;
    }
    this.timeLeft = Math.min(TURN_TIME, this.timeLeft + 3); // Zeit zum Umdenken
    this.sound('duel_flip');
  }

  buttonAt(x, y) {
    return Object.keys(this.layout.buttons).find((k) => { const r = this.layout.buttons[k]; return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h; }) ?? null;
  }

  // ---------- Eingabe ----------
  isFree(i) { const c = this.state.cells[i]; return !!c && !c.frozen && !c.owner; }

  cellAt(x, y) {
    if (!this.layout) return -1;
    let best = -1, d = this.layout.s * 0.95;
    CELLS.forEach((_, i) => {
      const p = this.cellPos(i);
      const e = Math.hypot(p.x - x, p.y - y);
      if (e < d) { d = e; best = i; }
    });
    return best;
  }

  trayAt(x, y) {
    return this.layout ? this.layout.tray.findIndex((r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) : -1;
  }

  pointer(type, x, y) {
    if (!this.layout) return;
    this.keyboard = false;
    const button = this.buttonAt(x, y);
    if (type === 'down' && button) { this.pressed = button; return; }
    if (this.pressed) {
      if (type === 'up') { if (button === this.pressed) this.useCharge(button); this.pressed = null; }
      return;
    }
    const cell = this.cellAt(x, y);
    if (type === 'down') {
      const slot = this.trayAt(x, y);
      if (slot >= 0) {
        // Auswahl ist auch während des Gegnerzugs erlaubt
        this.selected = slot;
        this.drag = { fromTray: true, sx: x, sy: y, x, y, moved: false };
        this.sound('ui');
      } else {
        this.drag = { fromTray: false, sx: x, sy: y, x, y, moved: false };
        this.hover = cell;
      }
    } else if (type === 'move') {
      if (this.drag) {
        this.drag.x = x;
        this.drag.y = y;
        if (Math.hypot(x - this.drag.sx, y - this.drag.sy) > 10) this.drag.moved = true;
      }
      this.hover = this.drag?.fromTray && !this.drag.moved ? -1 : cell;
    } else if (type === 'up') {
      const d = this.drag;
      this.drag = null;
      this.hover = -1;
      if (!d || cell < 0 || (d.fromTray && !d.moved)) return;
      this.tryPlace(cell);
    }
  }

  tryPlace(cell) {
    if (this.phase !== 'play') return;
    if (!this.myTurn) { this.say(tr('duel.notYet'), 1); return; }
    if (this.isFree(cell)) { this.commit(this.selected, cell); return; }
    this.say(this.state.cells[cell]?.frozen ? tr('duel.frozen') : tr('duel.taken'));
  }

  key(code) {
    const digit = /^(?:Digit|Numpad)?([1-3])$/.exec(code);
    if (digit) { this.selected = Number(digit[1]) - 1; this.keyboard = true; this.sound('ui'); return; }
    if (code === 'Prev' || code === 'Next') { this.selected = (this.selected + (code === 'Next' ? 1 : 2)) % 3; this.sound('ui'); return; }
    if (code === 'KeyQ') { this.useCharge('swap'); return; }
    if (code === 'KeyE') { this.useCharge('upgrade'); return; }
    const dir = {
      ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1],
      KeyA: [-1, 0], KeyD: [1, 0], KeyW: [0, -1], KeyS: [0, 1],
    }[code];
    if (dir) {
      this.keyboard = true;
      if (this.hover < 0) { this.hover = 9; return; }
      const at = this.unit(this.hover);
      let best = -1, cost = Infinity;
      CELLS.forEach((_, i) => {
        const p = this.unit(i);
        const dx = p.x - at.x, dy = p.y - at.y;
        const along = dx * dir[0] + dy * dir[1];
        const c = along + 2.2 * Math.abs(dx * dir[1] + dy * dir[0]);
        if (along > 0.1 && c < cost) { cost = c; best = i; }
      });
      if (best >= 0) this.hover = best;
      return;
    }
    if (code === 'Enter' || code === 'NumpadEnter' || code === 'Space') {
      this.keyboard = true;
      if (this.hover < 0) this.hover = 9;
      else this.tryPlace(this.hover);
    }
  }

  // ---------- Anordnung ----------
  unit(i) { const { q, r } = CELLS[i]; return { x: SQ3 * (q + r / 2), y: 1.5 * r }; }
  cellPos(i) { const u = this.unit(i), L = this.layout; return { x: L.cx + u.x * L.s, y: L.cy + u.y * L.s }; }

  measure(w, h) {
    const wide = w > h * 1.15;
    const L = { w, h, wide };
    if (wide) {
      const side = clamp(w * 0.24, 150, 260);
      const top = clamp(h * 0.13, 42, 76), foot = clamp(h * 0.09, 30, 54);
      L.bar = { x: side, y: top * 0.42, w: w - side * 2, h: clamp(h * 0.03, 11, 18) };
      L.s = Math.min((w - side * 2 - 16) / (5 * SQ3), (h - top - foot) / 8.1);
      L.cx = w / 2;
      L.cy = top + (h - top - foot) / 2;
      L.font = clamp(h / 34, 13, 18);
      const rs = clamp(h * 0.24, 70, 150);
      L.robot = { warm: { x: side / 2, y: h * 0.23, size: rs }, kalt: { x: w - side / 2, y: h * 0.23, size: rs } };
      L.nameY = h * 0.23 + rs * 0.5 + L.font * 1.3;
      const slot = clamp((side - 28) / 3, 44, 76);
      const ty = h * 0.7 - slot / 2;
      const row = (cx, size) => [0, 1, 2].map((i) => ({ x: cx + (i - 1.5) * size, y: ty + (slot - size) / 2, w: size, h: size }));
      L.tray = row(side / 2, slot);
      L.foeTray = row(w - side / 2, slot * 0.72);
      L.trayLabelY = ty - L.font * 0.9;
      const by = Math.min(ty + slot + 18, h - 46), bw = (side - 24) / 2;
      L.buttons = { swap: { x: 8, y: by, w: bw, h: 38 }, upgrade: { x: 16 + bw, y: by, w: bw, h: 38 } };
      L.pips = { x: side / 2, y: L.nameY + L.font * 1.5 };
      L.hint = { x: w / 2, y: h - foot / 2, w: w - side * 2 };
    } else {
      L.font = clamp(w / 26, 13, 20);
      const rs = clamp(Math.min(w * 0.19, h * 0.115), 56, 120);
      const top = rs + L.font * 2.9 + 8;
      const slot = clamp(Math.min(w * 0.2, h * 0.12), 56, 100);
      const foot = slot + L.font * 2.6 + 18 + 54;
      L.robot = { warm: { x: 12 + rs / 2, y: 10 + rs / 2, size: rs }, kalt: { x: w - 12 - rs / 2, y: 10 + rs / 2, size: rs } };
      L.nameY = 10 + rs + L.font * 1.1;
      const bx = rs + 24;
      L.bar = { x: bx, y: 10 + rs * 0.2, w: w - bx * 2, h: 14 };
      L.s = Math.min((w - 20) / (5 * SQ3), (h - top - foot) / 8.1);
      L.cx = w / 2;
      L.cy = top + (h - top - foot) / 2;
      const ty = h - foot + 6 + 54, bw = Math.min(w / 2 - 56, 190);
      L.buttons = { swap: { x: w / 2 - 40 - bw, y: ty - 52, w: bw, h: 42 }, upgrade: { x: w / 2 + 40, y: ty - 52, w: bw, h: 42 } };
      L.pips = { x: w / 2, y: ty - 31 };
      L.tray = [0, 1, 2].map((i) => ({ x: w / 2 + (i - 1.5) * (slot + 14) + 7, y: ty, w: slot, h: slot }));
      const fs = clamp(rs * 0.46, 26, 46);
      L.foeTray = [0, 1, 2].map((i) => ({ x: w / 2 + (i - 1.5) * fs, y: 10 + rs * 0.2 + 14 + L.font * 1.9, w: fs, h: fs }));
      L.hint = { x: w / 2, y: h - L.font * 1.35, w: w - 20 };
    }
    return L;
  }

  text(ctx, str, x, y, size, color, { align = 'center', weight = 500, max } = {}) {
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.fillStyle = color;
    ctx.font = `${weight} ${size}px ${FONT}`;
    if (max) {
      const m = ctx.measureText(str).width;
      if (m > max) ctx.font = `${weight} ${(size * max) / m}px ${FONT}`;
    }
    ctx.fillText(str, x, y);
  }

  // ---------- Zeichnen ----------
  draw(ctx, w, h) {
    this.layout = this.measure(w, h);
    ctx.save();
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, COL.bgTop);
    g.addColorStop(1, COL.bgBottom);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    this.drawHeader(ctx);
    this.drawBoard(ctx);
    this.drawTrays(ctx);
    this.drawCharges(ctx);
    this.drawHint(ctx);
    this.drawDragged(ctx);
    if (this.phase === 'end' || this.phase === 'done') this.drawEnd(ctx);
    ctx.restore();
  }

  drawHeader(ctx) {
    const L = this.layout, { bar, font } = L;
    for (const side of ['warm', 'kalt']) {
      const p = L.robot[side], c = SIDE[side];
      const id = side === 'warm' ? this.playerId : this.enemyId;
      const active = this.phase === 'play' && this.state.turn === side;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * 0.5, 0, TAU);
      ctx.fillStyle = c.cell;
      ctx.fill();
      ctx.lineWidth = active ? 3.5 : 1.5;
      ctx.strokeStyle = active ? c.light : c.edge;
      ctx.stroke();
      const size = p.size * 0.68;
      if (typeof this.drawRobot === 'function') {
        ctx.save();
        this.drawRobot(ctx, id, p.x, p.y, size, {
          angle: side === 'warm' ? 0 : Math.PI, t: this.t, moving: false, hurt: 0, possessed: side === 'warm', frozen: false,
        });
        ctx.restore();
      } else {
        drawCrystal(ctx, side, 1, p.x, p.y, size * 0.45);
      }
      this.text(ctx, tr(`robots.${id}.0`), p.x, L.nameY, font, COL.text, { weight: 600 });
    }

    // Punktebalken: Mitte markiert, darunter Zahlen
    const total = this.shown.warm + this.shown.kalt || 1;
    const split = bar.w * (this.shown.warm / total);
    roundRect(ctx, bar.x, bar.y, bar.w, bar.h, bar.h / 2);
    ctx.save();
    ctx.clip();
    ctx.fillStyle = SIDE.kalt.fill;
    ctx.fillRect(bar.x, bar.y, bar.w, bar.h);
    ctx.fillStyle = SIDE.warm.fill;
    ctx.fillRect(bar.x, bar.y, split, bar.h);
    ctx.fillStyle = COL.bgBottom;
    ctx.fillRect(bar.x + split - 1.5, bar.y, 3, bar.h);
    ctx.restore();
    ctx.fillStyle = COL.text;
    ctx.fillRect(bar.x + bar.w / 2 - 1, bar.y - 3, 2, bar.h + 6);
    const s = score(this.state);
    const ny = bar.y + bar.h + font * 0.95;
    this.text(ctx, String(s.warm), bar.x + 2, ny, font * 1.15, SIDE.warm.light, { align: 'left', weight: 700 });
    this.text(ctx, String(s.kalt), bar.x + bar.w - 2, ny, font * 1.15, SIDE.kalt.light, { align: 'right', weight: 700 });
    const mine = this.state.turn === 'warm';
    const foe = tr(`robots.${this.enemyId}.0`);
    let label = '';
    if (this.phase === 'intro') label = mine ? tr('duel.youStart') : tr('duel.foeStarts', { name: foe });
    else if (this.phase === 'play' && !this.state.over) label = mine ? tr('duel.yourTurn') : tr('duel.foeTurn', { name: foe });
    this.text(ctx, label, bar.x + bar.w / 2, ny, font, mine ? SIDE.warm.light : SIDE.kalt.light, { weight: 600, max: bar.w - font * 3.4 });
  }

  drawBoard(ctx) {
    const L = this.layout, st = this.state;
    const mine = this.myTurn;
    const strength = st.hands.warm[this.selected];
    const target = this.hover >= 0 && this.phase === 'play' && st.turn === 'warm' && this.isFree(this.hover) ? this.hover : -1;
    const wouldFlip = target >= 0 && mine ? flipsFor(st, target, strength, 'warm') : [];
    const intro = this.phase === 'intro' ? this.phaseT / INTRO_TIME : 1;

    st.cells.forEach((cell, i) => {
      const p = this.cellPos(i), a = this.anim[i];
      const grow = clamp(intro * 2.2 - (Math.hypot(cell.q, cell.r) / 3), 0, 1);
      if (grow <= 0) return;
      const r = L.s * 0.94 * grow;
      const flipK = clamp((this.t - a.flip) / FLIP_TIME, 0, 1);
      const owner = a.from && flipK < 0.5 ? a.from : cell.owner;
      hexPath(ctx, p.x, p.y, r);
      ctx.fillStyle = owner ? SIDE[owner].cell : cell.frozen ? COL.frost : COL.cell;
      ctx.fill();
      ctx.lineWidth = i === this.lastMove ? 2.5 : 1.2;
      ctx.strokeStyle = owner ? (i === this.lastMove ? SIDE[owner].light : SIDE[owner].edge) : cell.frozen ? COL.frostLine : COL.cellEdge;
      ctx.stroke();

      if (cell.frozen) {
        // Reifstern: klar als gesperrt lesbar, ohne Kristallform
        ctx.strokeStyle = COL.frostLine;
        ctx.lineWidth = Math.max(1.5, L.s * 0.055);
        ctx.lineCap = 'round';
        ctx.beginPath();
        for (let k = 0; k < 6; k++) {
          const an = (k * Math.PI) / 3, c = Math.cos(an), s = Math.sin(an), R = r * 0.52;
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p.x + c * R, p.y + s * R);
          for (const o of [0.6, -0.6]) {
            ctx.moveTo(p.x + c * R * 0.55, p.y + s * R * 0.55);
            ctx.lineTo(p.x + c * R * 0.55 + Math.cos(an + o) * R * 0.32, p.y + s * R * 0.55 + Math.sin(an + o) * R * 0.32);
          }
        }
        ctx.stroke();
        return;
      }

      if (owner) {
        const pk = clamp((this.t - a.placed) / 0.26, 0, 1);
        let size = L.s * 0.66 * grow * (pk < 1 ? backOut(pk) : 1);
        if (this.phase === 'end' && owner === st.winner) {
          size *= 1 + 0.14 * Math.max(0, Math.sin(clamp(this.phaseT * 6 - (cell.q + cell.r + 4) * 0.5, 0, Math.PI)));
        }
        ctx.save();
        if (this.phase === 'end' && owner !== st.winner) ctx.globalAlpha = 1 - 0.55 * clamp(this.phaseT * 2, 0, 1);
        drawCrystal(ctx, owner, cell.strength, p.x, p.y, Math.max(1, size), a.from ? Math.abs(Math.cos(flipK * Math.PI)) : 1);
        ctx.restore();
      } else if (mine) {
        // Freie Zelle: Zahl zeigt, wie viele Kristalle hier kippen würden
        const n = flipsFor(st, i, strength, 'warm').length;
        if (n && i !== target) this.text(ctx, `+${n}`, p.x, p.y, L.s * 0.46, SIDE.warm.light, { weight: 600 });
        else if (!n) { ctx.fillStyle = COL.cellEdge; ctx.beginPath(); ctx.arc(p.x, p.y, L.s * 0.08, 0, TAU); ctx.fill(); }
      }
    });

    if (target >= 0) {
      const p = this.cellPos(target);
      ctx.save();
      ctx.globalAlpha = mine ? 0.72 : 0.3;
      drawCrystal(ctx, 'warm', strength, p.x, p.y, L.s * 0.66);
      ctx.restore();
    }
    for (const i of wouldFlip) {
      const p = this.cellPos(i), b = 0.5 + 0.5 * Math.sin(this.t * 7);
      hexPath(ctx, p.x, p.y, L.s * (0.86 + 0.05 * b));
      ctx.lineWidth = 4;
      ctx.strokeStyle = SIDE.warm.light;
      ctx.stroke();
    }
    if (this.hover >= 0 && this.phase === 'play' && (this.keyboard || target >= 0)) {
      const p = this.cellPos(this.hover);
      hexPath(ctx, p.x, p.y, L.s * 0.94);
      ctx.lineWidth = 3;
      ctx.strokeStyle = target >= 0 ? '#fff' : COL.dim;
      ctx.stroke();
    }
    for (const q of this.sparks) {
      ctx.globalAlpha = q.life / 0.35;
      ctx.fillStyle = SIDE[q.side].light;
      ctx.beginPath();
      ctx.arc(q.x, q.y, L.s * 0.07, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  drawTrays(ctx) {
    const L = this.layout, st = this.state;
    if (L.wide) {
      this.text(ctx, tr('duel.tray'), (L.tray[0].x + L.tray[2].x + L.tray[2].w) / 2, L.trayLabelY, L.font * 0.92, COL.dim);
      this.text(ctx, tr(`robots.${this.enemyId}.0`), (L.foeTray[0].x + L.foeTray[2].x + L.foeTray[2].w) / 2, L.trayLabelY, L.font * 0.92, COL.dim);
    }
    st.hands.kalt.forEach((s, i) => {
      const r = L.foeTray[i];
      drawCrystal(ctx, 'kalt', s, r.x + r.w / 2, r.y + r.h / 2, Math.max(1, r.w * 0.42 * backOut(this.trayPop.kalt[i])));
    });
    const mine = this.phase === 'play' && st.turn === 'warm';
    st.hands.warm.forEach((s, i) => {
      const r = L.tray[i], sel = i === this.selected;
      roundRect(ctx, r.x + 2, r.y + 2, r.w - 4, r.h - 4, 12);
      ctx.fillStyle = sel ? SIDE.warm.cell : COL.cell;
      ctx.fill();
      ctx.lineWidth = sel ? 3 : 1.2;
      ctx.strokeStyle = sel ? SIDE.warm.light : COL.cellEdge;
      ctx.stroke();
      ctx.save();
      ctx.globalAlpha = sel && this.drag?.fromTray && this.drag.moved ? 0.25 : mine ? 1 : 0.6;
      drawCrystal(ctx, 'warm', s, r.x + r.w / 2, r.y + r.h / 2, Math.max(1, r.w * 0.38 * backOut(this.trayPop.warm[i])));
      ctx.restore();
    });

    // Zugzeit als Leiste unter der eigenen Auslage
    const x = L.tray[0].x + 2, w = L.tray[2].x + L.tray[2].w - 2 - x, y = L.tray[0].y + L.tray[0].h + 4;
    const f = mine ? clamp(this.timeLeft / TURN_TIME, 0, 1) : 1;
    roundRect(ctx, x, y, w, 6, 3);
    ctx.fillStyle = COL.cell;
    ctx.fill();
    if (f > 0) {
      const urgent = mine && this.timeLeft < 3;
      roundRect(ctx, x, y, w * f, 6, 3);
      ctx.fillStyle = !mine ? COL.cellEdge : urgent ? '#ff6b4a' : SIDE.warm.fill;
      ctx.fill();
    }
  }

  drawCharges(ctx) {
    const L = this.layout, st = this.state, on = this.myTurn && st.charges > 0;
    for (const [kind, r] of Object.entries(L.buttons)) {
      const usable = on && (kind === 'swap' || st.hands.warm[this.selected] < 3);
      ctx.globalAlpha = usable ? 1 : 0.4;
      roundRect(ctx, r.x, r.y, r.w, r.h, 12);
      ctx.fillStyle = this.pressed === kind && usable ? '#7a2358' : COL.cell;
      ctx.fill();
      ctx.lineWidth = 1.5; ctx.strokeStyle = '#ff8ad0';
      ctx.stroke();
      this.text(ctx, tr(`duel.${kind}`), r.x + r.w / 2, r.y + r.h / 2, L.font * 0.95, COL.text, { weight: 600, max: r.w - 12 });
    }
    ctx.globalAlpha = 1;
    // Vorrat als Sechsecke
    for (let i = 0; i < MAX_CHARGES; i++) {
      hexPath(ctx, L.pips.x + (i - 1) * 19, L.pips.y, 8);
      ctx.fillStyle = i < st.charges ? '#ff8ad0' : COL.cell;
      ctx.fill();
      ctx.lineWidth = 1.5; ctx.strokeStyle = i < st.charges ? '#ffd3ec' : COL.cellEdge;
      ctx.stroke();
    }
  }

  drawHint(ctx) {
    const { hint, font } = this.layout;
    const str = this.notice?.text ?? tr('duel.rule');
    this.text(ctx, str, hint.x, hint.y, font, this.notice ? COL.text : COL.dim, { weight: this.notice ? 600 : 500, max: hint.w });
  }

  drawDragged(ctx) {
    const d = this.drag;
    if (!d?.fromTray || !d.moved || this.phase !== 'play') return;
    // Über einer freien Zelle zeigt das Feld selbst die Vorschau
    if (this.hover >= 0 && this.isFree(this.hover) && this.state.turn === 'warm') return;
    drawCrystal(ctx, 'warm', this.state.hands.warm[this.selected], d.x, d.y, this.layout.s * 0.7);
  }

  drawEnd(ctx) {
    const L = this.layout, k = this.phase === 'done' ? 1 : clamp((this.phaseT - 0.55) / 0.35, 0, 1);
    const won = this.state.winner;
    const c = SIDE[won === 'warm' ? 'warm' : 'kalt'];
    const ring = clamp(this.phaseT / 0.9, 0, 1);
    if (ring < 1 && this.phase === 'end') {
      ctx.globalAlpha = 1 - ring;
      ctx.lineWidth = L.s * 0.3;
      ctx.strokeStyle = c.light;
      hexPath(ctx, L.cx, L.cy, L.s * (1 + ring * 5));
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    if (k <= 0) return;
    const s = score(this.state);
    const size = clamp(L.s * 0.72, 20, 40);
    const title = won === 'warm' ? tr('duel.win') : won === 'kalt' ? tr('duel.lose') : tr('duel.tie');
    const sub = `${s.warm} : ${s.kalt}`;
    const bw = Math.min(L.w - 32, size * 8), bh = size * 3;
    ctx.globalAlpha = k;
    roundRect(ctx, L.cx - bw / 2, L.cy - bh / 2, bw, bh, 16);
    ctx.fillStyle = COL.bgBottom;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = c.fill;
    ctx.stroke();
    this.text(ctx, title, L.cx, L.cy - size * 0.42, size, c.light, { weight: 700 });
    this.text(ctx, sub, L.cx, L.cy + size * 0.62, size * 0.55, COL.text);
    ctx.globalAlpha = 1;
  }
}
