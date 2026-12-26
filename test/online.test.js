import test from 'node:test';
import assert from 'node:assert/strict';
import { createScores } from '../src/scores.js';
import { createOnline, toBase64 } from '../src/online.js';

function storage() {
  const map = new Map();
  return { map, getItem: (k) => map.get(k) ?? null, setItem: (k, v) => map.set(k, v), removeItem: (k) => map.delete(k) };
}

/** Kleines Abbild der GitHub-Contents-API. */
function github({ key = 'gut' } = {}) {
  const files = new Map();
  const hub = { files, offline: false, conflicts: 0, writes: 0 };
  let version = 0;
  const reply = (status, body = {}) => ({ status, ok: status < 300, text: async () => (typeof body === 'string' ? body : JSON.stringify(body)) });
  hub.fetch = async (url, { method = 'GET', headers, body }) => {
    if (hub.offline) throw new TypeError('offline');
    if (headers.Authorization !== `Bearer ${key}`) return reply(401);
    const path = url.split('/bot-control-ergebnisse')[1];
    if (path === '') return reply(200);
    if (path === '/contents/results') return files.size ? reply(200, [...files].map(([name, f]) => ({ name, sha: f.sha }))) : reply(404);
    const name = path.split('/').pop(), file = files.get(name);
    if (method === 'GET') return file ? reply(200, file.text) : reply(404);
    const { sha, content } = JSON.parse(body);
    if (hub.conflicts-- > 0) return reply(409);
    if (sha !== file?.sha) return reply(sha ? 409 : 422);
    files.set(name, { sha: `v${++version}`, text: Buffer.from(content, 'base64').toString('utf8') });
    hub.writes++;
    return reply(200);
  };
  return hub;
}

function device(hub, name) {
  const box = storage(), scores = createScores(box), online = createOnline(scores, box, hub.fetch);
  if (name) scores.login(name);
  return { box, scores, online };
}
const JAN = Date.UTC(2027, 0, 5), FEB = Date.UTC(2027, 1, 5);

test('zwei Geräte teilen sich Rangliste und Historie', async () => {
  const hub = github(), a = device(hub, 'Jürgen'), b = device(hub, 'Mia');
  a.scores.add({ score: 500, result: 'lost', cleared: 2, date: JAN });
  b.scores.add({ score: 900, result: 'won', cleared: 12, date: FEB });
  await a.online.connect(' gut '); await b.online.connect('gut');
  await a.online.sync(); await b.online.sync(); await a.online.sync();
  assert.deepEqual([...hub.files.keys()], ['2027-01.json', '2027-02.json']);
  assert.deepEqual(a.scores.ranking(a.online.runs()).map((r) => [r.name, r.best]), [['Mia', 900], ['Jürgen', 500]]);
  assert.deepEqual(a.scores.history('jürgen', b.online.runs()).map((r) => r.score), [500]);
  assert.equal(hub.writes, 2, 'nichts wird doppelt hochgeladen');
});

test('ohne Netz bleibt die Partie vorgemerkt, Konflikte werden wiederholt', async () => {
  const hub = github(), a = device(hub, 'Alex');
  await a.online.connect('gut');
  a.scores.add({ score: 10, result: 'lost', cleared: 0, date: JAN });
  hub.offline = true;
  await assert.rejects(a.online.sync(), { code: 'offline' });
  assert.equal(a.scores.pending().length, 1);
  assert.equal(a.online.runs().length, 1);
  hub.offline = false; hub.conflicts = 2;
  await Promise.all([a.online.sync(), a.online.sync()]);
  assert.equal(a.scores.pending().length, 0);
  assert.equal(JSON.parse(hub.files.get('2027-01.json').text).length, 1);
});

test('falscher Token wird nicht gespeichert, Trennen löscht ihn', async () => {
  const hub = github(), a = device(hub, 'Alex');
  await assert.rejects(a.online.connect('falsch'), { code: 'token' });
  await assert.rejects(a.online.connect('mit Leerzeichen'), { code: 'token' });
  assert.equal(a.online.connected, false);
  await a.online.connect('gut');
  assert.equal(createOnline(a.scores, a.box, hub.fetch).connected, true);
  a.online.disconnect();
  assert.equal([...a.box.map.values()].includes('gut'), false);
});

test('unlesbare Dateien werden nie überschrieben, fremde Einträge geprüft', async () => {
  const hub = github(), a = device(hub, 'Alex');
  await a.online.connect('gut');
  hub.files.set('2027-01.json', { sha: 'x', text: '[{"id":"kaputt"' });
  a.scores.add({ score: 10, result: 'lost', cleared: 0, date: JAN });
  await assert.rejects(a.online.sync(), { code: 'error' });
  assert.equal(hub.files.get('2027-01.json').sha, 'x');
  hub.files.set('2027-01.json', { sha: 'y', text: '[null,{"id":"1"},{"id":"2","name":"Eva","score":"viel","result":"won"}]' });
  await a.online.sync();
  assert.deepEqual(a.online.runs().map((r) => r.name), ['Alex']);
});

test('Partien ohne Namen bleiben auf dem Gerät', async () => {
  const hub = github(), a = device(hub);
  await a.online.connect('gut');
  a.scores.add({ score: 10, result: 'lost', cleared: 0, date: JAN });
  await a.online.sync();
  assert.equal(hub.files.size, 0);
  assert.equal(Buffer.from(toBase64('Grüße 🦋'), 'base64').toString(), 'Grüße 🦋');
});
