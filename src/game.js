// Spielablauf ohne DOM: Bewegung, Kampf, Maschinenverhalten, Übernahme, Wärme.
// Einheiten sind Kacheln und Sekunden. Ereignisse landen in game.events (Ton, Effekte, Meldungen).
import { ROBOTS } from './robots.js';
import { T } from './tiles.js';
import { makeStation, distances, tileAt, blocksMove, doorAt } from './world.js';
import { makeRng } from './rng.js';

const DAMAGE_TO_PLAYER = 0.8;
const ENEMY_RATE = 0.65;
const LEAP_TIME = 0.28, LEAP_SPEED = 12, LEAP_PAUSE = 0.9;
const COOL_WARNING = 12;
const bodyRadius = (id) => Math.min(ROBOTS[id].radius, 0.42);
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const angleDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

export class Game {
  constructor({ seed = (Math.random() * 2 ** 31) | 0, save = null } = {}) {
    this.seed = save?.seed ?? seed;
    this.rng = makeRng(this.seed ^ Date.now());
    this.levels = makeStation(this.seed);
    this.events = [];
    this.time = save?.time ?? 0;
    this.score = save?.score ?? 0;
    this.over = null; // 'lost' | 'won'
    this.duel = null; // { enemy } solange das Glutfeld läuft
    this.shots = [];
    this.levels.forEach((level, i) => {
      const old = save?.levels[i];
      level.explored = new Uint8Array(level.w * level.h);
      if (old) {
        level.cleared = old.cleared;
        level.warmth = old.cleared ? 1 : 0;
        level.mapped = old.mapped;
        level.visited = old.visited;
        for (const c of old.explored) level.explored[c] = 1;
      }
      level.robots = (old?.robots ?? level.crew).map((r) => this.makeRobot(r));
    });
    const start = this.levels[0].start;
    this.levelId = save?.levelId ?? 0;
    this.player = save ? { ...save.player } : {
      id: 'motte', x: start.x + 0.5, y: start.y + 0.5, angle: 0, hp: ROBOTS.motte.hp, lightHp: ROBOTS.motte.hp, heat: 0,
    };
    Object.assign(this.player, { vx: 0, vy: 0, cool: 0, leap: 0, leapPause: 0, safe: 2, hurt: 0, loud: 0, ramPause: 0 });
    this.level.visited = true;
    this.refreshSight();
  }

  get level() { return this.levels[this.levelId]; }
  get remaining() { return this.levels.reduce((n, l) => n + l.robots.length, 0); }
  emit(type, data = {}) { this.events.push({ type, ...data }); }

  makeRobot({ id, x, y, hp }) {
    const whole = Number.isInteger(x) ? 0.5 : 0;
    return { id, x: x + whole, y: y + whole, hp: hp ?? ROBOTS[id].hp, angle: this.rng.next() * 6.28, vx: 0, vy: 0, cool: 1, hurt: 0, stun: 0, alert: 0, notice: 0, think: this.rng.next() * 0.5, path: [], ramPause: 0, strafe: 1, seen: null };
  }

  toSave() {
    const { id, x, y, angle, hp, lightHp, heat } = this.player;
    return {
      version: 1, seed: this.seed, time: this.time, score: this.score, levelId: this.levelId,
      player: { id, x, y, angle, hp, lightHp, heat },
      levels: this.levels.map((l) => ({
        cleared: l.cleared, mapped: !!l.mapped, visited: !!l.visited,
        explored: [...l.explored.keys()].filter((i) => l.explored[i]),
        robots: l.robots.map((r) => ({ id: r.id, x: r.x, y: r.y, hp: r.hp })),
      })),
    };
  }

  // --- Sicht -------------------------------------------------------------
  blocksSight(x, y) {
    const tile = tileAt(this.level, x, y);
    return tile === T.WALL || tile === T.VOID || (tile === T.DOOR && doorAt(this.level, x, y).open < 0.5);
  }

  /** Freie Linie? shots=true zählt auch Kisten und Konsolen als Hindernis. */
  lineClear(x0, y0, x1, y1, shots = false) {
    const steps = Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 5);
    for (let i = 1; i < steps; i++) {
      const x = Math.floor(x0 + ((x1 - x0) * i) / steps), y = Math.floor(y0 + ((y1 - y0) * i) / steps);
      if (this.blocksSight(x, y) || (shots && blocksMove(tileAt(this.level, x, y)))) return false;
    }
    return true;
  }

  refreshSight() {
    const l = this.level, p = this.player, r = ROBOTS[p.id].sight + 1;
    const seen = (this.visible?.length === l.tiles.length ? this.visible : (this.visible = new Uint8Array(l.tiles.length)));
    seen.fill(0);
    const px = Math.floor(p.x), py = Math.floor(p.y);
    for (let y = Math.max(0, py - r); y <= Math.min(l.h - 1, py + r); y++) {
      for (let x = Math.max(0, px - r); x <= Math.min(l.w - 1, px + r); x++) {
        if (this.blocksSight(x, y) && !(tileAt(l, x, y) === T.DOOR)) continue;
        if (Math.hypot(x + 0.5 - p.x, y + 0.5 - p.y) > r || !this.lineClear(p.x, p.y, x + 0.5, y + 0.5)) continue;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          const i = (y + dy) * l.w + x + dx;
          if ((!dx && !dy) || this.blocksSight(x + dx, y + dy)) { seen[i] = 1; l.explored[i] = 1; }
        }
      }
    }
  }

  canSee(robot) { return !!this.visible[Math.floor(robot.y) * this.level.w + Math.floor(robot.x)]; }

  // --- Bewegung ----------------------------------------------------------
  hitsWall(x, y, r) {
    for (let ty = Math.floor(y - r); ty <= Math.floor(y + r); ty++) for (let tx = Math.floor(x - r); tx <= Math.floor(x + r); tx++) {
      const tile = tileAt(this.level, tx, ty);
      if (!blocksMove(tile) && !(tile === T.DOOR && doorAt(this.level, tx, ty).open < 0.4)) continue;
      const nx = clamp(x, tx, tx + 1), ny = clamp(y, ty, ty + 1);
      if ((x - nx) ** 2 + (y - ny) ** 2 < r * r) return true;
    }
    return false;
  }

  move(unit, dx, dy) {
    const r = bodyRadius(unit.id);
    const okX = !this.hitsWall(unit.x + dx, unit.y, r);
    if (okX) unit.x += dx;
    const okY = !this.hitsWall(unit.x, unit.y + dy, r);
    if (okY) unit.y += dy;
    // An Türrahmen und Ecken sanft zur Kachelmitte gleiten
    const slide = Math.max(Math.abs(dx), Math.abs(dy)) * 0.7;
    if (!okX && Math.abs(dx) > Math.abs(dy) * 1.5) this.nudge(unit, 'y', Math.floor(unit.x + Math.sign(dx) * (r + 0.2)), Math.floor(unit.y), slide, r);
    if (!okY && Math.abs(dy) > Math.abs(dx) * 1.5) this.nudge(unit, 'x', Math.floor(unit.x), Math.floor(unit.y + Math.sign(dy) * (r + 0.2)), slide, r);
    return okX && okY;
  }

  nudge(unit, axis, tx, ty, step, r) {
    const tile = tileAt(this.level, tx, ty);
    if (blocksMove(tile)) return;
    const d = clamp((axis === 'x' ? tx : ty) + 0.5 - unit[axis], -step, step);
    const x = unit.x + (axis === 'x' ? d : 0), y = unit.y + (axis === 'y' ? d : 0);
    if (!this.hitsWall(x, y, r)) { unit.x = x; unit.y = y; }
  }

  // --- Hauptschritt ------------------------------------------------------
  /** input: {mx, my, fire, aim: Winkel|null, couple, use} ; couple/use sind Einzelimpulse. */
  update(dt, input) {
    if (this.over || this.duel) return;
    this.time += dt;
    this.updateDoors(dt);
    this.updatePlayer(dt, input);
    if (this.duel || this.over) return;
    for (const r of this.level.robots) this.updateRobot(r, dt);
    this.separate(dt);
    this.updateShots(dt);
    this.level.robots = this.level.robots.filter((r) => r.hp > 0);
    this.checkCleared();
    this.sightTimer = (this.sightTimer ?? 0) - dt;
    if (this.sightTimer <= 0) { this.sightTimer = 0.08; this.refreshSight(); }
    for (const l of this.levels) if (l.cleared && l.warmth < 1) l.warmth = Math.min(1, l.warmth + dt / 2.5);
  }

  updateDoors(dt) {
    const units = [this.player, ...this.level.robots];
    for (const d of this.level.doors) {
      const near = units.some((u) => Math.hypot(u.x - d.x - 0.5, u.y - d.y - 0.5) < 1.6);
      if (near && d.open === 0) this.emit('door', { x: d.x + 0.5, y: d.y + 0.5 });
      d.open = clamp(d.open + (near ? 5 : -2.5) * dt, 0, 1);
    }
  }

  updatePlayer(dt, input) {
    const p = this.player, spec = ROBOTS[p.id];
    for (const k of ['cool', 'leap', 'leapPause', 'safe', 'hurt', 'loud', 'ramPause']) p[k] = Math.max(0, p[k] - dt);

    let { mx, my } = input;
    const len = Math.hypot(mx, my);
    if (len > 1) { mx /= len; my /= len; }

    if (input.couple && p.leapPause === 0) {
      const prey = this.nearest(3.6, false);
      const dir = prey ? Math.atan2(prey.y - p.y, prey.x - p.x) : len > 0.2 ? Math.atan2(my, mx) : p.angle;
      p.leap = LEAP_TIME; p.leapPause = LEAP_PAUSE; p.leapDir = dir; p.angle = dir;
      this.emit('leap', { x: p.x, y: p.y });
    }
    const pull = 1 - Math.exp(-dt * 12);
    if (p.leap > 0) { p.vx = Math.cos(p.leapDir) * LEAP_SPEED; p.vy = Math.sin(p.leapDir) * LEAP_SPEED; }
    else { p.vx += (mx * spec.speed - p.vx) * pull; p.vy += (my * spec.speed - p.vy) * pull; }
    this.move(p, p.vx * dt, p.vy * dt);

    const target = this.nearest(spec.weapon.range ?? 2, true);
    const fires = input.fire && spec.weapon.kind !== 'ram';
    const aim = input.aim ?? (fires && target ? Math.atan2(target.y - p.y, target.x - p.x) : null);
    if (p.leap === 0) {
      const want = aim ?? (len > 0.15 ? Math.atan2(my, mx) : p.angle);
      p.angle += angleDiff(want, p.angle) * (1 - Math.exp(-dt * 18));
      if (fires && p.cool === 0) {
        this.shoot(p, aim ?? p.angle, true);
        p.cool = 1 / spec.weapon.rate;
        p.loud = 1.2;
      }
    }

    // Berührung: Koppeln oder Rammen
    for (const r of this.level.robots) {
      if (Math.hypot(r.x - p.x, r.y - p.y) > ROBOTS[r.id].radius + spec.radius + (p.leap > 0 ? 0.2 : 0)) continue;
      if (p.leap > 0) { p.leap = 0; this.duel = { enemy: r }; this.emit('duel', { enemy: r }); return; }
      if (p.ramPause === 0 && r.stun === 0) {
        p.ramPause = 0.6;
        if (spec.ram) this.hurtRobot(r, spec.ram);
        this.hurtPlayer(ROBOTS[r.id].ram);
        if (this.over) return;
      }
    }

    this.updateHeat(dt);

    this.context = this.findContext();
    if (input.use && this.context) this.useContext();
  }

  updateHeat(dt) {
    const p = this.player, spec = ROBOTS[p.id], host = p.id !== 'motte';
    const well = this.level.wells.find((w) => Math.hypot(w.x + 0.5 - p.x, w.y + 0.5 - p.y) < 0.8);
    for (const w of this.level.wells) if (w !== well) w.charge = Math.min(1, w.charge + dt * (this.level.cleared ? 0.06 : 0.025));
    this.bathing = false;
    if (well && well.charge > 0 && (p.hp < spec.hp || p.lightHp < ROBOTS.motte.hp || (host && p.heat < spec.heat - 0.5))) {
      this.bathing = true;
      well.charge = Math.max(0, well.charge - dt * 0.2);
      p.hp = Math.min(spec.hp, p.hp + spec.hp * 0.25 * dt);
      p.lightHp = Math.min(ROBOTS.motte.hp, p.lightHp + 6 * dt);
      if (host) p.heat = Math.min(spec.heat, p.heat + spec.heat * 0.25 * dt);
      this.wellTimer = (this.wellTimer ?? 0) - dt;
      if (this.wellTimer <= 0) { this.wellTimer = 0.5; this.emit('well', { x: p.x, y: p.y }); }
    }
    if (!host) {
      if (this.level.cleared) p.hp = Math.min(spec.hp, p.hp + dt);
      p.lightHp = p.hp;
      return;
    }
    if (this.bathing) return;
    const before = p.heat;
    p.heat -= dt * (this.level.cleared ? 0.3 : 1);
    if (before > COOL_WARNING && p.heat <= COOL_WARNING) this.emit('cooling');
    if (p.heat <= 0) this.leaveHost('frozen');
  }

  leaveHost(reason) {
    const p = this.player;
    this.emit(reason === 'frozen' ? 'frozen' : 'lostHost', { x: p.x, y: p.y, id: p.id });
    p.id = 'motte';
    p.hp = Math.max(8, p.lightHp);
    p.lightHp = p.hp;
    p.heat = 0;
    p.safe = 1.8;
  }

  nearest(range, needsShot) {
    const p = this.player;
    let best = null, bestD = range;
    for (const r of this.level.robots) {
      const d = Math.hypot(r.x - p.x, r.y - p.y);
      if (d < bestD && this.canSee(r) && this.lineClear(p.x, p.y, r.x, r.y, needsShot)) { best = r; bestD = d; }
    }
    return best;
  }

  // --- Kampf -------------------------------------------------------------
  shoot(unit, angle, warm) {
    const w = ROBOTS[unit.id].weapon;
    const x = unit.x + Math.cos(angle) * 0.35, y = unit.y + Math.sin(angle) * 0.35;
    this.emit('shoot', { kind: w.kind, x, y });
    if (w.kind === 'arc') {
      const foes = warm ? this.level.robots : [this.player];
      const hit = foes.filter((f) => {
        const d = Math.hypot(f.x - unit.x, f.y - unit.y);
        return d < w.range + ROBOTS[f.id].radius && Math.abs(angleDiff(Math.atan2(f.y - unit.y, f.x - unit.x), angle)) < 0.7 && this.lineClear(unit.x, unit.y, f.x, f.y, true);
      }).sort((a, b) => Math.hypot(a.x - unit.x, a.y - unit.y) - Math.hypot(b.x - unit.x, b.y - unit.y))[0];
      let reach = w.range;
      while (!hit && reach > 0.4 && !this.lineClear(unit.x, unit.y, unit.x + Math.cos(angle) * reach, unit.y + Math.sin(angle) * reach, true)) reach -= 0.2;
      this.shots.push({ kind: 'arc', x, y, vx: 0, vy: 0, x2: hit?.x ?? unit.x + Math.cos(angle) * reach, y2: hit?.y ?? unit.y + Math.sin(angle) * reach, life: 0.18, maxLife: 0.18, warm });
      if (hit) { if (warm) this.hurtRobot(hit, w.dmg); else this.hurtPlayer(w.dmg); }
      return;
    }
    for (const spread of w.kind === 'burst' ? [-0.22, 0, 0.22] : [0]) {
      const a = angle + spread, life = w.range / w.speed;
      this.shots.push({ kind: w.kind, x, y, vx: Math.cos(a) * w.speed, vy: Math.sin(a) * w.speed, life, maxLife: life, dmg: w.dmg, warm });
    }
  }

  updateShots(dt) {
    for (const s of this.shots) {
      s.life -= dt;
      if (s.kind === 'arc') continue;
      for (let i = 0; i < 2 && s.life > 0; i++) {
        s.x += (s.vx * dt) / 2; s.y += (s.vy * dt) / 2;
        const tx = Math.floor(s.x), ty = Math.floor(s.y);
        if (blocksMove(tileAt(this.level, tx, ty)) || this.blocksSight(tx, ty)) { s.life = 0; this.emit('spark', { x: s.x, y: s.y, warm: s.warm }); break; }
        const foe = (s.warm ? this.level.robots : [this.player]).find((f) => f.hp > 0 && Math.hypot(f.x - s.x, f.y - s.y) < ROBOTS[f.id].radius + 0.12);
        if (!foe) continue;
        s.life = 0;
        if (s.warm) this.hurtRobot(foe, s.dmg); else this.hurtPlayer(s.dmg);
      }
    }
    this.shots = this.shots.filter((s) => s.life > 0);
  }

  hurtRobot(r, dmg) {
    if (r.hp <= 0) return;
    r.hp -= dmg;
    r.hurt = 0.2;
    r.alert = 5; r.seen = { x: this.player.x, y: this.player.y };
    if (r.hp > 0) { this.emit('hit', { x: r.x, y: r.y }); return; }
    this.score += ROBOTS[r.id].score;
    this.emit('explode', { x: r.x, y: r.y, id: r.id });
  }

  hurtPlayer(dmg) {
    const p = this.player;
    if (p.safe > 0 || p.leap > 0 || dmg <= 0) return;
    p.hp -= dmg * DAMAGE_TO_PLAYER;
    p.hurt = 0.25;
    this.emit('hurt', { x: p.x, y: p.y });
    if (p.hp > 0) return;
    this.emit('explode', { x: p.x, y: p.y, id: p.id });
    if (p.id !== 'motte') this.leaveHost('destroyed');
    else { this.over = 'lost'; this.emit('over'); }
  }

  checkCleared() {
    const l = this.level;
    if (l.cleared || l.robots.length) return;
    l.cleared = true;
    l.explored.fill(1);
    this.score += 500 * (l.id + 1);
    this.emit('cleared', { level: l.id });
    if (this.levels.every((o) => o.cleared)) {
      this.over = 'won';
      this.score += Math.max(0, 6000 - Math.floor(this.time) * 2);
      this.emit('won');
    }
  }

  // --- Übernahme ---------------------------------------------------------
  resolveDuel(winner) {
    const { enemy } = this.duel, p = this.player;
    this.duel = null;
    p.vx = p.vy = 0;
    if (winner === 'warm') {
      this.level.robots = this.level.robots.filter((r) => r !== enemy);
      if (p.id !== 'motte') this.emit('explode', { x: p.x, y: p.y, id: p.id });
      const spec = ROBOTS[enemy.id];
      Object.assign(p, { id: enemy.id, x: enemy.x, y: enemy.y, angle: enemy.angle, hp: Math.max(enemy.hp, spec.hp * 0.6), heat: spec.heat, safe: 1.2, cool: 0.2 });
      this.score += Math.round(ROBOTS[enemy.id].score * 1.5);
      this.emit('possessed', { id: enemy.id, x: p.x, y: p.y });
      this.checkCleared();
    } else {
      enemy.stun = 1.4;
      const a = Math.atan2(p.y - enemy.y, p.x - enemy.x);
      for (let i = 0; i < 6; i++) this.move(p, Math.cos(a) * 0.2, Math.sin(a) * 0.2);
      this.emit('lostDuel', { x: p.x, y: p.y });
      if (p.id !== 'motte') { this.emit('explode', { x: p.x, y: p.y, id: p.id }); this.leaveHost('destroyed'); }
      else { p.safe = 0; p.leap = 0; this.hurtPlayer(14); p.safe = 1.8; }
    }
    this.refreshSight();
  }

  // --- Schächte und Konsolen ---------------------------------------------
  findContext() {
    const p = this.player, near = (o, r) => Math.hypot(o.x + 0.5 - p.x, o.y + 0.5 - p.y) < r;
    const shaft = this.level.shafts.find((s) => near(s, 0.8));
    if (shaft) return { kind: 'shaft', shaft };
    const con = !this.level.mapped && this.level.consoles.find((c) => near(c, 1.4));
    return con ? { kind: 'console' } : null;
  }

  useContext() {
    if (this.context.kind === 'console') {
      this.level.mapped = true;
      this.level.tiles.forEach((tile, i) => { if (tile !== T.VOID) this.level.explored[i] = 1; });
      this.emit('console');
      return;
    }
    const from = this.levelId;
    this.levelId = this.context.shaft.link;
    const exit = this.level.shafts.find((s) => s.link === from);
    Object.assign(this.player, { x: exit.x + 0.5, y: exit.y + 0.5, vx: 0, vy: 0, safe: 1.2 });
    this.shots = [];
    this.context = null;
    this.level.visited = true;
    this.refreshSight();
    this.emit('travel', { level: this.levelId });
  }

  // --- Maschinen ---------------------------------------------------------
  updateRobot(r, dt) {
    const spec = ROBOTS[r.id], p = this.player;
    for (const k of ['cool', 'hurt', 'stun', 'alert', 'think', 'ramPause']) r[k] = Math.max(0, r[k] - dt);
    if (r.stun > 0) { r.vx = r.vy = 0; return; }
    const dx = p.x - r.x, dy = p.y - r.y, dist = Math.hypot(dx, dy);
    const armed = spec.weapon.kind !== 'ram';
    // Tarnung: Im fremden Körper fällt Motte nur aus der Nähe oder beim Schießen auf.
    const disguised = p.id !== 'motte' && p.loud === 0 && r.alert === 0;
    const sees = dist < (disguised ? Math.min(3, spec.sight) : spec.sight) && this.lineClear(r.x, r.y, p.x, p.y)
      && (r.alert > 0 || dist < 2.5 || Math.abs(angleDiff(Math.atan2(dy, dx), r.angle)) < 1.3);
    r.notice = clamp(r.notice + (sees ? dt / 0.55 : -dt), 0, 1);
    if (sees && r.notice >= 1 && armed) { if (r.alert === 0) r.cool = Math.max(r.cool, 0.35); r.alert = 4; r.seen = { x: p.x, y: p.y }; }

    let goX = 0, goY = 0, speed = spec.speed * 0.55, face = null;
    if (r.alert > 0 && armed && sees) {
      speed = spec.speed * 0.7;
      face = Math.atan2(dy, dx);
      const clear = this.lineClear(r.x, r.y, p.x, p.y, true);
      const ideal = spec.weapon.range * 0.6;
      if (!clear || dist > spec.weapon.range * 0.9) [goX, goY] = this.follow(r, r.seen ?? p);
      else {
        if (r.think === 0) { r.think = 0.6 + this.rng.next(); r.strafe = this.rng.chance(0.5) ? 1 : -1; }
        const push = clamp((dist - ideal) / 1.5, -1, 1);
        goX = (dx / dist) * push - (dy / dist) * r.strafe * 0.7;
        goY = (dy / dist) * push + (dx / dist) * r.strafe * 0.7;
        r.path = [];
      }
      if (clear && r.cool === 0 && dist < spec.weapon.range && Math.abs(angleDiff(face, r.angle)) < 0.4) {
        this.shoot(r, face + (this.rng.next() - 0.5) * 0.24, false);
        r.cool = (1 / (spec.weapon.rate * ENEMY_RATE)) * (0.8 + this.rng.next() * 0.4);
      }
    } else if (r.alert > 0 && r.seen) {
      speed = spec.speed * 0.7;
      [goX, goY] = this.follow(r, r.seen ?? p);
      if (Math.hypot(r.seen.x - r.x, r.seen.y - r.y) < 0.6) r.seen = null;
    } else {
      if (!r.goal || (r.path.length === 0 && r.think === 0)) { r.goal = this.randomSpot(r); r.think = 1 + this.rng.next() * 2; r.path = []; }
      [goX, goY] = this.follow(r, r.goal);
      if (Math.hypot(r.goal.x - r.x, r.goal.y - r.y) < 0.4) { goX = goY = 0; r.goal = r.think === 0 ? null : r.goal; }
    }
    const len = Math.hypot(goX, goY) || 1;
    const k = 1 - Math.exp(-dt * 8);
    r.vx += ((goX / Math.max(1, len)) * speed - r.vx) * k;
    r.vy += ((goY / Math.max(1, len)) * speed - r.vy) * k;
    const free = this.move(r, r.vx * dt, r.vy * dt);
    if (!free && r.think === 0) { r.strafe *= -1; r.path = []; if (r.alert === 0) r.goal = null; r.think = 0.5; }
    if (face === null && Math.hypot(r.vx, r.vy) > 0.2) face = Math.atan2(r.vy, r.vx);
    if (face !== null) r.angle += angleDiff(face, r.angle) * (1 - Math.exp(-dt * 7));
  }

  randomSpot(r) {
    const l = this.level;
    for (let i = 0; i < 40; i++) {
      const x = clamp(Math.floor(r.x) + this.rng.int(-10, 10), 1, l.w - 2), y = clamp(Math.floor(r.y) + this.rng.int(-10, 10), 1, l.h - 2);
      const tile = tileAt(l, x, y);
      if (tile === T.FLOOR || tile === T.GRATE) return { x: x + 0.5, y: y + 0.5 };
    }
    return { x: r.x, y: r.y };
  }

  /** Richtung entlang des kürzesten Weges zum Ziel. */
  follow(r, goal) {
    const l = this.level, gx = Math.floor(goal.x), gy = Math.floor(goal.y), key = gy * l.w + gx;
    if (r.path.length === 0 || r.pathGoal !== key) {
      if (r.pathGoal === key && r.path.length === 0) return [goal.x - r.x, goal.y - r.y];
      r.pathGoal = key;
      r.path = [];
      const dist = distances(l, gx, gy);
      let c = Math.floor(r.y) * l.w + Math.floor(r.x);
      while (dist[c] > 0) {
        c = [c - 1, c + 1, c - l.w, c + l.w].find((n) => dist[n] === dist[c] - 1);
        r.path.push({ x: (c % l.w) + 0.5, y: Math.floor(c / l.w) + 0.5 });
      }
    }
    while (r.path.length && Math.hypot(r.path[0].x - r.x, r.path[0].y - r.y) < 0.25) r.path.shift();
    const next = r.path[0] ?? goal;
    const d = Math.hypot(next.x - r.x, next.y - r.y) || 1;
    return [(next.x - r.x) / d, (next.y - r.y) / d];
  }

  separate() {
    const list = this.level.robots;
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
      const a = list[i], b = list[j], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 0.01;
      const gap = ROBOTS[a.id].radius + ROBOTS[b.id].radius - d;
      if (gap <= 0) continue;
      // Seitlich ausweichen, damit sich zwei Maschinen im Türrahmen nicht festfahren
      const px = (dx / d) * gap * 0.3 - (dy / d) * 0.01, py = (dy / d) * gap * 0.3 + (dx / d) * 0.01;
      this.move(a, -px, -py); this.move(b, px, py);
    }
  }
}
