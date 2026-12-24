// Führt Touch, Tastatur, Maus und Gamepad zu einem Eingabezustand zusammen.
const DIRS = { KeyW: [0, -1], ArrowUp: [0, -1], KeyS: [0, 1], ArrowDown: [0, 1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0] };
const PULSES = { KeyE: 'couple', ShiftLeft: 'couple', ShiftRight: 'couple', KeyF: 'use', Enter: 'use', Escape: 'pause', KeyP: 'pause', KeyM: 'mute', Digit1: 'item0', Digit2: 'item1', Digit3: 'item2' };
const STICK = 52;

export class Input {
  constructor(stage, buttons) {
    this.keys = new Set();
    this.pulses = new Set();
    this.stick = null; // {id, x0, y0, x, y}
    this.fireTouch = new Set();
    this.mouse = null; // {x, y, down} relativ zur Bühne
    this.padHeld = {};
    this.touched = false;

    addEventListener('keydown', (e) => {
      if (e.target.tagName === 'INPUT') return; // Namenseingabe
      if (e.target.closest?.('button') && (e.code === 'Enter' || e.code === 'Space')) return;
      if (DIRS[e.code] || e.code === 'Space') e.preventDefault();
      if (!e.repeat && PULSES[e.code]) this.pulses.add(PULSES[e.code]);
      this.keys.add(e.code);
    });
    addEventListener('keyup', (e) => this.keys.delete(e.code));
    addEventListener('blur', () => this.reset());

    stage.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse') {
        this.mouse = { x: e.clientX, y: e.clientY, down: e.button === 0 };
        if (e.button === 2) this.pulses.add('couple');
        return;
      }
      this.touched = true;
      if (!this.stick) this.stick = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY };
    });
    stage.addEventListener('contextmenu', (e) => e.preventDefault());
    addEventListener('pointermove', (e) => {
      if (e.pointerType === 'mouse') { this.mouse = { x: e.clientX, y: e.clientY, down: this.mouse?.down ?? false }; return; }
      const s = this.stick;
      if (s?.id !== e.pointerId) return;
      s.x = e.clientX; s.y = e.clientY;
      const d = Math.hypot(s.x - s.x0, s.y - s.y0);
      if (d > STICK) { s.x0 = s.x - ((s.x - s.x0) / d) * STICK; s.y0 = s.y - ((s.y - s.y0) / d) * STICK; }
    });
    const end = (e) => {
      if (e.pointerType === 'mouse' && this.mouse) this.mouse.down = false;
      if (this.stick?.id === e.pointerId) this.stick = null;
      this.fireTouch.delete(e.pointerId);
    };
    addEventListener('pointerup', end);
    addEventListener('pointercancel', end);

    buttons.fire.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse') this.touched = true; this.fireTouch.add(e.pointerId); });
    for (const name of ['couple', 'use', 'pause']) buttons[name].addEventListener('pointerdown', () => this.pulses.add(name));
  }

  /** Gegenstandsknöpfe melden ihren Platz als Impuls. */
  bindItems(list) { list.forEach((b, i) => b.addEventListener('pointerdown', () => this.pulses.add(`item${i}`))); }

  reset() {
    this.keys.clear(); this.pulses.clear(); this.fireTouch.clear();
    this.stick = null;
    if (this.mouse) this.mouse.down = false;
  }

  /** Gamepad im Duell als Tastencodes: Steuerkreuz oder Stick zielt, A legt, X tauscht, Y wertet auf, LB/RB wählt. */
  padCodes() {
    const pad = [...(navigator.getGamepads?.() ?? [])].find(Boolean);
    if (!pad) return [];
    const down = (i) => !!pad.buttons[i]?.pressed, x = pad.axes[0] ?? 0, y = pad.axes[1] ?? 0;
    const now = {
      Enter: down(0), KeyQ: down(2), KeyE: down(3), Prev: down(4), Next: down(5), pause: down(9),
      ArrowUp: down(12) || y < -0.6, ArrowDown: down(13) || y > 0.6, ArrowLeft: down(14) || x < -0.6, ArrowRight: down(15) || x > 0.6,
    };
    const fresh = Object.keys(now).filter((k) => now[k] && !this.padDuel?.[k]);
    this.padDuel = now;
    if (fresh.includes('pause')) this.pulses.add('pause');
    return fresh.filter((k) => k !== 'pause');
  }

  /** origin = Bildschirmposition der Spielfigur, zum Zielen mit der Maus. */
  read(origin) {
    let mx = 0, my = 0, aim = null, fire = this.keys.has('Space') || this.fireTouch.size > 0;
    for (const k of this.keys) if (DIRS[k]) { mx += DIRS[k][0]; my += DIRS[k][1]; }
    if (this.stick) {
      const dx = (this.stick.x - this.stick.x0) / STICK, dy = (this.stick.y - this.stick.y0) / STICK;
      if (Math.hypot(dx, dy) > 0.15) { mx += dx; my += dy; }
    }
    if (this.mouse?.down) { fire = true; aim = Math.atan2(this.mouse.y - origin.y, this.mouse.x - origin.x); }

    const pad = [...(navigator.getGamepads?.() ?? [])].find(Boolean);
    if (pad) {
      const dead = (v) => (Math.abs(v ?? 0) < 0.2 ? 0 : v);
      mx += dead(pad.axes[0]) + ((pad.buttons[15]?.pressed ?? 0) - (pad.buttons[14]?.pressed ?? 0));
      my += dead(pad.axes[1]) + ((pad.buttons[13]?.pressed ?? 0) - (pad.buttons[12]?.pressed ?? 0));
      const ax = dead(pad.axes[2]), ay = dead(pad.axes[3]);
      if (Math.hypot(ax, ay) > 0.4) { aim = Math.atan2(ay, ax); fire = true; }
      if (pad.buttons[0]?.pressed || pad.buttons[7]?.pressed) fire = true;
      for (const [i, name] of [[2, 'couple'], [1, 'use'], [3, 'item0'], [9, 'pause']]) {
        const on = !!pad.buttons[i]?.pressed;
        if (on && !this.padHeld[i]) this.pulses.add(name);
        this.padHeld[i] = on;
      }
    }
    const pulse = (name) => this.pulses.has(name);
    const out = { mx, my, fire, aim, couple: pulse('couple'), use: pulse('use'), pause: pulse('pause'), mute: pulse('mute'), item: [0, 1, 2].find((i) => pulse(`item${i}`)) ?? null };
    this.pulses.clear();
    return out;
  }
}
