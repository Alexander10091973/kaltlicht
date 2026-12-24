// App installieren und aktualisieren. Die Web-Version lädt die APK aus downloads/,
// die App fragt dieselbe Seite nach der neuesten Version. build.sh legt die APK dort ab.
import { VERSION } from './version.js';

const SITE = 'https://alexander10091973.github.io/kaltlicht/';
const APP_HOST = 'kaltlicht.invalid'; // Adresse der Spieldateien in der APK, siehe MainActivity

/** 'app' (läuft in der APK) | 'android' (Browser auf Android) | null (keine APK möglich) */
export function platform({ hostname = '', ua = '', touch = 0 } = {}) {
  if (hostname === APP_HOST) return 'app';
  // Android mit „Desktop-Website“ meldet sich als Linux mit Touchscreen
  return /Android/.test(ua) || (/Linux/.test(ua) && touch > 0) ? 'android' : null;
}
export const here = () => platform({ hostname: location.hostname, ua: navigator.userAgent, touch: navigator.maxTouchPoints });

/** Ist Version a neuer als b? */
export function isNewer(a, b) {
  const x = a.split('.').map(Number), y = b.split('.').map(Number);
  for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i];
  return false;
}

/** Nummer einer neueren Version oder null. Wirft nie; ohne Netz gibt es eben keinen Hinweis. */
export async function findUpdate(fetcher = (...args) => fetch(...args)) {
  try {
    const res = await fetcher(`${SITE}package.json`, { cache: 'no-store' });
    const { version } = await res.json();
    return /^\d+\.\d+\.\d+$/.test(version) && isNewer(version, VERSION) ? version : null;
  } catch { return null; }
}

/** Adresse der APK; die Version darin umgeht alte Kopien im Zwischenspeicher. */
export const apkUrl = (version) => `${SITE}downloads/kaltlicht.apk?v=${version}`;
