// Namen und Aufgaben stehen in src/lang/*.js.
// Alle Maschinen der Anlage Kaltgrund. Einheiten: Kacheln und Sekunden.
// tier 0 = Motte (Spielfigur), 1..10 = Maschinen, aufsteigend gefährlich.
// weapon.kind: 'bolt' (gerader Schuss), 'arc' (Kurzstrecken-Blitz),
//              'burst' (Dreierfächer), 'lance' (sehr schnell), 'ram' (nur Kontakt),
//              'web' (Netz, bremst), 'ring' (Stacheln rundum), 'charge' (Sturmlauf), 'slam' (Druckwelle)
// cloak: im Ruhezustand fast unsichtbar.
export const ROBOTS = {
  motte:    { tier: 0, speed: 5.2, hp: 30,  radius: 0.28, weapon: { kind: 'bolt',  dmg: 5,  rate: 2.6, speed: 11, range: 6 },  ram: 0,  sight: 8,  heat: 0,   score: 0 },
  assel:    { tier: 1, speed: 2.6, hp: 22,  radius: 0.34, weapon: { kind: 'ram' },                                          ram: 5,  sight: 5,  heat: 75,  score: 50 },
  grille:   { tier: 2, speed: 4.6, hp: 26,  radius: 0.30, weapon: { kind: 'bolt',  dmg: 6,  rate: 1.6, speed: 9,  range: 7 },  ram: 4,  sight: 7,  heat: 65,  score: 100 },
  krabbe:   { tier: 3, speed: 2.4, hp: 70,  radius: 0.44, weapon: { kind: 'arc',   dmg: 14, rate: 1.1, speed: 0,  range: 2.2 }, ram: 9, sight: 6,  heat: 60,  score: 175 },
  egel:     { tier: 4, speed: 3.4, hp: 55,  radius: 0.36, weapon: { kind: 'arc',   dmg: 11, rate: 2.0, speed: 0,  range: 2.8 }, ram: 7, sight: 6,  heat: 55,  score: 250 },
  hornisse: { tier: 5, speed: 5.0, hp: 48,  radius: 0.34, weapon: { kind: 'burst', dmg: 7,  rate: 1.4, speed: 10, range: 7 },  ram: 6,  sight: 9,  heat: 48,  score: 350 },
  dachs:    { tier: 6, speed: 3.0, hp: 120, radius: 0.46, weapon: { kind: 'bolt',  dmg: 20, rate: 1.2, speed: 9,  range: 8 },  ram: 16, sight: 7,  heat: 42,  score: 500 },
  spinne:   { tier: 5, speed: 3.6, hp: 60,  radius: 0.40, weapon: { kind: 'web',   dmg: 8,  rate: 1.3, speed: 9,  range: 7 },   ram: 7,  sight: 8,  heat: 50,  score: 400 },
  igel:     { tier: 6, speed: 3.2, hp: 100, radius: 0.42, weapon: { kind: 'ring',  dmg: 10, rate: 0.9, speed: 8,  range: 4.5 }, ram: 18, sight: 7,  heat: 44,  score: 550 },
  gecko:    { tier: 7, speed: 4.6, hp: 80,  radius: 0.36, weapon: { kind: 'bolt',  dmg: 18, rate: 1.5, speed: 12, range: 7 },   ram: 10, sight: 9,  heat: 40,  score: 800, cloak: true },
  luchs:    { tier: 7, speed: 4.8, hp: 95,  radius: 0.40, weapon: { kind: 'lance', dmg: 24, rate: 1.1, speed: 20, range: 10 }, ram: 12, sight: 10, heat: 36,  score: 750 },
  hirsch:   { tier: 8, speed: 3.8, hp: 190, radius: 0.50, weapon: { kind: 'burst', dmg: 16, rate: 1.7, speed: 12, range: 9 },  ram: 22, sight: 10, heat: 36,  score: 1200 },
  wisent:   { tier: 9, speed: 3.6, hp: 210, radius: 0.50, weapon: { kind: 'charge', dmg: 45, rate: 1.0, speed: 11, range: 6 }, ram: 20, sight: 9,  heat: 36,  score: 1500 },
  mammut:   { tier: 10, speed: 2.8, hp: 280, radius: 0.56, weapon: { kind: 'slam',  dmg: 40, rate: 1.4, speed: 0,  range: 3 },   ram: 26, sight: 9,  heat: 34,  score: 2000 },
};
export const ROBOT_IDS = Object.keys(ROBOTS).sort((a, b) => ROBOTS[a].tier - ROBOTS[b].tier);

// Friedliche Helfer: greifen nie an, werden nie getroffen und zählen nicht zu den Gegnern.
// biene bedient Dienstkonsolen, schnecke wärmt alles in ihrer Nähe.
export const HELPERS = {
  biene:    { speed: 3.0, radius: 0.30 },
  schnecke: { speed: 0.9, radius: 0.38 },
};
export const HELPER_IDS = Object.keys(HELPERS);

// Ladungen liegen wie Gegenstände herum, zählen aber getrennt und wirken nur im Duell.
export const CHARGE = 'ladung', MAX_CHARGES = 3;
export const ITEMS = ['zelle', 'impuls', 'schild', 'koeder', 'kristall'];
