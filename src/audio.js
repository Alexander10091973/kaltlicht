// Klang für Kaltlicht: alles synthetisch über WebAudio, eigene Komposition.
// Ohne AudioContext (z. B. in node) sind alle Aufrufe stille Leerläufe.

const MUSIC_KEY = 'kaltlicht.musicOff', SFX_KEY = 'kaltlicht.sfxOff';
const OLD_KEY = 'kaltlicht.muted'; // bis 1.1 gab es nur einen Schalter
const SFX_LEVEL = 0.65;
const LOOKAHEAD = 0.25;   // Sekunden, die im Voraus geplant werden
const TICK_MS = 70;
const FADE = 1.1;
const MAX_SFX = 28;
const MAX_MUSIC = 44;

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);

// ---------------------------------------------------------------- Komposition
// Melodien stehen als Tonleiterstufen (0 = Grundton). Dasselbe Motiv erklingt
// in title, cold und duel. warm hat eine eigene, ruhige Melodie in Dur. "." hält, "-" schweigt.

const MINOR = [0, 2, 3, 5, 7, 8, 10];
const MAJOR = [0, 2, 4, 5, 7, 9, 11];
const ROOT = 64; // e'

const pitch = (scale, d) => ROOT + 12 * Math.floor(d / 7) + scale[((d % 7) + 7) % 7];

/** "4 . . 1" -> Map(Schritt -> {d, len}) */
function line(bars) {
  const tokens = bars.join(' ').trim().split(/\s+/);
  const out = new Map();
  let last = null;
  tokens.forEach((tok, i) => {
    if (tok === '.') { if (last) last.len++; }
    else if (tok === '-') last = null;
    else out.set(i, last = { d: Number(tok), len: 1 });
  });
  return out;
}

const MOTIF = [
  '4 . . 1 2 . . .', '3 . 6 . 4 . . .', '5 . . 4 2 . 0 .', '1 . . . . . . -',
  '4 . . 1 2 . . .', '3 . 6 . 8 . . 7', '5 . 3 . 4 . 1 .',
];
const BRIDGE = [
  '2 . . 4 7 . . .', '6 . 4 . 1 . . 2', '3 . . 2 3 . 5 .', '4 . . . . . . -',
  '2 . . 4 7 . . 8', '8 . 6 . 3 . . 4', '1 . 2 . 1 . -1 .', '0 . . . . . . -',
];
const titleLead = line([...MOTIF, '1 . . . . . . -', ...BRIDGE]);
const titleChords = [0, 6, 5, 4, 0, 6, 3, 4, 5, 2, 3, 0, 5, 6, 4, 0];
const RIPPLE = [0, 2, 4, 7, 4, 2, 4, 2];

// emit(instrument, midi, längeInSchritten, lautstärke, pan)
function ballad(scale, lead, chords) {
  return (s, emit) => {
    const bar = Math.floor(s / 8), i = s % 8, c = chords[bar];
    if (i === 0) {
      emit('bass', pitch(scale, c - 14), 5, 0.8, 0);
      [0, 2, 4].forEach((k, n) => emit('pad', pitch(scale, c - 7 + k), 7.4, 0.55, (n - 1) * 0.4));
    }
    if (i === 6 && bar % 2) emit('bass', pitch(scale, c - 10), 1.6, 0.5, 0);
    if (bar >= 2) {
      emit('pluck', pitch(scale, c + RIPPLE[i]), 1, i % 4 ? 0.34 : 0.48, i % 2 ? 0.35 : -0.35);
    }
    const n = lead.get(s);
    if (n) emit('lead', pitch(scale, n.d), n.len, 0.8, 0);
  };
}

// Wärme: wiegender Dreiertakt, weiche Glockentöne und viel Luft zwischen den Phrasen.
const warmLead = line([
  '2 . . 4 . 5', '4 . . . - -', '1 . . 2 . 4', '2 . . . - -',
  '0 . . 2 . 5', '6 . 5 4 . .', '3 . . 2 . 1', '1 . . . - -',
  '2 . . 4 . 5', '4 . . . - -', '1 . . 2 . 4', '2 . . . - -',
  '0 . . 2 . 5', '4 . 2 1 . .', '0 . . . . .', '- - - - - -',
  '5 . . 7 . .', '6 . 4 2 . .', '3 . . 5 . 4', '4 . . . - -',
  '5 . . 7 . 8', '9 . . 7 . .', '5 . . 3 . 4', '4 . . . - -',
  '- - - - - -', '- - - - - -', '- - - - - -', '- - - - - -',
  '2 . . 4 . 5', '7 . . . . .', '4 . 2 1 . .', '0 . . . . -',
]);
const warmChords = [0, 5, 4, 2, 3, 4, 1, 4, 0, 5, 4, 2, 3, 4, 0, 0, 3, 2, 1, 4, 5, 0, 3, 4, 5, 3, 0, 4, 0, 5, 4, 0];

function warm(s, emit) {
  const bar = Math.floor(s / 6), i = s % 6, c = warmChords[bar];
  if (i === 0) {
    emit('bass', pitch(MAJOR, c - 14), 4, 0.6, 0);
    [0, 2, 4].forEach((k, n) => emit('pad', pitch(MAJOR, c - 7 + k), 5.6, 0.6, (n - 1) * 0.4));
  }
  if (i === 2 || i === 4) emit('glow', pitch(MAJOR, c - 7 + (i === 2 ? 4 : 7)), 1.6, 0.3, i === 2 ? -0.4 : 0.4);
  const n = warmLead.get(s);
  if (n) emit('bell', pitch(MAJOR, n.d), n.len, 0.8, 0);
}

// Kälte: fast zwei Minuten, nur Eisdröhnen, Tropfen und Bruchstücke des Motivs.
const coldDrone = [0, 0, 5, 4, 0, 3, 1, 4];
const coldPips = new Map([
  ...[[20, 4], [23, 1], [24, 2]],
  ...[[74, 3], [76, 6]],
  ...[[116, 4], [119, 1], [120, 2], [128, 5]],
  ...[[171, 8], [174, 7]],
  ...[[204, 5], [207, 4], [209, 2], [212, 1]],
  ...[[238, 4], [241, 1]],
].map(([s, d]) => [s, d]));

function cold(s, emit) {
  if (s % 32 === 0) {
    const c = coldDrone[s / 32];
    emit('drone', pitch(MINOR, c - 14), 34, 1, 0);
    emit('drone', pitch(MINOR, c - 10) + 0.09, 33, 0.55, -0.4);
    emit('drone', pitch(MINOR, c - 7) - 0.07, 32, 0.4, 0.4);
  }
  if (s % 16 === 8) { emit('thump', 38, 1, 0.6, 0); }
  if (s % 16 === 9) { emit('thump', 36, 1, 0.35, 0); }
  if (s % 37 === 11) emit('drip', 100 + (s % 5) * 2, 1, 0.5, 0.6);
  if (s % 53 === 29) emit('drip', 95 + (s % 3) * 3, 1, 0.4, -0.6);
  const p = coldPips.get(s);
  if (p !== undefined) emit('pip', pitch(MINOR, p + 7), 3, 0.7, (s % 3 - 1) * 0.3);
}

// Duell: Sechzehntel, treibender Bass, Motiv in halber Dauer.
const duelChords = [0, 0, 5, 6, 0, 0, 3, 4, 5, 5, 6, 6, 3, 3, 4, 4];
const duelLead = line([
  '- - - - - - - - - - - - - - - -', '- - - - - - - - - - - - 1 . 2 .',
  '4 . . . - - 2 . 0 . . . - - - -', '3 . . . - - 1 . 3 . 4 . 6 . . .',
  '4 . . 1 2 . . . - - 4 . . 1 2 .', '4 . . 1 2 . 4 . 7 . . . 6 . 4 .',
  '5 . . 3 5 . . . 7 . . 5 3 . . .', '4 . . . 6 . . . 8 . . . . . - -',
  '9 . . 7 9 . . . 7 . 5 . 4 . . .', '5 . . 4 2 . . . 0 . 2 . 4 . . .',
  '6 . . 3 6 . . . 8 . 6 . 3 . . .', '8 . . 6 8 . . . 10 . . . 8 . . .',
  '7 . . 5 3 . . . 5 . . 3 2 . 3 .', '5 . . . . . 7 . 5 . 3 . 2 . 3 .',
  '4 . . 1 4 . . 1 4 . 6 . 8 . . .', '6 . . . 4 . . . 1 . . . - - - -',
]);
const duelBass = [0, null, 0, 7, null, 0, 7, null, 0, null, 0, 7, null, 0, 4, 7];
const duelArp = [0, 2, 4, 7, 2, 4, 7, 9, 0, 2, 4, 7, 9, 7, 4, 2];

function duel(s, emit) {
  const bar = Math.floor(s / 16), i = s % 16, c = duelChords[bar];
  const b = duelBass[i];
  if (b !== null) emit('drive', pitch(MINOR, c - 14 + b), 0.9, i % 8 ? 0.7 : 0.9, 0);
  if (i % 4 === 0 || (i === 14 && bar % 2)) emit('kick', 48, 1, 0.9, 0);
  if (i % 8 === 4) emit('snare', 60, 1, 0.6, 0.1);
  if (i % 4 === 2 || (i % 2 && bar % 4 === 3)) emit('hat', 60, 1, i % 4 === 2 ? 0.5 : 0.28, 0.25);
  emit('arp', pitch(MINOR, c + duelArp[i]), 0.8, bar < 2 ? 0.4 : 0.3, i % 2 ? 0.45 : -0.45);
  const n = duelLead.get(s);
  if (n) emit('blade', pitch(MINOR, n.d), n.len, 0.75, 0);
}

/** Stücke als reine Daten: stepDur in Sekunden, steps bis zur Wiederholung. */
export const SONGS = {
  title: { stepDur: 30 / 80, steps: 128, level: 0.62, render: ballad(MINOR, titleLead, titleChords) },
  warm: { stepDur: 0.31, steps: 192, level: 0.4, render: warm },
  cold: { stepDur: 30 / 66, steps: 256, level: 0.34, render: cold },
  duel: { stepDur: 15 / 138, steps: 256, level: 0.44, render: duel },
};

// ---------------------------------------------------------------- Instrumente
// Jedes liefert Stimmenparameter; f = Frequenz, d = Notendauer in Sekunden.
const INSTRUMENTS = {
  bass: (f, d) => ({ wave: 'triangle', freq: f, dur: d, attack: 0.012, release: 0.2, gain: 0.34, sustain: 0.6 }),
  pad: (f, d) => ({ wave: 'soft', freq: f, dur: d, attack: 0.5, release: 0.7, gain: 0.085, cutoff: 1100 }),
  pluck: (f, d) => ({ wave: 'p25', freq: f, dur: d * 0.5, attack: 0.004, release: 0.25, gain: 0.1, sustain: 0.25, cutoff: 2600, cutoffTo: 700 }),
  lead: (f, d) => ({ wave: 'p25', freq: f, dur: d * 0.92, attack: 0.02, release: 0.22, gain: 0.17, sustain: 0.55, cutoff: 2400, vibrato: d > 0.6 }),
  bell: (f, d) => ({ wave: 'triangle', freq: f, dur: d * 0.6, attack: 0.015, release: 0.7, gain: 0.3, sustain: 0.35, cutoff: 1800 }),
  glow: (f, d) => ({ wave: 'sine', freq: f, dur: d * 0.4, attack: 0.02, release: 0.5, gain: 0.16, sustain: 0.4 }),
  drone: (f, d) => ({ wave: 'soft', freq: f, dur: d, attack: 3.2, release: 2.4, gain: 0.09, cutoff: 260, cutoffTo: 620 }),
  thump: (f) => ({ wave: 'sine', freq: hz(50), to: hz(38), dur: 0.12, release: 0.25, gain: 0.22 }),
  drip: (f) => ({ wave: 'sine', freq: f, to: f * 1.12, dur: 0.02, release: 0.12, gain: 0.07 }),
  pip: (f, d) => ({ wave: 'p12', freq: f, dur: d * 0.3, attack: 0.01, release: 0.7, gain: 0.085, sustain: 0.4, cutoff: 1900 }),
  drive: (f, d) => ({ wave: 'p50', freq: f, dur: d * 0.8, release: 0.05, gain: 0.2, sustain: 0.5, cutoff: 900, cutoffTo: 380 }),
  arp: (f, d) => ({ wave: 'p12', freq: f, dur: d * 0.5, release: 0.08, gain: 0.12, sustain: 0.4, cutoff: 3200 }),
  blade: (f, d) => ({ wave: 'p25', freq: f, dur: d * 0.88, attack: 0.008, release: 0.1, gain: 0.17, sustain: 0.6, cutoff: 3000, vibrato: d > 0.35 }),
  kick: () => ({ wave: 'sine', freq: 150, to: 48, dur: 0.05, release: 0.12, gain: 0.42 }),
  snare: () => ({ wave: 'noise', dur: 0.02, release: 0.12, gain: 0.17, filter: 'bandpass', cutoff: 1900 }),
  hat: () => ({ wave: 'noise', dur: 0.008, release: 0.04, gain: 0.09, filter: 'highpass', cutoff: 7000 }),
};

// ---------------------------------------------------------------- Effekte
// Erhalten v(Parameter) und j = kleine zufällige Tonhöhenabweichung um 1.
const run = (v, notes, step, p) => notes.forEach((m, i) => v({ ...p, at: i * step, freq: hz(m) }));

const SFX = {
  shoot_bolt: (v, j) => {
    v({ wave: 'p25', freq: 720 * j, to: 250 * j, dur: 0.03, release: 0.06, gain: 0.19, cutoff: 2600, cutoffTo: 900 });
  },
  shoot_arc: (v, j) => {
    v({ wave: 'p12', freq: 330 * j, arp: [1, 1.5, 1.2, 1.8], arpRate: 0.018, dur: 0.07, release: 0.06, gain: 0.19, cutoff: 2300 });
    v({ wave: 'noise', dur: 0.03, release: 0.07, gain: 0.07, filter: 'bandpass', cutoff: 3000 * j });
  },
  shoot_burst: (v, j) => {
    v({ wave: 'p50', freq: 430 * j, to: 190 * j, dur: 0.02, release: 0.04, gain: 0.15, cutoff: 1800 });
    v({ wave: 'noise', dur: 0.008, release: 0.035, gain: 0.12, filter: 'bandpass', cutoff: 1700 * j });
  },
  shoot_lance: (v, j) => {
    v({ wave: 'triangle', freq: 980 * j, to: 140 * j, dur: 0.1, release: 0.14, gain: 0.32 });
    v({ wave: 'p12', freq: 490 * j, to: 70 * j, dur: 0.09, release: 0.12, gain: 0.13, cutoff: 1600 });
  },
  hit: (v, j) => {
    v({ wave: 'noise', dur: 0.012, release: 0.06, gain: 0.22, filter: 'bandpass', cutoff: 1300 * j });
    v({ wave: 'triangle', freq: 300 * j, to: 130 * j, dur: 0.02, release: 0.07, gain: 0.3 });
  },
  hurt: (v, j) => {
    v({ wave: 'p50', freq: 210 * j, to: 95 * j, dur: 0.09, release: 0.12, gain: 0.24, cutoff: 1300, cutoffTo: 400 });
    v({ wave: 'noise', dur: 0.04, release: 0.1, gain: 0.14, cutoff: 1100 });
  },
  explode: (v, j) => {
    v({ wave: 'noise', dur: 0.09, release: 0.5, gain: 0.5, cutoff: 2600 * j, cutoffTo: 160, send: 0.3 });
    v({ wave: 'sine', freq: 130 * j, to: 36, dur: 0.1, release: 0.35, gain: 0.45 });
    v({ wave: 'p50', freq: 240 * j, arp: [1, 0.7, 0.84, 0.5], arpRate: 0.03, dur: 0.12, release: 0.1, gain: 0.08, cutoff: 1200 });
  },
  door: (v, j) => {
    v({ wave: 'noise', dur: 0.09, attack: 0.03, release: 0.12, gain: 0.13, filter: 'bandpass', cutoff: 500 * j, cutoffTo: 1300 });
    v({ wave: 'triangle', freq: 95 * j, to: 150 * j, dur: 0.1, attack: 0.02, release: 0.08, gain: 0.2 });
  },
  shaft: (v) => {
    v({ wave: 'soft', freq: 110, to: 440, dur: 0.6, attack: 0.1, release: 0.4, gain: 0.26, cutoff: 500, cutoffTo: 2000, send: 0.4 });
    v({ wave: 'noise', dur: 0.5, attack: 0.2, release: 0.4, gain: 0.12, filter: 'bandpass', cutoff: 400, cutoffTo: 1800 });
    v({ wave: 'triangle', at: 0.62, freq: hz(76), dur: 0.05, release: 0.4, gain: 0.2, send: 0.5 });
  },
  well: (v, j) => {
    v({ wave: 'sine', freq: 230 * j, to: 390 * j, dur: 0.07, attack: 0.02, release: 0.12, gain: 0.2 });
    v({ wave: 'sine', at: 0.09, freq: 310 * j, to: 520 * j, dur: 0.06, attack: 0.02, release: 0.16, gain: 0.17, send: 0.3 });
  },
  couple_on: (v) => {
    run(v, [52, 59, 64, 66, 71], 0.055, { wave: 'p25', dur: 0.05, release: 0.14, gain: 0.17, cutoff: 2200, send: 0.4 });
    v({ wave: 'soft', freq: hz(40), to: hz(52), dur: 0.3, attack: 0.05, release: 0.3, gain: 0.22, cutoff: 900 });
  },
  couple_fail: (v) => {
    run(v, [63, 58, 52], 0.08, { wave: 'p50', dur: 0.05, release: 0.09, gain: 0.17, cutoff: 1300 });
    v({ wave: 'noise', at: 0.2, dur: 0.03, release: 0.16, gain: 0.14, cutoff: 900 });
  },
  duel_place: (v, j) => {
    v({ wave: 'triangle', freq: 520 * j, to: 390 * j, dur: 0.02, release: 0.1, gain: 0.34 });
    v({ wave: 'sine', freq: 1560 * j, dur: 0.01, release: 0.2, gain: 0.09, send: 0.4 });
  },
  duel_flip: (v, j) => {
    v({ wave: 'p25', freq: 390 * j, arp: [1, 1.335, 1.68, 2], arpRate: 0.028, dur: 0.11, release: 0.12, gain: 0.18, cutoff: 2800, send: 0.3 });
  },
  duel_win: (v) => {
    run(v, [64, 68, 71, 75, 76, 80], 0.085, { wave: 'p25', dur: 0.08, release: 0.3, gain: 0.17, cutoff: 2600, send: 0.4 });
    v({ wave: 'soft', at: 0.42, freq: hz(52), dur: 0.5, attack: 0.05, release: 0.6, gain: 0.24, cutoff: 1200 });
    v({ wave: 'soft', at: 0.42, freq: hz(59), dur: 0.5, attack: 0.05, release: 0.6, gain: 0.17, cutoff: 1200 });
  },
  duel_lose: (v) => {
    run(v, [71, 66, 67, 60, 58], 0.12, { wave: 'p50', dur: 0.09, release: 0.2, gain: 0.16, cutoff: 1500, send: 0.3 });
    v({ wave: 'triangle', at: 0.48, freq: hz(46), to: hz(40), dur: 0.35, release: 0.4, gain: 0.32 });
  },
  duel_tick: (v) => v({ wave: 'triangle', freq: 1050, to: 900, dur: 0.012, release: 0.045, gain: 0.24 }),
  clear: (v) => {
    // Anfang der warmen Melodie: die Sektion taut auf.
    [[68, 0], [71, 0.24], [73, 0.4], [76, 0.64]].forEach(([m, at]) =>
      v({ wave: 'triangle', at, freq: hz(m), dur: m === 76 ? 0.5 : 0.12, attack: 0.01, release: m === 76 ? 0.8 : 0.25, gain: 0.3, cutoff: 2600, send: 0.5 }));
    [52, 59, 64, 68].forEach((m, i) =>
      v({ wave: 'soft', at: 0.36 + i * 0.05, freq: hz(m), dur: 0.9, attack: 0.25, release: 0.9, gain: 0.13, cutoff: 700, cutoffTo: 1800 }));
  },
  console: (v) => run(v, [76, 71, 78], 0.06, { wave: 'p12', dur: 0.03, release: 0.07, gain: 0.18, cutoff: 3000, send: 0.2 }),
  cool_warning: (v) => {
    v({ wave: 'triangle', freq: hz(77), dur: 0.08, attack: 0.008, release: 0.12, gain: 0.26 });
    v({ wave: 'triangle', at: 0.16, freq: hz(76), dur: 0.1, attack: 0.008, release: 0.2, gain: 0.26, send: 0.3 });
  },
  gameover: (v) => {
    [[71, 0], [66, 0.36], [67, 0.54], [64, 1.0], [59, 1.4]].forEach(([m, at]) =>
      v({ wave: 'p25', at, freq: hz(m), dur: 0.3, attack: 0.015, release: 0.5, gain: 0.17, cutoff: 1600, send: 0.4 }));
    v({ wave: 'soft', at: 0.9, freq: hz(40), to: hz(38.5), dur: 1.3, attack: 0.3, release: 1, gain: 0.3, cutoff: 700, cutoffTo: 200 });
  },
  victory: (v) => {
    [[71, 0], [66, 0.24], [68, 0.32], [69, 0.64], [75, 0.8], [71, 0.96], [76, 1.28], [80, 1.44], [83, 1.6]].forEach(([m, at]) =>
      v({ wave: 'p25', at, freq: hz(m), dur: m === 83 ? 0.8 : 0.13, attack: 0.008, release: m === 83 ? 0.9 : 0.22, gain: 0.17, cutoff: 2800, send: 0.4 }));
    [[52, 0], [47, 0.64], [52, 1.28]].forEach(([m, at]) =>
      v({ wave: 'triangle', at, freq: hz(m), dur: 0.5, release: 0.3, gain: 0.3 }));
    [59, 64, 68].forEach((m) =>
      v({ wave: 'soft', at: 1.28, freq: hz(m), dur: 1.1, attack: 0.15, release: 1, gain: 0.12, cutoff: 1600 }));
  },
  ui: (v) => v({ wave: 'triangle', freq: 660, to: 880, dur: 0.02, release: 0.05, gain: 0.24 }),
};
export const SOUND_NAMES = Object.keys(SFX);
const VARIED = { shoot_bolt: 0.06, shoot_arc: 0.07, shoot_burst: 0.08, shoot_lance: 0.05 };

// ---------------------------------------------------------------- Ausgabe

function readOff(key) {
  try { return (globalThis.localStorage?.getItem(key) ?? globalThis.localStorage?.getItem(OLD_KEY)) === '1'; } catch { return false; }
}
function writeOff(key, b) {
  try { globalThis.localStorage?.setItem(key, b ? '1' : '0'); } catch { /* privater Modus */ }
}

/** Pulswelle mit Tastverhältnis; obere Obertöne sanft gedämpft, damit nichts sägt. */
function pulseWave(ctx, duty) {
  const n = 28, re = new Float32Array(n), im = new Float32Array(n);
  for (let k = 1; k < n; k++) re[k] = (2 / (k * Math.PI)) * Math.sin(k * Math.PI * duty) * Math.exp(-k / 16);
  return ctx.createPeriodicWave(re, im);
}
function softWave(ctx) {
  return ctx.createPeriodicWave(new Float32Array(7), new Float32Array([0, 1, 0.32, 0.2, 0.09, 0.06, 0.03]));
}
function noiseBuffer(ctx) {
  const buf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate), d = buf.getChannelData(0);
  let hold = 0;
  for (let i = 0; i < d.length; i++) { if (i % 2 === 0) hold = Math.random() * 2 - 1; d[i] = hold; }
  return buf;
}
/** Linear bis 0.7, darüber weich gegen 0.95: Obergrenze, die nie übersteuert. */
function ceilingCurve() {
  const n = 4097, c = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * 2 - 1, a = Math.abs(x);
    c[i] = Math.sign(x) * (a < 0.7 ? a : 0.7 + 0.25 * Math.tanh((a - 0.7) / 0.25));
  }
  return c;
}

function buildGraph(ctx) {
  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -10; limiter.knee.value = 6; limiter.ratio.value = 12;
  limiter.attack.value = 0.003; limiter.release.value = 0.16;
  const ceiling = ctx.createWaveShaper();
  ceiling.curve = ceilingCurve();
  limiter.connect(ceiling); ceiling.connect(ctx.destination);

  const delay = ctx.createDelay(1), damp = ctx.createBiquadFilter(), feedback = ctx.createGain();
  delay.delayTime.value = 0.27; damp.type = 'lowpass'; damp.frequency.value = 1900; feedback.gain.value = 0.3;
  delay.connect(damp); damp.connect(feedback); feedback.connect(delay); damp.connect(limiter);

  const sfx = ctx.createGain();
  sfx.gain.value = SFX_LEVEL;
  sfx.connect(limiter);
  return {
    limiter, delay, sfx, noise: noiseBuffer(ctx),
    waves: { p12: pulseWave(ctx, 0.125), p25: pulseWave(ctx, 0.25), p50: pulseWave(ctx, 0.5), soft: softWave(ctx) },
  };
}

export function createAudio() {
  const doc = globalThis.document;
  let musicOff = readOff(MUSIC_KEY), sfxOff = readOff(SFX_KEY);
  let ctx = null, g = null;
  let wanted = 'off';
  let player = null;      // {mode, song, out, step, next, voices}
  let timer = null;
  let resumeAsked = -1e9; // Zeitpunkt des letzten resume()
  const sfxVoices = new Set();
  const lastPlayed = new Map();
  let musicVoices = 0;

  const hidden = () => Boolean(doc?.hidden);

  /** Startet eine Stimme und räumt sie nach ihrem Ende vollständig ab. */
  function voice(p, t, out, level, pan, set, onGone) {
    const { wave, dur, release, attack = 0.003, sustain = 1 } = p;
    const end = t + attack + dur + release;
    const nodes = [];
    let src;
    if (wave === 'noise') {
      src = ctx.createBufferSource();
      src.buffer = g.noise; src.loop = true;
      src.start(t, Math.random() * 0.9);
    } else {
      src = ctx.createOscillator();
      if (g.waves[wave]) src.setPeriodicWave(g.waves[wave]); else src.type = wave;
      src.frequency.setValueAtTime(p.freq, t);
      if (p.arp) {
        for (let i = 1; i * p.arpRate < end - t; i++) {
          src.frequency.setValueAtTime(p.freq * p.arp[i % p.arp.length], t + i * p.arpRate);
        }
      } else if (p.to) src.frequency.exponentialRampToValueAtTime(p.to, end);
      if (p.vibrato) {
        const steps = Math.min(40, Math.floor((end - t - 0.3) / 0.045));
        for (let i = 0; i < steps; i++) {
          src.detune.linearRampToValueAtTime(Math.sin(i * 1.5) * Math.min(9, i), t + 0.3 + i * 0.045);
        }
      }
      src.start(t);
    }
    nodes.push(src);
    let tail = src;
    if (p.cutoff) {
      const f = ctx.createBiquadFilter();
      f.type = p.filter ?? 'lowpass';
      f.frequency.setValueAtTime(p.cutoff, t);
      if (p.cutoffTo) f.frequency.exponentialRampToValueAtTime(p.cutoffTo, end);
      tail.connect(f); nodes.push(tail = f);
    }
    const env = ctx.createGain(), peak = p.gain * level;
    env.gain.setValueAtTime(0, t);
    env.gain.linearRampToValueAtTime(peak, t + attack);
    env.gain.linearRampToValueAtTime(peak * sustain, t + attack + dur);
    env.gain.setTargetAtTime(0, t + attack + dur, release / 5);
    tail.connect(env); nodes.push(tail = env);
    if (pan && ctx.createStereoPanner) {
      const sp = ctx.createStereoPanner();
      sp.pan.value = pan;
      tail.connect(sp); nodes.push(tail = sp);
    }
    tail.connect(out);
    if (p.send) {
      const send = ctx.createGain();
      send.gain.value = p.send;
      tail.connect(send); send.connect(g.delay); nodes.push(send);
    }
    const v = { end, stop(at) { if (at < v.end) { v.end = at; src.stop(at); } } };
    src.onended = () => {
      src.onended = null;
      for (const n of nodes) n.disconnect();
      set.delete(v);
      onGone?.();
    };
    src.stop(end);
    set.add(v);
    return v;
  }

  // ------------------------------------------------------------ Musik
  function startPlayer() {
    if (!ctx || musicOff || wanted === 'off' || player) return;
    const song = SONGS[wanted], now = ctx.currentTime;
    const out = ctx.createGain(), send = ctx.createGain();
    out.gain.setValueAtTime(0, now);
    out.gain.linearRampToValueAtTime(song.level, now + FADE);
    send.gain.value = 0.22;
    out.connect(g.limiter); out.connect(send); send.connect(g.delay);
    player = { mode: wanted, song, out, send, step: 0, next: now + 0.06, voices: new Set(), dead: false };
    schedule();
  }

  function stopPlayer(fade) {
    const p = player;
    clearTimeout(timer); timer = null;
    player = null;
    if (!p) return;
    const now = ctx.currentTime, param = p.out.gain;
    if (param.cancelAndHoldAtTime) param.cancelAndHoldAtTime(now);
    else { const cur = param.value; param.cancelScheduledValues(now); param.setValueAtTime(cur, now); }
    param.linearRampToValueAtTime(0, now + fade);
    p.dead = true;
    for (const v of p.voices) v.stop(now + fade + 0.03);
    release(p);
  }

  function release(p) {
    if (p.dead && p.voices.size === 0) { p.out.disconnect(); p.send.disconnect(); }
  }

  function schedule() {
    timer = null;
    const p = player;
    if (!p || hidden()) return;
    const now = ctx.currentTime;
    if (p.next < now) p.next = now + 0.03; // nach einem Hänger nicht nachholen
    while (p.next < now + LOOKAHEAD) {
      const t = p.next;
      p.song.render(p.step, (name, midi, len, vel, pan) => {
        if (musicVoices >= MAX_MUSIC) return;
        musicVoices++;
        voice(INSTRUMENTS[name](hz(midi), len * p.song.stepDur), t, p.out, vel, pan, p.voices, () => {
          musicVoices--;
          release(p);
        });
      });
      p.step = (p.step + 1) % p.song.steps;
      p.next += p.song.stepDur;
    }
    timer = setTimeout(schedule, TICK_MS);
  }

  // ------------------------------------------------------------ Kontext
  function resume() {
    if (!ctx || ctx.state === 'running' || ctx.state === 'closed' || hidden()) return;
    resumeAsked = Date.now();
    try { ctx.resume()?.catch?.(() => {}); } catch { /* nächste Geste versucht es erneut */ }
  }

  function onVisibility() {
    if (!ctx) return;
    if (hidden()) {
      clearTimeout(timer); timer = null;
      try { ctx.suspend()?.catch?.(() => {}); } catch { /* egal */ }
    } else {
      resume();
      if (player && timer === null) schedule();
    }
  }

  function unlock() {
    if (!ctx) {
      const AC = globalThis.AudioContext ?? globalThis.webkitAudioContext;
      if (!AC) return;
      let fresh = null;
      try {
        fresh = new AC({ latencyHint: 'interactive' });
        g = buildGraph(fresh);
      } catch {
        try { fresh?.close?.()?.catch?.(() => {}); } catch { /* egal */ }
        g = null;
        return;
      }
      ctx = fresh;
      doc?.addEventListener?.('visibilitychange', onVisibility);
      resume();
      startPlayer();
    } else resume();
  }

  function play(name, { pan = 0, gain = 1 } = {}) {
    if (!ctx || sfxOff || hidden() || !Object.prototype.hasOwnProperty.call(SFX, name)) return;
    if (ctx.state !== 'running' && Date.now() - resumeAsked > 300) return;
    const level0 = Number.isFinite(gain) ? clamp(gain, 0, 1.5) : 1;
    if (level0 < 0.01) return;
    const side = Number.isFinite(pan) ? clamp(pan, -1, 1) : 0;
    const now = ctx.currentTime;
    const since = now - (lastPlayed.get(name) ?? -9);
    if (since < 0.03) return;
    lastPlayed.set(name, now);
    // Dauerfeuer tritt etwas zurück, damit es nicht nervt.
    const level = level0 * (since < 0.2 && VARIED[name] ? 0.75 : 1);
    const spread = VARIED[name] ?? 0.03;
    const jitter = 1 + (Math.random() * 2 - 1) * spread;
    SFX[name]((p) => {
      if (sfxVoices.size >= MAX_SFX) {
        // Älteste Stimme weicht; sie zählt sofort nicht mehr mit.
        const old = sfxVoices.values().next().value;
        sfxVoices.delete(old);
        old.stop(now + 0.005);
      }
      voice(p, now + 0.004 + (p.at ?? 0), g.sfx, level, side, sfxVoices);
    }, jitter);
  }

  function music(mode) {
    if (mode !== 'off' && !Object.prototype.hasOwnProperty.call(SONGS, mode)) return;
    if (mode === wanted) return;
    wanted = mode;
    if (!ctx) return;
    stopPlayer(FADE);
    startPlayer();
  }

  function setMusic(on) {
    if (on !== musicOff) return;
    musicOff = !on;
    writeOff(MUSIC_KEY, musicOff);
    if (!ctx) return;
    if (musicOff) stopPlayer(0.12); else startPlayer();
  }

  function setSfx(on) {
    if (on !== sfxOff) return;
    sfxOff = !on;
    writeOff(SFX_KEY, sfxOff);
    if (ctx) g.sfx.gain.setTargetAtTime(on ? SFX_LEVEL : 0, ctx.currentTime, 0.02);
  }

  return {
    unlock, play, music, setMusic, setSfx,
    get musicOn() { return !musicOff; },
    get sfxOn() { return !sfxOff; },
  };
}
