// Bildschirm, Menüs und Hauptschleife. Die Spielregeln stehen in game.js.
import { Game, SAVE_VERSION, REVEAL_TIME, maxHp } from './game.js';
import { Input } from './input.js';
import { ROBOTS, ROBOT_IDS, HELPERS, HELPER_IDS, ITEMS, CHARGE } from './robots.js';
import { LINKS, hazardState } from './world.js';
import { T } from './tiles.js';
import { makeRng } from './rng.js';
import { createDuel } from './duel.js';
import { DuelView } from './duelview.js';
import { createAudio } from './audio.js';
import { drawRobot, buildFloor, drawTileFx, drawShot, drawTitleScene, drawHazard, drawItem, drawShield, drawDecoy } from './art.js';
import { buildHelp, drawRift, drawGate } from './help.js';
import { diamonds, compare, ratings, values } from './strength.js';
import { createScores, safeStorage, MAX_NAME } from './scores.js';
import { createOnline, REPO } from './online.js';
import { VERSION } from './version.js';
import { here, findUpdate, apkUrl, canInstall, installDirect, isSamsung, chromeLink, watchInstall } from './install.js';
import { t, initLanguage, setLanguage, getLanguage, languages } from './i18n.js';

const $ = (id) => document.getElementById(id);
const canvas = $('stage'), ctx = canvas.getContext('2d', { alpha: false });
const audio = createAudio();
const input = new Input(canvas, { fire: $('fire'), couple: $('couple'), use: $('use'), pause: $('pause') });
const itemButtons = [...$('items').children];
input.bindItems(itemButtons);
const STEP = 1 / 60;
const storage = safeStorage(), scores = createScores(storage), online = createOnline(scores, storage);
let onlineError = ''; // Code des letzten fehlgeschlagenen Abgleichs
/** Gleicht im Hintergrund ab. Wirft nie; ohne Netz bleiben Partien vorgemerkt. */
const syncOnline = () => online.sync().then(() => { onlineError = ''; }, (err) => { onlineError = err.code || 'error'; });

let W = 0, H = 0, dpr = 1, tile = 40;
let mode = 'title'; // title | play | duel | pause | end
let game = null, duelView = null, floor = null, floorLevel = -1, fog = null;
let clock = 0, acc = 0, prev = 0, shake = 0, fade = 0, messageTimer = 0, endTimer = 0;
const cam = { x: 0, y: 0 };
let particles = [];
const robotName = (id) => t(`robots.${id}.0`), sectionName = (id) => t(`sections.${id}`);

function resize() {
  W = innerWidth; H = innerHeight;
  dpr = Math.min(devicePixelRatio || 1, 2);
  canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
  tile = Math.round(Math.max(30, Math.min(72, Math.min(W, H) / 9.5)));
  floorLevel = -1;
}
addEventListener('resize', resize);

// --- Menüs ---------------------------------------------------------------
function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}
function button(label, action, main = false) {
  return el('button', { type: 'button', className: main ? 'main' : '', textContent: label, onclick: () => { audio.unlock(); audio.play('ui'); action(); } });
}
function showMenu(veil, ...nodes) {
  $('menu').className = veil ? 'veil' : '';
  $('menu').textContent = '';
  $('menu').append(...nodes);
}

/** Sprache und Ton. Neue Sprachen erscheinen hier von selbst. */
function showSettings(back) {
  const again = () => showSettings(back);
  const list = el('div', { className: 'languages' });
  for (const { code, label } of languages()) {
    const b = button(label, () => { setLanguage(code); labelHud(); again(); });
    b.lang = code;
    b.setAttribute('aria-pressed', code === getLanguage());
    list.append(b);
  }
  const sheet = el('div', { className: 'sheet' }, el('h2', { textContent: t('menu.settings') }));
  sheet.append(el('h3', { textContent: t('menu.language') }), list, el('h3', { textContent: t('menu.sound') }), soundRow(again));
  sheet.append(button(t('menu.back'), () => back(), true));
  showMenu(true, sheet);
}
const settingsButton = (back) => button(`⚙\uFE0E ${t('menu.settings')}`, () => showSettings(back));
function soundRow(redraw) {
  const row = el('div', { className: 'row' });
  for (const [key, on, set] of [['music', audio.musicOn, audio.setMusic], ['sfx', audio.sfxOn, audio.setSfx]]) {
    const b = button(`${t(`menu.${key}`)}: ${t(on ? 'menu.on' : 'menu.off')}`, () => { set(!on); redraw(); });
    b.setAttribute('aria-pressed', on);
    row.append(b);
  }
  return row;
}
/** Taste M: alles aus, oder alles wieder an. */
function toggleAudio() {
  const on = !(audio.musicOn || audio.sfxOn);
  audio.setMusic(on); audio.setSfx(on);
}

function infoRow(back) {
  const row = el('div', { className: 'row' });
  row.append(button(t('menu.help'), () => showHelp(back)), button(t('guide.title'), () => showGuide(back)));
  return row;
}

/** Schriftzug als Bild: Browser mit erzwungenem Dunkelmodus färben CSS-Verläufe um, Bilder nicht. */
function wordmark(text) {
  const cv = document.createElement('canvas'), h1 = el('h1', {}, cv), g = cv.getContext('2d'), px = 168, gap = -0.03 * px;
  h1.setAttribute('aria-label', text);
  const font = `800 ${px}px ${getComputedStyle(document.body).fontFamily}`;
  g.font = font;
  const width = Math.ceil(g.measureText(text).width + gap * (text.length - 1));
  cv.width = width; cv.height = Math.round(px * 1.2);
  cv.style.width = `${width / px}em`;
  g.font = font; g.textBaseline = 'alphabetic';
  const fill = g.createLinearGradient(0, 0, width, 0);
  fill.addColorStop(0.2, '#8fd8ee'); fill.addColorStop(0.55, '#fff3da'); fill.addColorStop(1, '#ffb24a');
  g.fillStyle = fill;
  for (let i = 0; i < text.length; i++) g.fillText(text[i], g.measureText(text.slice(0, i + 1)).width - g.measureText(text[i]).width + gap * i, px * 0.92);
  return h1;
}

function showTitle(confirm = false) {
  mode = 'title'; game = null; duelView = null;
  $('message').className = ''; messageTimer = 0;
  $('hud').hidden = true;
  audio.music('title');
  const stored = scores.loadGame(), save = stored?.version === SAVE_VERSION ? stored : null, best = scores.best(scores.current);
  const sheet = el('div', { className: 'sheet' }, wordmark(document.title), el('p', { className: 'tag', textContent: t('menu.tagline') }));
  if (save) sheet.append(button(t('menu.resume'), () => start(save), true));
  sheet.append(button(t('menu.start'), () => (save && !confirm ? showTitle(true) : startFresh(save)), !save));
  if (confirm) sheet.append(el('p', { className: 'note', textContent: t('menu.overwrite') }));
  const people = el('div', { className: 'row' });
  people.append(button(scores.current ? t('player.is', { name: scores.current }) : t('player.login'), () => showLogin(showTitle)), button(t('player.scores'), () => showScores()));
  const more = el('div', { className: 'row' }, settingsButton(showTitle));
  if (offersInstall()) {
    const install = button(update ? t('install.update', { v: update }) : t('install.button'), showInstall);
    install.classList.add('install');
    more.append(install);
  }
  sheet.append(people, infoRow(showTitle), more);
  const foot = el('p', { className: 'foot', textContent: `${best ? `${t('menu.best', { score: best })} · ` : ''}${versionText()}` });
  showMenu(false, sheet, foot);
  $('menu').className = 'title';
}

const device = here();
let update = null; // neuere Version, nur in der App gesucht
let installed = false; // in dieser Sitzung als Web-App eingerichtet
const offersInstall = () => update !== null || (!installed && (device === 'android' || device === 'ios' || canInstall()));

/** Installieren: direkt über den Browser, sonst über dessen Menü; auf Android zusätzlich als APK. */
function showInstall() {
  const steps = (...keys) => el('ol', { className: 'steps' }, ...keys.map((key) => el('li', { textContent: t(`install.${key}`) })));
  const note = (key) => el('p', { className: 'note', textContent: t(`install.${key}`) });
  const apk = (main) => {
    const link = el('a', { className: main ? 'main' : '', href: apkUrl(update || VERSION), textContent: t('install.download') });
    link.setAttribute('download', 'bot-control.apk');
    return link;
  };
  const sheet = el('div', { className: 'sheet' }, el('h2', { textContent: update ? t('install.update', { v: update }) : t('install.button') }));
  if (update) sheet.append(steps('load', 'open', 'allow'), apk(true), note('keeps'));
  else if (device === 'ios') sheet.append(steps('ios1', 'ios2', 'ios3'));
  else {
    if (device === 'android' && isSamsung(navigator.userAgent)) {
      sheet.append(el('p', { textContent: t('install.samsung') }), el('a', { className: 'main', href: chromeLink(), textContent: t('install.chrome') }), note('chromeOwn'));
    } else if (canInstall()) {
      sheet.append(button(t('install.direct'), async () => {
        if (await installDirect()) { installed = true; showTitle(); } else showInstall();
      }, true));
      sheet.append(note('shared'));
    } else sheet.append(steps('menu1', 'menu2'), note('shared'));
    if (device === 'android') {
      const other = el('details', {}, el('summary', { textContent: t('install.apk') }), steps('load', 'open', 'allow'), apk(false), note('separate'));
      sheet.append(other);
    }
  }
  sheet.append(button(t('menu.back'), () => showTitle()));
  showMenu(true, sheet);
  sheet.id = 'install';
}

const versionText = () => t('menu.version', { v: VERSION });

const isMe = (name) => name.toLowerCase() === scores.current.toLowerCase();
let listView = null; // zuletzt gezeigtes Blatt der Bestenliste
/** Neue Partie; eine noch offene wird mit ihren Punkten in die Historie eingetragen. */
function startFresh(open) {
  const go = () => {
    if (open?.score > 0) scores.add({ score: open.score, result: 'quit', cleared: open.levels.filter((l) => l.cleared).length });
    scores.saveGame(null);
    start(null);
  };
  if (scores.current || scores.players.length || open) go(); else showLogin(go, true);
}

/** Anmelden: Name eintippen oder einen bekannten antippen. first = vor der allerersten Partie. */
function showLogin(next, first = false) {
  const field = el('input', { type: 'text', maxLength: MAX_NAME, autocomplete: 'off', spellcheck: false, enterKeyHint: 'done', id: 'name' });
  const label = el('label', { htmlFor: 'name', textContent: t('player.name') });
  const form = el('form', { className: 'login' }, label, field, el('button', { type: 'submit', className: 'main', textContent: t('player.ok') }));
  form.onsubmit = (e) => {
    e.preventDefault();
    if (!scores.login(field.value)) { field.focus(); return; }
    field.blur();
    audio.play('ui');
    next();
  };
  const sheet = el('div', { className: 'sheet' }, el('h2', { textContent: t('player.login') }), el('p', { textContent: t('player.about') }), form);
  const known = scores.players.filter((p) => p !== scores.current);
  if (known.length) {
    const list = el('div', { className: 'names' });
    for (const name of known) list.append(button(name, () => { scores.login(name); next(); }));
    sheet.append(el('p', { className: 'note', textContent: t('player.known') }), list);
  }
  if (first) sheet.append(button(t('player.guest'), next));
  else {
    if (scores.current) sheet.append(button(t('player.logout'), () => { scores.logout(); next(); }));
    sheet.append(button(t('menu.back'), () => next()));
  }
  showMenu(true, sheet);
}

const errorText = (code) => t(`online.errors.${code}`);
function onlineStatus(busy) {
  if (!online.connected) return t('player.local');
  if (busy) return t('online.loading');
  if (onlineError) return `${errorText(onlineError)} ${t('online.waiting', { n: scores.pending().length })}`;
  return online.syncedAt ? t('online.synced', { time: new Date(online.syncedAt).toLocaleTimeString(getLanguage(), { hour: '2-digit', minute: '2-digit' }) }) : t('online.loading');
}

/** Token eintragen oder das Gerät wieder trennen. */
function showOnline() {
  const back = () => showScores();
  const sheet = el('div', { className: 'sheet' }, el('h2', { textContent: t('online.title') }));
  if (online.connected) {
    sheet.append(el('p', { textContent: t('online.connected', { repo: REPO }) }), button(t('online.disconnect'), () => { online.disconnect(); onlineError = ''; back(); }));
  } else {
    const field = el('input', { type: 'password', autocomplete: 'off', spellcheck: false, enterKeyHint: 'done', id: 'token' });
    const submit = el('button', { type: 'submit', className: 'main', textContent: t('online.connect') });
    const note = el('p', { className: 'note' });
    note.setAttribute('role', 'status');
    const form = el('form', { className: 'login' }, el('label', { htmlFor: 'token', textContent: t('online.token') }), field, submit);
    form.onsubmit = async (e) => {
      e.preventDefault();
      if (submit.disabled) return;
      submit.disabled = true;
      note.textContent = t('online.checking');
      try {
        await online.connect(field.value);
        if (sheet.isConnected) back();
      } catch (err) { note.textContent = errorText(err.code || 'error'); }
      submit.disabled = false;
    };
    sheet.append(el('p', { textContent: t('online.about') }), form, note);
  }
  sheet.append(button(t('menu.back'), back));
  showMenu(true, sheet);
}

/** Bestenliste und Historie. name filtert die Historie auf einen Spieler. fresh = vorher online abgleichen. */
function showScores(tab = 'ranking', name = null, fresh = true) {
  const runs = online.connected ? online.runs() : scores.runs();
  const sheet = el('div', { className: 'sheet wide' }, el('h2', { textContent: t('player.scores') }));
  const tabs = el('div', { className: 'row' });
  for (const id of ['ranking', 'history']) {
    const b = button(t(`player.${id}`), () => showScores(id, null, false));
    b.setAttribute('aria-pressed', id === tab);
    tabs.append(b);
  }
  sheet.append(tabs);
  listView = { sheet, tab, name };
  const who = (n) => n || t('player.nobody'), points = (n) => n.toLocaleString(getLanguage());
  const list = el('ol', { className: 'scores' });
  if (tab === 'ranking') {
    scores.ranking(runs).forEach((r, i) => {
      const row = button('', () => showScores('history', r.name, false));
      row.append(el('b', { textContent: `${i + 1}.` }), el('span', {}, el('strong', { textContent: who(r.name) }), el('small', { textContent: t('player.games', { n: r.games, wins: r.wins }) })), el('b', { textContent: points(r.best) }));
      list.append(el('li', { className: isMe(r.name) ? 'own' : '' }, row));
    });
  } else {
    if (name !== null) sheet.append(button(t('player.all', { name: who(name) }), () => showScores('history', null, false)));
    for (const r of scores.history(name, runs)) {
      const day = r.date ? new Date(r.date).toLocaleString(getLanguage(), { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '';
      const facts = [day, t(`player.${r.result}`), r.cleared === null ? '' : t('player.sections', { n: r.cleared })].filter(Boolean).join(' · ');
      list.append(el('li', { className: isMe(r.name) ? 'own' : '' }, el('div', {}, el('span', {}, el('strong', { textContent: who(r.name) }), el('small', { textContent: facts })), el('b', { textContent: points(r.score) }))));
    }
  }
  sheet.append(list.children.length ? list : el('p', { textContent: t('player.empty') }));
  const status = el('p', { className: 'note', textContent: onlineStatus(fresh) });
  sheet.append(status, button(t('online.title'), showOnline), button(t('menu.back'), () => showTitle(), true));
  showMenu(true, sheet);
  $('menu').scrollTop = 0;
  if (!fresh || !online.connected) return;
  syncOnline().then(() => {
    // Steht inzwischen ein anderes Blatt da (Reiter gewechselt, zurück), nur dieses auffrischen, wenn es eine Liste ist.
    if (listView && listView.sheet.isConnected) showScores(listView.tab, listView.name, false);
  });
}

let helpOpen = 'goal'; // zuletzt aufgeklapptes Thema
function showHelp(back) {
  const sheet = el('div', { className: 'sheet wide' }, el('h2', { textContent: t('menu.help') }), buildHelp(helpOpen, (id) => { helpOpen = id; }));
  sheet.append(button(t('guide.title'), () => showGuide(() => showHelp(back))), button(t('menu.back'), () => back(), true));
  showMenu(true, sheet);
  $('menu').scrollTop = 0;
}

const COMPARE = { weaker: '#7fdc9a', similar: '#ffd34a', stronger: '#ff6a4a' };
/** Fünf Rauten nebeneinander, mittig um x; halbe Füllung = halbe Raute. */
function drawDiamonds(g, id, x, y, r, color) {
  diamonds(id).forEach((fill, i) => {
    const cx = x + (i - 2) * r * 2.2;
    const path = (right) => { g.beginPath(); g.moveTo(cx, y - r); if (right) g.lineTo(cx + r, y); g.lineTo(cx, y + r); g.lineTo(cx - r, y); g.closePath(); };
    path(true);
    g.fillStyle = '#041015'; g.fill();
    if (fill > 0) { path(fill === 1); g.fillStyle = color; g.fill(); }
    path(true);
    g.lineWidth = 1; g.strokeStyle = fill > 0 ? color : '#9dbdc466'; g.stroke();
  });
}

function showGuide(back) {
  const own = game?.player.id ?? 'motte';
  const sheet = el('div', { className: 'sheet wide' }, el('h2', { textContent: t('guide.title') }), el('p', { textContent: t('guide.intro') }));
  const list = el('ul', { id: 'guide' });
  for (const id of ROBOT_IDS) {
    const pic = el('canvas', { width: 176, height: 212 }), g = pic.getContext('2d');
    g.scale(2, 2);
    drawRobot(g, id, 44, 46, 34 + ROBOTS[id].radius * 60, { angle: -Math.PI / 2, t: 0.4, moving: false, hurt: 0, possessed: id === own, frozen: false });
    if (id !== 'motte') drawDiamonds(g, id, 44, 97, 6, COMPARE[compare(id, own)]);
    pic.setAttribute('role', 'img');
    pic.setAttribute('aria-label', t('guide.strength', { n: ROBOTS[id].tier }));
    const facts = el('div', {}, el('strong', { textContent: robotName(id) }), el('span', { className: 'note', textContent: id === 'motte' ? '' : ` ${t('guide.strength', { n: ROBOTS[id].tier })}` }));
    facts.append(el('div', { className: 'note', textContent: t(`guide.${ROBOTS[id].weapon.kind}`) }));
    for (const [key, value] of Object.entries(ratings(id))) {
      if (key === 'heat' && id === 'motte') continue;
      const fill = el('i');
      fill.style.width = `${Math.round(value * 100)}%`;
      facts.append(el('div', { className: 'stat' }, el('span', { textContent: t(`guide.${key}`) }), el('div', { className: `bar ${key}` }, fill), el('b', { textContent: key === 'heat' ? `${values(id).heat} s` : key === 'speed' ? values(id).speed.toLocaleString(getLanguage()) : Math.round(values(id)[key]) })));
    }
    list.append(el('li', { className: id === own && game ? 'own' : '' }, pic, facts));
  }
  const small = (name, text, draw) => {
    const pic = el('canvas', { width: 120, height: 120 }), g = pic.getContext('2d');
    g.scale(2, 2);
    draw(g);
    list.append(el('li', { className: 'small' }, pic, el('div', {}, el('strong', { textContent: name }), el('div', { className: 'note', textContent: text }))));
  };
  list.append(el('h3', { textContent: t('guide.helpers') }));
  for (const id of HELPER_IDS) small(robotName(id), t(`robots.${id}.1`), (g) => drawRobot(g, id, 30, 30, 40, { angle: -Math.PI / 2, t: 0.4 }));
  list.append(el('h3', { textContent: t('guide.items') }));
  for (const id of [CHARGE, ...ITEMS]) small(t(`items.${id}.0`), t(`items.${id}.1`), (g) => drawItem(g, id, 30, 30, 44, 0.4));
  sheet.append(list, button(t('menu.back'), () => back(), true));
  showMenu(true, sheet);
  $('menu').scrollTop = 0;
}

const NODES = [[42, 24], [134, 24], [226, 24], [134, 88], [226, 88], [318, 88], [134, 152], [226, 152], [318, 152], [226, 216], [318, 216], [318, 280]];
function stationMap() {
  const link = LINKS.map(([a, b]) => `<line class="link" x1="${NODES[a][0]}" y1="${NODES[a][1]}" x2="${NODES[b][0]}" y2="${NODES[b][1]}"/>`).join('');
  const nodes = game.levels.map((l, i) => {
    const [x, y] = NODES[i];
    return `<g class="${l.cleared ? 'warm' : ''} ${i === game.levelId ? 'here' : ''} ${l.visited ? '' : 'dark'}"><circle cx="${x}" cy="${y}" r="17"/><text class="count" x="${x}" y="${y + 6}">${l.cleared ? '✓' : l.visited ? l.robots.length : '?'}</text><text x="${x}" y="${y + 33}">${sectionName(i)}</text></g>`;
  }).join('');
  return `<svg id="map" viewBox="0 0 360 318">${link}${nodes}</svg>`;
}

function showPause() {
  mode = 'pause';
  input.reset();
  save();
  const sheet = el('div', { className: 'sheet' }, el('h2', { textContent: t('menu.pause') }));
  sheet.insertAdjacentHTML('beforeend', stationMap());
  sheet.append(button(t('menu.resume'), resume, true), infoRow(showPause), soundRow(showPause), settingsButton(showPause), button(t('menu.quit'), () => showTitle()), el('p', { className: 'note', textContent: `${scores.current ? `${t('player.is', { name: scores.current })} · ` : ''}${versionText()}` }));
  showMenu(true, sheet);
}
function resume() {
  showMenu(false);
  mode = duelView ? 'duel' : 'play';
  prev = performance.now(); acc = 0;
}

function showEnd() {
  $('message').className = ''; messageTimer = 0;
  const won = game.over === 'won';
  const key = won ? 'win' : 'over';
  const sheet = el('div', { className: 'sheet' }, el('h2', { textContent: t(`end.${key}Title`) }), el('p', { textContent: t(`end.${key}Text`) }), el('p', { textContent: t('end.score', { score: game.score }) }));
  if (record) sheet.append(el('p', { className: 'note', textContent: t('end.record') }));
  sheet.append(button(t('menu.start'), () => start(null), true), button(t('player.scores'), () => showScores()), button(t('menu.quit'), () => showTitle()));
  $('hud').hidden = true;
  showMenu(true, sheet);
}

// --- Spielstart und Speichern --------------------------------------------
function start(saved) {
  try { game = new Game({ save: saved }); } catch (err) { console.error('Spielstand unlesbar, neuer Lauf', err); game = new Game(); }
  showMenu(false);
  duelView = null; particles = []; floorLevel = -1; mode = 'play'; endTimer = 0;
  prev = performance.now(); acc = 0;
  input.reset();
  labelHud();
  $('hud').hidden = false;
  enterLevel();
  if (!saved) say(t('msg.hint1'), 4);
}
function save() { if (game && !game.over) scores.saveGame(game.toSave()); }
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) return;
  save();
  if (mode === 'play' || mode === 'duel') showPause();
});

function enterLevel() {
  cam.x = game.player.x; cam.y = game.player.y;
  particles = []; fade = 1;
  audio.music(game.level.cleared ? 'warm' : 'cold');
  say(sectionName(game.levelId), 2);
}

function say(text, seconds = 2.2, warm = false) {
  $('message').textContent = text;
  $('message').className = `show${warm ? ' warm' : ''}`;
  messageTimer = seconds;
}

function labelHud() {
  $('fire').textContent = t('hud.fire');
  $('couple').textContent = t('hud.couple');
}

// --- Ereignisse aus dem Spiel --------------------------------------------
function burst(x, y, n, colors, speed) {
  for (let i = 0; i < n && particles.length < 160; i++) {
    const a = Math.random() * 6.28, v = speed * (0.3 + Math.random() * 0.7), life = 0.25 + Math.random() * 0.5;
    particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life, max: life, size: 0.05 + Math.random() * 0.09, color: colors[i % colors.length] });
  }
}
const EMBER = ['#ffb24a', '#ff7a2e', '#fff3da'], ICE = ['#8fd8ee', '#d9f6ff', '#4aa3bd'];

function handle(e) {
  const pan = e.x === undefined ? 0 : Math.max(-1, Math.min(1, (e.x - cam.x) / 8));
  const play = (name, gain = 1) => audio.play(name, { pan, gain });
  switch (e.type) {
    case 'shoot': play({ web: 'shoot_burst', ring: 'shoot_burst', charge: 'shoot_lance', slam: 'explode' }[e.kind] ?? `shoot_${e.kind}`, 0.8); if (e.kind === 'slam') shake = Math.max(shake, 0.25); break;
    case 'spark': burst(e.x, e.y, 4, e.warm ? EMBER : ICE, 2); break;
    case 'hit': play('hit'); burst(e.x, e.y, 6, ICE, 3); break;
    case 'hurt': play('hurt'); shake = Math.max(shake, 0.25); burst(e.x, e.y, 6, EMBER, 3); break;
    case 'explode': play('explode'); shake = Math.max(shake, 0.4); burst(e.x, e.y, 34, [...EMBER, '#4aa3bd'], 6); break;
    case 'door': play('door', 0.5); break;
    case 'well': play('well', 0.7); burst(e.x, e.y, 4, EMBER, 1.5); break;
    case 'leap': play('couple_on'); burst(e.x, e.y, 8, EMBER, 2); break;
    case 'duel': openDuel(e.enemy); break;
    case 'possessed': say(t('msg.possessed', { name: robotName(e.id), job: t(`robots.${e.id}.1`) }), 2.4, true); burst(e.x, e.y, 26, EMBER, 5); break;
    case 'lostDuel': play('couple_fail'); say(t('msg.lostDuel')); break;
    case 'lostHost': say(t('msg.lostHost')); break;
    case 'cooling': play('cool_warning'); say(t('msg.cooling')); break;
    case 'frozen': play('explode', 0.6); burst(e.x, e.y, 30, ICE, 4); say(t('msg.frozen'), 3); break;
    case 'zap': play('shoot_arc', 0.35); break;
    case 'wind': play('duel_tick'); break;
    case 'rift': play('shaft'); burst(e.x, e.y, 24, ICE, 5); break;
    case 'riftExit': cam.x = e.x; cam.y = e.y; fade = 0.8; burst(e.x, e.y, 24, ICE, 5); say(t('msg.rift')); break;
    case 'gateShut': play('couple_fail', 0.7); say(t('msg.gateShut', { name: robotName(e.body) })); break;
    case 'gateOpen': play('console'); say(t('msg.gateOpen')); break;
    case 'sealed': play('couple_fail'); say(t('msg.sealed')); break;
    case 'coreUsed': play('duel_win'); shake = 0.4; say(t('msg.coreUsed'), 3, true); break;
    case 'item': play('console'); say(t('msg.item', { name: t(`items.${e.id}.0`) }), 1.6); break;
    case 'useItem': play(e.id === 'impuls' ? 'duel_flip' : 'well'); burst(e.x, e.y, 20, e.id === 'impuls' ? ICE : EMBER, 5); say(t('msg.useItem', { name: t(`items.${e.id}.0`) }), 1.4); break;
    case 'serviceReady': play('console', 0.7); say(t('msg.serviceReady'), 2.6); break;
    case 'gift': play('duel_win'); burst(e.x, e.y, 20, EMBER, 4); say(t('msg.gift', { gift: t(`gifts.${e.gift}`) }), 2.4, true); break;
    case 'shieldHit': play('hit', 0.8); burst(e.x, e.y, 5, ICE, 3); break;
    case 'rekindle': play('couple_on'); cam.x = e.x; cam.y = e.y; fade = 1; burst(e.x, e.y, 30, EMBER, 4); say(t('msg.rekindle', { n: game.player.sparks }), 3, true); break;
    case 'console': play('console'); say(t('msg.map')); break;
    case 'travel': play('shaft'); enterLevel(); save(); break;
    case 'cleared': play('clear'); audio.music('warm'); say(t(e.spark ? 'msg.spark' : 'msg.cleared', { name: sectionName(e.level) }), 3.5, true); hintLater(); save(); break;
    case 'over': play('gameover'); finish(); break;
    case 'won': play('victory'); finish(); break;
  }
}
let hint = 0;
function hintLater() { if (game.levels.filter((l) => l.cleared).length === 1) hint = 4; }
let record = false; // brachte die letzte Partie einen neuen Bestwert?
function finish() {
  audio.music('off');
  record = scores.add({ score: game.score, result: game.over, cleared: game.levels.filter((l) => l.cleared).length });
  scores.saveGame(null);
  syncOnline();
  endTimer = 2.2;
}

function openDuel(enemy) {
  const state = createDuel({ playerTier: ROBOTS[game.player.id].tier + (game.player.crystal ? 4 : 0), enemyTier: ROBOTS[enemy.id].tier, charges: game.player.charges, rng: makeRng((Math.random() * 2 ** 31) | 0) });
  duelView = new DuelView({
    state, playerId: game.player.id, enemyId: enemy.id, drawRobot, audio,
    onDone(winner) {
      game.player.charges = state.charges;
      duelView = null; mode = 'play';
      input.reset();
      $('hud').hidden = false;
      game.resolveDuel(winner);
      audio.music(game.level.cleared ? 'warm' : 'cold');
    },
  });
  mode = 'duel';
  $('hud').hidden = true;
  $('message').className = '';
  audio.music('duel');
}
for (const [event, type] of [['pointerdown', 'down'], ['pointermove', 'move'], ['pointerup', 'up'], ['pointercancel', 'up']]) {
  canvas.addEventListener(event, (e) => { if (mode === 'duel') { e.preventDefault(); duelView?.pointer(type, e.clientX, e.clientY); } });
}
addEventListener('keydown', (e) => { if (mode === 'duel' && e.code !== 'Escape' && e.code !== 'KeyP') duelView?.key(e.code); });
for (const e of ['pointerdown', 'keydown', 'touchend']) addEventListener(e, () => audio.unlock());

/** Zurück-Taste der Android-App: true = im Spiel verarbeitet. */
window.kaltlichtBack = () => {
  if (mode === 'title' || mode === 'end') { if (document.querySelector('h1')) return false; showTitle(); return true; }
  if (mode === 'play' || mode === 'duel') { if (game.over) showTitle(); else showPause(); } else resume();
  return true;
};

// --- Zeichnen --------------------------------------------------------------
function drawCore(c) {
  const x = (c.x + 0.5) * tile, y = (c.y + 0.5) * tile, r = tile * (0.62 + 0.06 * Math.sin(clock * 3));
  ctx.lineWidth = 3; ctx.strokeStyle = c.used ? '#b79bff44' : '#b79bff';
  for (let i = 0; i < 3; i++) { const a = clock * 0.8 + i * 2.1; ctx.beginPath(); ctx.arc(x, y, r, a, a + 1.3); ctx.stroke(); }
}

/** Zielmarke, während eine Maschine zu Sturmlauf oder Druckwelle ausholt. */
function drawWindup(r) {
  const w = ROBOTS[r.id].weapon;
  ctx.save();
  ctx.translate(r.x * tile, r.y * tile);
  ctx.fillStyle = '#ff6a4a33'; ctx.strokeStyle = '#ff6a4a'; ctx.lineWidth = 2;
  ctx.beginPath();
  if (w.kind === 'slam') ctx.arc(0, 0, w.range * tile, 0, 7);
  else { ctx.rotate(r.windDir); ctx.rect(0, -0.5 * tile, w.speed * 0.42 * tile, tile); }
  ctx.fill(); ctx.stroke();
  ctx.restore();
}

const glow = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d'), r = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  r.addColorStop(0, 'rgba(255,190,100,.42)'); r.addColorStop(0.5, 'rgba(255,160,70,.13)'); r.addColorStop(1, 'rgba(255,150,60,0)');
  g.fillStyle = r; g.fillRect(0, 0, 256, 256);
  return c;
})();

function prepareLevel() {
  const l = game.level;
  // Das Siegel ist im Bodenbild eine Tür, damit es sich später öffnen kann.
  floor = buildFloor({ ...l, tiles: l.tiles.map((k) => (k === T.GATE ? T.DOOR : k)) }, Math.min(64, Math.round(tile * dpr)));
  fog = document.createElement('canvas'); fog.width = l.w; fog.height = l.h;
  fog.ctx = fog.getContext('2d');
  fog.data = fog.ctx.createImageData(l.w, l.h);
  fog.alpha = new Float32Array(l.w * l.h).fill(250);
  floorLevel = game.levelId;
}

function drawFog(dt) {
  const l = game.level, k = 1 - Math.exp(-dt * 9), dim = 165 - 75 * l.warmth;
  for (let i = 0; i < fog.alpha.length; i++) {
    const want = game.visible[i] ? 0 : l.explored[i] ? dim : 250;
    fog.alpha[i] += (want - fog.alpha[i]) * k;
    const o = i * 4;
    fog.data.data[o] = 3; fog.data.data[o + 1] = 14; fog.data.data[o + 2] = 20; fog.data.data[o + 3] = fog.alpha[i];
  }
  fog.ctx.putImageData(fog.data, 0, 0);
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(fog, 0, 0, l.w * tile, l.h * tile);
}

function drawMini() {
  const l = game.level, s = W < 500 ? 2 : 3, x0 = Math.round(W - l.w * s - 14), y0 = 92;
  ctx.save();
  ctx.translate(x0, y0);
  ctx.globalAlpha = 0.8;
  for (let y = 0; y < l.h; y++) for (let x = 0; x < l.w; x++) {
    const i = y * l.w + x, k = l.tiles[i];
    if (!l.explored[i] || k === 0) continue;
    ctx.fillStyle = k === 4 ? '#e8f4f2' : k === 5 ? '#ff7a2e' : k === T.GATE ? '#b79bff' : k === T.SERVICE ? '#7fdc9a' : k === 2 ? (l.cleared ? '#a4672a' : '#3f7b8c') : '#0c2832';
    ctx.fillRect(x * s, y * s, s, s);
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#ffb24a';
  ctx.fillRect(game.player.x * s - 2.5, game.player.y * s - 2.5, 5, 5);
  if (l.mapped || game.player.reveal > 0) { ctx.fillStyle = '#8fd8ee'; for (const r of l.robots) ctx.fillRect(r.x * s - 2, r.y * s - 2, 4, 4); }
  if (game.player.reveal > 0) { ctx.fillStyle = '#7fdc9a'; ctx.fillRect(0, l.h * s + 5, (l.w * s * game.player.reveal) / REVEAL_TIME, 3); }
  ctx.restore();
}

function drawPlay(dt) {
  if (floorLevel !== game.levelId) prepareLevel();
  const l = game.level, p = game.player;
  const k = 1 - Math.exp(-dt * 7);
  cam.x += (p.x + p.vx * 0.18 - cam.x) * k; cam.y += (p.y + p.vy * 0.18 - cam.y) * k;
  shake = Math.max(0, shake - dt);
  const sx = (Math.random() - 0.5) * shake * 14, sy = (Math.random() - 0.5) * shake * 14;
  const ox = Math.round((W / 2 - cam.x * tile + sx) * dpr) / dpr, oy = Math.round((H / 2 - cam.y * tile + sy) * dpr) / dpr;
  const view = { x0: Math.max(0, Math.floor(-ox / tile)), y0: Math.max(0, Math.floor(-oy / tile)), x1: Math.min(l.w, Math.ceil((W - ox) / tile)), y1: Math.min(l.h, Math.ceil((H - oy) / tile)), tilePx: tile };

  ctx.fillStyle = '#030e14';
  ctx.fillRect(0, 0, W, H);
  ctx.save();
  ctx.translate(ox, oy);
  if (l.warmth < 1) ctx.drawImage(floor.cold, 0, 0, l.w * tile, l.h * tile);
  if (l.warmth > 0) { ctx.globalAlpha = l.warmth; ctx.drawImage(floor.warm, 0, 0, l.w * tile, l.h * tile); ctx.globalAlpha = 1; }
  drawTileFx(ctx, l, view, clock);
  const inView = (o) => o.x >= view.x0 - 1 && o.x <= view.x1 && o.y >= view.y0 - 1 && o.y <= view.y1;
  for (const h of l.hazards) if (inView(h)) { const { state, k: q } = hazardState(h, game.time, l.cleared); drawHazard(ctx, { x: h.x, y: h.y, state, k: q }, tile, clock); }
  if (!l.cleared) for (const o of l.traps) if (inView(o)) {
    const near = Math.hypot(o.x + 0.5 - p.x, o.y + 0.5 - p.y); // aus der Ferne leicht zu übersehen
    drawRift(ctx, (o.x + 0.5) * tile, (o.y + 0.5) * tile, tile * 0.4, o.x * 1.7 + o.y, clock, Math.max(0.35, Math.min(1, 1.5 - near / 5)));
  }
  if (l.gate && !l.gate.open) drawGate(ctx, l.gate.body, (l.gate.x + 0.5) * tile, (l.gate.y + 0.5) * tile, tile * 0.44);
  if (l.core) drawCore(l.core);
  for (const o of l.loot) if (inView(o)) drawItem(ctx, o.id, (o.x + 0.5) * tile, (o.y + 0.5) * tile, tile * 0.7, clock);
  if (l.decoy) drawDecoy(ctx, l.decoy.x * tile, l.decoy.y * tile, tile * 0.8, clock);

  const glowSize = tile * 9;
  ctx.globalCompositeOperation = 'lighter';
  ctx.drawImage(glow, p.x * tile - glowSize / 2, p.y * tile - glowSize / 2, glowSize, glowSize);
  ctx.globalCompositeOperation = 'source-over';

  for (const h of l.helpers) {
    if (game.canSee(h)) drawRobot(ctx, h.id, h.x * tile, h.y * tile, HELPERS[h.id].radius * 2.3 * tile, { angle: h.angle, t: clock, moving: Math.hypot(h.vx, h.vy) > 0.2 });
  }
  for (const r of l.robots) {
    if (!game.canSee(r)) continue;
    const size = ROBOTS[r.id].radius * 2.3 * tile * (r.boss ? 1.3 : 1), hiding = game.cloaked(r);
    if (r.wind > 0) drawWindup(r);
    if (hiding) ctx.globalAlpha = 0.13;
    drawRobot(ctx, r.id, r.x * tile, r.y * tile, size, { angle: r.angle, t: clock + r.think, moving: Math.hypot(r.vx, r.vy) > 0.3, hurt: r.hurt * 5, possessed: false, frozen: r.stun > 0 });
    ctx.globalAlpha = 1;
    if (hiding) continue;
    if (game.sealed(r)) drawShield(ctx, r.x * tile, r.y * tile, size, 1, clock);
    drawDiamonds(ctx, r.id, r.x * tile, r.y * tile + size * 0.72, 5, COMPARE[compare(r.id, p.id)]);
    const full = maxHp(r);
    if (r.hp < full) {
      ctx.fillStyle = '#04101588'; ctx.fillRect(r.x * tile - 14, r.y * tile - size * 0.72, 28, 4);
      ctx.fillStyle = '#8fd8ee'; ctx.fillRect(r.x * tile - 14, r.y * tile - size * 0.72, (28 * r.hp) / full, 4);
    }
    if (r.alert > 0 && ROBOTS[r.id].weapon.kind !== 'ram') {
      ctx.fillStyle = '#ff6a4a';
      ctx.beginPath(); ctx.arc(r.x * tile, r.y * tile - size * 0.9, 3.5, 0, 7); ctx.fill();
    }
  }
  if (game.over !== 'lost' && (p.safe === 0 || Math.floor(clock * 12) % 3)) {
    drawRobot(ctx, p.id, p.x * tile, p.y * tile, ROBOTS[p.id].radius * 2.3 * tile, { angle: p.angle, t: clock, moving: Math.hypot(p.vx, p.vy) > 0.3, hurt: p.hurt * 4, possessed: true, frozen: false });
    if (p.shield > 0) drawShield(ctx, p.x * tile, p.y * tile, ROBOTS[p.id].radius * 2.3 * tile, Math.min(1, p.shield / 40), clock);
  }
  for (const s of game.shots) drawShot(ctx, s, tile, clock);
  for (const q of particles) {
    q.life -= dt; q.x += q.vx * dt; q.y += q.vy * dt; q.vx *= 1 - 3 * dt; q.vy *= 1 - 3 * dt;
    ctx.globalAlpha = Math.max(0, q.life / q.max);
    ctx.fillStyle = q.color;
    ctx.fillRect((q.x - q.size / 2) * tile, (q.y - q.size / 2) * tile, q.size * tile, q.size * tile);
  }
  ctx.globalAlpha = 1;
  particles = particles.filter((q) => q.life > 0);
  drawFog(dt);
  // Ortung: Umrisse aller Maschinen, auch hinter Wänden und getarnt
  if (p.reveal > 0) for (const r of l.robots) {
    if (game.canSee(r) && !game.cloaked(r)) continue;
    const size = ROBOTS[r.id].radius * 2.3 * tile * (r.boss ? 1.3 : 1);
    ctx.globalAlpha = 0.6;
    drawRobot(ctx, r.id, r.x * tile, r.y * tile, size, { angle: r.angle, t: clock });
    ctx.globalAlpha = 1;
    ctx.lineWidth = 2; ctx.strokeStyle = COMPARE[compare(r.id, p.id)];
    ctx.beginPath(); ctx.arc(r.x * tile, r.y * tile, size * 0.7, 0, 7); ctx.stroke();
  }
  ctx.restore();
  drawMini();

  if (input.stick && mode === 'play') {
    const s = input.stick;
    ctx.lineWidth = 2; ctx.strokeStyle = '#e8f4f255'; ctx.fillStyle = '#e8f4f244';
    ctx.beginPath(); ctx.arc(s.x0, s.y0, 52, 0, 7); ctx.stroke();
    ctx.beginPath(); ctx.arc(s.x, s.y, 24, 0, 7); ctx.fill();
  }
  if (fade > 0) { ctx.fillStyle = `rgba(3,14,20,${fade})`; ctx.fillRect(0, 0, W, H); fade = Math.max(0, fade - dt * 2.5); }
}

const shown = {};
function setText(id, text) { if (shown[id] !== text) { shown[id] = text; $(id).textContent = text; } }
function updateHud() {
  const p = game.player, spec = ROBOTS[p.id], host = p.id !== 'motte';
  setText('body', host ? `${robotName(p.id)} · ${t('guide.strength', { n: spec.tier })}` : robotName(p.id));
  setText('section', sectionName(game.levelId));
  setText('machines', t('hud.machines', { n: game.level.robots.length }));
  setText('score', String(game.score));
  setText('sparks', '✦'.repeat(p.sparks));
  setText('charges', '⬢'.repeat(p.charges));
  itemButtons.forEach((b, i) => {
    const id = p.items[i];
    b.hidden = !id;
    if (!id || b.dataset.item === id + getLanguage()) return;
    b.dataset.item = id + getLanguage();
    b.setAttribute('aria-label', t(`items.${id}.0`));
    const c = b.firstChild, g = c.getContext('2d');
    c.width = c.height = 100;
    drawItem(g, id, 50, 50, 78, 0.4);
  });
  $('hp').style.transform = `scaleX(${Math.max(0, p.hp / spec.hp)})`;
  $('hp').parentNode.classList.toggle('low', p.hp < spec.hp * 0.3);
  $('heatbar').hidden = !host;
  if (host) { $('heat').style.transform = `scaleX(${Math.max(0, p.heat / spec.heat)})`; $('heatbar').classList.toggle('low', p.heat < 12); }
  $('fire').disabled = spec.weapon.kind === 'ram';
  $('couple').classList.toggle('wait', p.leapPause > 0);
  $('hud').classList.toggle('touch', input.touched);
  // Steckbrief der nächsten sichtbaren Maschine
  const foe = game.nearest(7, false);
  $('foe').hidden = !foe;
  if (foe) {
    setText('foename', `${foe.boss ? `${t('hud.boss')} ` : ''}${robotName(foe.id)} · ${t('guide.strength', { n: ROBOTS[foe.id].tier })}`);
    setText('foestats', `${game.sealed(foe) ? `${t('hud.sealed')} · ` : ''}${t('guide.hp')} ${Math.ceil(foe.hp)} · ${t('guide.power')} ${Math.round(values(foe.id).power)}`);
    $('foe').style.borderColor = COMPARE[compare(foe.id, p.id)];
  }
  const c = game.context;
  $('use').hidden = !c;
  if (c) setText('use', {
    shaft: () => t('hud.shaftTo', { name: sectionName(c.shaft.link) }), console: () => t('hud.console'),
    core: () => t('hud.core'), service: () => t('hud.service', { gift: t(`gifts.${c.service.gift}`) }),
  }[c.kind]());
}

// --- Hauptschleife ---------------------------------------------------------
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, Math.max(0, (now - prev) / 1000));
  prev = now;
  clock += dt;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (messageTimer > 0 && (messageTimer -= dt) <= 0) $('message').classList.remove('show');

  if (!game) { input.pulses.clear(); drawTitleScene(ctx, W, H, clock); return; }
  if (mode === 'play') {
    const ox = W / 2 - cam.x * tile, oy = H / 2 - cam.y * tile;
    let command = input.read({ x: game.player.x * tile + ox, y: game.player.y * tile + oy });
    if (command.mute) toggleAudio();
    if (command.pause && !game.over) { showPause(); return; }
    acc += dt;
    while (acc >= STEP && mode === 'play') {
      acc -= STEP;
      game.update(STEP, command);
      command = { ...command, couple: false, use: false, item: null };
      for (const e of game.events.splice(0)) handle(e);
    }
    for (const e of game.events.splice(0)) handle(e);
    if (hint > 0 && (hint -= dt) <= 0) say(t('msg.hint2'), 3.5);
    if (endTimer > 0 && (endTimer -= dt) <= 0) { mode = 'end'; showEnd(); }
  }
  if (mode === 'duel') {
    if (input.pulses.has('pause')) { showPause(); return; }
    input.pulses.clear();
    for (const code of input.padCodes()) duelView.key(code);
    duelView.update(dt);
    if (duelView) { duelView.draw(ctx, W, H); return; }
    for (const e of game.events.splice(0)) handle(e);
  }
  if (mode === 'pause') {
    if (input.pulses.has('pause')) { input.pulses.clear(); resume(); return; }
    input.pulses.clear();
    if (duelView) { duelView.draw(ctx, W, H); return; }
  }
  drawPlay(mode === 'pause' ? 0 : dt);
  updateHud();
}

initLanguage();
resize();
showTitle();
if (new URLSearchParams(location.search).has('install')) { // aus dem Samsung-Browser hierher geschickt
  history.replaceState(null, '', location.pathname);
  if (offersInstall()) showInstall();
}
if (device !== 'app') {
  watchInstall((done) => {
    if (done) installed = true;
    if ($('install') && !done) showInstall();
    else if ($('install') || document.querySelector('#menu.title')) showTitle();
  });
} else findUpdate().then((found) => { update = found; if (found && document.querySelector('#menu.title')) showTitle(); });
syncOnline(); // reicht Partien nach, die ohne Netz entstanden sind
requestAnimationFrame(frame);
if (new URLSearchParams(location.search).has('debug')) window.kaltlicht = { get game() { return game; }, get mode() { return mode; }, get duel() { return duelView; } };
