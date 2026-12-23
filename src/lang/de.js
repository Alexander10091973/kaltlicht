export default {
  label: 'Deutsch',
  menu: {
    tagline: 'Bring das Licht zurück in den Gletscher', start: 'Neues Spiel', resume: 'Weiterspielen', help: 'Anleitung',
    back: 'Zurück', pause: 'Pause', quit: 'Zum Titel', sound: 'Ton', on: 'an', off: 'aus', best: 'Bestwert: {score}',
    overwrite: 'Der gespeicherte Lauf wird ersetzt. Zum Bestätigen noch einmal tippen.',
  },
  help: {
    story: 'Kaltgrund, ein Erdwärmekraftwerk tief im Eis. Seit dem Kälteeinbruch halten die Maschinen alles Warme für einen Fehler. Du bist Motte, ein kleines Wartungslicht.',
    goal: 'Schalte in allen acht Sektionen jede Maschine aus. Dann kehrt dort das warme Licht zurück.',
    couple: 'Allein bist du schwach. Mit „Koppeln“ springst du auf eine Maschine. Gewinnst du das Glutfeld-Duell, gehört ihr Körper dir.',
    heat: 'Fremde Körper kühlen aus. Thermalquellen wärmen und reparieren dich. Im fremden Körper erkennen dich Maschinen erst aus der Nähe oder wenn du schießt.',
    duel: 'Glutfeld: Lege abwechselnd Kristalle. Stärkere kippen schwächere Nachbarn. Wer am Ende mehr Zellen hält, gewinnt.',
    strength: 'Rauten unter den Maschinen zeigen ihre Stufe. Alle Werte stehen unter „Maschinenkunde“ im Menü.',
    touch: 'Touch: links ziehen zum Bewegen, rechts die Knöpfe.',
    keys: 'Tastatur: WASD oder Pfeile, Leertaste schießt, E koppelt, F benutzt Schacht und Konsole, P Pause. Die Maus zielt. Gamepads gehen auch.',
  },
  guide: {
    title: 'Maschinenkunde', intro: 'Rauten zeigen die Stufe von 1 bis 8, jede halbe Raute zählt eine Stufe. Je höher, desto schwerer das Duell. Im Spiel stehen sie unter jeder Maschine. Die Farbe vergleicht mit deinem jetzigen Körper: grün schwächer, gelb ähnlich, rot stärker.',
    hp: 'Panzerung', speed: 'Tempo', power: 'Angriff', heat: 'Wärme', strength: 'Stufe {n}',
    bolt: 'Einzelschuss', arc: 'Kurzer Blitz', burst: 'Dreierschuss', lance: 'Schneller Strahl', ram: 'Nur Rammen',
  },
  hud: {
    machines: 'Maschinen: {n}', score: 'Punkte', fire: 'Feuer', couple: 'Koppeln', use: 'Nutzen', heat: 'Wärme', health: 'Zustand',
    shaftTo: 'Schacht: {name}', console: 'Konsole',
  },
  msg: {
    enter: '{name}', cleared: 'Sektion {name} leuchtet wieder!', possessed: 'Übernommen: {name}, {job}', lostDuel: 'Duell verloren!',
    lostHost: 'Körper verloren!', cooling: 'Dein Körper kühlt aus!', frozen: 'Ausgekühlt. Du bist wieder Motte.', map: 'Karte dieser Sektion geladen',
    hint1: 'Spring mit „Koppeln“ auf eine Maschine', hint2: 'Über Schächte erreichst du andere Sektionen',
  },
  end: {
    overTitle: 'Das Licht erlischt', overText: 'Motte ist erfroren. Kaltgrund wartet auf das nächste Licht.',
    winTitle: 'Kaltgrund leuchtet', winText: 'Alle acht Sektionen sind warm. Der Gletscher schimmert bernsteinfarben.', score: 'Punkte: {score}', record: 'Neuer Bestwert!',
  },
  duel: {
    timeout: 'Zeit um: zufällig gelegt', notYet: 'Noch nicht dran', frozen: 'Diese Zelle ist vereist', taken: 'Diese Zelle ist belegt',
    youStart: 'Du beginnst', foeStarts: '{name} beginnt', yourTurn: 'Du bist dran', foeTurn: '{name} zieht', tray: 'Deine Kristalle',
    rule: 'Stärkere Kristalle kippen schwächere Nachbarn. Mehrheit gewinnt.', win: 'Übernommen!', lose: 'Abgewehrt!', tie: 'Unentschieden',
  },
  sections: ['Schleuse', 'Gewächshaus', 'Pumpwerk', 'Werkstatt', 'Archiv', 'Turbinenhalle', 'Bohrkammer', 'Glutkern'],
  robots: {
    motte: ['Motte', 'Wartungslicht'], assel: ['Assel', 'Bodenreinigung'], grille: ['Grille', 'Botendienst'], krabbe: ['Krabbe', 'Lastentransport'],
    egel: ['Egel', 'Rohrwartung'], hornisse: ['Hornisse', 'Luftaufklärung'], dachs: ['Dachs', 'Eisbohrung'], luchs: ['Luchs', 'Objektschutz'], hirsch: ['Hirsch', 'Leitmaschine'],
  },
};
