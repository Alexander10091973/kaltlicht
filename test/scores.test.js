import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createScores, cleanName, MAX_NAME } from '../src/scores.js';
import { VERSION } from '../src/version.js';

function storage(start = {}) {
  const map = new Map(Object.entries(start));
  return { map, getItem: (k) => map.get(k) ?? null, setItem: (k, v) => map.set(k, v), removeItem: (k) => map.delete(k) };
}

test('angezeigte Version passt zu package.json', () => {
  assert.equal(VERSION, JSON.parse(readFileSync(new URL('../package.json', import.meta.url))).version);
});

test('Namen werden bereinigt und unabhängig von der Schreibweise erkannt', () => {
  assert.equal(cleanName('  Al   ex '), 'Al ex');
  assert.equal(cleanName('x'.repeat(40)).length, MAX_NAME);
  const s = createScores(storage());
  assert.equal(s.login('   '), false);
  s.login('Alex'); s.login('Mia'); s.login('ALEX');
  assert.deepEqual(s.players, ['Alex', 'Mia']);
  assert.equal(s.current, 'Alex');
});

test('Bestenliste, Historie und Speicherung', () => {
  const box = storage(), s = createScores(box);
  s.login('Alex');
  assert.equal(s.add({ score: 100, result: 'lost', cleared: 1 }), true);
  assert.equal(s.add({ score: 50, result: 'quit', cleared: 0 }), false);
  s.login('Mia');
  s.add({ score: 300, result: 'won', cleared: 12 });
  const again = createScores(box);
  assert.equal(again.current, 'Mia');
  assert.deepEqual(again.ranking().map((r) => [r.name, r.best, r.games, r.wins]), [['Mia', 300, 1, 1], ['Alex', 100, 2, 0]]);
  assert.deepEqual(again.history().map((r) => r.score), [300, 50, 100]);
  assert.deepEqual(again.history('Alex').map((r) => r.score), [50, 100]);
});

test('jeder Name hat seinen eigenen Spielstand, Altes geht an den ersten Namen', () => {
  const s = createScores(storage({ 'kaltlicht.save': '{"seed":1}', 'kaltlicht.best': '777' }));
  assert.deepEqual(s.loadGame(), { seed: 1 });
  s.login('Alex');
  assert.deepEqual(s.loadGame(), { seed: 1 });
  assert.equal(s.best('Alex'), 777);
  s.login('Mia');
  assert.equal(s.loadGame(), null);
  s.saveGame({ seed: 2 });
  s.login('Alex');
  assert.deepEqual(s.loadGame(), { seed: 1 });
  s.logout();
  assert.equal(s.loadGame(), null);
});

test('volle Historie behält Bestwerte, gesperrter Speicher stört nicht', () => {
  const s = createScores(storage());
  s.login('Alex');
  s.add({ score: 9999, result: 'won', cleared: 12 });
  for (let i = 0; i < 510; i++) s.add({ score: i, result: 'lost', cleared: 0 });
  assert.equal(s.history().length, 500);
  assert.equal(s.best('Alex'), 9999);
  const boom = () => { throw new Error('gesperrt'); };
  const locked = createScores({ getItem: boom, setItem: boom, removeItem: boom });
  assert.equal(locked.login('Alex'), true);
  locked.add({ score: 5, result: 'lost', cleared: 0 });
  assert.equal(locked.best('Alex'), 5);
});
