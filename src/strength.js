// Anzeige der Maschinenstärke: Rauten und Vergleichswerte. Ohne DOM.
import { ROBOTS, ROBOT_IDS } from './robots.js';

/** Füllung der fünf Rauten, je 0, 0.5 oder 1. Zwei Stufen ergeben eine volle Raute. */
export const diamonds = (id) => [0, 1, 2, 3, 4].map((i) => Math.max(0, Math.min(1, ROBOTS[id].tier / 2 - i)));

/** Vergleich mit dem eigenen Körper: 'weaker' | 'similar' | 'stronger' */
export function compare(id, ownId) {
  const diff = ROBOTS[id].tier - ROBOTS[ownId].tier;
  return diff > 1 ? 'stronger' : diff < -1 ? 'weaker' : 'similar';
}

/** Schaden pro Sekunde; beim Dreierschuss und beim Stachelring treffen im Schnitt zwei Schüsse. */
function power({ weapon, ram }) {
  if (weapon.kind === 'ram') return ram;
  return weapon.dmg * weapon.rate * (weapon.kind === 'burst' || weapon.kind === 'ring' ? 2 : 1);
}

/** Echte Spielwerte: hp = Schaden, den der Körper aushält; power = Schaden pro Sekunde; heat = Sekunden. */
export const values = (id) => ({ hp: ROBOTS[id].hp, speed: ROBOTS[id].speed, power: power(ROBOTS[id]), heat: ROBOTS[id].heat });
const MAX = ROBOT_IDS.map(values).reduce((m, r) => ({ hp: Math.max(m.hp, r.hp), speed: Math.max(m.speed, r.speed), power: Math.max(m.power, r.power), heat: Math.max(m.heat, r.heat) }));

/** Werte von 0 bis 1, gemessen an der jeweils besten Maschine. */
export function ratings(id) {
  const r = values(id);
  return { hp: r.hp / MAX.hp, speed: r.speed / MAX.speed, power: r.power / MAX.power, heat: r.heat / MAX.heat };
}
