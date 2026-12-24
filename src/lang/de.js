export default {
  label: 'Deutsch',
  menu: {
    tagline: 'Bring das Licht zurück in den Gletscher', start: 'Neues Spiel', resume: 'Weiterspielen', help: 'Anleitung',
    back: 'Zurück', pause: 'Pause', quit: 'Zum Titel', music: 'Musik', sfx: 'Geräusche', on: 'an', off: 'aus', best: 'Bestwert: {score}',
    overwrite: 'Der gespeicherte Lauf wird ersetzt. Zum Bestätigen noch einmal tippen.',
  },
  // Hilfe: Thema -> Titel und Einträge [Stichwort, Text]. Die Bilder dazu stehen in src/help.js.
  help: {
    goal: {
      title: 'Worum es geht',
      entries: {
        story: ['Die Lage', 'Kaltgrund ist ein Erdwärmekraftwerk tief im Eis. Seit dem Kälteeinbruch halten die Maschinen alles Warme für einen Fehler.'],
        aim: ['Dein Ziel', 'Schalte in allen zwölf Sektionen jede feindliche Maschine aus. Dann kehrt dort das warme Licht zurück.'],
        sparks: ['Ersatzfunken ✦', 'Erlischt Motte, zündet ein Funke sie neu. Du startest mit zwei und bekommst für je drei befreite Sektionen einen dazu.'],
        save: ['Speichern', 'Das Spiel speichert von selbst, etwa bei Pause und Sektionswechsel.'],
      },
    },
    controls: {
      title: 'Steuerung',
      entries: {
        touch: ['Touch', 'Links ziehen: bewegen. Feuer: schießen, zielt von selbst. Koppeln: auf eine Maschine springen. Gegenstand antippen: benutzen. Der gelbe Knopf erscheint an Schächten und Konsolen.'],
        keys: ['Tastatur und Maus', 'WASD oder Pfeile: bewegen. Leertaste oder Maustaste: schießen. E: koppeln. F: benutzen. 1 bis 3: Gegenstände. P: Pause. M: Ton. Im Duell: Q tauscht, E wertet auf.'],
        pad: ['Gamepad', 'Linker Stick: bewegen. A oder rechter Stick: schießen. X: koppeln. B: benutzen. Y: erster Gegenstand. Im Duell: A legt, X tauscht, Y wertet auf, LB und RB wählen.'],
      },
    },
    body: {
      title: 'Körper übernehmen',
      entries: {
        couple: ['Koppeln', 'Allein bist du schwach. Spring auf eine Maschine und gewinne das Duell, dann gehört ihr Körper dir, samt Waffe und Fähigkeit.'],
        heat: ['Wärme', 'Fremde Körper kühlen aus, das zeigt der orange Balken. Ist er leer, bist du wieder Motte. Wärme bekommst du an Thermalquellen.'],
        hide: ['Tarnung', 'Im fremden Körper erkennen dich Maschinen erst aus der Nähe oder wenn du schießt.'],
        level: ['Stufe', 'Die Rauten unter einer Maschine zeigen ihre Stufe, jede halbe zählt eins. Grün ist schwächer als du, gelb ähnlich, rot stärker.'],
      },
    },
    duel: {
      title: 'Das Duell: Glutfeld',
      entries: {
        rule: ['So geht es', 'Ihr legt abwechselnd Kristalle der Stärke 1 bis 3. Stärkere kippen schwächere Nachbarn auf die eigene Seite. Wer am Ende mehr Zellen hält, gewinnt.'],
        time: ['Zugzeit', 'Du hast acht Sekunden pro Zug. Danach wird zufällig für dich gelegt.'],
        charge: ['Ladungen', 'Eine Ladung tauscht alle drei Kristalle oder wertet den ausgewählten um 1 auf. Du trägst bis zu drei. Spar sie für starke Gegner.'],
        lose: ['Verloren?', 'Ein fremder Körper geht dabei kaputt. Motte selbst verliert einen Teil ihrer Gesundheit.'],
      },
    },
    places: {
      title: 'Orte und Helfer',
      entries: {
        shaft: ['Schacht', 'Bringt dich in eine andere Sektion. Den Plan siehst du in der Pause.'],
        well: ['Thermalquelle', 'Stell dich darauf, um dich zu wärmen und zu reparieren. Sie lädt sich langsam wieder auf.'],
        console: ['Kartenkonsole', 'Lädt die Karte der Sektion und zeigt darauf auch die Maschinen.'],
        bee: ['Biene', 'Ein friedlicher Helfer. Sie schaltet ab und zu die Dienstkonsole frei.'],
        service: ['Dienstkonsole', 'Solange sie leuchtet, bekommst du dort einen Vorteil und siehst 45 Sekunden lang alle Maschinen der Sektion.'],
        snail: ['Schnecke', 'Ebenfalls friedlich. In ihrer Nähe wirst du gewärmt und geheilt.'],
      },
    },
    danger: {
      title: 'Gefahren',
      entries: {
        plate: ['Entladungen', 'Bodenplatten entladen sich im Takt. Das Aufleuchten warnt dich. Maschinen, die dich jagen, trifft es auch.'],
        rift: ['Risse', 'Schimmernde Risse versetzen dich an eine andere Stelle der Sektion.'],
        web: ['Netze', 'Die Spinne bremst dich mit ihren Netzen.'],
        cloak: ['Tarnkappe', 'Der Gecko ist fast unsichtbar, bis du ihm nahe kommst.'],
        wind: ['Rote Fläche', 'Wisent und Mammut holen erst aus. Verlass die rote Fläche, bevor sie zuschlagen.'],
      },
    },
    boss: {
      title: 'Leitmaschinen',
      entries: {
        seal: ['Versiegelt', 'In drei Sektionen wacht ein Boss. Sein Siegel halbiert deinen Schaden und verhindert das Koppeln.'],
        gate: ['Kernkammer', 'Ihre Tür öffnet sich nur für den Körper, der auf dem Siegel abgebildet ist. Übernimm so eine Maschine und geh hin.'],
        core: ['Kernkonsole', 'Sie bricht das Siegel, schwächt und lähmt den Boss und zeigt dir 45 Sekunden lang alle Maschinen.'],
      },
    },
    items: { title: 'Gegenstände', intro: 'Du trägst bis zu drei, jeder wirkt einmal. Zerstörte Maschinen lassen manchmal welche fallen. Ladungen zählen extra.' },
  },
  guide: {
    title: 'Maschinenkunde', intro: 'Rauten zeigen die Stufe von 1 bis 10, jede halbe Raute zählt eine Stufe. Je höher, desto schwerer das Duell. Im Spiel stehen sie unter jeder Maschine. Die Farbe vergleicht mit deinem jetzigen Körper: grün schwächer, gelb ähnlich, rot stärker.',
    hp: 'Panzerung', speed: 'Tempo', power: 'Angriff', heat: 'Wärme', strength: 'Stufe {n}',
    web: 'Netz, bremst', ring: 'Stacheln rundum', charge: 'Sturmlauf', slam: 'Druckwelle', helpers: 'Friedliche Helfer', items: 'Gegenstände',
    bolt: 'Einzelschuss', arc: 'Kurzer Blitz', burst: 'Dreierschuss', lance: 'Schneller Strahl', ram: 'Nur Rammen',
  },
  hud: {
    machines: 'Maschinen: {n}', score: 'Punkte', fire: 'Feuer', couple: 'Koppeln', use: 'Nutzen', heat: 'Wärme', health: 'Zustand',
    core: 'Kernkonsole', service: 'Dienst: {gift}', boss: 'Leitmaschine', sealed: 'versiegelt',
    shaftTo: 'Schacht: {name}', console: 'Konsole',
  },
  msg: {
    rift: 'Ein Riss hat dich versetzt!',
    gateShut: 'Siegel: Öffnet sich nur für {name}',
    gateOpen: 'Kernkammer offen',
    sealed: 'Versiegelt! Erst die Kernkonsole benutzen',
    coreUsed: 'Siegel gebrochen, die Leitmaschine ist geschwächt! Alle Maschinen geortet.',
    item: 'Gefunden: {name}',
    useItem: '{name} benutzt',
    serviceReady: 'Die Biene hat eine Dienstkonsole freigeschaltet',
    gift: 'Vorteil: {gift}. Alle Maschinen geortet!',
    rekindle: 'Neu entzündet! Ersatzfunken: {n}',
    spark: '{name} leuchtet wieder! Dazu ein Ersatzfunke.',
    enter: '{name}', cleared: 'Sektion {name} leuchtet wieder!', possessed: 'Übernommen: {name}, {job}', lostDuel: 'Duell verloren!',
    lostHost: 'Körper verloren!', cooling: 'Dein Körper kühlt aus!', frozen: 'Ausgekühlt. Du bist wieder Motte.', map: 'Karte dieser Sektion geladen',
    hint1: 'Spring mit „Koppeln“ auf eine Maschine', hint2: 'Über Schächte erreichst du andere Sektionen',
  },
  end: {
    overTitle: 'Das Licht erlischt', overText: 'Motte ist erfroren. Kaltgrund wartet auf das nächste Licht.',
    winTitle: 'Kaltgrund leuchtet', winText: 'Alle zwölf Sektionen sind warm. Der Gletscher schimmert bernsteinfarben.', score: 'Punkte: {score}', record: 'Neuer Bestwert!',
  },
  duel: {
    swap: 'Tauschen', upgrade: 'Aufwerten', noCharge: 'Keine Ladung übrig', maxed: 'Dieser Kristall hat schon Stärke 3',
    timeout: 'Zeit um: zufällig gelegt', notYet: 'Noch nicht dran', frozen: 'Diese Zelle ist vereist', taken: 'Diese Zelle ist belegt',
    youStart: 'Du beginnst', foeStarts: '{name} beginnt', yourTurn: 'Du bist dran', foeTurn: '{name} zieht', tray: 'Deine Kristalle',
    rule: 'Stärkere Kristalle kippen schwächere Nachbarn. Mehrheit gewinnt.', win: 'Übernommen!', lose: 'Abgewehrt!', tie: 'Unentschieden',
  },
  sections: ['Schleuse', 'Gewächshaus', 'Pumpwerk', 'Werkstatt', 'Archiv', 'Turbinenhalle', 'Bohrkammer', 'Funkzentrale', 'Kältelager', 'Kristallgrotte', 'Spiegelgang', 'Glutkern'],
  items: {
    ladung: ['Ladung', 'Nur im Duell: tauscht alle drei Kristalle oder wertet einen auf'],
    zelle: ['Wärmezelle', 'Wärmt deinen Körper ganz auf und repariert ihn'],
    impuls: ['Störimpuls', 'Lähmt nahe Maschinen für 5 Sekunden'],
    schild: ['Eisschild', 'Fängt 15 Sekunden lang Schaden ab'],
    koeder: ['Lockfeuer', 'Lenkt Maschinen 7 Sekunden lang ab'],
    kristall: ['Duellkristall', 'Stärkt dich im nächsten Duell'],
  },
  gifts: { waerme: 'Wärme und Reparatur', schild: 'Eisschild', starre: 'Maschinen lähmen', gegenstand: 'Gegenstand' },
  robots: {
    spinne: ['Spinne', 'Kabelbau'], igel: ['Igel', 'Eisräumung'], gecko: ['Gecko', 'Wandinspektion'], wisent: ['Wisent', 'Schneepflug'], mammut: ['Mammut', 'Gletscherbrecher'],
    biene: ['Biene', 'bedient die Dienstkonsole für dich'], schnecke: ['Schnecke', 'wärmt und heilt dich in ihrer Nähe'],
    motte: ['Motte', 'Wartungslicht'], assel: ['Assel', 'Bodenreinigung'], grille: ['Grille', 'Botendienst'], krabbe: ['Krabbe', 'Lastentransport'],
    egel: ['Egel', 'Rohrwartung'], hornisse: ['Hornisse', 'Luftaufklärung'], dachs: ['Dachs', 'Eisbohrung'], luchs: ['Luchs', 'Objektschutz'], hirsch: ['Hirsch', 'Leitmaschine'],
  },
};
