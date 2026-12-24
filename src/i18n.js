// Übersetzungen. Neue Sprache: Datei in src/lang/ anlegen und in src/lang/index.js eintragen.
import { LANGUAGES, FALLBACK } from './lang/index.js';

const KEY = 'kaltlicht.lang';
let current = FALLBACK;

const lookup = (code, key) => key.split('.').reduce((node, part) => node?.[part], LANGUAGES[code]);

/** Text zu einem Schlüssel wie 'menu.start'; {name} wird durch vars.name ersetzt. */
export function t(key, vars = {}) {
  const text = lookup(current, key) ?? lookup(FALLBACK, key) ?? key;
  return String(text).replace(/\{(\w+)\}/g, (all, name) => (name in vars ? vars[name] : all));
}

/** Ganzer Zweig der Texte, etwa alle Einträge eines Hilfethemas. */
export const branch = (key) => lookup(current, key) ?? lookup(FALLBACK, key);

export const languages = () => Object.entries(LANGUAGES).map(([code, l]) => ({ code, label: l.label }));
export const getLanguage = () => current;

export function setLanguage(code, remember = true) {
  if (!LANGUAGES[code]) return;
  current = code;
  if (typeof document !== 'undefined') document.documentElement.lang = code;
  if (remember) try { localStorage.setItem(KEY, code); } catch { /* Speicher gesperrt */ }
}

/** Gespeicherte Wahl, sonst Gerätesprache, sonst Rückfallsprache. */
export function initLanguage() {
  let saved = null;
  try { saved = localStorage.getItem(KEY); } catch { /* Speicher gesperrt */ }
  const wanted = [saved, ...(globalThis.navigator?.languages ?? [])].filter(Boolean).map((c) => c.slice(0, 2));
  setLanguage(wanted.find((c) => LANGUAGES[c]) ?? FALLBACK, false);
}
