import test from 'node:test';
import assert from 'node:assert/strict';
import { createAudio, SONGS, SOUND_NAMES } from '../src/audio.js';

const NAMES = ('shoot_bolt shoot_arc shoot_burst shoot_lance hit hurt explode door shaft well couple_on couple_fail '
  + 'duel_place duel_flip duel_win duel_lose duel_tick clear console cool_warning gameover victory ui').split(' ');
const MODES = ['title', 'cold', 'warm', 'duel'];

// Kleiner Nachbau von WebAudio: prüft Zeiten und zählt laufende Quellen.
class Param {
  constructor() { this.value = 0; }
}
for (const m of ['setValueAtTime', 'linearRampToValueAtTime', 'exponentialRampToValueAtTime', 'setTargetAtTime',
  'cancelScheduledValues', 'cancelAndHoldAtTime']) {
  Param.prototype[m] = (...a) => { for (const x of a) assert.ok(Number.isFinite(x) && x >= -100, `${m}(${a})`); };
}
class FakeContext {
  static all = [];
  constructor() {
    this.currentTime = 0; this.state = 'suspended'; this.sampleRate = 8000; this.sources = new Set();
    this.connected = 0; this.started = 0; this.destination = this.node();
    FakeContext.all.push(this);
  }
  node(extra) {
    const ctx = this, n = { live: false };
    for (const k of ['gain', 'frequency', 'detune', 'pan', 'delayTime', 'threshold', 'knee', 'ratio', 'attack', 'release']) n[k] = new Param();
    n.connect = () => { if (!n.live) { n.live = true; ctx.connected++; } };
    n.disconnect = () => { if (n.live) { n.live = false; ctx.connected--; } };
    return Object.assign(n, extra);
  }
  source() {
    const n = this.node({ setPeriodicWave() {}, start: () => { this.started++; this.sources.add(n); }, stop: (t) => { n.end = t; } });
    return n;
  }
  advance(dt) {
    this.currentTime += dt;
    for (const s of [...this.sources]) if (s.end <= this.currentTime) { this.sources.delete(s); s.onended?.(); }
  }
  createOscillator() { return this.source(); }
  createBufferSource() { return this.source(); }
  createBuffer(c, n) { const d = new Float32Array(n); return { getChannelData: () => d }; }
  createPeriodicWave() { return {}; }
  async resume() { this.state = 'running'; }
  async suspend() { this.state = 'suspended'; }
}
for (const k of ['Gain', 'BiquadFilter', 'StereoPanner', 'Delay', 'DynamicsCompressor', 'WaveShaper']) {
  FakeContext.prototype[`create${k}`] = function () { return this.node(); };
}

function withBrowser(t, { stored = null } = {}) {
  const store = new Map(stored === null ? [] : [['kaltlicht.muted', stored]]);
  const doc = { hidden: false, addEventListener(_, fn) { this.fn = fn; } };
  const values = { AudioContext: FakeContext, document: doc,
    localStorage: { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) } };
  const before = Object.keys(values).map((k) => [k, Object.getOwnPropertyDescriptor(globalThis, k)]);
  for (const [k, value] of Object.entries(values)) Object.defineProperty(globalThis, k, { value, configurable: true, writable: true });
  t.mock.timers.enable({ apis: ['setTimeout'] });
  FakeContext.all.length = 0;
  t.after(() => {
    for (const [k, d] of before) { if (d) Object.defineProperty(globalThis, k, d); else delete globalThis[k]; }
  });
  const pass = (sec) => {
    for (let s = 0; s < sec; s += 0.07) { FakeContext.all[0].advance(0.07); t.mock.timers.tick(70); }
  };
  return { store, doc, pass, get ctx() { return FakeContext.all[0]; } };
}

test('ohne AudioContext still und fehlerfrei', () => {
  const a = createAudio();
  a.unlock(); a.unlock();
  for (const n of [...NAMES, 'gibtsnicht']) a.play(n, { pan: 1, gain: 0.5 });
  for (const m of [...MODES, 'off']) a.music(m);
  a.setMusic(false); assert.equal(a.musicOn, false); assert.equal(a.sfxOn, true);
  a.setMusic(true); assert.equal(a.musicOn, true);
});

test('alle Namen des Bauplans sind vorhanden', () => {
  assert.deepEqual([...SOUND_NAMES].sort(), [...NAMES].sort());
});

test('Stücke liefern gültige Töne, cold ist lang, warm hat eine eigene Melodie', () => {
  const lead = {};
  for (const [name, s] of Object.entries(SONGS)) {
    let count = 0;
    lead[name] = [];
    for (let i = 0; i < s.steps; i++) s.render(i, (ins, midi, len, vel, pan) => {
      count++;
      assert.ok(midi > 20 && midi < 115 && len > 0 && vel > 0 && vel <= 1 && Math.abs(pan) <= 1, `${name} ${i} ${ins}`);
      if (ins === 'lead' || ins === 'bell') lead[name].push([i, midi]);
    });
    assert.ok(count > 20);
  }
  assert.ok(SONGS.cold.steps * SONGS.cold.stepDur > 90);
  assert.ok(lead.title.length > 20 && lead.warm.length > 20);
  assert.notDeepEqual(lead.title.map((n) => n[0]), lead.warm.map((n) => n[0]));
});

test('music vor unlock startet danach; unlock ist idempotent', (t) => {
  const b = withBrowser(t), a = createAudio();
  a.music('title');
  assert.equal(b.ctx, undefined);
  a.unlock(); a.unlock(); a.unlock();
  assert.equal(FakeContext.all.length, 1);
  b.pass(3);
  assert.ok(b.ctx.started > 5);
});

test('Wechsel und Effekte hinterlassen keine Stimmen, Knoten oder Zeitgeber', async (t) => {
  const b = withBrowser(t), a = createAudio();
  a.unlock(); await null;
  const idle = b.ctx.connected;
  for (let r = 0; r < 12; r++) for (const m of MODES) { a.music(m); b.pass(0.3); }
  for (const n of NAMES) { a.play(n, { pan: 0.4 }); b.pass(0.1); }
  a.music('off'); b.pass(8);
  assert.equal(b.ctx.sources.size, 0);
  assert.equal(b.ctx.connected, idle);
  const n = b.ctx.started; b.pass(2);
  assert.equal(b.ctx.started, n);
});

test('Stimmenzahl bleibt begrenzt', async (t) => {
  const b = withBrowser(t), a = createAudio();
  a.unlock(); await null; a.music('duel');
  let most = 0;
  for (let i = 0; i < 200; i++) {
    for (const n of NAMES) a.play(n, { pan: NaN, gain: 9 });
    most = Math.max(most, b.ctx.sources.size);
    b.pass(0.07);
  }
  // gestohlene Effektstimmen klingen noch wenige Millisekunden aus
  assert.ok(most <= 28 + 44 + 60, `höchstens ${most}`);
  a.music('off'); b.pass(8);
  assert.equal(b.ctx.sources.size, 0);
});

test('verborgenes Dokument hält Ton und Planung an', async (t) => {
  const b = withBrowser(t), a = createAudio();
  a.unlock(); a.music('duel'); await null;
  b.doc.hidden = true; b.doc.fn();
  assert.equal(b.ctx.state, 'suspended');
  const n = b.ctx.started;
  t.mock.timers.tick(5000); a.play('ui'); a.unlock();
  assert.equal(b.ctx.started, n);
  assert.equal(b.ctx.state, 'suspended');
  b.doc.hidden = false; b.doc.fn();
  assert.equal(b.ctx.state, 'running');
  b.pass(1);
  assert.ok(b.ctx.started > n);
});

test('Musik und Geräusche schalten getrennt, die alte Stummschaltung wird übernommen', async (t) => {
  const b = withBrowser(t, { stored: '1' }), a = createAudio();
  assert.equal(a.musicOn, false); assert.equal(a.sfxOn, false);
  a.music('warm'); a.unlock(); await null; a.play('ui');
  assert.equal(b.ctx.started, 0);
  a.setSfx(true); a.play('ui');
  const effects = b.ctx.started;
  assert.ok(effects > 0);
  a.setMusic(true);
  assert.equal(b.store.get('kaltlicht.musicOff'), '0');
  b.pass(1); assert.ok(b.ctx.started > effects);
  a.setSfx(false); a.setMusic(false); b.pass(1);
  assert.equal(b.store.get('kaltlicht.sfxOff'), '1');
  assert.equal(b.ctx.sources.size, 0);
});

test('gesperrter Speicher stört nicht', (t) => {
  withBrowser(t);
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, get() { throw new Error('gesperrt'); } });
  const a = createAudio();
  a.setMusic(false);
  assert.equal(a.musicOn, false);
});
