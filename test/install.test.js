import test from 'node:test';
import assert from 'node:assert/strict';
import { platform, isNewer, findUpdate } from '../src/install.js';
import { VERSION } from '../src/version.js';

test('erkennt App, Android-Browser und andere Geräte', () => {
  assert.equal(platform({ hostname: 'kaltlicht.invalid', ua: 'Android' }), 'app');
  assert.equal(platform({ hostname: 'x.github.io', ua: 'Mozilla/5.0 (Linux; Android 14) SamsungBrowser/27' }), 'android');
  assert.equal(platform({ hostname: 'x.github.io', ua: 'Mozilla/5.0 (X11; Linux x86_64)', touch: 5 }), 'android');
  assert.equal(platform({ hostname: 'x.github.io', ua: 'Mozilla/5.0 (X11; Linux x86_64)', touch: 0 }), null);
  assert.equal(platform({ hostname: 'x.github.io', ua: 'Mozilla/5.0 (iPhone)', touch: 5 }), null);
});

test('meldet nur neuere Versionen und verkraftet Ausfälle', async () => {
  assert.equal(isNewer('2.10.0', '2.9.9'), true);
  assert.equal(isNewer('2.4.0', '2.4.0'), false);
  assert.equal(isNewer('1.9.9', '2.0.0'), false);
  const site = (version) => async () => ({ json: async () => ({ version }) });
  assert.equal(await findUpdate(site('99.0.0')), '99.0.0');
  assert.equal(await findUpdate(site(VERSION)), null);
  assert.equal(await findUpdate(site('kaputt')), null);
  assert.equal(await findUpdate(async () => { throw new TypeError('offline'); }), null);
});
