// App installieren und aktualisieren. Der Browser kann das Spiel direkt als Web-App einrichten
// (manifest.webmanifest, sw.js). Daneben gibt es die APK in downloads/; sie fragt diese Seite nach der
// neuesten Version. build.sh legt die APK dort ab.
import { VERSION } from './version.js';

const APP_HOST = 'kaltlicht.invalid'; // Adresse der Spieldateien in der APK, siehe MainActivity
// Adressen der Webseite, neue zuerst: bis zur Umbenennung des Repos gilt noch die alte.
const SITES = ['https://alexander10091973.github.io/bot-control/', 'https://alexander10091973.github.io/kaltlicht/'];
/** Im Browser die eigene Adresse, in der APK die, unter der sich zuletzt eine Version fand. */
let site = globalThis.location && location.hostname !== APP_HOST ? new URL('./', location.href).href : SITES[0];

/** 'app' (läuft in der APK) | 'web-app' (schon installiert) | 'ios' | 'android' | 'desktop' */
export function platform({ hostname = '', ua = '', touch = 0, standalone = false } = {}) {
  if (hostname === APP_HOST) return 'app';
  if (standalone) return 'web-app';
  if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && touch > 1)) return 'ios';
  // Android mit „Desktop-Website“ meldet sich als Linux mit Touchscreen
  return /Android/.test(ua) || (/Linux/.test(ua) && touch > 0) ? 'android' : 'desktop';
}
export const here = () => platform({
  hostname: location.hostname, ua: navigator.userAgent, touch: navigator.maxTouchPoints,
  standalone: matchMedia('(display-mode: standalone)').matches || navigator.standalone === true,
});

/**
 * Der Samsung-Browser bietet die Installation zwar an, seine App-Pakete blockiert Android ab Version 14 aber oft
 * oder verwirft sie stillschweigend (github.com/SamsungInternet/support/issues/123). Dort geht es über Chrome.
 */
export const isSamsung = (ua) => /Android/.test(ua) && /SamsungBrowser/.test(ua);
/** Link, der dieselbe Seite in Chrome öffnet und dort gleich das Installationsblatt zeigt. */
export function chromeLink(from = site) {
  const page = `${from}?install`;
  return `${page.replace(/^https/, 'intent')}#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=${encodeURIComponent(page)};end`;
}

let offer = null; // Angebot des Browsers, die Web-App einzurichten
export const canInstall = () => offer !== null;

/** Meldet den Service Worker an und wartet auf das Angebot. onChange(installed) bei jeder Änderung. */
export function watchInstall(onChange) {
  addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); offer = e; onChange(false); });
  addEventListener('appinstalled', () => { offer = null; onChange(true); });
  if (navigator.serviceWorker) navigator.serviceWorker.register('sw.js').catch(() => { /* dann eben nur online */ });
}

/** Öffnet den Installationsdialog des Browsers; true bei Zustimmung. Jedes Angebot gilt nur einmal. */
export async function installDirect() {
  const e = offer;
  offer = null;
  if (!e) return false;
  try { await e.prompt(); return (await e.userChoice).outcome === 'accepted'; } catch { return false; }
}

/** Ist Version a neuer als b? */
export function isNewer(a, b) {
  const x = a.split('.').map(Number), y = b.split('.').map(Number);
  for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i];
  return false;
}

/** Nummer einer neueren Version oder null. Wirft nie; ohne Netz gibt es eben keinen Hinweis. */
export async function findUpdate(fetcher = (...args) => fetch(...args)) {
  for (const address of SITES) {
    try {
      const res = await fetcher(`${address}package.json`, { cache: 'no-store' });
      if (!res.ok) continue;
      const { version } = await res.json();
      if (!/^\d+\.\d+\.\d+$/.test(version)) continue;
      site = address;
      return isNewer(version, VERSION) ? version : null;
    } catch { /* nächste Adresse versuchen */ }
  }
  return null;
}

/** Adresse der APK; die Version darin umgeht alte Kopien im Zwischenspeicher. */
export const apkUrl = (version) => `${site}downloads/bot-control.apk?v=${version}`;
