// Hilfe: aufklappbare Themen, jeder Eintrag mit Bild aus der Spielgrafik.
import { T } from './tiles.js';
import { ITEMS, CHARGE } from './robots.js';
import { drawRobot, drawItem, drawHazard, drawShield, buildFloor, drawTileFx } from './art.js';
import { t, branch } from './i18n.js';

const UP = -Math.PI / 2, SIZE = 56;

/** Riss im Eis: dunkler Spalt mit wanderndem Schimmer. */
export function drawRift(ctx, x, y, r, turn, clock, alpha = 1) {
  ctx.save();
  ctx.translate(x, y); ctx.rotate(turn);
  ctx.globalAlpha = alpha;
  ctx.beginPath();
  for (const s of [1, -1]) for (let i = -4; i <= 4; i++) {
    const k = (i / 4) * s;
    ctx.lineTo(k * r, s * (1 - k * k) * r * 0.42 + ((i & 1) ? r * 0.09 : 0));
  }
  ctx.closePath();
  ctx.fillStyle = '#1b0f3d'; ctx.fill();
  ctx.lineWidth = 2; ctx.strokeStyle = '#b79bff'; ctx.stroke();
  ctx.fillStyle = '#e6dcff';
  for (let i = 0; i < 3; i++) {
    const a = clock * 1.5 + i * 2.1, q = (clock * 0.4 + i / 3) % 1;
    ctx.fillRect(Math.cos(a) * r * (1 - q), Math.sin(a) * r * (1 - q) * 0.6, 2.5, 2.5);
  }
  ctx.restore();
}

/** Siegel der Kernkammer mit Bild des passenden Körpers. */
export function drawGate(ctx, body, x, y, r) {
  ctx.fillStyle = '#1b0f3d'; ctx.strokeStyle = '#b79bff'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); ctx.stroke();
  drawRobot(ctx, body, x, y, r * 1.45, { angle: UP, t: 0.4 });
}

// --- Bilder: g ist auf SIZE x SIZE skaliert, Mitte c ---------------------
const c = SIZE / 2;
const robot = (id, size = 38, extra = {}) => (g) => drawRobot(g, id, c, c, size, { angle: UP, t: 0.4, ...extra });
const item = (id) => (g) => drawItem(g, id, c, c, 40, 0.4);

/** Eine Kachel in einem kleinen Stück Boden, so wie sie im Spiel aussieht. */
const tile = (kind) => (g) => {
  const px = 44, level = { w: 3, h: 3, tiles: new Uint8Array(9).fill(T.FLOOR), doors: [], shafts: [], wells: [], consoles: [], services: [], cleared: false, warmth: 0 };
  level.tiles[4] = kind;
  const at = { x: 1, y: 1 };
  if (kind === T.SHAFT) level.shafts.push({ ...at, link: 0 });
  if (kind === T.WELL) level.wells.push({ ...at, charge: 1 });
  if (kind === T.CONSOLE) level.consoles.push(at);
  if (kind === T.SERVICE) level.services.push({ ...at, busy: false, active: 0.75 });
  g.translate(c - px * 1.5, c - px * 1.5);
  g.drawImage(buildFloor(level, px).cold, 0, 0);
  drawTileFx(g, level, { x0: 0, y0: 0, x1: 3, y1: 3, tilePx: px }, 0.6);
};
const text = (sign, color, size = 26) => (g) => {
  g.font = `700 ${size}px system-ui, sans-serif`;
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = color;
  g.fillText(sign, c, c);
};
const bar = (color, share) => (g) => {
  g.fillStyle = '#041015'; g.fillRect(6, c - 6, SIZE - 12, 12);
  g.fillStyle = color; g.fillRect(6, c - 6, (SIZE - 12) * share, 12);
};

const PICTURES = {
  goal: { story: robot('motte', 34), aim: robot('assel'), sparks: text('✦', '#ffb24a', 34), save: text('✓', '#7fdc9a', 32) },
  body: { couple: robot('krabbe', 40, { possessed: true }), heat: bar('#ffb24a', 0.6), hide: robot('grille', 36, { possessed: true }), level: text('◆◆', '#ffd34a', 22) },
  duel: { rule: text('⬡', '#ffb24a', 38), time: bar('#ff6b4a', 0.3), charge: item(CHARGE), lose: robot('motte', 34, { frozen: true }) },
  places: { shaft: tile(T.SHAFT), well: tile(T.WELL), console: tile(T.CONSOLE), bee: robot('biene', 34), service: tile(T.SERVICE), snail: robot('schnecke', 34) },
  danger: {
    plate: (g) => { g.scale(SIZE / 44, SIZE / 44); drawHazard(g, { x: 0, y: 0, state: 'zap', k: 0.4 }, 44, 0.4); },
    rift: (g) => drawRift(g, c, c, 22, 0.3, 0.8),
    web: robot('spinne'), cloak: (g) => { g.globalAlpha = 0.35; robot('gecko')(g); }, wind: robot('mammut', 42),
  },
  boss: {
    seal: (g) => { robot('igel', 34)(g); drawShield(g, c, c, 34, 1, 0.4); },
    gate: (g) => drawGate(g, 'krabbe', c, c, 24),
    core: tile(T.CONSOLE),
  },
};

function node(tag, className, ...children) {
  const n = document.createElement(tag);
  if (className) n.className = className;
  n.append(...children);
  return n;
}

function entry([term, words], paint) {
  const body = node('div', '', node('strong', '', term), node('p', '', words));
  if (!paint) return node('li', 'plain', body);
  const pic = node('canvas');
  pic.width = pic.height = SIZE * 2;
  pic.setAttribute('aria-hidden', 'true');
  const g = pic.getContext('2d');
  g.scale(2, 2);
  paint(g);
  return node('li', '', pic, body);
}

/** Steuerung: Jeder Satz der Form "Taste: Wirkung." wird eine eigene Zeile, auch mit chinesischen Satzzeichen. */
function keyTable([term, words]) {
  const rows = words.split(/\. |。(?=.)/).map((line) => {
    const [key, action] = line.replace(/[.。]$/, '').split(/: |：/);
    return action ? node('div', 'key', node('span', '', key), node('span', '', action)) : node('p', 'note', line);
  });
  return node('li', 'plain', node('div', '', node('strong', '', term), ...rows));
}

/** open: Thema, das anfangs offen ist; onOpen meldet jedes neu geöffnete. */
export function buildHelp(open, onOpen) {
  const box = node('div', 'help');
  for (const id of Object.keys(branch('help'))) {
    const list = node('ul');
    const part = node('details', '', node('summary', '', t(`help.${id}.title`)));
    let filled = false;
    const fill = () => { // Bilder erst zeichnen, wenn das Thema aufgeht
      if (filled) return;
      filled = true;
      if (id === 'items') {
        part.insertBefore(node('p', 'note', t('help.items.intro')), list);
        for (const it of [CHARGE, ...ITEMS]) list.append(entry([t(`items.${it}.0`), t(`items.${it}.1`)], item(it)));
      } else for (const [key, words] of Object.entries(branch(`help.${id}.entries`))) list.append(id === 'controls' ? keyTable(words) : entry(words, PICTURES[id]?.[key]));
    };
    part.append(list);
    if (id === open) { fill(); part.open = true; }
    part.addEventListener('toggle', () => {
      if (!part.open) return;
      fill();
      onOpen(id);
      for (const other of box.children) if (other !== part) other.open = false;
      const top = part.getBoundingClientRect().top;
      if (top < 0) part.scrollIntoView();
    });
    box.append(part);
  }
  return box;
}
