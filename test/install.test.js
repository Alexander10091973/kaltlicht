import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { platform, isSamsung, chromeLink, isNewer, findUpdate, apkUrl } from '../src/install.js';
import { VERSION } from '../src/version.js';

test('erkennt App, Android-Browser und andere Geräte', () => {
  assert.equal(platform({ hostname: 'kaltlicht.invalid', ua: 'Android' }), 'app');
  assert.equal(platform({ hostname: 'x.github.io', ua: 'Mozilla/5.0 (Linux; Android 14) SamsungBrowser/27' }), 'android');
  assert.equal(platform({ hostname: 'x.github.io', ua: 'Mozilla/5.0 (X11; Linux x86_64)', touch: 5 }), 'android');
  assert.equal(platform({ hostname: 'x.github.io', ua: 'Mozilla/5.0 (X11; Linux x86_64)', touch: 0 }), 'desktop');
  assert.equal(platform({ hostname: 'x.github.io', ua: 'Mozilla/5.0 (iPhone)', touch: 5 }), 'ios');
  assert.equal(platform({ hostname: 'x.github.io', ua: 'Android', standalone: true }), 'web-app');
});

test('Samsung-Browser wird erkannt und nach Chrome geschickt', () => {
  assert.equal(isSamsung('Mozilla/5.0 (Linux; Android 14) SamsungBrowser/27.0 Chrome/125'), true);
  assert.equal(isSamsung('Mozilla/5.0 (Linux; Android 14) Chrome/125'), false);
  assert.equal(chromeLink('https://a.de/b/'), 'intent://a.de/b/?install#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=https%3A%2F%2Fa.de%2Fb%2F%3Finstall;end');
});

test('meldet nur neuere Versionen und verkraftet Ausfälle', async () => {
  assert.equal(isNewer('2.10.0', '2.9.9'), true);
  assert.equal(isNewer('2.4.0', '2.4.0'), false);
  assert.equal(isNewer('1.9.9', '2.0.0'), false);
  const site = (version) => async () => ({ ok: true, json: async () => ({ version }) });
  assert.equal(await findUpdate(site('99.0.0')), '99.0.0');
  assert.equal(await findUpdate(site(VERSION)), null);
  const only = (name) => async (url) => (url.includes(name) ? { ok: true, json: async () => ({ version: '99.0.0' }) } : { ok: false });
  assert.equal(await findUpdate(only('/kaltlicht/')), '99.0.0');
  assert.match(apkUrl('99.0.0'), /\/kaltlicht\/downloads/);
  assert.equal(await findUpdate(only('/bot-control/')), '99.0.0');
  assert.match(apkUrl('99.0.0'), /\/bot-control\/downloads/);
  assert.equal(await findUpdate(site('kaputt')), null);
  assert.equal(await findUpdate(async () => { throw new TypeError('offline'); }), null);
});

test('Service Worker kennt Version und alle Dateien des Spiels', () => {
  const root = new URL('../', import.meta.url), text = readFileSync(new URL('sw.js', root), 'utf8');
  assert.equal(text.match(/CACHE = '(.*)'/)[1], `kaltlicht-${VERSION}`);
  const listed = [...text.match(/FILES = \[([^\]]*)\]/)[1].matchAll(/'(.*)'/g)].map((m) => m[1]);
  const under = (dir) => readdirSync(new URL(dir, root), { recursive: true }).map(String).filter((f) => /\.\w+$/.test(f)).map((f) => dir + f);
  const needed = ['index.html', 'style.css', 'icon.svg', 'manifest.webmanifest', ...under('src/'), ...under('icons/')];
  assert.deepEqual(listed.sort(), needed.sort());
});
