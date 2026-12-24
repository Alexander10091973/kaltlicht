// Spielernamen, Spielstände und Ergebnisse auf diesem Gerät. Die gemeinsame Liste ergänzt online.js.
const KEY = 'kaltlicht.scores', OLD_SAVE = 'kaltlicht.save', OLD_BEST = 'kaltlicht.best';
const MAX_RUNS = 500;
export const MAX_NAME = 16;

export const cleanName = (raw) => String(raw ?? '').replace(/\s+/g, ' ').trim().slice(0, MAX_NAME).trim();
const makeId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
const same = (a, b) => a.toLowerCase() === b.toLowerCase();

export function createScores(storage = safeStorage()) {
  const read = (key) => { try { return JSON.parse(storage.getItem(key)); } catch { return null; } };
  const write = (key, value) => { try { if (value === null) storage.removeItem(key); else storage.setItem(key, JSON.stringify(value)); } catch { /* Speicher gesperrt */ } };

  // current '' = ohne Namen; runs: {name, score, result: 'won'|'lost'|'quit'|'old', cleared, date, id, sent}
  const data = { players: [], current: '', runs: [], ...read(KEY) };
  const saveKey = (name) => (name ? `${OLD_SAVE}.${name.toLowerCase()}` : OLD_SAVE);
  const persist = () => write(KEY, data);
  if (data.runs.some((r) => !r.id)) { // Partien aus 2.2.0 hatten noch keine Kennung
    for (const run of data.runs) if (!run.id) run.id = makeId();
    persist();
  }

  /** Ein altes Einzelergebnis und der alte Spielstand gehen an den ersten Namen. */
  function adopt(name) {
    const best = read(OLD_BEST), save = read(OLD_SAVE);
    for (const run of data.runs) if (!run.name) run.name = name;
    if (best && !data.runs.some((r) => r.score >= best)) data.runs.push({ name, score: best, result: 'old', cleared: null, date: null, id: makeId() });
    if (save) { write(saveKey(name), save); write(OLD_SAVE, null); }
    write(OLD_BEST, null);
  }

  return {
    get current() { return data.current; },
    get players() { return data.players.slice(); },

    /** Meldet einen Namen an und legt ihn bei Bedarf an. Groß- und Kleinschreibung zählt nicht. */
    login(raw) {
      const name = cleanName(raw);
      if (!name) return false;
      const known = data.players.find((p) => same(p, name));
      if (!known) {
        if (!data.players.length) adopt(name);
        data.players.push(name);
      }
      data.current = known ?? name;
      persist();
      return true;
    },
    logout() { data.current = ''; persist(); },

    loadGame: () => read(saveKey(data.current)),
    saveGame: (save) => write(saveKey(data.current), save),

    /** Trägt eine beendete Partie ein. Rückgabe: war es ein neuer Bestwert dieses Namens? */
    add({ score, result, cleared, date = Date.now() }) {
      const name = data.current;
      const record = score > this.best(name);
      data.runs.push({ name, score, result, cleared, date, id: makeId() });
      if (data.runs.length > MAX_RUNS) {
        // Älteste Partie weicht, Bestwerte bleiben immer erhalten.
        const i = data.runs.findIndex((r) => r.score < this.best(r.name));
        data.runs.splice(Math.max(0, i), 1);
      }
      persist();
      return record;
    },
    best: (name) => data.runs.reduce((m, r) => (r.name === name ? Math.max(m, r.score) : m), 0),

    /** Bestenliste: ein Eintrag pro Name, höchster Bestwert zuerst. */
    ranking(runs = data.runs) {
      const rows = new Map();
      for (const r of runs) {
        const key = r.name.toLowerCase(), row = rows.get(key) ?? { name: r.name, best: 0, games: 0, wins: 0 };
        row.best = Math.max(row.best, r.score);
        row.games++;
        if (r.result === 'won') row.wins++;
        rows.set(key, row);
      }
      return [...rows.values()].sort((a, b) => b.best - a.best);
    },
    /** Historie, neueste Partie zuerst; ohne Namen alle. */
    history: (name = null, runs = data.runs) => runs.filter((r) => name === null || same(r.name, name)).reverse(),

    runs: () => data.runs.slice(),
    /** Partien mit Namen, die noch nicht in der gemeinsamen Liste stehen. */
    pending: () => data.runs.filter((r) => r.name && !r.sent).map(({ id, name, score, result, cleared, date }) => ({ id, name, score, result, cleared, date })),
    markSent(ids) {
      for (const run of data.runs) if (ids.includes(run.id)) run.sent = true;
      persist();
    },
  };
}

export function safeStorage() {
  try { return globalThis.localStorage ?? memory(); } catch { return memory(); }
}
function memory() {
  const map = new Map();
  return { getItem: (k) => map.get(k) ?? null, setItem: (k, v) => map.set(k, v), removeItem: (k) => map.delete(k) };
}
