// Gemeinsame Bestenliste: Ergebnisse liegen als results/JJJJ-MM.json in einem privaten GitHub-Repo.
// Den Zugang gibt ein Token, den man auf dem Gerät einträgt. Er steht nie im Quelltext.
export const REPO = 'Alexander10091973/bot-control-ergebnisse';
const API = `https://api.github.com/repos/${REPO}`;
const TOKEN = 'kaltlicht.token';
const TRIES = 4, TIMEOUT = 20000;

/** code: offline | token | denied | missing | limit | error (Texte unter online.errors) */
export class OnlineError extends Error {
  constructor(code, detail = '') { super(`${code} ${detail}`.trim()); this.code = code; }
}

export function toBase64(text) {
  let bin = '';
  for (const byte of new TextEncoder().encode(text)) bin += String.fromCharCode(byte);
  return btoa(bin);
}

const fileOf = (run) => (run.date ? new Date(run.date).toISOString().slice(0, 7) : 'frueher');
const RESULTS = ['won', 'lost', 'quit', 'old'];
const valid = (r) => r && typeof r.id === 'string' && typeof r.name === 'string' && r.name && Number.isFinite(r.score) && RESULTS.includes(r.result);

export function createOnline(scores, storage, fetcher = (...args) => fetch(...args)) {
  let token = '';
  try { token = storage.getItem(TOKEN) || ''; } catch { /* Speicher gesperrt */ }
  let remote = [], syncedAt = null, running = null;

  async function call(path, { accept = 'application/vnd.github+json', ...options } = {}, key = token) {
    const abort = new AbortController(), timer = setTimeout(() => abort.abort(), TIMEOUT);
    try {
      const res = await fetcher(`${API}${path}`, {
        cache: 'no-store', signal: abort.signal, ...options,
        headers: { Accept: accept, Authorization: `Bearer ${key}`, 'X-GitHub-Api-Version': '2022-11-28' },
      });
      return { status: res.status, ok: res.ok, text: await res.text() };
    } catch { throw new OnlineError('offline'); } finally { clearTimeout(timer); }
  }

  function fail({ status, text }) {
    if (status === 401) throw new OnlineError('token');
    if (status === 429 || (status === 403 && /rate limit/i.test(text))) throw new OnlineError('limit');
    if (status === 403) throw new OnlineError('denied');
    if (status === 404) throw new OnlineError('missing');
    throw new OnlineError('error', String(status));
  }

  /** Vorhandene Dateien in results/: Name -> sha. */
  async function listing() {
    const res = await call('/contents/results');
    if (res.status === 404) { // Ordner fehlt noch, oder das Repo ist für den Token unsichtbar
      const repo = await call('');
      if (!repo.ok) fail(repo);
      return new Map();
    }
    if (!res.ok) fail(res);
    return new Map(JSON.parse(res.text).filter((f) => f.name.endsWith('.json')).map((f) => [f.name.slice(0, -5), f.sha]));
  }

  async function readFile(name) {
    const res = await call(`/contents/results/${name}.json`, { accept: 'application/vnd.github.raw+json' });
    if (!res.ok) fail(res);
    // Unlesbare Datei: abbrechen, damit sie nie mit einer leeren Liste überschrieben wird.
    let list;
    try { list = JSON.parse(res.text); } catch { /* unten gemeldet */ }
    if (!Array.isArray(list)) throw new OnlineError('error', `${name}.json`);
    return list;
  }

  /** Hängt Partien an eine Monatsdatei an. Schreibt gleichzeitig ein anderes Gerät, wird neu gelesen. */
  async function append(name, runs) {
    for (let attempt = 1; ; attempt++) {
      const sha = (await listing()).get(name);
      const list = sha ? await readFile(name) : [];
      const known = new Set(list.map((r) => r && r.id));
      const fresh = runs.filter((r) => !known.has(r.id));
      if (!fresh.length) return;
      const text = `[\n${list.concat(fresh).map((r) => JSON.stringify(r)).join(',\n')}\n]\n`;
      const body = { message: fresh.length === 1 ? `Ergebnis: ${fresh[0].name}, ${fresh[0].score} Punkte` : `${fresh.length} Ergebnisse`, content: toBase64(text) };
      if (sha) body.sha = sha;
      const res = await call(`/contents/results/${name}.json`, { method: 'PUT', body: JSON.stringify(body) });
      if (res.ok) return;
      if ((res.status !== 409 && res.status !== 422) || attempt >= TRIES) fail(res);
    }
  }

  async function run() {
    const groups = new Map();
    for (const r of scores.pending()) groups.set(fileOf(r), [...(groups.get(fileOf(r)) ?? []), r]);
    for (const [name, runs] of groups) {
      await append(name, runs);
      scores.markSent(runs.map((r) => r.id));
    }
    const files = await Promise.all([...(await listing()).keys()].map(readFile));
    remote = files.reduce((all, list) => all.concat(list), []).filter(valid);
    syncedAt = Date.now();
  }

  return {
    get connected() { return token !== ''; },
    get syncedAt() { return syncedAt; },

    /** Prüft den Token und merkt ihn sich erst, wenn GitHub ihn für das Repo annimmt. */
    async connect(raw) {
      const key = String(raw).trim();
      if (!/^[\x21-\x7e]+$/.test(key)) throw new OnlineError('token');
      const res = await call('', {}, key);
      if (!res.ok) fail(res);
      token = key;
      try { storage.setItem(TOKEN, key); } catch { /* gilt dann nur bis zum Schließen */ }
    },
    disconnect() {
      token = ''; remote = []; syncedAt = null;
      try { storage.removeItem(TOKEN); } catch { /* Speicher gesperrt */ }
    },

    /** Lädt offene Partien hoch und holt die gemeinsame Liste. Läufe folgen aufeinander. */
    sync() {
      if (!token) return Promise.resolve();
      const next = (running ?? Promise.resolve()).catch(() => {}).then(() => (token ? run() : undefined));
      running = next;
      return next;
    },

    /** Gemeinsame Partien samt denen dieses Geräts, älteste zuerst. */
    runs() {
      const seen = new Map();
      for (const r of [...remote, ...scores.runs()]) if (!seen.has(r.id)) seen.set(r.id, r);
      return [...seen.values()].sort((a, b) => (a.date ?? 0) - (b.date ?? 0));
    },
  };
}
