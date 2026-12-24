// Kaltlicht – gesamte Grafik, prozedural auf Canvas 2D. Keine Bilddateien.
// Robotermaße: Einheit 1 = halber Durchmesser, Blickrichtung +x.
import { T } from './tiles.js';

export const PALETTE = {
  void: '#050c11', night: '#081821', petrol: '#12303b', petrolLight: '#3f6875',
  ice: '#a9e2f2', iceWhite: '#e8fbff', iceDeep: '#2b87a3',
  copper: '#7a4a2c', amber: '#ffb347', amberLight: '#ffe0a0', ember: '#ff7a2e', emberDeep: '#a83a14',
  line: '#0a161d', text: '#e6f4f7', textDim: '#8fb3bf', danger: '#ff5a4a',
};

const TAU = Math.PI * 2;
const { sin, cos, max, min, floor, abs, PI } = Math;
const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);

// ---------------------------------------------------------------- Hilfen

function makeCanvas(w, h) {
  const cw = max(1, Math.ceil(w)), ch = max(1, Math.ceil(h));
  if (typeof document !== 'undefined') {
    const c = document.createElement('canvas');
    c.width = cw; c.height = ch;
    return c;
  }
  return new OffscreenCanvas(cw, ch);
}

const rgbCache = new Map();
function rgb(hex) {
  let v = rgbCache.get(hex);
  if (!v) {
    const n = parseInt(hex.slice(1), 16);
    v = [n >> 16, (n >> 8) & 255, n & 255];
    rgbCache.set(hex, v);
  }
  return v;
}
function mix(a, b, k) {
  const p = rgb(a), q = rgb(b);
  let n = 0;
  for (let i = 0; i < 3; i++) n = (n << 8) | Math.round(p[i] + (q[i] - p[i]) * k);
  return '#' + n.toString(16).padStart(6, '0');
}
function rgba(hex, a) {
  const p = rgb(hex);
  return `rgba(${p[0]},${p[1]},${p[2]},${a})`;
}
// fester Zufall je Kachel, damit Kalt- und Warmfassung deckungsgleich sind
function hash(x, y, k = 0) {
  let n = Math.imul(x + 11, 374761393) ^ Math.imul(y + 7, 668265263) ^ Math.imul(k + 3, 1274126177);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

const glows = new Map();
function glowSprite(color) {
  let g = glows.get(color);
  if (!g) {
    g = makeCanvas(128, 128);
    const c = g.getContext('2d');
    const r = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    r.addColorStop(0, rgba(color, 1));
    r.addColorStop(0.18, rgba(color, 0.62));
    r.addColorStop(0.45, rgba(color, 0.2));
    r.addColorStop(0.75, rgba(color, 0.05));
    r.addColorStop(1, rgba(color, 0));
    c.fillStyle = r;
    c.fillRect(0, 0, 128, 128);
    glows.set(color, g);
  }
  return g;
}
function glow(ctx, color, x, y, r, a = 1) {
  if (a <= 0.01) return;
  const old = ctx.globalAlpha;
  ctx.globalAlpha = old * min(1, a);
  ctx.drawImage(glowSprite(color), x - r, y - r, r * 2, r * 2);
  ctx.globalAlpha = old;
}

function disc(ctx, x, y, rx, ry = rx, rot = 0) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, rot, 0, TAU);
}
function blob(ctx, pts) {
  const n = pts.length;
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const a = pts[i], b = pts[(i + 1) % n];
    const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
    if (i === 0) {
      const z = pts[n - 1];
      ctx.moveTo((z[0] + a[0]) / 2, (z[1] + a[1]) / 2);
    }
    ctx.quadraticCurveTo(a[0], a[1], mx, my);
  }
  ctx.closePath();
}
// symmetrische weiche Form: Punkte einer Hälfte von vorn nach hinten
function sym(ctx, pts) {
  const all = pts.slice();
  for (let i = pts.length - 1; i >= 0; i--) if (pts[i][1] !== 0) all.push([pts[i][0], -pts[i][1]]);
  blob(ctx, all);
}
function poly(ctx, pts, close = true) {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  if (close) ctx.closePath();
}
function ink(ctx, fill, line, w) {
  if (line) { ctx.strokeStyle = line; ctx.lineWidth = w * 2; ctx.stroke(); }
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
}
function rrect(ctx, x, y, w, h, r) {
  const q = min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + q, y);
  ctx.arcTo(x + w, y, x + w, y + h, q);
  ctx.arcTo(x + w, y + h, x, y + h, q);
  ctx.arcTo(x, y + h, x, y, q);
  ctx.arcTo(x, y, x + w, y, q);
  ctx.closePath();
}
function both(ctx, fn) {
  fn(1);
  ctx.save(); ctx.scale(1, -1); fn(-1); ctx.restore();
}
function shade(ctx, light, mid, dark, w) {
  // Rücken hell, Flanken dunkel: wirkt in jeder Drehung plastisch
  const g = ctx.createLinearGradient(0, -w, 0, w);
  g.addColorStop(0, dark); g.addColorStop(0.28, mid); g.addColorStop(0.5, light);
  g.addColorStop(0.72, mid); g.addColorStop(1, dark);
  return g;
}

// ---------------------------------------------------------------- Roboter

const MINT = '#7dffc4';
const COATS = {
  motte:    { hi: '#fff3d6', a: '#f0cf98', b: '#b98350', x: '#ff9a3c', leg: '#d9b080' },
  assel:    { hi: '#d5dbe8', a: '#98a5bd', b: '#56627d', x: '#7387a8', leg: '#a9b4c8' },
  grille:   { hi: '#dcf29b', a: '#94c053', b: '#4b7a37', x: '#c4e07c', leg: '#a5cf62' },
  krabbe:   { hi: '#ffb59a', a: '#e2674a', b: '#97342b', x: '#f7c8a8', leg: '#d85c43' },
  egel:     { hi: '#f0b2e2', a: '#b75fae', b: '#692f73', x: '#f3c0ea', leg: '#a653a0' },
  hornisse: { hi: '#ffec8a', a: '#f5c52f', b: '#b07d12', x: '#2c2620', leg: '#d8a823' },
  dachs:    { hi: '#f4f6f5', a: '#aab4b8', b: '#5b686f', x: '#252d33', leg: '#3a454c' },
  luchs:    { hi: '#ffe3b8', a: '#d9a468', b: '#8f5f38', x: '#5a3820', leg: '#cf9a60' },
  hirsch:   { hi: '#8fe0d0', a: '#3b9a92', b: '#1c5a60', x: '#f6ecd2', leg: '#347f7e' },
  spinne:   { hi: '#c3c2ff', a: '#7f7de0', b: '#403d94', x: '#e8894a', leg: '#8f8dea' },
  igel:     { hi: '#e6fbff', a: '#52708a', b: '#2a3f54', x: '#c99a78', leg: '#b0846a' },
  gecko:    { hi: '#b6ffe6', a: '#3fd0b4', b: '#5a4fc0', x: '#9a72e6', leg: '#56cdbb' },
  wisent:   { hi: '#c98a5c', a: '#94583a', b: '#643624', x: '#33190f', leg: '#5b3222' },
  mammut:   { hi: '#b4c8ea', a: '#6d86b8', b: '#3b4d7c', x: '#e39a4e', leg: '#51679a', tusk: '#fff3d4' },
  biene:    { hi: '#f2fff2', a: '#a6f0cb', b: '#4fae8c', x: '#2f7f6c', leg: '#a6f0cb' },
  schnecke: { hi: '#eafff0', a: '#9fe6c4', b: '#4c9f84', x: '#ffa23c', leg: '#9fe6c4' },
};
const schemes = new Map();
function scheme(id, st) {
  const key = id + st;
  let c = schemes.get(key);
  if (c) return c;
  const base = COATS[id] || COATS.assel;
  const warm = st.includes('p') || id === 'motte';
  c = {
    ...base, line: '#0b151b', metal: '#c3d3d8', metal2: '#6f858e', dark: '#22313a',
    eye: warm ? '#ffd98a' : '#d8f8ff', lens: warm ? '#ff9a30' : '#2f7f98',
    glow: warm ? '#ffa23c' : '#8fe6ff', wing: warm ? '#ffe2b0' : '#d9f6ff',
  };
  const to = st.includes('h') ? ['#ffffff', 0.72] : st.includes('f') ? ['#a5dcf0', 0.6] : null;
  if (to) for (const k in c) if (!(k === 'line' && to[1] < 0.7) && k !== 'glow') c[k] = mix(c[k], to[0], k === 'line' ? 0.35 : to[1]);
  if (ART[id] && ART[id].friend) { c.glow = MINT; if (!to) c.eye = '#f4fff8'; }
  c.warm = warm; c.key = key;
  schemes.set(key, c);
  return c;
}

const sprites = new Map();
const BUCKETS = [40, 64, 96, 144, 216, 320, 480];
// Teil einmal zeichnen, danach nur noch als Bild stempeln
function part(ctx, c, name, res, ext, fn) {
  const key = c.key + name + res;
  let s = sprites.get(key);
  if (!s) {
    s = makeCanvas(res * ext, res * ext);
    const k = s.getContext('2d');
    k.translate(s.width / 2, s.height / 2);
    k.scale(res / 2, res / 2);
    k.lineJoin = k.lineCap = 'round';
    fn(k, c);
    sprites.set(key, s);
  }
  ctx.drawImage(s, -ext, -ext, ext * 2, ext * 2);
}

// Beine: [hüfteX, hüfteY, knieX, knieY, fußX, fußY, phase]; gespiegelt mit Gegentakt
function legs(ctx, c, list, ph, amp, w, color = c.leg) {
  ctx.beginPath();
  for (const l of list) {
    for (let s = 1; s >= -1; s -= 2) {
      const p = ph + l[6] + (s < 0 ? PI : 0);
      const dx = cos(p) * amp, lift = max(0, sin(p)) * amp * 0.5;
      ctx.moveTo(l[0], l[1] * s);
      ctx.lineTo(l[2] + dx * 0.5, (l[3] + lift * 0.4) * s);
      ctx.lineTo(l[4] + dx, (l[5] - lift) * s);
    }
  }
  ctx.strokeStyle = c.line; ctx.lineWidth = w + 0.1; ctx.stroke();
  ctx.strokeStyle = color; ctx.lineWidth = w; ctx.stroke();
}
function feelers(ctx, c, x, y, len, spread, t, w = 0.05) {
  ctx.beginPath();
  for (let s = 1; s >= -1; s -= 2) {
    const q = sin(t * 3 + s) * 0.08;
    ctx.moveTo(x, y * s);
    ctx.quadraticCurveTo(x + len * 0.6, (y + spread * 0.15) * s + q * 0.4, x + len, (y + spread) * s + q);
  }
  ctx.strokeStyle = c.line; ctx.lineWidth = w + 0.07; ctx.stroke();
  ctx.strokeStyle = c.a; ctx.lineWidth = w; ctx.stroke();
}
function eyes(k, c, x, y, r) {
  for (const s of [1, -1]) {
    disc(k, x, y * s, r); ink(k, c.eye, c.line, 0.04);
    disc(k, x + r * 0.25, y * s - r * 0.2, r * 0.45); k.fillStyle = '#ffffff'; k.fill();
  }
}
function core(k, c, x, r) {
  disc(k, x, 0, r); ink(k, c.warm ? c.lens : c.dark, c.line, 0.045);
  disc(k, x, 0, r * 0.55); k.fillStyle = c.warm ? '#fff0c4' : c.lens; k.fill();
}

const ART = {
  motte: {
    core: 0.02, eye: [0.5, 0.17], lift: 0.22,
    draw(ctx, c, t, mv, res) {
      const f = sin(t * (mv ? 26 : 13));
      feelers(ctx, c, 0.55, 0.1, 0.42, 0.34, t, 0.07);
      ctx.save(); ctx.scale(1, 0.84 + f * 0.16);
      part(ctx, c, 'w', res, 1.2, (k) => both(k, () => {
        // Hinterflügel
        blob(k, [[-0.05, 0.05], [-0.1, 0.55], [-0.45, 0.85], [-0.85, 0.72], [-0.88, 0.35], [-0.5, 0.05]]);
        ink(k, mix(c.a, c.x, 0.45), c.line, 0.06);
        // Vorderflügel
        const g = k.createLinearGradient(0.2, 0.1, -0.35, 1.05);
        g.addColorStop(0, c.hi); g.addColorStop(0.55, c.a); g.addColorStop(1, c.x);
        blob(k, [[0.3, 0.02], [0.42, 0.5], [0.3, 1.02], [-0.02, 1.16], [-0.42, 1.06], [-0.5, 0.72], [-0.25, 0.32], [-0.12, 0.02]]);
        ink(k, g, c.line, 0.06);
        k.strokeStyle = rgba(c.b, 0.75); k.lineWidth = 0.045;
        k.beginPath(); k.moveTo(0.18, 0.12); k.lineTo(0.12, 1.0); k.moveTo(0.1, 0.12); k.lineTo(-0.3, 0.98); k.stroke();
        disc(k, 0.0, 0.7, 0.14, 0.16); ink(k, '#fffbe8', c.b, 0.05);
        disc(k, -0.52, 0.5, 0.1); k.fillStyle = '#fff3cf'; k.fill();
      }));
      ctx.restore();
      part(ctx, c, 'b', res, 1.2, (k) => {
        sym(k, [[0.1, 0.16], [-0.3, 0.17], [-0.7, 0.1], [-0.82, 0]]); ink(k, shade(k, c.hi, c.a, c.b, 0.18), c.line, 0.06);
        k.strokeStyle = c.b; k.lineWidth = 0.05;
        for (const x of [-0.25, -0.42, -0.58]) { k.beginPath(); k.moveTo(x, -0.1); k.lineTo(x, 0.1); k.stroke(); }
        disc(k, 0.12, 0, 0.27, 0.23); ink(k, c.hi, c.line, 0.05);
        disc(k, 0.44, 0, 0.17, 0.19); ink(k, c.a, c.line, 0.05);
        eyes(k, c, 0.5, 0.15, 0.09);
        core(k, c, 0.08, 0.14);
      });
    },
  },

  assel: {
    core: -0.3, eye: [0.66, 0.24],
    draw(ctx, c, t, mv, res) {
      const l = [];
      for (let i = 0; i < 7; i++) {
        const x = 0.5 - i * 0.19, y = 0.52 - abs(i - 2.6) * 0.04;
        l.push([x, 0.35, x, y + 0.12, x - 0.06 + (3 - i) * 0.02, y + 0.34, i * 1.1]);
      }
      legs(ctx, c, l, t * (mv ? 15 : 1.5), mv ? 0.1 : 0.02, 0.07);
      feelers(ctx, c, 0.75, 0.2, 0.32, 0.3, t, 0.07);
      part(ctx, c, 'b', res, 1.2, (k) => {
        // Schwanzgabel
        both(k, () => { poly(k, [[-0.75, 0.05], [-1.02, 0.16], [-0.98, 0.26], [-0.7, 0.24]]); ink(k, c.b, c.line, 0.05); });
        sym(k, [[0.92, 0.12], [0.82, 0.4], [0.35, 0.64], [-0.35, 0.62], [-0.8, 0.36], [-0.9, 0.1]]);
        ink(k, c.b, c.line, 0.07);
        // überlappende Platten, von hinten nach vorn
        const xs = [-0.78, -0.58, -0.36, -0.12, 0.12, 0.35, 0.55], hs = [0.3, 0.44, 0.54, 0.6, 0.61, 0.57, 0.48];
        xs.forEach((x, i) => {
          const h = hs[i];
          k.beginPath();
          k.moveTo(x - 0.12, -h);
          k.quadraticCurveTo(x + 0.3, -h * 0.75, x + 0.3, 0);
          k.quadraticCurveTo(x + 0.3, h * 0.75, x - 0.12, h);
          k.quadraticCurveTo(x + 0.08, h * 0.5, x + 0.06, 0);
          k.quadraticCurveTo(x + 0.08, -h * 0.5, x - 0.12, -h);
          ink(k, shade(k, c.hi, c.a, c.b, h), c.line, 0.035);
        });
        sym(k, [[0.96, 0.1], [0.88, 0.32], [0.66, 0.36], [0.6, 0.1]]); ink(k, c.a, c.line, 0.05);
        eyes(k, c, 0.76, 0.2, 0.085);
        core(k, c, -0.14, 0.13);
      });
    },
    corex: -0.14,
  },

  grille: {
    corex: 0.12, eye: [0.62, 0.17],
    draw(ctx, c, t, mv, res) {
      const p = t * (mv ? 17 : 1.6), a = mv ? 0.13 : 0.02;
      feelers(ctx, c, 0.68, 0.08, 0.5, 0.42, t, 0.05);
      legs(ctx, c, [[0.4, 0.1, 0.58, 0.4, 0.82, 0.56, 0], [0.12, 0.14, 0.12, 0.5, -0.02, 0.74, 2]], p, a, 0.08);
      // Sprungbeine: kräftiger Schenkel, dünnes Schienbein
      const k = mv ? sin(p) * 0.16 : sin(p) * 0.02;
      for (let s = 1; s >= -1; s -= 2) {
        const q = k * s, kx = -0.66 + q, ky = 0.74 * s;
        ctx.beginPath(); ctx.moveTo(kx, ky); ctx.lineTo(-0.32 + q * 1.6, 0.93 * s); ctx.lineTo(-0.12 + q * 1.6, 0.96 * s);
        ctx.strokeStyle = c.line; ctx.lineWidth = 0.18; ctx.stroke();
        ctx.strokeStyle = c.leg; ctx.lineWidth = 0.08; ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0.02, 0.14 * s); ctx.quadraticCurveTo(-0.2 + q * 0.5, 0.62 * s, kx, ky);
        ctx.quadraticCurveTo(-0.46 + q * 0.5, 0.3 * s, -0.2, 0.1 * s); ctx.closePath();
        ctx.strokeStyle = c.line; ctx.lineWidth = 0.13; ctx.stroke();
        ctx.fillStyle = c.a; ctx.fill();
      }
      part(ctx, c, 'b', res, 1.2, (k2) => {
        both(k2, () => { k2.beginPath(); k2.moveTo(-0.7, 0.06); k2.lineTo(-1.08, 0.22); k2.strokeStyle = c.line; k2.lineWidth = 0.11; k2.stroke(); k2.strokeStyle = c.b; k2.lineWidth = 0.045; k2.stroke(); });
        sym(k2, [[0.3, 0.2], [-0.1, 0.25], [-0.6, 0.2], [-0.92, 0.05]]); ink(k2, c.b, c.line, 0.06);
        // Flügeldecken
        both(k2, () => { blob(k2, [[0.26, 0.01], [0.24, 0.2], [-0.2, 0.25], [-0.7, 0.13], [-0.82, 0.01]]); ink(k2, shade(k2, c.hi, c.a, c.b, 0.27), c.line, 0.03); });
        k2.strokeStyle = rgba(c.b, 0.8); k2.lineWidth = 0.03;
        for (let i = 0; i < 4; i++) { const x = 0.0 - i * 0.16; k2.beginPath(); k2.moveTo(x, 0.02); k2.lineTo(x - 0.12, 0.17); k2.moveTo(x, -0.02); k2.lineTo(x - 0.12, -0.17); k2.stroke(); }
        rrect(k2, 0.12, -0.24, 0.3, 0.48, 0.1); ink(k2, c.a, c.line, 0.05);
        sym(k2, [[0.76, 0.08], [0.68, 0.23], [0.48, 0.23], [0.42, 0.1]]); ink(k2, c.hi, c.line, 0.05);
        eyes(k2, c, 0.6, 0.19, 0.095);
        core(k2, c, 0.27, 0.1);
      });
    },
  },

  krabbe: {
    corex: -0.1, eye: [0.52, 0.16],
    draw(ctx, c, t, mv, res) {
      legs(ctx, c, [
        [0.15, 0.5, 0.2, 0.82, 0.12, 1.08, 0], [-0.05, 0.5, -0.1, 0.86, -0.22, 1.08, 2.2],
        [-0.25, 0.45, -0.4, 0.8, -0.56, 0.98, 4.2], [-0.4, 0.3, -0.66, 0.6, -0.86, 0.72, 5.8],
      ], t * (mv ? 11 : 1.2), mv ? 0.1 : 0.015, 0.1);
      const o = 0.12 + 0.1 * sin(t * (mv ? 6 : 1.7));
      for (let s = 1; s >= -1; s -= 2) {
        ctx.beginPath(); ctx.moveTo(0.2, 0.42 * s); ctx.lineTo(0.42, 0.72 * s); ctx.lineTo(0.58, 0.6 * s);
        ctx.strokeStyle = c.line; ctx.lineWidth = 0.28; ctx.stroke();
        ctx.strokeStyle = c.leg; ctx.lineWidth = 0.17; ctx.stroke();
        ctx.save(); ctx.translate(0.56, 0.58 * s); ctx.scale(1, s); ctx.rotate(-0.22);
        ctx.save(); ctx.rotate(-o);
        part(ctx, c, 'c2', res, 0.75, (k) => { blob(k, [[-0.06, -0.12], [0.2, -0.27], [0.5, -0.2], [0.6, -0.02], [0.36, -0.08], [0.14, 0.02]]); ink(k, c.a, c.line, 0.05); });
        ctx.restore(); ctx.rotate(o * 0.5);
        part(ctx, c, 'c1', res, 0.75, (k) => {
          blob(k, [[-0.14, -0.1], [0.1, -0.06], [0.26, 0.06], [0.62, -0.02], [0.58, 0.2], [0.3, 0.32], [-0.02, 0.26], [-0.16, 0.08]]);
          ink(k, c.a, c.line, 0.05);
          blob(k, [[0, 0.1], [0.24, 0.16], [0.44, 0.12], [0.26, 0.24], [0.04, 0.2]]); k.fillStyle = c.hi; k.fill();
        });
        ctx.restore();
      }
      part(ctx, c, 'b', res, 1.2, (k) => {
        both(k, () => { k.beginPath(); k.moveTo(0.3, 0.14); k.lineTo(0.5, 0.17); k.strokeStyle = c.line; k.lineWidth = 0.14; k.stroke(); });
        // breiter Panzer mit Zacken
        const e = [[0.42, 0], [0.38, 0.3], [0.26, 0.56], [0.1, 0.74], [-0.02, 0.66], [-0.14, 0.68], [-0.24, 0.56], [-0.38, 0.5], [-0.5, 0.28], [-0.52, 0]];
        poly(k, [...e, ...e.slice(1, -1).reverse().map(([x, y]) => [x, -y])]);
        const g = k.createLinearGradient(0.45, 0, -0.55, 0); g.addColorStop(0, c.hi); g.addColorStop(0.35, c.a); g.addColorStop(1, c.b);
        ink(k, g, c.line, 0.07);
        // Ladepritsche
        rrect(k, -0.4, -0.36, 0.56, 0.72, 0.08); ink(k, c.b, c.line, 0.03);
        k.strokeStyle = c.x; k.lineWidth = 0.045;
        for (const y of [-0.24, -0.12, 0.12, 0.24]) { k.beginPath(); k.moveTo(-0.33, y); k.lineTo(0.09, y); k.stroke(); }
        both(k, () => { disc(k, 0.12, 0.5, 0.07); k.fillStyle = c.hi; k.fill(); });
        eyes(k, c, 0.52, 0.17, 0.095);
        core(k, c, -0.12, 0.14);
      });
    },
  },

  egel: {
    corex: 0.0, eye: [0.62, 0.13],
    draw(ctx, c, t, mv, res) {
      const N = 11, sp = mv ? 9 : 2.2, am = mv ? 0.2 : 0.11, P = [];
      for (let i = 0; i < N; i++) {
        const u = i / (N - 1), st = 1 + (mv ? 0.05 : 0.02) * sin(t * sp + 1);
        P.push([(0.7 - u * 1.5) * st, sin(t * sp - u * 5.2) * am * (0.25 + u), 0.2 + 0.17 * sin(min(1, u * 1.25) * PI * 0.8 + 0.25) - (u > 0.75 ? (u - 0.75) * 0.45 : 0)]);
      }
      const hd = P[0], tl = P[N - 1];
      // Saugnapf hinten
      disc(ctx, tl[0] - 0.1, tl[1], 0.17, 0.25); ink(ctx, c.b, c.line, 0.05);
      ctx.beginPath();
      for (const [x, y, r] of P) { ctx.moveTo(x + r + 0.07, y); ctx.arc(x, y, r + 0.07, 0, TAU); }
      ctx.fillStyle = c.line; ctx.fill();
      for (let i = N - 1; i >= 0; i--) {
        const [x, y, r] = P[i];
        ctx.save(); ctx.translate(x, y); ctx.scale(r / 0.36, r / 0.36);
        part(ctx, c, i % 2 ? 's' : 'r', res, 0.45, (k) => {
          disc(k, 0, 0, 0.36); k.fillStyle = shade(k, c.a, i % 2 ? c.a : mix(c.a, c.b, 0.4), c.b, 0.36); k.fill();
          k.beginPath(); k.arc(-0.02, 0, 0.33, -1.25, 1.25); k.strokeStyle = rgba(c.b, 0.9); k.lineWidth = 0.05; k.stroke();
          both(k, () => { disc(k, 0.02, 0.2, 0.075, 0.05); k.fillStyle = c.x; k.fill(); });
        });
        ctx.restore();
      }
      ctx.save(); ctx.translate(hd[0], hd[1]); ctx.rotate(sin(t * sp + 0.6) * 0.12);
      part(ctx, c, 'h', res, 0.8, (k) => {
        // runder Saugmund mit Greifzähnen
        k.beginPath();
        for (let i = 0; i < 22; i++) { const a = i / 22 * TAU, r = i % 2 ? 0.34 : 0.27; k.lineTo(0.16 + cos(a) * r, sin(a) * r); }
        k.closePath(); ink(k, c.hi, c.line, 0.05);
        disc(k, 0.2, 0, 0.17, 0.18); ink(k, c.dark, c.b, 0.03);
        disc(k, 0.21, 0, 0.09, 0.1); k.fillStyle = c.lens; k.fill();
        eyes(k, c, -0.08, 0.2, 0.08);
      });
      ctx.restore();
      ctx.save(); ctx.translate(P[4][0], P[4][1]); part(ctx, c, 'k', res, 0.3, (k) => core(k, c, 0, 0.12)); ctx.restore();
      return P[4];
    },
  },

  hornisse: {
    corex: 0.16, eye: [0.66, 0.2], lift: 0.2,
    draw(ctx, c, t, mv, res) {
      legs(ctx, c, [[0.25, 0.15, 0.45, 0.4, 0.62, 0.5, 0], [0, 0.15, -0.12, 0.45, -0.4, 0.56, 1]], t * 4, 0.02, 0.06, c.dark);
      feelers(ctx, c, 0.78, 0.1, 0.3, 0.22, t, 0.06);
      part(ctx, c, 'b', res, 1.3, (k) => {
        // Stachel, geringelter Hinterleib
        poly(k, [[-0.92, 0.07], [-1.2, 0], [-0.92, -0.07]]); ink(k, c.metal, c.line, 0.05);
        const ab = () => sym(k, [[-0.02, 0.08], [-0.18, 0.3], [-0.55, 0.36], [-0.88, 0.16], [-1.0, 0]]);
        ab(); ink(k, shade(k, c.hi, c.a, c.b, 0.34), c.line, 0.07);
        k.save(); ab(); k.clip(); k.strokeStyle = c.x; k.lineWidth = 0.11;
        for (const x of [-0.24, -0.47, -0.7]) { k.beginPath(); k.moveTo(x - 0.12, -0.45); k.quadraticCurveTo(x + 0.1, 0, x - 0.12, 0.45); k.stroke(); }
        k.restore();
        disc(k, 0.18, 0, 0.28, 0.26); ink(k, c.x, c.line, 0.06);
        disc(k, 0.2, 0, 0.21, 0.18); k.fillStyle = c.a; k.fill();
        sym(k, [[0.84, 0.1], [0.74, 0.3], [0.5, 0.26], [0.44, 0.08]]); ink(k, c.a, c.line, 0.05);
        both(k, () => { poly(k, [[0.78, 0.05], [0.96, 0.14], [0.98, 0.02]]); ink(k, c.x, c.line, 0.03); });
        for (const s of [1, -1]) { disc(k, 0.66, 0.2 * s, 0.13, 0.1, 0.5 * s); ink(k, c.eye, c.line, 0.035); }
        core(k, c, 0.18, 0.11);
      });
      // Schwirrende Flügel: zwei versetzte, durchsichtige Bilder
      for (let i = 0; i < 2; i++) {
        const f = sin(t * 47 + i * 2.1) * 0.17;
        ctx.globalAlpha *= i ? 0.55 : 1;
        for (let s = 1; s >= -1; s -= 2) {
          ctx.save(); ctx.translate(0.16, 0.16 * s); ctx.scale(1, s); ctx.rotate(f);
          part(ctx, c, 'w', res, 1.15, (k) => {
            blob(k, [[0, 0], [0.12, 0.45], [0.02, 0.95], [-0.24, 1.02], [-0.34, 0.6], [-0.14, 0.05]]);
            k.fillStyle = rgba(c.wing, 0.5); k.fill(); k.strokeStyle = rgba(c.wing, 0.95); k.lineWidth = 0.055; k.stroke();
            blob(k, [[-0.1, 0], [-0.22, 0.4], [-0.5, 0.74], [-0.74, 0.62], [-0.6, 0.3], [-0.2, 0]]);
            k.fillStyle = rgba(c.wing, 0.38); k.fill(); k.stroke();
            k.lineWidth = 0.03; k.beginPath(); k.moveTo(-0.04, 0.08); k.lineTo(-0.12, 0.88); k.moveTo(-0.14, 0.08); k.lineTo(-0.56, 0.58); k.stroke();
          });
          ctx.restore();
        }
      }
    },
  },

  dachs: {
    corex: -0.42, eye: [0.38, 0.2],
    draw(ctx, c, t, mv, res) {
      // Raupenketten
      const o = mv ? (t * 1.5) % 0.17 : 0;
      for (let s = 1; s >= -1; s -= 2) {
        rrect(ctx, -0.92, s > 0 ? 0.42 : -0.76, 1.42, 0.34, 0.13); ink(ctx, c.leg, c.line, 0.06);
        ctx.beginPath();
        for (let x = -0.86 + o; x < 0.46; x += 0.17) { ctx.moveTo(x, 0.46 * s); ctx.lineTo(x, 0.73 * s); }
        ctx.strokeStyle = c.metal2; ctx.lineWidth = 0.065; ctx.stroke();
      }
      // Bohrschnauze
      part(ctx, c, 'd', res, 1.2, (k) => {
        disc(k, 0.62, 0, 0.1, 0.24); ink(k, c.metal2, c.line, 0.05);
        poly(k, [[0.64, 0.21], [1.16, 0], [0.64, -0.21]]); ink(k, shade(k, '#ffffff', c.metal, c.metal2, 0.2), c.line, 0.055);
      });
      ctx.beginPath();
      const r = (t * (mv ? 2.6 : 0.5)) % 1;
      for (let i = 0; i < 4; i++) {
        const u = (i + r) / 4, x = 0.66 + u * 0.44, h = 0.19 * (1 - u);
        ctx.moveTo(x - 0.05, -h); ctx.lineTo(x + 0.03, h);
      }
      ctx.strokeStyle = c.dark; ctx.lineWidth = 0.045; ctx.stroke();
      part(ctx, c, 'b', res, 1.2, (k) => {
        sym(k, [[-0.86, 0.1], [-1.08, 0.08], [-1.1, 0]]); ink(k, c.a, c.line, 0.06);
        sym(k, [[0.28, 0.3], [0.05, 0.5], [-0.5, 0.58], [-0.92, 0.42], [-1.0, 0.12]]);
        ink(k, shade(k, c.a, c.a, c.b, 0.55), c.line, 0.07);
        // Borstenreihen
        k.strokeStyle = rgba(c.b, 0.9); k.lineWidth = 0.05;
        for (let i = 0; i < 4; i++) for (let j = -2; j <= 2; j++) {
          const x = -0.06 - i * 0.2, y = j * 0.17 + (i % 2 ? 0.06 : -0.02);
          k.beginPath(); k.moveTo(x, y); k.lineTo(x - 0.1, y * 1.05); k.stroke();
        }
        both(k, () => { disc(k, 0.14, 0.37, 0.1); ink(k, c.x, c.line, 0.04); });
        // Kopf mit den drei weißen Streifen
        const head = () => sym(k, [[0.72, 0.1], [0.62, 0.24], [0.34, 0.4], [0.06, 0.34], [-0.02, 0.1]]);
        head(); ink(k, c.hi, c.line, 0.06);
        k.save(); head(); k.clip();
        both(k, () => { poly(k, [[0.74, 0.07], [0.3, 0.1], [-0.1, 0.12], [-0.1, 0.27], [0.3, 0.29], [0.66, 0.17]]); k.fillStyle = c.x; k.fill(); });
        k.restore();
        eyes(k, c, 0.38, 0.19, 0.075);
        core(k, c, -0.42, 0.15);
      });
    },
  },

  luchs: {
    corex: -0.12, eye: [0.72, 0.13],
    draw(ctx, c, t, mv, res) {
      const p = t * (mv ? 12 : 1.4), a = mv ? 0.2 : 0.02;
      // Stummelschwanz
      ctx.save(); ctx.translate(-0.8, 0); ctx.rotate(sin(t * 2.6) * 0.35);
      part(ctx, c, 't', res, 0.5, (k) => {
        rrect(k, -0.3, -0.08, 0.36, 0.16, 0.08); ink(k, c.a, c.line, 0.055);
        rrect(k, -0.3, -0.08, 0.15, 0.16, 0.08); k.fillStyle = c.x; k.fill();
      });
      ctx.restore();
      // Pfoten vorn/hinten im Galopp
      for (let i = 0; i < 4; i++) {
        const s = i % 2 ? -1 : 1, fr = i < 2, d = cos(p + (fr ? 0 : 2.4) + (s > 0 ? 0 : 0.7)) * a;
        const hx = fr ? 0.2 : -0.52, fx = (fr ? 0.52 : -0.7) + d, fy = (fr ? 0.56 : 0.6) * s;
        ctx.beginPath(); ctx.moveTo(hx, 0.24 * s); ctx.lineTo((fr ? 0.14 : -0.36) + d * 0.4, 0.46 * s); ctx.lineTo(fx, fy);
        ctx.strokeStyle = c.line; ctx.lineWidth = 0.27; ctx.stroke();
        ctx.strokeStyle = c.leg; ctx.lineWidth = 0.16; ctx.stroke();
        disc(ctx, fx + 0.05, fy, 0.13, 0.11); ink(ctx, c.hi, c.line, 0.045);
      }
      part(ctx, c, 'b', res, 1.2, (k) => {
        sym(k, [[0.5, 0.12], [0.36, 0.28], [0.1, 0.33], [-0.18, 0.12], [-0.5, 0.36], [-0.78, 0.26], [-0.86, 0.08]]);
        ink(k, shade(k, c.hi, c.a, c.b, 0.36), c.line, 0.065);
        k.fillStyle = c.x;
        for (const [x, y] of [[0.2, 0.2], [0.02, 0.22], [-0.24, 0.13], [-0.42, 0.22], [-0.6, 0.23], [-0.66, 0.09], [-0.48, 0.08]])
          for (const s of [1, -1]) { disc(k, x, y * s, 0.05, 0.035); k.fill(); }
        // Lanzenschiene auf dem Rücken
        rrect(k, -0.34, -0.06, 0.62, 0.12, 0.05); ink(k, c.metal, c.line, 0.035);
        // Kopf: Backenbart, spitze Pinselohren
        both(k, () => {
          poly(k, [[0.66, 0.2], [0.62, 0.45], [0.46, 0.36], [0.4, 0.42], [0.36, 0.18]]); ink(k, c.hi, c.line, 0.05);
          poly(k, [[0.46, 0.06], [0.22, 0.52], [0.68, 0.26]]); ink(k, c.a, c.line, 0.055);
          poly(k, [[0.46, 0.17], [0.32, 0.42], [0.57, 0.26]]); k.fillStyle = c.x; k.fill();
          k.beginPath(); k.moveTo(0.24, 0.49); k.lineTo(0.08, 0.72); k.strokeStyle = c.line; k.lineWidth = 0.08; k.stroke();
        });
        sym(k, [[0.98, 0.07], [0.92, 0.18], [0.74, 0.28], [0.5, 0.26], [0.38, 0.1]]); ink(k, c.a, c.line, 0.055);
        sym(k, [[1.0, 0.04], [0.94, 0.13], [0.84, 0.12], [0.78, 0.04]]); k.fillStyle = c.hi; k.fill();
        disc(k, 0.97, 0, 0.04, 0.055); k.fillStyle = c.line; k.fill();
        k.strokeStyle = c.x; k.lineWidth = 0.035;
        for (const y of [-0.07, 0, 0.07]) { k.beginPath(); k.moveTo(0.46, y * 1.3); k.lineTo(0.62, y); k.stroke(); }
        for (const s of [1, -1]) { disc(k, 0.75, 0.13 * s, 0.09, 0.06, 0.45 * s); ink(k, c.eye, c.line, 0.035); }
        core(k, c, -0.12, 0.12);
      });
    },
  },

  hirsch: {
    corex: -0.3, eye: [0.56, 0.12],
    draw(ctx, c, t, mv, res) {
      legs(ctx, c, [[-0.02, 0.2, -0.04, 0.46, 0.14, 0.54, 0], [-0.6, 0.22, -0.72, 0.5, -0.88, 0.54, 2.6]], t * (mv ? 9 : 1), mv ? 0.17 : 0.01, 0.14);
      part(ctx, c, 'b', res, 1.3, (k) => {
        sym(k, [[-0.84, 0.07], [-1.04, 0.09], [-1.06, 0]]); ink(k, c.x, c.line, 0.055);
        sym(k, [[0.2, 0.18], [0.02, 0.32], [-0.3, 0.3], [-0.62, 0.35], [-0.88, 0.22], [-0.94, 0.06]]);
        ink(k, shade(k, c.hi, c.a, c.b, 0.36), c.line, 0.07);
        // Rückenplatten
        both(k, () => { for (const x of [-0.08, -0.52, -0.7]) { poly(k, [[x + 0.08, 0.05], [x + 0.02, 0.22], [x - 0.08, 0.2], [x - 0.02, 0.05]]); k.fillStyle = c.b; k.fill(); } });
        // Mähne, Hals
        poly(k, [[0.36, 0.13], [0.2, 0.25], [0.18, 0.16], [0.02, 0.24], [0.06, 0.1], [-0.08, 0], [0.06, -0.1], [0.02, -0.24], [0.18, -0.16], [0.2, -0.25], [0.36, -0.13]]);
        ink(k, c.x, c.line, 0.04);
        // Ohren, Kopf
        both(k, () => { disc(k, 0.36, 0.23, 0.13, 0.055, 1.9); ink(k, c.a, c.line, 0.045); });
        sym(k, [[0.94, 0.05], [0.88, 0.12], [0.64, 0.17], [0.4, 0.17], [0.28, 0.08]]); ink(k, shade(k, c.hi, c.a, c.b, 0.17), c.line, 0.055);
        disc(k, 0.88, 0, 0.055, 0.075); k.fillStyle = c.line; k.fill();
        eyes(k, c, 0.58, 0.13, 0.07);
        core(k, c, -0.3, 0.15);
      });
      ctx.save(); ctx.rotate(sin(t * (mv ? 9 : 1.3)) * 0.025);
      part(ctx, c, 'g', res, 1.3, (k) => {
        // Geweih: weite Stangen mit Sprossen nach vorn
        const beam = () => {
          k.beginPath();
          for (const s of [1, -1]) {
            k.moveTo(0.46, 0.07 * s); k.quadraticCurveTo(0.2, 0.42 * s, 0.24, 0.72 * s); k.quadraticCurveTo(0.28, 0.98 * s, 0.6, 1.06 * s);
            k.moveTo(0.34, 0.24 * s); k.quadraticCurveTo(0.6, 0.28 * s, 0.76, 0.4 * s);
            k.moveTo(0.24, 0.5 * s); k.quadraticCurveTo(0.5, 0.52 * s, 0.7, 0.66 * s);
            k.moveTo(0.26, 0.78 * s); k.quadraticCurveTo(0.5, 0.76 * s, 0.68, 0.88 * s);
            k.moveTo(0.23, 0.66 * s); k.quadraticCurveTo(0.08, 0.8 * s, -0.04, 1.0 * s);
          }
        };
        beam(); k.strokeStyle = c.line; k.lineWidth = 0.22; k.stroke();
        beam(); k.strokeStyle = c.x; k.lineWidth = 0.11; k.stroke();
        for (const s of [1, -1]) for (const [x, y] of [[0.6, 1.06], [0.76, 0.4], [0.7, 0.66], [0.68, 0.88], [-0.04, 1.0]]) { disc(k, x, y * s, 0.06); k.fillStyle = c.glow; k.fill(); }
      });
      ctx.restore();
    },
  },

  spinne: {
    corex: 0.24, eye: [0.5, 0.1],
    draw(ctx, c, t, mv, res) {
      legs(ctx, c, [
        [0.36, 0.14, 0.62, 0.5, 1.02, 0.46, 0], [0.26, 0.18, 0.36, 0.74, 0.58, 0.96, 2.4],
        [0.14, 0.18, -0.04, 0.78, -0.2, 1.06, 4.4], [0.04, 0.14, -0.42, 0.66, -0.86, 0.86, 1.2],
      ], t * (mv ? 13 : 1.3), mv ? 0.12 : 0.02, 0.075);
      // Kabelende, das aus der Spule läuft
      ctx.beginPath(); ctx.moveTo(-0.76, 0.05);
      ctx.quadraticCurveTo(-0.92, sin(t * (mv ? 7 : 1.5)) * 0.16, -1.14, sin(t * (mv ? 7 : 1.5) - 1) * 0.12);
      ctx.strokeStyle = c.line; ctx.lineWidth = 0.13; ctx.stroke(); ctx.strokeStyle = c.x; ctx.lineWidth = 0.06; ctx.stroke();
      part(ctx, c, 'b', res, 1.2, (k) => {
        // Hinterleib: quer liegende Kabelspule zwischen zwei Scheiben
        rrect(k, -0.76, -0.36, 0.66, 0.72, 0.16); ink(k, shade(k, mix(c.x, '#ffffff', 0.45), c.x, mix(c.x, c.line, 0.5), 0.38), c.line, 0.065);
        k.strokeStyle = mix(c.x, c.line, 0.55); k.lineWidth = 0.035;
        for (let i = 0; i < 6; i++) { const x = -0.66 + i * 0.1; k.beginPath(); k.moveTo(x, -0.33); k.quadraticCurveTo(x + 0.05, 0, x, 0.33); k.stroke(); }
        for (const x of [-0.84, -0.17]) { rrect(k, x, -0.47, 0.13, 0.94, 0.065); ink(k, shade(k, c.hi, c.a, c.b, 0.47), c.line, 0.05); }
        // Vorderkörper und Kieferzangen
        both(k, () => { poly(k, [[0.5, 0.05], [0.74, 0.14], [0.8, 0.03], [0.68, 0.03]]); ink(k, c.metal, c.line, 0.04); });
        sym(k, [[0.62, 0.1], [0.5, 0.25], [0.22, 0.29], [0, 0.18], [-0.05, 0]]); ink(k, shade(k, c.hi, c.a, c.b, 0.28), c.line, 0.06);
        eyes(k, c, 0.5, 0.09, 0.075);
        for (const s of [1, -1]) { disc(k, 0.39, 0.19 * s, 0.045); ink(k, c.eye, c.line, 0.03); }
        core(k, c, 0.2, 0.1);
      });
    },
  },

  igel: {
    corex: -0.14, eye: [0.68, 0.13],
    draw(ctx, c, t, mv, res) {
      legs(ctx, c, [[0.35, 0.3, 0.45, 0.5, 0.56, 0.58, 0], [-0.4, 0.3, -0.5, 0.52, -0.62, 0.62, 2.8]], t * (mv ? 13 : 1), mv ? 0.1 : 0.01, 0.13);
      // zwei Kränze Eisstäbe, die gegeneinander atmen
      const q = 1 + sin(t * (mv ? 8 : 2.2)) * 0.022;
      ctx.save(); ctx.scale(q, q);
      part(ctx, c, 'o', res, 1.25, (k) => {
        for (let i = 0; i < 17; i++) {
          const a = 0.62 + i / 16 * (TAU - 1.24), L = i & 1 ? 0.92 : 1.1, x = -0.08;
          k.save(); k.translate(x, 0); k.rotate(a);
          poly(k, [[0.4, 0.085], [L, 0], [0.4, -0.085]]); ink(k, c.metal2, c.line, 0.045);
          poly(k, [[0.66, 0.05], [L, 0], [0.66, -0.05]]); k.fillStyle = c.hi; k.fill();
          k.restore();
        }
      });
      ctx.restore();
      part(ctx, c, 'b', res, 1.2, (k) => {
        sym(k, [[0.98, 0.03], [0.82, 0.12], [0.62, 0.27], [0.3, 0.34], [0.2, 0.1]]); ink(k, shade(k, mix(c.x, '#ffffff', 0.35), c.x, mix(c.x, c.line, 0.4), 0.3), c.line, 0.055);
        both(k, () => { disc(k, 0.47, 0.26, 0.09); ink(k, c.x, c.line, 0.04); });
        disc(k, 0.97, 0, 0.065); k.fillStyle = c.line; k.fill();
        disc(k, -0.1, 0, 0.56, 0.54); ink(k, shade(k, c.a, c.a, c.b, 0.54), c.line, 0.06);
      });
      ctx.save(); ctx.scale(2 - q, 2 - q);
      part(ctx, c, 'i', res, 1.2, (k) => {
        for (const [n, r0, L, o] of [[13, 0.36, 0.3, 0], [8, 0.16, 0.28, 0.2]]) for (let i = 0; i < n; i++) {
          k.save(); k.translate(-0.12, 0); k.rotate(i / n * TAU + o);
          poly(k, [[r0, 0.07], [r0 + L, 0], [r0, -0.07]]); ink(k, c.metal, c.line, 0.025);
          poly(k, [[r0 + L * 0.4, 0.04], [r0 + L, 0], [r0 + L * 0.4, -0.04]]); k.fillStyle = c.hi; k.fill();
          k.restore();
        }
        eyes(k, c, 0.68, 0.13, 0.075);
        core(k, c, -0.12, 0.13);
      });
      ctx.restore();
    },
  },

  gecko: {
    corex: -0.02, eye: [0.66, 0.17],
    draw(ctx, c, t, mv, res) {
      const p = t * (mv ? 12 : 1.2), a = mv ? 0.17 : 0.015;
      // Schwanz als auslaufende Kette
      const P = [];
      for (let i = 0; i < 9; i++) { const u = i / 8; P.push([-0.32 - u * 0.86, sin(p * (mv ? 0.6 : 1) - u * 3.4) * u * 0.3 + sin(u * 4) * 0.08, 0.15 * (1 - u) + 0.025]); }
      for (let j = 0; j < 2; j++) {
        ctx.beginPath();
        for (let i = 1; i < P.length; i++) {
          const A = P[i - 1], B = P[i], e = j ? 0 : 0.055;
          ctx.moveTo(A[0], A[1] - A[2] - e); ctx.lineTo(B[0], B[1] - B[2] - e); ctx.lineTo(B[0] - e, B[1] + B[2] + e); ctx.lineTo(A[0], A[1] + A[2] + e); ctx.closePath();
        }
        ctx.fillStyle = j ? c.x : c.line; ctx.fill();
      }
      // Beine mit breiten Haftzehen
      for (let i = 0; i < 4; i++) {
        const s = i % 2 ? -1 : 1, fr = i < 2, d = cos(p + (fr ? 0 : PI) + (s > 0 ? 0 : PI)) * a;
        const fx = (fr ? 0.56 : -0.42) + d, fy = 0.64 * s;
        ctx.beginPath(); ctx.moveTo(fr ? 0.28 : -0.24, 0.12 * s); ctx.lineTo((fr ? 0.2 : -0.12) + d * 0.5, 0.44 * s); ctx.lineTo(fx, fy);
        ctx.strokeStyle = c.line; ctx.lineWidth = 0.21; ctx.stroke(); ctx.strokeStyle = c.leg; ctx.lineWidth = 0.11; ctx.stroke();
        ctx.save(); ctx.translate(fx, fy); ctx.rotate(s * (fr ? 0.5 : 1.7));
        part(ctx, c, 'f', res, 0.35, (k) => {
          for (let q = 0; q < 2; q++) for (const w of [-1.15, -0.4, 0.4, 1.15]) {
            const x = cos(w) * 0.19, y = sin(w) * 0.19;
            k.beginPath(); k.moveTo(0, 0); k.lineTo(x, y); k.strokeStyle = q ? c.leg : c.line; k.lineWidth = q ? 0.05 : 0.12; k.stroke();
            disc(k, x, y, q ? 0.06 : 0.095); k.fillStyle = q ? c.hi : c.line; k.fill();
          }
        });
        ctx.restore();
      }
      part(ctx, c, 'b', res, 1.2, (k) => {
        const g = k.createLinearGradient(0.9, 0, -0.5, 0); g.addColorStop(0, c.hi); g.addColorStop(0.45, c.a); g.addColorStop(1, c.x);
        sym(k, [[0.44, 0.13], [0.28, 0.2], [0, 0.25], [-0.26, 0.2], [-0.46, 0.13], [-0.5, 0]]); ink(k, g, c.line, 0.06);
        sym(k, [[1.0, 0.07], [0.88, 0.2], [0.66, 0.27], [0.46, 0.2], [0.36, 0.06]]); ink(k, g, c.line, 0.06);
        // Spiegelschuppen
        for (let i = 0; i < 6; i++) for (let j = -1; j <= 1; j++) {
          const x = 0.32 - i * 0.13, y = j * 0.12 + (i & 1 ? 0.035 : -0.035);
          poly(k, [[x + 0.05, y], [x, y + 0.045], [x - 0.05, y], [x, y - 0.045]]); k.fillStyle = (i + j) & 1 ? c.hi : c.b; k.fill();
        }
        for (const s of [1, -1]) { disc(k, 0.68, 0.19 * s, 0.115); ink(k, c.eye, c.line, 0.045); disc(k, 0.7, 0.19 * s, 0.08, 0.025); k.fillStyle = c.line; k.fill(); }
        core(k, c, -0.02, 0.1);
      });
      // Schimmer läuft über die Haut
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 2; i++) { const u = (t * 0.45 + i * 0.5) % 1; glow(ctx, i ? '#c9a2ff' : '#7dffe0', 0.85 - u * 1.4, 0, 0.3, 0.55 * sin(u * PI)); }
      ctx.globalCompositeOperation = 'source-over';
    },
  },

  wisent: {
    corex: -0.02, eye: [0.62, 0.19],
    draw(ctx, c, t, mv, res) {
      legs(ctx, c, [[0.16, 0.4, 0.22, 0.6, 0.36, 0.7, 0], [-0.62, 0.3, -0.7, 0.5, -0.84, 0.56, 2.7]], t * (mv ? 10 : 1), mv ? 0.15 : 0.01, 0.19);
      ctx.save(); ctx.translate(-0.94, 0); ctx.rotate(sin(t * 2.2) * 0.3);
      ctx.beginPath(); ctx.moveTo(0.04, 0); ctx.lineTo(-0.16, 0); ctx.strokeStyle = c.line; ctx.lineWidth = 0.15; ctx.stroke(); ctx.strokeStyle = c.x; ctx.lineWidth = 0.07; ctx.stroke();
      ctx.restore();
      part(ctx, c, 'b', res, 1.25, (k) => {
        // Pflugschild
        const bl = [[1.0, 0], [0.96, 0.26], [0.78, 0.62], [0.62, 0.8], [0.6, 0.62], [0.72, 0.3], [0.76, 0]];
        poly(k, [...bl, ...bl.slice(1, -1).reverse().map(([x, y]) => [x, -y])]); ink(k, c.metal2, c.line, 0.06);
        k.beginPath(); k.moveTo(0.67, 0.72); k.quadraticCurveTo(1.12, 0, 0.67, -0.72); k.strokeStyle = '#e8b04a'; k.lineWidth = 0.075; k.stroke();
        both(k, () => { k.beginPath(); k.moveTo(0.3, 0.32); k.lineTo(0.72, 0.42); k.strokeStyle = c.line; k.lineWidth = 0.17; k.stroke(); k.strokeStyle = c.metal; k.lineWidth = 0.07; k.stroke(); });
        // schmales Hinterteil, wuchtiger Widerrist
        sym(k, [[0, 0.3], [-0.4, 0.38], [-0.82, 0.32], [-0.96, 0.1]]); ink(k, shade(k, c.a, c.a, c.b, 0.38), c.line, 0.065);
        k.beginPath();
        for (let i = 0; i <= 28; i++) { const a = i / 28 * TAU, r = i & 1 ? 1 : 0.9; k.lineTo(0.06 + cos(a) * 0.5 * r, sin(a) * 0.63 * r); }
        k.closePath(); ink(k, shade(k, c.a, c.b, c.x, 0.62), c.line, 0.065);
        disc(k, 0.04, 0, 0.36, 0.42); k.fillStyle = shade(k, c.hi, c.a, c.b, 0.42); k.fill();
        k.strokeStyle = rgba(c.x, 0.7); k.lineWidth = 0.045;
        for (let i = 0; i < 11; i++) { const a = i / 11 * TAU; k.beginPath(); k.moveTo(0.04 + cos(a) * 0.26, sin(a) * 0.3); k.lineTo(0.02 + cos(a) * 0.36, sin(a) * 0.43); k.stroke(); }
        for (const x of [-0.5, -0.66, -0.8]) { k.beginPath(); k.moveTo(x, -0.2); k.quadraticCurveTo(x - 0.06, 0, x, 0.2); k.stroke(); }
        // Kopf und Hörner
        sym(k, [[0.82, 0.12], [0.7, 0.23], [0.48, 0.28], [0.34, 0.12]]); ink(k, c.b, c.line, 0.055);
        for (const [w, col] of [[0.2, c.line], [0.11, '#f3e6c6']]) both(k, () => {
          k.beginPath(); k.moveTo(0.5, 0.24); k.quadraticCurveTo(0.44, 0.52, 0.66, 0.56); k.strokeStyle = col; k.lineWidth = w; k.stroke();
          k.beginPath(); k.moveTo(0.63, 0.56); k.lineTo(0.76, 0.5); k.lineWidth = w * 0.6; k.stroke();
        });
        eyes(k, c, 0.64, 0.16, 0.07);
        core(k, c, -0.02, 0.16);
      });
    },
  },

  mammut: {
    corex: -0.34, eye: [0.52, 0.25],
    draw(ctx, c, t, mv, res) {
      // Kolbenbeine: Stange fährt aus dem Zylinder
      const p = t * (mv ? 7 : 0.8), a = mv ? 0.15 : 0.01;
      for (let i = 0; i < 4; i++) {
        const s = i % 2 ? -1 : 1, fr = i < 2, d = cos(p + (fr ? 0 : 2.2) + (s > 0 ? 0 : PI)) * a, x = fr ? 0.12 : -0.7, y = 0.68 * s;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 0.12 + d, y * 1.1); ctx.strokeStyle = c.line; ctx.lineWidth = 0.21; ctx.stroke(); ctx.strokeStyle = c.metal; ctx.lineWidth = 0.1; ctx.stroke();
        disc(ctx, x + 0.15 + d, y * 1.13, 0.17, 0.15); ink(ctx, c.metal2, c.line, 0.05);
        disc(ctx, x + 0.17 + d, y * 1.13, 0.08, 0.07); ctx.fillStyle = c.metal; ctx.fill();
      }
      // Rüssel aus Ringen
      const N = 7;
      for (let i = N - 1; i >= 0; i--) {
        const u = i / (N - 1), x = 0.68 + u * 0.46, y = sin(t * (mv ? 5 : 1.6) - u * 2.4) * u * 0.17;
        disc(ctx, x, y, 0.075, 0.16 - u * 0.075); ink(ctx, i & 1 ? c.b : c.a, c.line, 0.04);
      }
      part(ctx, c, 'b', res, 1.3, (k) => {
        both(k, () => { for (const x of [0.02, -0.8]) { rrect(k, x, 0.5, 0.3, 0.2, 0.06); ink(k, c.metal2, c.line, 0.05); k.fillStyle = c.x; k.fillRect(x + 0.05, 0.62, 0.2, 0.04); } });
        sym(k, [[-0.96, 0.05], [-1.16, 0.05], [-1.18, 0]]); ink(k, c.b, c.line, 0.05);
        sym(k, [[0.38, 0.3], [0.2, 0.56], [-0.3, 0.66], [-0.82, 0.54], [-1.04, 0.22], [-1.06, 0]]); ink(k, shade(k, c.hi, c.a, c.b, 0.64), c.line, 0.075);
        // Zottelfell und Rückengurt
        k.strokeStyle = rgba(c.b, 0.85); k.lineWidth = 0.05;
        for (let i = 0; i < 5; i++) for (let j = -3; j <= 3; j++) {
          if (!j) continue;
          const x = 0.1 - i * 0.22, y = j * 0.15 * (1 - abs(i - 1.5) * 0.06);
          k.beginPath(); k.moveTo(x, y); k.quadraticCurveTo(x - 0.08, y * 1.02, x - 0.13, y * 1.12); k.stroke();
        }
        for (const x of [-0.12, -0.66]) { k.beginPath(); k.moveTo(x, -0.6 + (x < -0.5 ? 0.03 : 0)); k.quadraticCurveTo(x + 0.1, 0, x, 0.6 - (x < -0.5 ? 0.03 : 0)); k.strokeStyle = c.line; k.lineWidth = 0.13; k.stroke(); k.strokeStyle = c.x; k.lineWidth = 0.06; k.stroke(); }
        // Ohren, Kopfkuppel
        both(k, () => { blob(k, [[0.46, 0.26], [0.42, 0.5], [0.2, 0.62], [0.02, 0.5], [0.16, 0.24]]); ink(k, c.b, c.line, 0.055); blob(k, [[0.38, 0.32], [0.34, 0.46], [0.2, 0.52], [0.12, 0.44], [0.2, 0.3]]); k.fillStyle = c.a; k.fill(); });
        sym(k, [[0.8, 0.12], [0.68, 0.28], [0.42, 0.36], [0.16, 0.26], [0.08, 0]]); ink(k, shade(k, c.hi, c.a, c.b, 0.35), c.line, 0.065);
        disc(k, 0.36, 0, 0.17, 0.2); k.fillStyle = c.hi; k.fill();
        eyes(k, c, 0.54, 0.24, 0.07);
        // geschwungene Stoßzähne
        for (const [w, col] of [[0.2, c.line], [0.115, c.tusk]]) both(k, () => {
          k.beginPath(); k.moveTo(0.62, 0.26); k.bezierCurveTo(0.66, 0.66, 0.96, 0.78, 1.16, 0.5); k.strokeStyle = col; k.lineWidth = w; k.stroke();
          k.beginPath(); k.moveTo(1.15, 0.51); k.lineTo(1.21, 0.36); k.lineWidth = w * 0.65; k.stroke();
        });
        both(k, () => { k.beginPath(); k.moveTo(0.7, 0.37); k.lineTo(0.6, 0.41); k.moveTo(0.76, 0.48); k.lineTo(0.68, 0.55); k.strokeStyle = c.x; k.lineWidth = 0.05; k.stroke(); });
        core(k, c, -0.38, 0.17);
      });
    },
  },

  // ---- friedliche Helfer: rund, mintgrün, mit Lichtring
  biene: {
    corex: -0.2, eye: [0.56, 0.2], lift: 0.16, friend: true,
    draw(ctx, c, t, mv, res) {
      // Werkzeugarme: Greifer und Schlüssel
      const o = sin(t * 3.2) * 0.1;
      for (let s = 1; s >= -1; s -= 2) {
        ctx.save(); ctx.translate(0.42, 0.34 * s); ctx.scale(1, s); ctx.rotate(-0.12 + o * s);
        part(ctx, c, s > 0 ? 'a1' : 'a2', res, 0.75, (k) => {
          k.beginPath(); k.moveTo(0, 0); k.lineTo(0.2, 0.12); k.lineTo(0.38, 0.02); k.strokeStyle = c.line; k.lineWidth = 0.17; k.stroke(); k.strokeStyle = c.metal; k.lineWidth = 0.08; k.stroke();
          if (s > 0) { k.beginPath(); k.arc(0.5, -0.03, 0.11, 0.5, TAU - 0.9); k.strokeStyle = c.line; k.lineWidth = 0.15; k.stroke(); k.strokeStyle = c.x; k.lineWidth = 0.075; k.stroke(); }
          else { rrect(k, 0.36, -0.08, 0.28, 0.13, 0.05); ink(k, c.x, c.line, 0.045); }
        });
        ctx.restore();
      }
      part(ctx, c, 'b', res, 1.2, (k) => {
        const body = () => disc(k, -0.24, 0, 0.62, 0.56);
        body(); ink(k, shade(k, c.hi, c.a, c.b, 0.58), c.line, 0.065);
        k.save(); body(); k.clip(); k.strokeStyle = c.x; k.lineWidth = 0.13;
        for (const x of [-0.34, -0.62]) { k.beginPath(); k.moveTo(x - 0.1, -0.6); k.quadraticCurveTo(x + 0.12, 0, x - 0.1, 0.6); k.stroke(); }
        k.restore();
        disc(k, 0.42, 0, 0.33, 0.36); ink(k, c.hi, c.line, 0.06);
        for (const s of [1, -1]) { disc(k, 0.55, 0.18 * s, 0.13); ink(k, c.eye, c.line, 0.045); disc(k, 0.59, 0.17 * s, 0.065); k.fillStyle = c.line; k.fill(); disc(k, 0.62, 0.14 * s, 0.028); k.fillStyle = '#ffffff'; k.fill(); }
        both(k, () => { k.beginPath(); k.moveTo(0.66, 0.1); k.quadraticCurveTo(0.82, 0.12, 0.86, 0.22); k.strokeStyle = c.line; k.lineWidth = 0.055; k.stroke(); disc(k, 0.86, 0.23, 0.05); ink(k, c.x, c.line, 0.03); });
      });
      for (let s = 1; s >= -1; s -= 2) {
        ctx.save(); ctx.translate(0.06, 0.2 * s); ctx.scale(1, s); ctx.rotate(sin(t * 41) * 0.16);
        part(ctx, c, 'w', res, 1.1, (k) => {
          blob(k, [[0.04, 0], [0.16, 0.36], [0, 0.74], [-0.3, 0.76], [-0.42, 0.42], [-0.18, 0.02]]);
          k.fillStyle = rgba('#eafff6', 0.62); k.fill(); k.strokeStyle = rgba('#ffffff', 0.95); k.lineWidth = 0.05; k.stroke();
        });
        ctx.restore();
      }
    },
  },

  schnecke: {
    corex: -0.22, eye: [0.86, 0.26], friend: true,
    draw(ctx, c, t, mv, res) {
      const q = 1 + sin(t * (mv ? 5 : 1.4)) * (mv ? 0.045 : 0.012), f = sin(t * 1.8) * 0.06;
      ctx.beginPath();
      for (let s = 1; s >= -1; s -= 2) { ctx.moveTo(0.64, 0.12 * s); ctx.quadraticCurveTo(0.78, 0.16 * s, 0.86, (0.26 + f * s) * s); }
      ctx.strokeStyle = c.line; ctx.lineWidth = 0.15; ctx.stroke(); ctx.strokeStyle = c.a; ctx.lineWidth = 0.075; ctx.stroke();
      ctx.save(); ctx.scale(q, 2 - q);
      part(ctx, c, 'k', res, 1.2, (k) => {
        sym(k, [[0.82, 0.12], [0.66, 0.27], [0.3, 0.3], [-0.3, 0.36], [-0.76, 0.24], [-1.08, 0.03]]); ink(k, shade(k, c.hi, c.a, c.b, 0.34), c.line, 0.065);
        k.strokeStyle = rgba(c.b, 0.8); k.lineWidth = 0.04; for (const x of [0.36, 0.48]) { k.beginPath(); k.moveTo(x, -0.2); k.quadraticCurveTo(x + 0.06, 0, x, 0.2); k.stroke(); }
      });
      ctx.restore();
      part(ctx, c, 'h', res, 1.2, (k) => {
        // Kesselhaus: Glutspirale unter Kupferwindungen
        const g = k.createRadialGradient(-0.22, 0, 0.05, -0.22, 0, 0.6); g.addColorStop(0, '#fff3c8'); g.addColorStop(0.35, c.x); g.addColorStop(1, mix(c.x, '#6b2c10', 0.55));
        disc(k, -0.22, 0, 0.57, 0.55); ink(k, g, c.line, 0.07);
        for (const [w, col] of [[0.14, '#5d2a14'], [0.065, '#ffdf9c']]) {
          k.beginPath();
          for (let i = 0; i <= 46; i++) { const a = i / 46 * TAU * 2.1 + 0.5, r = 0.07 + i / 46 * 0.44; k.lineTo(-0.22 + cos(a) * r, sin(a) * r); }
          k.strokeStyle = col; k.lineWidth = w; k.stroke();
        }
        for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + 0.3; disc(k, -0.22 + cos(a) * 0.52, sin(a) * 0.5, 0.035); k.fillStyle = '#ffe9bd'; k.fill(); }
      });
      for (let s = 1; s >= -1; s -= 2) { disc(ctx, 0.86, (0.26 + f * s) * s, 0.095); ink(ctx, c.eye, c.line, 0.045); disc(ctx, 0.89, (0.26 + f * s) * s, 0.045); ctx.fillStyle = c.line; ctx.fill(); }
      ctx.globalCompositeOperation = 'lighter'; glow(ctx, '#ffa03c', -0.22, 0, 0.85, 0.5 + 0.14 * sin(t * 2.3)); ctx.globalCompositeOperation = 'source-over';
    },
  },
};

export function drawRobot(ctx, id, x, y, size, opt = {}) {
  const art = ART[id];
  if (!art || !(size > 0)) return;
  const { angle = 0, t = 0, moving = false, hurt = false, possessed = false, frozen = false } = opt;
  const st = (possessed ? 'p' : '') + (hurt > 0 ? 'h' : frozen ? 'f' : '');
  const c = scheme(id, st);
  const m = ctx.getTransform ? ctx.getTransform() : null;
  const need = size * (m ? Math.hypot(m.a, m.b) : 1);
  let res = BUCKETS[BUCKETS.length - 1];
  for (const b of BUCKETS) if (b >= need * 0.95) { res = b; break; }
  const time = frozen ? 0.7 : t, mv = moving && !frozen, r = size / 2, lift = art.lift || 0;

  ctx.save();
  const alpha = ctx.globalAlpha;
  ctx.translate(x, y);
  // Bodenschatten, immer nach rechts unten; Flieger werfen ihn weiter weg
  ctx.globalAlpha = alpha * (lift ? 0.45 : 0.75);
  const sw = r * (lift ? 0.95 : 1.25);
  ctx.drawImage(glowSprite('#02080c'), -sw + r * (0.1 + lift), -sw + r * (0.16 + lift * 1.5), sw * 2, sw * 2);
  ctx.globalAlpha = alpha;
  const warmGlow = possessed || id === 'motte', pulse = 0.85 + 0.15 * sin(t * 3.4);
  if (warmGlow) glow(ctx, '#ff9a34', 0, 0, r * (id === 'motte' ? 2.3 : 2.05), 0.62 * pulse);

  if (art.friend) { // Helfer: mintgrüner Lichtring, auch ohne Farbe als Kreis erkennbar
    glow(ctx, MINT, 0, 0, r * 1.9, 0.5 * pulse);
    ctx.beginPath(); ctx.arc(0, 0, r * 1.2, 0, TAU);
    ctx.strokeStyle = rgba(MINT, 0.3); ctx.lineWidth = r * 0.2; ctx.stroke();
    ctx.strokeStyle = '#c9ffe6'; ctx.lineWidth = r * 0.075; ctx.stroke();
  }

  ctx.rotate(angle);
  ctx.scale(r, r);
  ctx.lineCap = ctx.lineJoin = 'round';
  const at = art.draw(ctx, c, time, mv, res);
  ctx.globalAlpha = alpha;

  // Licht: Augen immer, Kern nur beim warmen Körper
  ctx.globalCompositeOperation = 'lighter';
  const e = art.eye;
  if (!frozen) {
    const ea = warmGlow ? 0.4 : 0.5;
    glow(ctx, c.glow, e[0], e[1], 0.27, ea); glow(ctx, c.glow, e[0], -e[1], 0.27, ea);
  }
  if (warmGlow) {
    const cx = at ? at[0] : art.corex ?? art.core, cy = at ? at[1] : 0;
    glow(ctx, '#ffae4a', cx, cy, 0.62, 0.95 * pulse);
  }
  ctx.globalCompositeOperation = 'source-over';
  if (frozen) {
    ctx.beginPath();
    for (const [a, b, q] of [[-0.35, -0.3, 0.2], [0.3, 0.25, 0.17], [-0.1, 0.35, 0.13], [0.45, -0.25, 0.12]])
      for (let i = 0; i < 3; i++) { const w = i * PI / 3 + a; ctx.moveTo(a - cos(w) * q, b - sin(w) * q); ctx.lineTo(a + cos(w) * q, b + sin(w) * q); }
    ctx.strokeStyle = 'rgba(245,254,255,.9)'; ctx.lineWidth = 0.045; ctx.stroke();
  }
  ctx.restore();
}

// ---------------------------------------------------------------- Karte

const THEMES = {
  cold: {
    void: '#050c11', deep: '#0a1a22', top: '#17343f', topHi: '#214754', face: '#0b1c24', faceHi: '#12303b',
    rim: '#a4dbea', floor: ['#456f7c', '#406875', '#4b7683', '#3d6471'], seam: '#2d4f5b', seamHi: '#6295a3',
    pipe: '#5d8d9b', pipeHi: '#c0e8f2', pipeLo: '#1f3f4b', lamp: '#b9f0ff', pool: '#8fe2f8',
    slot: '#173039', slotGlow: '#2f7f97', crate: '#7797a1', crateHi: '#a9c9d2', crateLo: '#38545f', mark: '#a7d5e1',
  },
  warm: {
    void: '#0b0705', deep: '#1a0f0b', top: '#3a2119', topHi: '#553225', face: '#1c100c', faceHi: '#321c14',
    rim: '#f2ad63', floor: ['#94694a', '#8c6245', '#9d7150', '#875d41'], seam: '#61402c', seamHi: '#c4935f',
    pipe: '#b8693a', pipeHi: '#ffd09a', pipeLo: '#4a2616', lamp: '#ffe3a6', pool: '#ffb04a',
    slot: '#3a1d10', slotGlow: '#ff8a35', crate: '#b0835a', crateHi: '#e4b98a', crateLo: '#5e3d28', mark: '#ffd18a',
  },
};

export function buildFloor(level, tilePx) {
  return { cold: paintFloor(level, tilePx, THEMES.cold, true), warm: paintFloor(level, tilePx, THEMES.warm, false) };
}

function paintFloor(level, s, th, cold) {
  const { w, h, tiles } = level;
  const cv = makeCanvas(w * s, h * s), ctx = cv.getContext('2d', { alpha: false });
  const at = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? T.VOID : tiles[y * w + x]);
  const solid = (x, y) => { const v = at(x, y); return v === T.WALL || v === T.VOID; };
  const px = (v) => Math.round(v * s);
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.fillStyle = th.void; ctx.fillRect(0, 0, cv.width, cv.height);

  const line = (x1, y1, x2, y2, col, wd) => {
    ctx.beginPath(); ctx.moveTo(x1 * s, y1 * s); ctx.lineTo(x2 * s, y2 * s);
    ctx.strokeStyle = col; ctx.lineWidth = wd * s; ctx.stroke();
  };
  const box = (x, y, bw, bh, col) => { ctx.fillStyle = col; ctx.fillRect(px(x), px(y), px(x + bw) - px(x), px(y + bh) - px(y)); };

  // 1. Bodenplatten: 2x2-Felder, manche geteilt
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (solid(x, y)) continue;
    const gx = x >> 1, gy = y >> 1, split = hash(gx, gy, 1);
    const id = split < 0.3 ? hash(x, y, 2) : split < 0.5 ? hash(x, gy, 2) : split < 0.7 ? hash(gx, y, 2) : hash(gx, gy, 2);
    box(x, y, 1, 1, th.floor[floor(id * 4)]);
    const L = !(x & 1) || split < 0.5, U = !(y & 1) || split < 0.3 || (split >= 0.5 && split < 0.7);
    const lw = 0.035;
    if (L) { box(x, y, lw, 1, th.seam); box(x + lw, y, lw * 0.7, 1, rgba(th.seamHi, 0.4)); }
    if (U) { box(x, y, 1, lw, th.seam); box(x, y + lw, 1, lw * 0.7, rgba(th.seamHi, 0.4)); }
    if (L && U) { disc(ctx, (x + 0.15) * s, (y + 0.15) * s, 0.035 * s); ctx.fillStyle = th.seam; ctx.fill(); }
    // Riffelblech
    const q = hash(x, y, 4);
    if (id > 0.86) for (let i = 0; i < 9; i++) {
      const a = x + 0.24 + (i % 3) * 0.27, b = y + 0.26 + floor(i / 3) * 0.26, d = (i & 1) ? 0.05 : -0.05;
      line(a - 0.05, b - d, a + 0.05, b + d, rgba(th.seamHi, 0.45), 0.035);
    } else if (q < 0.1) {
      line(x + 0.3 + q * 3, y + 0.35, x + 0.55 + q * 3, y + 0.28 + q * 2, rgba(th.seam, 0.6), 0.025);
    } else if (q > 0.95) {
      rrect(ctx, (x + 0.24) * s, (y + 0.26) * s, 0.52 * s, 0.5 * s, 0.08 * s);
      ctx.strokeStyle = rgba(th.seam, 0.8); ctx.lineWidth = 0.035 * s; ctx.stroke();
      line(x + 0.4, y + 0.5, x + 0.6, y + 0.5, rgba(th.seam, 0.8), 0.06);
    }
  }
  // Eingelassene Leitungen: gerade Läufe quer durch Räume
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    if (at(x, y) !== T.FLOOR) continue;
    const vert = hash(x, 0, 30) < 0.12, hori = hash(0, y, 31) < 0.1;
    if (vert && !solid(x, y - 1)) for (const o of [0.44, 0.56]) line(x + o, y, x + o, y + 1, rgba(th.seam, 0.75), 0.05);
    if (hori && !vert) for (const o of [0.46, 0.58]) line(x, y + o, x + 1, y + o, rgba(th.seam, 0.75), 0.05);
  }
  // Reifflecken (kalt) oder Abrieb (warm)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (solid(x, y)) continue;
    const near = solid(x - 1, y) || solid(x + 1, y) || solid(x, y + 1), q = hash(x, y, 7);
    if (q < (near ? 0.3 : 0.06)) {
      const ox = solid(x - 1, y) ? 0.1 : solid(x + 1, y) ? 0.9 : 0.5, oy = solid(x, y + 1) ? 0.92 : 0.6;
      ctx.save(); ctx.beginPath(); // nicht über Wände malen
      for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) if (!solid(x + a, y + b)) ctx.rect(px(x + a), px(y + b), s, s);
      ctx.clip(); ctx.globalAlpha = cold ? 0.13 : 0.07;
      for (let i = 0; i < 5; i++) {
        const a = (hash(x, y, 80 + i) - 0.5) * 1.1, b = (hash(x, y, 90 + i) - 0.5) * 0.8, q2 = (0.3 + hash(x, y, 100 + i) * 0.6) * s;
        ctx.drawImage(glowSprite(cold ? '#dff6fc' : '#ffce8e'), (x + ox + a) * s - q2 * 1.3, (y + oy + b) * s - q2 * 0.8, q2 * 2.6, q2 * 1.6);
      }
      if (cold) { // feine Eisnadeln
        ctx.globalAlpha = 0.4;
        for (let i = 0; i < 4; i++) { const a = hash(x, y, 110 + i) * TAU, l = 0.12 + hash(x, y, 120 + i) * 0.2; line(x + ox, y + oy, x + ox + cos(a) * l, y + oy + sin(a) * l, '#dff6fc', 0.022); }
      }
      ctx.restore();
    }
  }

  // 2. Sonderkacheln
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const v = at(x, y);
    if (v === T.GRATE) {
      box(x + 0.05, y + 0.05, 0.9, 0.9, th.slot);
      ctx.globalAlpha = 0.55; ctx.drawImage(glowSprite(th.slotGlow), (x + 0.05) * s, (y + 0.05) * s, 0.9 * s, 0.9 * s); ctx.globalAlpha = 1;
      for (let i = 0; i < 5; i++) { box(x + 0.05, y + 0.09 + i * 0.18, 0.9, 0.09, th.pipe); box(x + 0.05, y + 0.09 + i * 0.18, 0.9, 0.025, th.pipeHi); }
      box(x + 0.46, y + 0.05, 0.08, 0.9, th.pipeLo);
      rrect(ctx, (x + 0.05) * s, (y + 0.05) * s, 0.9 * s, 0.9 * s, 0.06 * s); ctx.strokeStyle = th.seam; ctx.lineWidth = 0.06 * s; ctx.stroke();
    } else if (v === T.DOOR) {
      const vertical = solid(x, y - 1) && solid(x, y + 1);
      box(x, y, 1, 1, th.seam);
      // Schwelle mit Schrägstreifen
      ctx.save(); ctx.beginPath();
      if (vertical) ctx.rect(px(x + 0.2), px(y), px(0.6), s); else ctx.rect(px(x), px(y + 0.2), s, px(0.6));
      ctx.clip();
      for (let i = -2; i < 7; i++) line(x + i * 0.25, y + 1.05, x + i * 0.25 + 0.35, y - 0.05, i & 1 ? th.crateLo : rgba(th.mark, 0.5), 0.1);
      ctx.restore();
    } else if (v === T.SHAFT) {
      rrect(ctx, (x + 0.04) * s, (y + 0.04) * s, 0.92 * s, 0.92 * s, 0.2 * s); ctx.fillStyle = th.pipeLo; ctx.fill();
      ctx.strokeStyle = th.pipe; ctx.lineWidth = 0.06 * s; ctx.stroke();
      disc(ctx, (x + 0.5) * s, (y + 0.5) * s, 0.36 * s); ctx.fillStyle = th.void; ctx.fill();
      for (const [a, b] of [[0.15, 0.15], [0.85, 0.15], [0.15, 0.85], [0.85, 0.85]]) { disc(ctx, (x + a) * s, (y + b) * s, 0.045 * s); ctx.fillStyle = th.pipeHi; ctx.fill(); }
    } else if (v === T.WELL) {
      const pts = [...Array(6)].map((_, i) => [(x + 0.5 + cos(i * PI / 3) * 0.5) * s, (y + 0.5 + sin(i * PI / 3) * 0.46) * s]);
      poly(ctx, pts); ctx.fillStyle = th.pipeLo; ctx.fill(); ctx.strokeStyle = th.crateHi; ctx.lineWidth = 0.075 * s; ctx.stroke();
      disc(ctx, (x + 0.5) * s, (y + 0.5) * s, 0.32 * s, 0.3 * s); ctx.fillStyle = '#2a120a'; ctx.fill();
    } else if (v === T.SERVICE) {
      // runder Sockel, in den Boden eingelassen
      disc(ctx, (x + 0.5) * s, (y + 0.5) * s, 0.48 * s); ctx.fillStyle = th.void; ctx.fill();
      disc(ctx, (x + 0.5) * s, (y + 0.5) * s, 0.45 * s); ctx.fillStyle = th.crateLo; ctx.fill();
      disc(ctx, (x + 0.5) * s, (y + 0.5) * s, 0.415 * s); ctx.strokeStyle = th.void; ctx.lineWidth = 0.085 * s; ctx.stroke();
      disc(ctx, (x + 0.5) * s, (y + 0.5) * s, 0.32 * s); ctx.strokeStyle = th.crate; ctx.lineWidth = 0.04 * s; ctx.stroke();
      ctx.globalAlpha = 0.6; ctx.drawImage(glowSprite('#02080c'), (x + 0.08) * s, (y + 0.14) * s, 1.04 * s, 0.96 * s); ctx.globalAlpha = 1;
    } else if (v === T.CRATE || v === T.CONSOLE) {
      ctx.globalAlpha = 0.6; ctx.drawImage(glowSprite('#02080c'), (x - 0.25) * s, (y - 0.05) * s, 1.6 * s, 1.4 * s); ctx.globalAlpha = 1;
    }
  }

  // 3. Schlagschatten der Wände auf den Boden
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (solid(x, y)) continue;
    const sh = (dx, dy, len, a) => {
      const g = ctx.createLinearGradient((x + (dx > 0 ? 1 : 0)) * s, (y + (dy > 0 ? 1 : 0)) * s, (x + (dx > 0 ? 1 - len : dx < 0 ? len : 0)) * s, (y + (dy > 0 ? 1 - len : dy < 0 ? len : 0)) * s);
      g.addColorStop(0, `rgba(2,8,12,${a})`); g.addColorStop(1, 'rgba(2,8,12,0)');
      ctx.fillStyle = g; ctx.fillRect(px(x), px(y), px(x + 1) - px(x), px(y + 1) - px(y));
    };
    if (solid(x, y - 1)) sh(0, -1, 0.55, 0.55);
    if (solid(x - 1, y)) sh(-1, 0, 0.35, 0.42);
    if (solid(x + 1, y)) sh(1, 0, 0.18, 0.25);
  }

  // 4. Kisten und Pulte mit Deckfläche und Front
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const v = at(x, y);
    if (v === T.CRATE) {
      if (hash(x, y, 9) < 0.35) { // Fass
        rrect(ctx, (x + 0.14) * s, (y + 0.1) * s, 0.72 * s, 0.86 * s, 0.3 * s); ctx.fillStyle = th.crateLo; ctx.fill(); ctx.strokeStyle = th.void; ctx.lineWidth = 0.05 * s; ctx.stroke();
        disc(ctx, (x + 0.5) * s, (y + 0.4) * s, 0.35 * s, 0.31 * s); ctx.fillStyle = th.crate; ctx.fill(); ctx.strokeStyle = th.crateHi; ctx.lineWidth = 0.05 * s; ctx.stroke();
        disc(ctx, (x + 0.5) * s, (y + 0.4) * s, 0.2 * s, 0.17 * s); ctx.strokeStyle = th.crateLo; ctx.lineWidth = 0.04 * s; ctx.stroke();
        disc(ctx, (x + 0.6) * s, (y + 0.32) * s, 0.06 * s); ctx.fillStyle = th.lamp; ctx.fill();
      } else {
        rrect(ctx, (x + 0.06) * s, (y + 0.06) * s, 0.88 * s, 0.88 * s, 0.07 * s); ctx.fillStyle = th.crateLo; ctx.fill(); ctx.strokeStyle = th.void; ctx.lineWidth = 0.05 * s; ctx.stroke();
        rrect(ctx, (x + 0.06) * s, (y + 0.06) * s, 0.88 * s, 0.64 * s, 0.07 * s); ctx.fillStyle = th.crate; ctx.fill();
        rrect(ctx, (x + 0.15) * s, (y + 0.14) * s, 0.7 * s, 0.48 * s, 0.04 * s); ctx.fillStyle = mix(th.crate, th.crateLo, 0.35); ctx.fill();
        line(x + 0.19, y + 0.18, x + 0.81, y + 0.58, th.crate, 0.08); line(x + 0.81, y + 0.18, x + 0.19, y + 0.58, th.crate, 0.08);
        line(x + 0.1, y + 0.08, x + 0.9, y + 0.08, cold ? '#e4f8fc' : th.crateHi, 0.05);
        for (const a of [0.24, 0.5, 0.76]) line(x + a, y + 0.76, x + a, y + 0.88, th.void, 0.03);
      }
    } else if (v === T.CONSOLE) {
      rrect(ctx, (x + 0.06) * s, (y + 0.1) * s, 0.88 * s, 0.84 * s, 0.1 * s); ctx.fillStyle = th.crateLo; ctx.fill(); ctx.strokeStyle = th.void; ctx.lineWidth = 0.05 * s; ctx.stroke();
      rrect(ctx, (x + 0.06) * s, (y + 0.06) * s, 0.88 * s, 0.68 * s, 0.1 * s); ctx.fillStyle = th.crate; ctx.fill();
      rrect(ctx, (x + 0.14) * s, (y + 0.12) * s, 0.72 * s, 0.4 * s, 0.05 * s); ctx.fillStyle = '#04141a'; ctx.fill();
      for (let i = 0; i < 5; i++) box(x + 0.18 + i * 0.135, y + 0.59, 0.09, 0.07, i === 3 ? th.lamp : th.crateHi);
    }
  }

  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (at(x, y) !== T.SERVICE) continue;
    // freistehende Säule mit rundem Schirm und zwei Steckbuchsen
    line(x + 0.24, y + 0.46, x + 0.76, y + 0.46, th.void, 0.17); line(x + 0.24, y + 0.45, x + 0.76, y + 0.45, th.pipe, 0.1);
    for (const a of [0.24, 0.76]) { disc(ctx, (x + a) * s, (y + 0.45) * s, 0.075 * s); ctx.fillStyle = th.pipeHi; ctx.fill(); ctx.strokeStyle = th.void; ctx.lineWidth = 0.03 * s; ctx.stroke(); disc(ctx, (x + a) * s, (y + 0.45) * s, 0.03 * s); ctx.fillStyle = th.void; ctx.fill(); }
    rrect(ctx, (x + 0.36) * s, (y + 0.4) * s, 0.28 * s, 0.38 * s, 0.07 * s); ctx.fillStyle = th.crateLo; ctx.fill(); ctx.strokeStyle = th.void; ctx.lineWidth = 0.04 * s; ctx.stroke();
    for (const a of [0.65, 0.71]) line(x + 0.43, y + a, x + 0.57, y + a, th.pipe, 0.025);
    disc(ctx, (x + 0.5) * s, (y + 0.42) * s, 0.225 * s, 0.205 * s); ctx.fillStyle = th.crate; ctx.fill(); ctx.strokeStyle = th.void; ctx.lineWidth = 0.04 * s; ctx.stroke();
    disc(ctx, (x + 0.5) * s, (y + 0.4) * s, 0.2 * s, 0.18 * s); ctx.strokeStyle = th.crateHi; ctx.lineWidth = 0.035 * s; ctx.stroke();
    disc(ctx, (x + 0.5) * s, (y + 0.4) * s, 0.15 * s, 0.13 * s); ctx.fillStyle = '#04141a'; ctx.fill();
  }

  // 5. Wände: Deckfläche, Front nach unten, Frost- bzw. Kupferkante
  const FH = 0.44;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (at(x, y) !== T.WALL) continue;
    const dn = !solid(x, y + 1), up = !solid(x, y - 1), lf = !solid(x - 1, y), rt = !solid(x + 1, y);
    let edge = dn || up || lf || rt;
    if (!edge) for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) if (!solid(x + a, y + b)) edge = true;
    if (!edge) {
      box(x, y, 1, 1, th.deep);
      if (hash(x, y, 12) < 0.35) { const a = hash(x, y, 13); line(x + 0.1 + a * 0.3, y + 0.8, x + 0.5 + a * 0.4, y + 0.2, th.top, 0.04); }
      continue;
    }
    box(x, y, 1, 1, th.top);
    if ((x + y) & 1) box(x, y, 1, 1, rgba(th.topHi, 0.28));
    if (hash(x, y, 14) < 0.35) { rrect(ctx, (x + 0.22) * s, (y + (dn ? 0.12 : 0.26)) * s, 0.56 * s, (dn ? 0.26 : 0.48) * s, 0.06 * s); ctx.strokeStyle = th.topHi; ctx.lineWidth = 0.04 * s; ctx.stroke(); }
    if (dn) {
      const y0 = y + 1 - FH;
      box(x, y0, 1, FH, th.face); box(x, y0 + 0.04, 1, FH * 0.35, th.faceHi);
      if (!(x & 1)) box(x, y0, 0.03, FH, th.void);
      box(x, y + 0.95, 1, 0.05, th.void);
    }
    // Lichtkanten
    const rw = 0.055, fr = rgba(th.rim, 0.85);
    if (dn) {
      box(x, y + 1 - FH - 0.03, 1, rw, th.rim);
      if (cold) { // Eiszapfen
        ctx.fillStyle = rgba('#d6f4fb', 0.85); ctx.beginPath();
        for (let i = 0; i < 5; i++) {
          const a = x + (i + hash(x, y, 20 + i) * 0.7) / 5, l = 0.05 + hash(x, y, 40 + i) ** 2 * 0.26, b = y + 1 - FH;
          ctx.moveTo(a * s, b * s); ctx.lineTo((a + 0.1) * s, b * s); ctx.lineTo((a + 0.05) * s, (b + l) * s); ctx.closePath();
        }
        ctx.fill();
      } else { // Nieten
        for (let i = 0; i < 4; i++) { disc(ctx, (x + 0.125 + i * 0.25) * s, (y + 1 - FH + 0.09) * s, 0.025 * s); ctx.fillStyle = th.pipe; ctx.fill(); }
      }
    }
    if (up) box(x, y, 1, rw, rgba(th.rim, 0.5));
    if (lf) box(x, y, rw, dn ? 1 - FH : 1, fr);
    if (rt) box(x + 1 - rw, y, rw, dn ? 1 - FH : 1, fr);
    if (cold && (lf || rt || up)) { // unregelmäßiger Reif
      ctx.fillStyle = rgba('#d6f4fb', 0.4);
      for (let i = 0; i < 4; i++) {
        const q = hash(x, y, 60 + i), r = (0.05 + q * 0.09) * s, o = (i + 0.5) / 4 * (dn ? 1 - FH : 1);
        ctx.beginPath();
        if (lf) ctx.arc(px(x), (y + o) * s, r, -PI / 2, PI / 2);
        if (rt) { ctx.moveTo(px(x + 1), (y + o) * s); ctx.arc(px(x + 1), (y + o) * s, r, PI / 2, PI * 1.5); }
        if (up) { ctx.moveTo((x + (i + 0.5) / 4) * s, px(y)); ctx.arc((x + (i + 0.5) / 4) * s, px(y), r, 0, PI); }
        ctx.fill();
      }
    }
  }

  // 6. Rohre an den Fronten und Wandlampen mit Lichthof
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (at(x, y) !== T.WALL || solid(x, y + 1) || at(x, y + 1) === T.DOOR) continue;
    const pipe = (a) => at(a, y) === T.WALL && !solid(a, y + 1) && at(a, y + 1) !== T.DOOR && hash(a >> 2, y, 15) < 0.5;
    if (pipe(x)) {
      const yy = y + 0.86;
      line(x, yy, x + 1, yy, th.pipeLo, 0.17); line(x, yy, x + 1, yy, th.pipe, 0.11); line(x, yy - 0.025, x + 1, yy - 0.025, th.pipeHi, 0.03);
      if (!(x & 1)) { box(x + 0.44, yy - 0.1, 0.12, 0.2, th.pipeLo); box(x + 0.47, yy - 0.09, 0.05, 0.18, th.pipeHi); }
      for (const [d, e] of [[-1, 0.06], [1, 0.94]]) if (!pipe(x + d)) { disc(ctx, (x + e) * s, yy * s, 0.11 * s); ctx.fillStyle = th.pipe; ctx.fill(); ctx.strokeStyle = th.pipeLo; ctx.lineWidth = 0.04 * s; ctx.stroke(); }
    }
    if ((x + floor(hash(0, y, 16) * 4)) % 4 === 0) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const r = cold ? 1.7 : 2.4;
      ctx.beginPath(); ctx.rect((x - 3) * s, (y + 0.6) * s, 7 * s, 4 * s); ctx.clip();
      glow(ctx, th.pool, (x + 0.5) * s, (y + 1.05) * s, r * s, cold ? 0.32 : 0.42);
      ctx.restore();
      rrect(ctx, (x + 0.34) * s, (y + 0.64) * s, 0.32 * s, 0.11 * s, 0.05 * s); ctx.fillStyle = th.lamp; ctx.fill(); ctx.strokeStyle = th.pipeLo; ctx.lineWidth = 0.03 * s; ctx.stroke();
    }
  }
  return cv;
}

export function drawTileFx(ctx, level, view, t) {
  const s = view.tilePx, w = clamp(level.warmth ?? (level.cleared ? 1 : 0));
  const inView = (o) => o.x >= view.x0 - 1 && o.x <= view.x1 + 1 && o.y >= view.y0 - 1 && o.y <= view.y1 + 1;
  const col = (k) => mix(THEMES.cold[k], THEMES.warm[k], w);
  const lamp = col('lamp'), pool = w > 0.5 ? THEMES.warm.pool : THEMES.cold.pool, edge = col('void');
  ctx.save();
  ctx.lineCap = 'round';

  // Dampf aus Gittern
  const x0 = max(0, floor(view.x0)), y0 = max(0, floor(view.y0)), x1 = min(level.w - 1, floor(view.x1)), y1 = min(level.h - 1, floor(view.y1));
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    if (level.tiles[y * level.w + x] !== T.GRATE || hash(x, y, 70) > 0.55) continue;
    const u = (t * 0.35 + hash(x, y, 71)) % 1;
    glow(ctx, w > 0.5 ? '#ffd9a8' : '#cfeef6', (x + 0.5 + sin(u * 4) * 0.12) * s, (y + 0.6 - u * 0.7) * s, (0.3 + u * 0.5) * s, 0.4 * sin(u * PI));
  }

  for (const o of level.shafts || []) {
    if (!inView(o)) continue;
    const cx = (o.x + 0.5) * s, cy = (o.y + 0.5) * s;
    // rotierender Lichtkranz über dem Schacht, sinkende Ringe
    ctx.strokeStyle = lamp;
    for (let i = 0; i < 3; i++) {
      const u = (t * 0.45 + i / 3) % 1;
      ctx.globalAlpha = 0.85 * (1 - u); ctx.lineWidth = 0.045 * s * (1 - u * 0.6);
      disc(ctx, cx, cy, s * 0.33 * (1 - u * 0.8)); ctx.stroke();
    }
    ctx.globalAlpha = 1; ctx.lineWidth = 0.075 * s;
    for (let i = 0; i < 4; i++) { const a = t * 0.9 + i * PI / 2; ctx.beginPath(); ctx.arc(cx, cy, s * 0.4, a, a + 0.8); ctx.stroke(); }
    ctx.globalCompositeOperation = 'lighter'; glow(ctx, pool, cx, cy, s * 0.95, 0.35 + 0.1 * sin(t * 2.5)); ctx.globalCompositeOperation = 'source-over';
  }

  for (const o of level.services || []) {
    if (!inView(o)) continue;
    const cx = (o.x + 0.5) * s, cy = (o.y + 0.5) * s, sy = (o.y + 0.4) * s, q = clamp(o.active || 0);
    if (q > 0) {
      const p = 0.5 + 0.5 * sin(t * 5), lc = p > 0.5 ? '#ffcf7a' : MINT;
      // Restzeit als Ring im Sockel, läuft gegen den Uhrzeigersinn ab
      ctx.beginPath(); ctx.arc(cx, cy, 0.415 * s, -PI / 2, -PI / 2 + TAU * q);
      ctx.strokeStyle = '#2c9f78'; ctx.lineWidth = 0.1 * s; ctx.stroke();
      ctx.strokeStyle = '#d6ffeb'; ctx.lineWidth = 0.05 * s; ctx.stroke();
      disc(ctx, cx, sy, 0.15 * s, 0.13 * s); ctx.fillStyle = mix('#35c79a', '#ffb347', p); ctx.fill();
      disc(ctx, cx, sy, (0.05 + 0.05 * p) * s, (0.045 + 0.045 * p) * s); ctx.fillStyle = '#fffbe6'; ctx.fill();
      ctx.globalCompositeOperation = 'lighter';
      glow(ctx, MINT, cx, cy, s * 1.15, 0.5 - 0.2 * p); glow(ctx, lc, cx, sy, s * 0.6, 0.35 + 0.3 * abs(p - 0.5));
      ctx.globalCompositeOperation = 'source-over';
    }
    if (o.busy) {
      if (!(q > 0)) { // Schirm wacht auf
        const a = t * 6;
        ctx.beginPath(); ctx.arc(cx, sy, 0.09 * s, a, a + 4); ctx.strokeStyle = MINT; ctx.lineWidth = 0.035 * s; ctx.stroke();
      }
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const u = (t * (1.9 + i * 0.23) + i * 0.37) % 1, d = i & 1 ? 1 : -1, a = -0.5 - hash(i, floor(t * (1.9 + i * 0.23) + i * 0.37), 77) * 1.6;
        const X = cx + d * (0.26 + cos(a) * u * 0.3) * s, Y = (o.y + 0.45) * s + (sin(a) * u * 0.32 + u * u * 0.22) * s;
        ctx.moveTo(X, Y); ctx.lineTo(X - d * cos(a) * 0.07 * s * (1 - u), Y - sin(a) * 0.07 * s * (1 - u));
      }
      ctx.strokeStyle = '#fff2c4'; ctx.lineWidth = 0.035 * s; ctx.stroke();
      ctx.globalCompositeOperation = 'lighter';
      for (const d of [-1, 1]) glow(ctx, '#ffd98a', cx + d * 0.26 * s, (o.y + 0.45) * s, 0.24 * s, 0.35 + 0.65 * hash(floor(t * 16), d + 1, 78));
      ctx.globalCompositeOperation = 'source-over';
    }
  }

  for (const o of level.wells || []) {
    if (!inView(o)) continue;
    const cx = (o.x + 0.5) * s, cy = (o.y + 0.5) * s, q = clamp(o.charge ?? 1);
    disc(ctx, cx, cy, 0.31 * s, 0.29 * s); ctx.fillStyle = mix('#4a2517', '#ff8b2c', q); ctx.fill();
    disc(ctx, cx + sin(t * 1.7) * 0.03 * s, cy + cos(t * 1.3) * 0.03 * s, 0.2 * s, 0.18 * s); ctx.fillStyle = mix('#5e3020', '#ffd377', q); ctx.fill();
    ctx.fillStyle = rgba('#fff4d2', 0.25 + 0.65 * q);
    for (let i = 0; i < 4; i++) {
      const u = (t * (0.5 + i * 0.13) + i * 0.29) % 1, a = i * 2.4;
      disc(ctx, cx + cos(a) * 0.17 * s, cy + sin(a) * 0.14 * s, 0.05 * s * sin(u * PI)); ctx.fill();
    }
    ctx.globalCompositeOperation = 'lighter';
    glow(ctx, '#ff9334', cx, cy, s * (1.0 + 0.7 * q), (0.12 + 0.55 * q) * (0.92 + 0.08 * sin(t * 3)));
    ctx.globalCompositeOperation = 'source-over';
    for (let i = 0; i < 3; i++) { const u = (t * 0.4 + i / 3) % 1; glow(ctx, '#ffe6c8', cx + sin(u * 5 + i * 2) * 0.16 * s, cy - u * 0.95 * s, (0.2 + u * 0.35) * s, 0.4 * q * sin(u * PI)); }
  }

  for (const o of level.consoles || []) {
    if (!inView(o)) continue;
    const X = o.x * s, Y = o.y * s;
    ctx.beginPath();
    for (let i = 0; i <= 12; i++) {
      const a = i / 12, v = sin(a * 9 - t * 4) * 0.09 * (0.4 + 0.6 * abs(sin(a * 3 + t)));
      ctx.lineTo(X + (0.19 + a * 0.62) * s, Y + (0.32 + v) * s);
    }
    ctx.strokeStyle = lamp; ctx.lineWidth = 0.045 * s; ctx.stroke();
    ctx.globalCompositeOperation = 'lighter'; glow(ctx, pool, X + 0.5 * s, Y + 0.34 * s, 0.85 * s, 0.4 + 0.06 * sin(t * 5)); ctx.globalCompositeOperation = 'source-over';
  }

  const leaf = col('crate'), leafHi = col('crateHi'), leafLo = col('crateLo'), post = col('pipe'), rim = col('rim');
  for (const d of level.doors || []) {
    if (!inView(d)) continue;
    const X = d.x * s, Y = d.y * s, open = clamp(d.open || 0), len = 0.5 * (1 - open * 0.86) * s;
    if (d.vertical) {
      // zwei Blätter gleiten nach oben und unten in die Wand
      for (let i = 0; i < 2; i++) {
        const y = i ? Y + s - len : Y;
        ctx.fillStyle = edge; ctx.fillRect(X + 0.3 * s, y, 0.4 * s, len);
        ctx.fillStyle = leafLo; ctx.fillRect(X + 0.34 * s, y, 0.32 * s, len);
        ctx.fillStyle = leaf; ctx.fillRect(X + 0.34 * s, y, 0.24 * s, len);
        ctx.fillStyle = leafHi; ctx.fillRect(X + 0.34 * s, y, 0.05 * s, len);
        ctx.fillStyle = lamp; ctx.fillRect(X + 0.36 * s, i ? y : y + len - 0.07 * s, 0.28 * s, 0.07 * s);
      }
      ctx.fillStyle = post; ctx.fillRect(X + 0.22 * s, Y, 0.56 * s, 0.09 * s); ctx.fillRect(X + 0.22 * s, Y + 0.91 * s, 0.56 * s, 0.09 * s);
      ctx.fillStyle = rim; ctx.fillRect(X + 0.22 * s, Y + 0.91 * s, 0.56 * s, 0.03 * s);
    } else {
      for (let i = 0; i < 2; i++) {
        const x = i ? X + s - len : X;
        ctx.fillStyle = edge; ctx.fillRect(x, Y + 0.18 * s, len, 0.7 * s);
        ctx.fillStyle = leafLo; ctx.fillRect(x, Y + 0.42 * s, len, 0.42 * s);
        ctx.fillStyle = leaf; ctx.fillRect(x, Y + 0.22 * s, len, 0.24 * s);
        ctx.fillStyle = leafHi; ctx.fillRect(x, Y + 0.22 * s, len, 0.05 * s);
        ctx.fillStyle = lamp; ctx.fillRect(i ? x : x + len - 0.07 * s, Y + 0.24 * s, 0.07 * s, 0.58 * s);
      }
      ctx.fillStyle = post; ctx.fillRect(X, Y + 0.12 * s, 0.09 * s, 0.76 * s); ctx.fillRect(X + 0.91 * s, Y + 0.12 * s, 0.09 * s, 0.76 * s);
      ctx.fillStyle = rim; ctx.fillRect(X, Y + 0.12 * s, 0.09 * s, 0.04 * s); ctx.fillRect(X + 0.91 * s, Y + 0.12 * s, 0.09 * s, 0.04 * s);
    }
    if (open < 0.98) { ctx.globalCompositeOperation = 'lighter'; glow(ctx, pool, X + s / 2, Y + s / 2, 0.55 * s, 0.4 * (1 - open)); ctx.globalCompositeOperation = 'source-over'; }
  }
  ctx.restore();
}

// ---------------------------------------------------------------- Schüsse

export function drawShot(ctx, shot, tilePx, t) {
  const s = tilePx, warm = !!shot.warm;
  const c1 = warm ? '#ff8a2a' : '#4fc8ee', c2 = warm ? '#ffc766' : '#a5ecff', c3 = '#ffffff';
  const x = shot.x * s, y = shot.y * s;
  ctx.save();
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  if (shot.kind === 'arc') {
    const k = clamp((shot.life ?? 1) / (shot.maxLife || 1)), X = (shot.x2 ?? shot.x) * s, Y = (shot.y2 ?? shot.y) * s;
    const dx = X - x, dy = Y - y, L = Math.hypot(dx, dy) || 1, n = max(3, Math.round(L / s * 4)), seed = floor(t * 24);
    const nx = -dy / L, ny = dx / L;
    ctx.globalAlpha *= 0.3 + 0.7 * k;
    ctx.globalCompositeOperation = 'lighter';
    glow(ctx, c1, X, Y, s * 0.75, 0.9); glow(ctx, c1, x, y, s * 0.5, 0.7);
    for (let b = 0; b < 2; b++) {
      ctx.beginPath(); ctx.moveTo(x, y);
      for (let i = 1; i < n; i++) {
        const u = i / n, o = (hash(i, seed, b + floor(shot.x * 7)) - 0.5) * (b ? 0.7 : 0.42) * s;
        ctx.lineTo(x + dx * u + nx * o, y + dy * u + ny * o);
      }
      ctx.lineTo(X, Y);
      ctx.globalCompositeOperation = 'source-over';
      if (!b) { ctx.strokeStyle = rgba(c1, 0.4); ctx.lineWidth = 0.2 * s; ctx.stroke(); }
      ctx.strokeStyle = b ? rgba(c2, 0.7) : c2; ctx.lineWidth = (b ? 0.04 : 0.09) * s; ctx.stroke();
      if (!b) { ctx.strokeStyle = c3; ctx.lineWidth = 0.035 * s; ctx.stroke(); }
    }
    ctx.restore();
    return;
  }
  if (shot.kind === 'slam') {
    const u = 1 - clamp((shot.life ?? 1) / (shot.maxLife || 1)), e = 1 - (1 - u) * (1 - u), r = max(0.05, e * (shot.radius || 2)), a = 1 - u * u;
    ctx.translate(x, y); ctx.scale(s, s);
    ctx.globalAlpha *= a;
    ctx.globalCompositeOperation = 'lighter';
    glow(ctx, c1, 0, 0, r * 1.25, 0.6 * (1 - u));
    ctx.globalCompositeOperation = 'source-over';
    disc(ctx, 0, 0, max(0.02, r - 0.2)); ctx.strokeStyle = rgba(c1, 0.28); ctx.lineWidth = 0.4 * min(1, r); ctx.stroke();
    disc(ctx, 0, 0, r); ctx.strokeStyle = c2; ctx.lineWidth = 0.17 - 0.08 * u; ctx.stroke();
    ctx.strokeStyle = c3; ctx.lineWidth = 0.06; ctx.stroke();
    // aufgeworfene Splitter reiten auf der Welle
    ctx.beginPath();
    for (let i = 0; i < 14; i++) {
      const w = i / 14 * TAU + hash(i, 3, 5) * 0.3, q = r * (0.82 + hash(i, 4, 5) * 0.12), b = (0.05 + hash(i, 5, 5) * 0.06) * min(1, r * 2);
      ctx.moveTo(cos(w) * (q + b * 1.6), sin(w) * (q + b * 1.6)); ctx.lineTo(cos(w + 1.9) * b + cos(w) * q, sin(w + 1.9) * b + sin(w) * q); ctx.lineTo(cos(w - 1.9) * b + cos(w) * q, sin(w - 1.9) * b + sin(w) * q); ctx.closePath();
    }
    ctx.fillStyle = c3; ctx.fill();
    ctx.restore();
    return;
  }
  ctx.translate(x, y); ctx.rotate(Math.atan2(shot.vy || 0, shot.vx || 0)); ctx.scale(s, s);
  const streak = (len, wd, col) => {
    ctx.beginPath(); ctx.moveTo(wd, 0); ctx.quadraticCurveTo(wd * 0.6, wd, -wd, wd * 0.7); ctx.lineTo(-len, 0); ctx.lineTo(-wd, -wd * 0.7); ctx.quadraticCurveTo(wd * 0.6, -wd, wd, 0);
    ctx.fillStyle = col; ctx.fill();
  };
  ctx.globalCompositeOperation = 'lighter';
  if (shot.kind === 'lance') {
    glow(ctx, c1, 0, 0, 0.55, 1);
    ctx.globalCompositeOperation = 'source-over';
    streak(1.7, 0.13, rgba(c1, 0.45)); streak(1.25, 0.08, c2); streak(0.8, 0.045, c3);
  } else if (shot.kind === 'web') {
    glow(ctx, c1, 0, 0, 0.55, 0.7);
    ctx.globalCompositeOperation = 'source-over';
    ctx.beginPath(); for (const o of [-0.16, 0, 0.16]) { ctx.moveTo(-0.1, o); ctx.lineTo(-0.62, o * 0.35 + sin(t * 20 + o * 9) * 0.04); }
    ctx.strokeStyle = rgba(c2, 0.55); ctx.lineWidth = 0.03; ctx.stroke();
    // Netz: sechs Speichen, zwei durchhängende Ringe, Gewichte an den Enden
    ctx.rotate(t * 7);
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = i * PI / 3, b = a + PI / 3, m = a + PI / 6;
      ctx.moveTo(0, 0); ctx.lineTo(cos(a) * 0.29, sin(a) * 0.29);
      for (const r of [0.14, 0.26]) { ctx.moveTo(cos(a) * r, sin(a) * r); ctx.quadraticCurveTo(cos(m) * r * 0.62, sin(m) * r * 0.62, cos(b) * r, sin(b) * r); }
    }
    ctx.strokeStyle = rgba(c1, 0.8); ctx.lineWidth = 0.07; ctx.stroke(); ctx.strokeStyle = c3; ctx.lineWidth = 0.028; ctx.stroke();
    ctx.beginPath(); for (let i = 0; i < 6; i++) { const a = i * PI / 3, X = cos(a) * 0.29, Y = sin(a) * 0.29; ctx.moveTo(X + 0.045, Y); ctx.arc(X, Y, 0.045, 0, TAU); }
    ctx.fillStyle = c2; ctx.fill();
  } else if (shot.kind === 'ring') {
    glow(ctx, c1, 0, 0, 0.4, 0.8);
    ctx.globalCompositeOperation = 'source-over';
    poly(ctx, [[0.3, 0], [-0.12, 0.065], [-0.24, 0], [-0.12, -0.065]]); ink(ctx, c2, warm ? '#7a2c0c' : '#0e4a63', 0.022);
    poly(ctx, [[0.3, 0], [-0.12, 0.018], [-0.12, -0.03]]); ctx.fillStyle = c3; ctx.fill();
  } else if (shot.kind === 'burst') {
    glow(ctx, c1, 0, 0, 0.45, 0.9);
    ctx.globalCompositeOperation = 'source-over';
    streak(0.5, 0.1, rgba(c1, 0.6));
    ctx.rotate(t * 14);
    poly(ctx, [[0.15, 0], [0, 0.09], [-0.15, 0], [0, -0.09]]); ink(ctx, c3, c2, 0.03);
  } else {
    glow(ctx, c1, 0, 0, 0.58, 1);
    ctx.globalCompositeOperation = 'source-over';
    streak(0.7, 0.16, rgba(c1, 0.7)); streak(0.42, 0.115, c2); streak(0.2, 0.065, c3);
  }
  ctx.restore();
}

// ---------------------------------------------------------------- Stromplatten, Funde, Schutz

// Fertiges Bild (Einheit 1 = size) zwischenspeichern; Auflösung folgt der Anzeige
function stamp(ctx, name, x, y, size, ext, fn) {
  const m = ctx.getTransform ? ctx.getTransform() : null, need = size * (m ? Math.hypot(m.a, m.b) : 1);
  let res = BUCKETS[BUCKETS.length - 1];
  for (const b of BUCKETS) if (b >= need * 0.95) { res = b; break; }
  const key = '#' + name + res;
  let s = sprites.get(key);
  if (!s) {
    s = makeCanvas(res * ext, res * ext);
    const k = s.getContext('2d');
    k.translate(s.width / 2, s.height / 2); k.scale(res, res); k.lineJoin = k.lineCap = 'round';
    fn(k);
    sprites.set(key, s);
  }
  ctx.drawImage(s, x - size * ext / 2, y - size * ext / 2, size * ext, size * ext);
}
const BOLT = [[0.05, -0.19], [-0.12, 0.03], [-0.02, 0.03], [-0.06, 0.19], [0.12, -0.04], [0.02, -0.04]];
const PEGS = [[-0.33, -0.33], [0.33, -0.33], [0.33, 0.33], [-0.33, 0.33]];

function paintPlate(k, dead) {
  rrect(k, -0.46, -0.46, 0.92, 0.92, 0.09); ink(k, dead ? '#2b3336' : '#101b22', '#05090c', 0.025);
  // Warnrand aus Schrägstreifen
  k.save(); rrect(k, -0.45, -0.45, 0.9, 0.9, 0.08); k.clip();
  k.strokeStyle = dead ? '#454e51' : '#d9c069'; k.lineWidth = 0.075;
  for (let i = -7; i < 8; i++) { k.beginPath(); k.moveTo(i * 0.17 - 0.5, 0.5); k.lineTo(i * 0.17 + 0.5, -0.5); k.stroke(); }
  k.restore();
  rrect(k, -0.37, -0.37, 0.74, 0.74, 0.06); ink(k, dead ? '#333c3f' : '#1a2b34', '#05090c', 0.02);
  for (const r of [0.27, 0.19]) { disc(k, 0, 0, r); k.strokeStyle = '#05090c'; k.lineWidth = 0.065; k.stroke(); k.strokeStyle = dead ? '#4a4f4f' : '#8a5a3a'; k.lineWidth = 0.035; k.stroke(); }
  for (const [x, y] of PEGS) { disc(k, x, y, 0.055); ink(k, dead ? '#4d585b' : '#93aab2', '#05090c', 0.02); }
  if (dead) { // durchtrennt: Riss statt Blitz
    poly(k, [[-0.36, 0.1], [-0.12, 0.02], [-0.04, 0.12], [0.1, -0.08], [0.18, 0], [0.36, -0.16]], false); k.strokeStyle = '#0a0f11'; k.lineWidth = 0.05; k.stroke();
  } else { disc(k, 0, 0, 0.165); k.fillStyle = '#101b22'; k.fill(); poly(k, BOLT.map(([x, y]) => [x * 0.75, y * 0.75])); k.fillStyle = '#8fa5ad'; k.fill(); }
}

export function drawHazard(ctx, hazard, tilePx, t) {
  const s = tilePx, st = hazard.state, q = clamp(hazard.k || 0), seed = floor(t * 22);
  ctx.save();
  ctx.translate((hazard.x + 0.5) * s, (hazard.y + 0.5) * s);
  ctx.lineCap = ctx.lineJoin = 'round';
  stamp(ctx, st === 'off' ? 'plateD' : 'plate', 0, 0, s, 1.04, (k) => paintPlate(k, st === 'off'));
  if (st === 'off') { ctx.restore(); return; }
  ctx.scale(s, s);
  const base = ctx.globalAlpha;
  if (st === 'warn') {
    // füllt sich von außen nach innen, blinkt immer schneller
    const on = sin(q * q * 34 + q * 8) > -0.2 ? 1 : 0.45, a = (0.35 + 0.65 * q) * on, e = 0.44 - 0.02 * q;
    ctx.globalAlpha = base * a;
    ctx.fillStyle = rgba('#bdf1ff', 0.12 + 0.36 * q); ctx.fillRect(-0.45, -0.45, 0.9, 0.9);
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 0.035 + 0.045 * q; ctx.strokeRect(-e, -e, e * 2, e * 2);
    ctx.beginPath();
    for (let i = 0; i < 4; i++) { const w = i * PI / 2 - PI / 2; ctx.moveTo(cos(w) * 0.27, sin(w) * 0.27); ctx.arc(0, 0, 0.27, w, w + PI / 2 * q); }
    ctx.strokeStyle = '#dff8ff'; ctx.lineWidth = 0.06; ctx.stroke();
    ctx.globalAlpha = base;
    const z = 1.15 + 0.5 * q;
    poly(ctx, BOLT.map(([x, y]) => [x * z, y * z])); ink(ctx, on === 1 ? '#fff6c8' : '#8fa5ad', '#05090c', 0.03);
    ctx.globalCompositeOperation = 'lighter';
    glow(ctx, '#8fe6ff', 0, 0, 0.75 + 0.15 * q, a * 0.8);
    for (const [x, y] of PEGS) glow(ctx, '#e6fbff', x, y, 0.16 + 0.14 * q, a);
  } else if (st === 'zap') {
    const fade = q > 0.75 ? (1 - q) * 4 : 1, fl = 0.8 + 0.2 * hash(seed, 1, 5);
    ctx.globalAlpha = base * (0.35 + 0.65 * fade);
    ctx.fillStyle = rgba('#3aa4d8', 0.6 * fl); ctx.fillRect(-0.48, -0.48, 0.96, 0.96);
    ctx.globalCompositeOperation = 'lighter';
    glow(ctx, '#6fd8ff', 0, 0, 1.15, 0.7 * fl);
    ctx.globalCompositeOperation = 'source-over';
    // gezackte Entladungen zwischen den Polen und über die Mitte
    ctx.beginPath();
    const bolt = (x1, y1, x2, y2, n, amp, id) => {
      const L = Math.hypot(x2 - x1, y2 - y1), nx = -(y2 - y1) / L, ny = (x2 - x1) / L;
      ctx.moveTo(x1, y1);
      for (let i = 1; i < n; i++) { const u = i / n, o = (hash(i, seed, id) - 0.5) * amp; ctx.lineTo(x1 + (x2 - x1) * u + nx * o, y1 + (y2 - y1) * u + ny * o); }
      ctx.lineTo(x2, y2);
    };
    for (let i = 0; i < 4; i++) {
      const A = PEGS[i], B = PEGS[(i + 1) % 4], id = i + hazard.x * 7 + hazard.y * 13;
      bolt(A[0] * 1.2, A[1] * 1.2, B[0] * 1.2, B[1] * 1.2, 5, 0.24, id);
      if (i < 2) { const C = PEGS[i + 2]; bolt(A[0] * 1.25, A[1] * 1.25, C[0] * 1.25, C[1] * 1.25, 7, 0.46, id + 4); }
    }
    ctx.strokeStyle = '#0b3a58'; ctx.lineWidth = 0.13; ctx.stroke();
    ctx.strokeStyle = '#74dcff'; ctx.lineWidth = 0.08; ctx.stroke();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 0.04; ctx.stroke();
    ctx.globalCompositeOperation = 'lighter';
    for (const [x, y] of PEGS) glow(ctx, '#ffffff', x, y, 0.24, 0.9 * fl);
  } else {
    // Ruhe: Spulen glimmen kaum merklich
    ctx.globalCompositeOperation = 'lighter';
    glow(ctx, '#5fb6d0', 0, 0, 0.42, 0.2 + 0.08 * sin(t * 2 + hazard.x + hazard.y));
  }
  ctx.restore();
}

const ITEM_GLOW = { zelle: '#ff9a34', impuls: '#b98cff', schild: '#9fe8ff', koeder: '#ff5f3a', kristall: '#ffc95e', ladung: '#ff8ad0' };
const ITEM_ART = {
  ladung(k) { // Sechskantkapsel mit Doppelpfeil nach oben
    poly(k, [0, 1, 2, 3, 4, 5].map((i) => [sin(i * PI / 3) * 0.44, -cos(i * PI / 3) * 0.44])); ink(k, '#7a2358', '#0b151b', 0.045);
    poly(k, [0, 1, 2, 3, 4, 5].map((i) => [sin(i * PI / 3) * 0.33, -cos(i * PI / 3) * 0.33])); k.fillStyle = '#c9438f'; k.fill();
    for (const y of [-0.2, 0.02]) { poly(k, [[0, y], [0.2, y + 0.19], [0.1, y + 0.19], [0, y + 0.1], [-0.1, y + 0.19], [-0.2, y + 0.19]]); k.fillStyle = '#fff0f8'; k.fill(); }
  },
  zelle(k) { // Glaszylinder voller Glut
    k.rotate(0.42);
    rrect(k, -0.09, -0.45, 0.18, 0.14, 0.04); ink(k, '#c3d3d8', '#0b151b', 0.03);
    rrect(k, -0.21, -0.35, 0.42, 0.74, 0.1); ink(k, '#5d2513', '#0b151b', 0.035);
    const g = k.createLinearGradient(0, 0.26, 0, -0.24); g.addColorStop(0, '#ff6a1e'); g.addColorStop(0.55, '#ffb347'); g.addColorStop(1, '#fff0bd');
    rrect(k, -0.15, -0.23, 0.3, 0.5, 0.06); k.fillStyle = g; k.fill();
    blob(k, [[0, -0.18], [0.09, 0], [0.07, 0.15], [0, 0.2], [-0.07, 0.15], [-0.09, 0]]); k.fillStyle = '#fffbe6'; k.fill();
    for (const y of [-0.35, 0.27]) { rrect(k, -0.24, y, 0.48, 0.12, 0.04); ink(k, '#a9bcc3', '#0b151b', 0.025); }
    k.strokeStyle = 'rgba(255,255,255,.8)'; k.lineWidth = 0.03; k.beginPath(); k.moveTo(-0.11, -0.16); k.lineTo(-0.11, 0.14); k.stroke();
  },
  impuls(k) { // Sender mit abgestrahlten Bögen
    for (const [w, col] of [[0.12, '#0b151b'], [0.06, '#c7a4ff']]) for (const r of [0.29, 0.42]) for (const a of [-PI / 4, PI / 4 * 3, PI / 4, -PI / 4 * 3]) {
      k.beginPath(); k.arc(0, 0, r, a - 0.46, a + 0.46); k.strokeStyle = col; k.lineWidth = w; k.stroke();
    }
    disc(k, 0, 0, 0.18); ink(k, '#5b3a9c', '#0b151b', 0.035);
    disc(k, 0, 0, 0.1); k.fillStyle = '#efe2ff'; k.fill();
  },
  schild(k) { // Schuppe aus Eis
    const p = [[0, -0.45], [0.37, -0.3], [0.34, 0.1], [0, 0.46], [-0.34, 0.1], [-0.37, -0.3]];
    poly(k, p); ink(k, '#5fc0dc', '#0b151b', 0.04);
    poly(k, [p[0], p[1], [0, -0.06]]); k.fillStyle = '#c9f5ff'; k.fill();
    poly(k, [p[0], p[5], [0, -0.06]]); k.fillStyle = '#f2fdff'; k.fill();
    poly(k, [p[5], p[4], [0, -0.06]]); k.fillStyle = '#a4e6f6'; k.fill();
    poly(k, [p[2], p[3], [0, -0.06]]); k.fillStyle = '#2f8fb0'; k.fill();
    poly(k, p.map(([x, y]) => [x * 0.99, y * 0.99])); k.strokeStyle = '#e8fbff'; k.lineWidth = 0.035; k.stroke();
  },
  koeder(k) { // Fackelstab mit Flamme
    k.rotate(0.6);
    rrect(k, -0.085, -0.06, 0.17, 0.52, 0.05); ink(k, '#c8402a', '#0b151b', 0.035);
    k.fillStyle = '#f4e4c8'; k.fillRect(-0.085, 0.08, 0.17, 0.07); k.fillRect(-0.085, 0.26, 0.17, 0.07);
    blob(k, [[0, -0.52], [0.13, -0.3], [0.19, -0.1], [0.07, 0.02], [-0.07, 0.02], [-0.19, -0.1], [-0.08, -0.26]]); ink(k, '#ff6a2a', '#0b151b', 0.035);
    blob(k, [[0.02, -0.36], [0.09, -0.16], [0.05, -0.03], [-0.05, -0.03], [-0.09, -0.15]]); k.fillStyle = '#ffe49a'; k.fill();
  },
  kristall(k) { // Doppelstein: eine Hälfte Glut, eine Hälfte Eis
    poly(k, [[-0.04, -0.47], [0.25, -0.18], [0.21, 0.22], [-0.04, 0.47], [-0.3, 0.2], [-0.27, -0.2]]); ink(k, '#ff9a34', '#0b151b', 0.04);
    poly(k, [[-0.04, -0.47], [-0.27, -0.2], [-0.05, -0.1]]); k.fillStyle = '#e8fbff'; k.fill();
    poly(k, [[-0.27, -0.2], [-0.3, 0.2], [-0.05, -0.1]]); k.fillStyle = '#8bdcf2'; k.fill();
    poly(k, [[-0.3, 0.2], [-0.04, 0.47], [-0.05, -0.1]]); k.fillStyle = '#3f9dbb'; k.fill();
    poly(k, [[-0.04, -0.47], [0.25, -0.18], [-0.05, -0.1]]); k.fillStyle = '#fff0bd'; k.fill();
    poly(k, [[0.21, 0.22], [-0.04, 0.47], [-0.05, -0.1]]); k.fillStyle = '#d8541c'; k.fill();
    poly(k, [[0.36, -0.44], [0.39, -0.36], [0.47, -0.33], [0.39, -0.3], [0.36, -0.22], [0.33, -0.3], [0.25, -0.33], [0.33, -0.36]]); k.fillStyle = '#ffffff'; k.fill();
  },
};

export function drawItem(ctx, id, x, y, size, t = 0) {
  if (!ITEM_ART[id] || !(size > 0)) return;
  const b = sin(t * 2.6);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  glow(ctx, ITEM_GLOW[id], x, y, size * 0.85, 0.42 + 0.1 * b);
  ctx.globalCompositeOperation = 'source-over';
  stamp(ctx, 'item' + id, x, y + b * size * 0.025, size, 1.2, ITEM_ART[id]);
  ctx.restore();
}

export function drawShield(ctx, x, y, size, k, t) {
  const q = clamp(k);
  if (q <= 0 || !(size > 0)) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.globalAlpha *= 0.55 + 0.45 * q;
  stamp(ctx, 'bubble', 0, 0, size, 1.45, (c) => {
    const g = c.createRadialGradient(-0.12, -0.16, 0.1, 0, 0, 0.64);
    g.addColorStop(0, 'rgba(200,244,255,.03)'); g.addColorStop(0.65, 'rgba(150,226,248,.16)'); g.addColorStop(1, 'rgba(190,242,255,.5)');
    disc(c, 0, 0, 0.64); c.fillStyle = g; c.fill();
    c.beginPath(); c.arc(0, 0, 0.53, -2.7, -1.75); c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = 0.05; c.stroke();
    c.beginPath(); c.arc(0, 0, 0.53, -1.55, -1.4); c.stroke();
  });
  ctx.scale(size, size); ctx.lineCap = ctx.lineJoin = 'round';
  // acht Eisplatten am Rand; sie brechen der Reihe nach weg
  ctx.rotate(t * 0.25);
  const n = q * 8;
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const a = i / 8 * TAU, d = 0.31 * min(1, n - i), r1 = 0.6, r2 = 0.69;
    ctx.moveTo(cos(a - d) * r1, sin(a - d) * r1); ctx.lineTo(cos(a - d * 0.8) * r2, sin(a - d * 0.8) * r2); ctx.lineTo(cos(a + d * 0.8) * r2, sin(a + d * 0.8) * r2); ctx.lineTo(cos(a + d) * r1, sin(a + d) * r1); ctx.closePath();
  }
  ctx.strokeStyle = '#1b5a72'; ctx.lineWidth = 0.04; ctx.stroke(); ctx.fillStyle = '#d9f8ff'; ctx.fill();
  if (q < 0.6) { // Risse
    ctx.beginPath();
    for (let i = 0; i < (q < 0.3 ? 5 : 3); i++) { const a = i * 2.4 + 0.4; ctx.moveTo(cos(a) * 0.62, sin(a) * 0.62); ctx.lineTo(cos(a + 0.14) * 0.5, sin(a + 0.14) * 0.5); ctx.lineTo(cos(a - 0.06) * 0.42, sin(a - 0.06) * 0.42); ctx.lineTo(cos(a + 0.16) * 0.3, sin(a + 0.16) * 0.3); }
    ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = 0.025; ctx.stroke();
  }
  ctx.restore();
}

export function drawDecoy(ctx, x, y, size, t) {
  if (!(size > 0)) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.globalCompositeOperation = 'lighter';
  glow(ctx, '#ff6a2a', 0, 0, size * (1.5 + 0.08 * sin(t * 17)), 0.75);
  ctx.globalCompositeOperation = 'source-over';
  stamp(ctx, 'decoy', 0, 0, size, 1.2, (k) => {
    disc(k, 0, 0.2, 0.44, 0.24); k.fillStyle = 'rgba(16,8,6,.7)'; k.fill();
    k.save(); k.translate(0, 0.2); k.rotate(-0.35);
    rrect(k, -0.42, -0.075, 0.48, 0.15, 0.05); ink(k, '#c8402a', '#0b151b', 0.03);
    k.fillStyle = '#f4e4c8'; k.fillRect(-0.32, -0.075, 0.06, 0.15); k.fillRect(-0.16, -0.075, 0.06, 0.15); k.restore();
  });
  ctx.scale(size, size); ctx.translate(0.05, 0.14);
  for (const [w, h, col, sp] of [[0.24, 0.62, '#ff6424', 9], [0.16, 0.44, '#ffb03c', 12], [0.085, 0.27, '#fff4c4', 15]]) {
    const a = sin(t * sp) * 0.07, H = h * (0.92 + 0.08 * sin(t * sp * 1.7));
    ctx.beginPath(); ctx.moveTo(-w, -0.02); ctx.quadraticCurveTo(-w * 0.9, -H * 0.5, a, -H); ctx.quadraticCurveTo(w * 1.1, -H * 0.45, w, -0.02); ctx.quadraticCurveTo(0, w * 0.9, -w, -0.02);
    ctx.fillStyle = col; ctx.fill();
  }
  ctx.fillStyle = '#ffd98a'; ctx.beginPath();
  for (let i = 0; i < 6; i++) { const u = (t * (0.9 + i * 0.13) + i * 0.31) % 1, w = i * 1.9, r = 0.035 * (1 - u), X = cos(w) * u * 0.55, Y = -0.15 - u * 0.65 + sin(w) * 0.12; ctx.moveTo(X + r, Y); ctx.arc(X, Y, r, 0, TAU); }
  ctx.fill();
  ctx.restore();
}

// ---------------------------------------------------------------- Titel

let titleCache = null;

function titleLayout(w, h) {
  const wide = w > h * 1.1, u = min(w, h) / 100;
  return { wide, u, surf: h * (wide ? 0.2 : 0.17), hall: h * (wide ? 0.72 : 0.77), floorY: h * 0.93, shaftX: w * (wide ? 0.86 : 0.88), W: wide ? w * 0.09 : w * 0.17 };
}
const surfaceY = (x, w, L, h) => L.surf + (sin(x / w * 5 + 0.6) * 0.018 + sin(x / w * 13) * 0.007) * h;

function paintTitle(w, h, dpr) {
  const cv = makeCanvas(w * dpr, h * dpr), ctx = cv.getContext('2d', { alpha: false });
  ctx.scale(dpr, dpr);
  const L = titleLayout(w, h), { u, surf, hall, floorY } = L;
  ctx.lineCap = ctx.lineJoin = 'round';
  // Nachthimmel
  let g = ctx.createLinearGradient(0, 0, 0, surf * 1.3);
  g.addColorStop(0, '#040a14'); g.addColorStop(0.6, '#0b2434'); g.addColorStop(1, '#1f5a68');
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 90; i++) {
    ctx.fillStyle = rgba('#e4f7ff', 0.25 + hash(i, 1, 1) * 0.7);
    disc(ctx, hash(i, 2, 1) * w, hash(i, 3, 1) * surf * 0.9, (0.12 + hash(i, 4, 1) ** 3 * 0.3) * u); ctx.fill();
  }
  // Bergketten
  for (let r = 0; r < 2; r++) {
    ctx.beginPath(); ctx.moveTo(0, h);
    const n = L.wide ? 15 : 8;
    for (let i = 0; i <= n; i++) ctx.lineTo((i + (i % n ? hash(i, r, 6) - 0.5 : 0) * 0.7) / n * w, surf * ((r ? 0.92 : 0.72) - ((i + r) % 2 ? 0.12 + hash(i, r, 5) * 0.3 : hash(i, r, 5) * 0.1)));
    ctx.lineTo(w, h); ctx.fillStyle = r ? '#0b2632' : '#143d4a'; ctx.fill();
  }
  // Gletscherkörper
  const surfPath = () => { ctx.beginPath(); ctx.moveTo(0, surfaceY(0, w, L, h)); for (let i = 1; i <= 40; i++) ctx.lineTo(i / 40 * w, surfaceY(i / 40 * w, w, L, h)); };
  surfPath(); ctx.lineTo(w, h); ctx.lineTo(0, h); ctx.closePath();
  g = ctx.createLinearGradient(0, surf, 0, h);
  g.addColorStop(0, '#4fa3b5'); g.addColorStop(0.05, '#21647a'); g.addColorStop(0.2, '#113c4d'); g.addColorStop(0.5, '#0b2936'); g.addColorStop(0.78, '#0a1f29'); g.addColorStop(1, '#1b1410');
  ctx.fillStyle = g; ctx.fill();
  ctx.save(); ctx.clip();
  // Eisschichten, zur Mitte hin zurückhaltend
  for (let i = 0; i < 9; i++) {
    const y = surf + (hall - surf) * (0.08 + (i / 9) ** 1.2);
    ctx.beginPath();
    for (let j = 0; j <= 24; j++) ctx.lineTo(j / 24 * w, y + sin(j * 0.42 + i * 1.3) * 1.5 * u + sin(j * 0.17 + i) * 2 * u);
    ctx.strokeStyle = rgba('#8fd8ea', i < 2 ? 0.2 : 0.075); ctx.lineWidth = (0.3 + hash(i, 1, 9) * 0.6) * u; ctx.stroke();
  }
  // Facetten im Eis, nur an den Rändern
  for (let i = 0; i < 34; i++) {
    const side = i & 1, d = hash(i, 5, 9) ** 1.6 * 0.24, x = (side ? 1 - d : d) * w, y = surf + hash(i, 6, 9) * (hall - surf), r = (3 + hash(i, 7, 9) * 9) * u;
    poly(ctx, [[x, y - r], [x + r * (0.3 + hash(i, 8, 9) * 0.5), y + r * 0.2], [x - r * 0.2, y + r], [x - r * 0.5, y - r * 0.1]]);
    ctx.fillStyle = rgba(hash(i, 9, 9) < 0.5 ? '#8fd8ea' : '#04121a', 0.07 + hash(i, 10, 9) * 0.06); ctx.fill();
  }
  ctx.restore();
  surfPath(); ctx.strokeStyle = '#e2f8fc'; ctx.lineWidth = 0.9 * u; ctx.stroke();

  // Kopfbau über dem Eis
  const sx = L.shaftX, sw = 7 * u, sy = surfaceY(sx, w, L, h);
  ctx.fillStyle = '#07151d';
  poly(ctx, [[sx - 9 * u, sy + 2 * u], [sx - 7 * u, sy - 7 * u], [sx + 3 * u, sy - 9 * u], [sx + 8 * u, sy - 5 * u], [sx + 9 * u, sy + 2 * u]]); ctx.fill();
  ctx.fillRect(sx - 5 * u, sy - 15 * u, 3 * u, 12 * u); ctx.fillRect(sx + 0.5 * u, sy - 12 * u, 2.4 * u, 9 * u);
  ctx.strokeStyle = '#d8f3fa'; ctx.lineWidth = 0.6 * u; poly(ctx, [[sx - 7 * u, sy - 7 * u], [sx + 3 * u, sy - 9 * u], [sx + 8 * u, sy - 5 * u]], false); ctx.stroke();
  for (let i = 0; i < 4; i++) { ctx.fillStyle = i === 2 ? '#ffb84f' : '#7fd3e8'; ctx.fillRect(sx + (-5 + i * 3) * u, sy - 3.6 * u, 1.5 * u, 1.7 * u); }
  // Förderschacht nach unten
  ctx.fillStyle = '#06131a'; ctx.fillRect(sx - sw / 2, sy + 2 * u, sw, hall + u - sy);
  ctx.strokeStyle = '#2f6b7c'; ctx.lineWidth = 0.45 * u;
  for (let y = sy + 4 * u; y < hall; y += 6 * u) { ctx.beginPath(); ctx.moveTo(sx - sw / 2, y); ctx.lineTo(sx + sw / 2, y + 5 * u); ctx.moveTo(sx + sw / 2, y); ctx.lineTo(sx - sw / 2, y + 5 * u); ctx.stroke(); }
  ctx.strokeStyle = '#6fb6c8'; ctx.lineWidth = 0.6 * u;
  for (const d of [-1, 1]) { ctx.beginPath(); ctx.moveTo(sx + d * sw / 2, sy + 2 * u); ctx.lineTo(sx + d * sw / 2, hall + 2 * u); ctx.stroke(); }

  // Maschinenhalle, unten aufgeschnitten
  const hx0 = -5 * u, hx1 = w + 5 * u;
  ctx.beginPath(); ctx.moveTo(hx0, floorY); ctx.lineTo(hx0, hall + 5 * u);
  const arch = L.wide ? 7 : 4;
  for (let i = 0; i < arch; i++) { const a = i / arch * w, b = (i + 1) / arch * w; ctx.quadraticCurveTo((a + b) / 2, hall - 3 * u, b, hall + 4 * u); }
  ctx.lineTo(hx1, floorY); ctx.closePath();
  g = ctx.createLinearGradient(0, hall, 0, floorY); g.addColorStop(0, '#071820'); g.addColorStop(0.65, '#0e2b36'); g.addColorStop(1, '#3b2417');
  ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = '#8fd3e3'; ctx.lineWidth = 0.7 * u; ctx.stroke();
  for (let i = 1; i < arch; i++) { // Stützen
    const x = i / arch * w; ctx.fillStyle = '#0a1c25'; ctx.fillRect(x - 1.3 * u, hall + 3 * u, 2.6 * u, floorY - hall - 3 * u); ctx.fillStyle = '#3d7a8a'; ctx.fillRect(x - 1.3 * u, hall + 3 * u, 0.5 * u, floorY - hall - 3 * u);
    poly(ctx, [[x - 4 * u, hall + 2.6 * u], [x + 4 * u, hall + 2.6 * u], [x + 1.3 * u, hall + 6 * u], [x - 1.3 * u, hall + 6 * u]]); ctx.fillStyle = '#3d7a8a'; ctx.fill();
  }
  // Rohrleitungen unter der Decke
  for (let i = 0; i < 2; i++) {
    const y = hall + (6.5 + i * 2.6) * u;
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.strokeStyle = '#04100f'; ctx.lineWidth = 2 * u; ctx.stroke();
    ctx.strokeStyle = i ? '#8a4b2a' : '#3c7484'; ctx.lineWidth = 1.3 * u; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, y - 0.3 * u); ctx.lineTo(w, y - 0.3 * u); ctx.strokeStyle = i ? '#d98a52' : '#84c3d2'; ctx.lineWidth = 0.3 * u; ctx.stroke();
  }
  // Hallenboden und Tiefenwärme
  ctx.fillStyle = '#0a0f12'; ctx.fillRect(0, floorY, w, h - floorY);
  ctx.fillStyle = '#6c8f98'; ctx.fillRect(0, floorY, w, 0.5 * u);
  g = ctx.createLinearGradient(0, floorY, 0, h); g.addColorStop(0, 'rgba(255,110,30,0)'); g.addColorStop(1, 'rgba(255,120,36,.75)');
  ctx.fillStyle = g; ctx.fillRect(0, floorY, w, h - floorY);
  // ruhige, dunkle Mitte für die Schrift
  const cy = h * 0.45, r = max(w, h) * 0.5;
  ctx.save(); ctx.translate(w / 2, cy); ctx.scale(L.wide ? 0.9 : 0.75, L.wide ? 0.42 : 0.6);
  g = ctx.createRadialGradient(0, 0, 0, 0, 0, r); g.addColorStop(0, 'rgba(4,14,20,.62)'); g.addColorStop(0.6, 'rgba(4,14,20,.4)'); g.addColorStop(1, 'rgba(4,14,20,0)');
  ctx.fillStyle = g; ctx.fillRect(-r, -r, r * 2, r * 2); ctx.restore();
  return cv;
}

export function drawTitleScene(ctx, w, h, t) {
  const m = ctx.getTransform ? ctx.getTransform() : { a: 1 }, dpr = min(2, m.a || 1);
  if (!titleCache || titleCache.w !== w || titleCache.h !== h || titleCache.dpr !== dpr) titleCache = { w, h, dpr, cv: paintTitle(w, h, dpr) };
  const L = titleLayout(w, h), { u, surf, hall, floorY } = L;
  ctx.save();
  ctx.drawImage(titleCache.cv, 0, 0, w, h);
  ctx.lineCap = ctx.lineJoin = 'round';

  // Nordlicht
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 7; i++) {
    const x = w * (0.08 + i * 0.13) + sin(t * 0.25 + i) * 5 * u, a = 0.13 + 0.07 * sin(t * 0.6 + i * 1.7);
    ctx.globalAlpha = a; ctx.drawImage(glowSprite('#4fe0c4'), x - 13 * u, -surf * 0.15 + sin(i * 1.4 + t * 0.2) * 2 * u, 26 * u, surf * 1.05);
  }
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';

  // Turbinen in der Halle
  const n = L.wide ? 7 : 4, R = min((floorY - hall) * 0.27, w / n * 0.3), ty = floorY - R * 1.25;
  for (let i = 0; i < n; i++) {
    const x = (i + 0.5) / n * w, lit = i === (L.wide ? 1 : 0), sp = t * (lit ? 1.6 : 0.14) + i;
    if (lit) { ctx.globalCompositeOperation = 'lighter'; glow(ctx, '#ff9a34', x, ty, R * 3.4, 0.55); ctx.globalCompositeOperation = 'source-over'; }
    poly(ctx, [[x - R * 1.15, floorY], [x - R * 0.8, ty], [x + R * 0.8, ty], [x + R * 1.15, floorY]]); ctx.fillStyle = '#0a1a22'; ctx.fill();
    disc(ctx, x, ty, R); ink(ctx, lit ? '#4a2513' : '#0f2e3a', lit ? '#ffbd66' : '#4d8c9d', 0.35 * u);
    ctx.beginPath();
    for (let j = 0; j < 7; j++) { const a = sp + j * TAU / 7; ctx.moveTo(x + cos(a) * R * 0.25, ty + sin(a) * R * 0.25); ctx.quadraticCurveTo(x + cos(a + 0.2) * R * 0.6, ty + sin(a + 0.2) * R * 0.6, x + cos(a + 0.55) * R * 0.85, ty + sin(a + 0.55) * R * 0.85); }
    ctx.strokeStyle = lit ? '#ffcf86' : '#67a5b5'; ctx.lineWidth = R * 0.11; ctx.stroke();
    disc(ctx, x, ty, R * 0.22); ctx.fillStyle = lit ? '#fff0c8' : '#a9dce8'; ctx.fill();
  }
  // Aufsteigende Glut aus der Tiefe
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 14; i++) { const q = (t * (0.05 + hash(i, 1, 80) * 0.06) + hash(i, 2, 80)) % 1; glow(ctx, '#ff8a35', hash(i, 3, 80) * w + sin(t + i) * u, h - q * (h - floorY) * 1.9, 1.3 * u, 0.8 * (1 - q)); }
  // Fahrkorb im Schacht
  const lift = 0.5 + 0.5 * sin(t * 0.18), sy = surfaceY(L.shaftX, w, L, h) + 5 * u, ly = sy + (hall - sy - 8 * u) * lift;
  glow(ctx, '#7fdcf2', L.shaftX, ly + 2.5 * u, 9 * u, 0.45);
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = '#4d93a5'; ctx.fillRect(L.shaftX - 2.6 * u, ly, 5.2 * u, 5 * u); ctx.fillStyle = '#c9f3fb'; ctx.fillRect(L.shaftX - 1.7 * u, ly + 1 * u, 3.4 * u, 1.8 * u);
  // Dampf aus den Schloten
  for (let i = 0; i < 6; i++) { const q = (t * 0.09 + i / 6) % 1; glow(ctx, '#a9cdd6', L.shaftX - (i & 1 ? -1.7 : 3.5) * u - q * 13 * u, sy - (i & 1 ? 17 : 20) * u - q * 13 * u, (2 + q * 7) * u, 0.4 * sin(q * PI)); }
  // Schnee über dem Eis
  ctx.fillStyle = 'rgba(232,250,255,.75)'; ctx.beginPath();
  for (let i = 0; i < 46; i++) {
    const v = 0.5 + hash(i, 1, 90), x = ((hash(i, 2, 90) - t * 0.012 * v) % 1 + 1) % 1 * w, y = ((hash(i, 3, 90) + t * 0.035 * v) % 1) * surf, r = 0.22 * u * v;
    ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, TAU);
  }
  ctx.fill();
  // Motte zieht ihre Bahn: links am Rand entlang, unter der Schrift hindurch
  const a = t * 0.22 + 2.6, mx = w * (0.5 + 0.36 * cos(a)), my = h * (0.47 + (L.wide ? 0.2 : 0.235) * sin(a)) + sin(t * 1.7) * 1.2 * u;
  const vx = -0.36 * w * sin(a), vy = (L.wide ? 0.2 : 0.235) * h * cos(a);
  ctx.globalCompositeOperation = 'lighter';
  glow(ctx, '#ff9d3c', mx, my, 34 * u, 0.42 + 0.03 * sin(t * 5));
  for (let i = 1; i < 9; i++) { const b = a - i * 0.045; glow(ctx, '#ffb85c', w * (0.5 + 0.36 * cos(b)), h * (0.47 + (L.wide ? 0.2 : 0.235) * sin(b)) + sin((t - i * 0.2) * 1.7) * 1.2 * u, (2.6 - i * 0.24) * u, 0.5 - i * 0.05); }
  ctx.globalCompositeOperation = 'source-over';
  drawRobot(ctx, 'motte', mx, my, 11 * u, { angle: Math.atan2(vy, vx), t, moving: true, possessed: true });
  ctx.restore();
}
