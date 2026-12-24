export default {
  label: 'Italiano',
  menu: {
    tagline: 'Riporta la luce nel ghiacciaio', start: 'Nuova partita', resume: 'Continua', help: 'Come si gioca',
    back: 'Indietro', pause: 'Pausa', quit: 'Torna al titolo', music: 'Musica', sfx: 'Suoni', on: 'sì', off: 'no', best: 'Record: {score}',
    overwrite: 'La partita salvata verrà sostituita. Tocca di nuovo per confermare.',
  },
  // Hilfe: Thema -> Titel und Einträge [Stichwort, Text]. Die Bilder dazu stehen in src/help.js.
  help: {
    goal: {
      title: 'Le basi',
      entries: {
        story: ['La situazione', 'Kaltgrund è una centrale geotermica nel cuore del ghiaccio. Dopo la grande gelata le macchine considerano un guasto tutto ciò che è caldo.'],
        aim: ['Il tuo obiettivo', 'Spegni tutte le macchine ostili nelle dodici sezioni. In ogni sezione liberata torna la luce calda.'],
        sparks: ['Scintille di riserva ✦', 'Quando Falena si spegne, una scintilla la riaccende. Parti con due e ne ottieni una ogni tre sezioni liberate.'],
        save: ['Salvataggio', 'Il gioco salva da solo, per esempio in pausa e quando cambi sezione.'],
      },
    },
    controls: {
      title: 'Comandi',
      entries: {
        touch: ['Touch', 'Trascina a sinistra: muoviti. Fuoco: spara e mira da solo. Aggancia: salta su una macchina. Tocca un oggetto: usalo. Il pulsante giallo appare presso pozzi e console.'],
        keys: ['Tastiera e mouse', 'WASD o frecce: muoviti. Spazio o tasto del mouse: spara. E: aggancia. F: usa. Da 1 a 3: oggetti. P: pausa. M: audio. In duello: Q cambia, E potenzia.'],
        pad: ['Gamepad', 'Stick sinistro: muoviti. A o stick destro: spara. X: aggancia. B: usa. Y: primo oggetto. In duello: A posa, X cambia, Y potenzia, LB e RB scelgono.'],
      },
    },
    body: {
      title: 'Conquistare i corpi',
      entries: {
        couple: ['Agganciare', 'Da sola sei debole. Salta su una macchina e vinci il duello: il suo corpo è tuo, con arma e abilità.'],
        heat: ['Calore', 'I corpi presi in prestito si raffreddano, come mostra la barra arancione. Quando è vuota torni Falena. Le sorgenti termali ti ridanno calore.'],
        hide: ['Travestimento', 'In un corpo altrui le macchine ti notano solo da vicino o quando spari.'],
        level: ['Livello', 'I rombi sotto una macchina ne indicano il livello, ogni mezzo rombo vale uno. Verde è più debole di te, giallo simile, rosso più forte.'],
      },
    },
    duel: {
      title: 'Il duello: Campo di brace',
      entries: {
        rule: ['Come funziona', 'A turno si posano cristalli di forza da 1 a 3. I più forti ribaltano i vicini più deboli. Vince chi alla fine ha più celle.'],
        time: ['Tempo', 'Hai otto secondi per mossa. Poi un cristallo viene posato a caso per te.'],
        charge: ['Cariche', 'Una carica cambia tutti e tre i cristalli o aumenta di 1 quello scelto. Puoi portarne fino a tre. Conservale per gli avversari forti.'],
        lose: ['Hai perso?', 'Il corpo preso in prestito va distrutto. Falena invece perde parte della sua salute.'],
      },
    },
    places: {
      title: 'Luoghi e aiutanti',
      entries: {
        shaft: ['Pozzo', 'Ti porta in un’altra sezione. La mappa generale è nella pausa.'],
        well: ['Sorgente termale', 'Fermati sopra per scaldarti e ripararti. Si ricarica lentamente.'],
        console: ['Console della mappa', 'Carica la mappa della sezione e mostra anche le macchine.'],
        bee: ['Ape', 'Un’aiutante pacifica. Ogni tanto attiva la console di servizio.'],
        service: ['Console di servizio', 'Finché brilla ti dà un vantaggio e ti mostra per 45 secondi tutte le macchine della sezione.'],
        snail: ['Lumaca', 'Anche lei è pacifica. Vicino a lei ti scaldi e guarisci.'],
      },
    },
    danger: {
      title: 'Pericoli',
      entries: {
        plate: ['Scariche', 'Alcune piastre si scaricano a ritmo e si illuminano per avvisarti. Colpiscono anche le macchine che ti inseguono.'],
        rift: ['Fenditure', 'Le fenditure scintillanti ti spostano in un altro punto della sezione.'],
        web: ['Reti', 'Il ragno ti rallenta con le sue reti.'],
        cloak: ['Mimetismo', 'Il geco è quasi invisibile finché non ti avvicini.'],
        wind: ['Area rossa', 'Bisonte e mammut prendono prima la rincorsa. Esci dall’area rossa prima che colpiscano.'],
      },
    },
    boss: {
      title: 'Unità di comando',
      entries: {
        seal: ['Sigillata', 'In tre sezioni c’è un boss. Il suo sigillo dimezza i tuoi danni e impedisce di agganciarlo.'],
        gate: ['Camera del nucleo', 'La porta si apre solo per il corpo raffigurato sul sigillo. Conquista una macchina così e vai lì.'],
        core: ['Console del nucleo', 'Rompe il sigillo, indebolisce e paralizza il boss e ti mostra tutte le macchine per 45 secondi.'],
      },
    },
    items: { title: 'Oggetti', intro: 'Puoi portarne fino a tre, ognuno vale una sola volta. Le macchine distrutte a volte ne lasciano cadere. Le cariche si contano a parte.' },
  },
  guide: {
    title: 'Guida alle macchine', intro: 'I rombi indicano il livello da 1 a 10, ogni mezzo rombo vale un livello. Più è alto, più duro è il duello. Nel gioco appaiono sotto ogni macchina. Il colore fa il confronto con il tuo corpo attuale: verde più debole, giallo simile, rosso più forte.',
    hp: 'Corazza', speed: 'Velocità', power: 'Attacco', heat: 'Calore', strength: 'Livello {n}',
    web: 'Rete, rallenta', ring: 'Aculei tutto intorno', charge: 'Carica', slam: 'Onda d’urto', helpers: 'Aiutanti pacifici', items: 'Oggetti',
    bolt: 'Colpo singolo', arc: 'Scarica a corto raggio', burst: 'Colpo triplo', lance: 'Raggio veloce', ram: 'Solo speronamento',
  },
  hud: {
    machines: 'Macchine: {n}', score: 'Punti', fire: 'Fuoco', couple: 'Aggancia', use: 'Usa', heat: 'Calore', health: 'Stato',
    core: 'Console del nucleo', service: 'Servizio: {gift}', boss: 'Unità di comando', sealed: 'sigillata',
    shaftTo: 'Pozzo: {name}', console: 'Console',
  },
  msg: {
    rift: 'Una fenditura ti ha spostato!',
    gateShut: 'Sigillo: si apre solo per {name}',
    gateOpen: 'Camera del nucleo aperta',
    sealed: 'Sigillata! Usa prima la console del nucleo',
    coreUsed: 'Sigillo rotto, l’unità di comando è indebolita! Macchine localizzate.',
    item: 'Trovato: {name}',
    useItem: '{name}: usato',
    serviceReady: 'L’ape ha attivato una console di servizio',
    gift: 'Vantaggio: {gift}. Macchine localizzate!',
    rekindle: 'Riaccesa! Scintille di riserva: {n}',
    spark: '{name}: la luce è tornata! Ottieni una scintilla di riserva.',
    enter: '{name}', cleared: '{name}: la luce è tornata!', possessed: 'Conquistato: {name}, {job}', lostDuel: 'Duello perso!',
    lostHost: 'Corpo perduto!', cooling: 'Il tuo corpo si sta raffreddando!', frozen: 'Congelato. Sei di nuovo Falena.', map: 'Mappa della sezione caricata',
    hint1: 'Usa «Aggancia» per saltare su una macchina', hint2: 'I pozzi portano alle altre sezioni',
  },
  end: {
    overTitle: 'La luce si spegne', overText: 'Falena è congelata. Kaltgrund attende la prossima luce.',
    winTitle: 'Kaltgrund risplende', winText: 'Tutte le dodici sezioni sono calde. Il ghiacciaio brilla color ambra.', score: 'Punti: {score}', record: 'Nuovo record!',
  },
  duel: {
    swap: 'Cambia', upgrade: 'Potenzia', noCharge: 'Nessuna carica rimasta', maxed: 'Questo cristallo ha già forza 3',
    timeout: 'Tempo scaduto: mossa casuale', notYet: 'Non è ancora il tuo turno', frozen: 'Questa cella è ghiacciata', taken: 'Questa cella è occupata',
    youStart: 'Inizi tu', foeStarts: 'Inizia {name}', yourTurn: 'Tocca a te', foeTurn: 'Turno di {name}', tray: 'I tuoi cristalli',
    rule: 'I cristalli forti ribaltano i vicini più deboli. Vince la maggioranza.', win: 'Conquistato!', lose: 'Respinto!', tie: 'Pareggio',
  },
  sections: ['Camera stagna', 'Serra', 'Stazione pompe', 'Officina', 'Archivio', 'Sala turbine', 'Sala trivelle', 'Centrale radio', 'Cella frigorifera', 'Grotta di cristallo', 'Galleria degli specchi', 'Nucleo di brace'],
  items: {
    ladung: ['Carica', 'Solo in duello: cambia tutti e tre i cristalli o ne potenzia uno'],
    zelle: ['Cella termica', 'Scalda del tutto il tuo corpo e lo ripara'],
    impuls: ['Impulso di disturbo', 'Paralizza le macchine vicine per 5 secondi'],
    schild: ['Scudo di ghiaccio', 'Assorbe i danni per 15 secondi'],
    koeder: ['Fuoco esca', 'Distrae le macchine per 7 secondi'],
    kristall: ['Cristallo da duello', 'Ti rafforza nel prossimo duello'],
  },
  gifts: { waerme: 'calore e riparazione', schild: 'scudo di ghiaccio', starre: 'paralizza le macchine', gegenstand: 'oggetto' },
  robots: {
    spinne: ['Ragno', 'posa cavi'], igel: ['Riccio', 'sgombero ghiaccio'], gecko: ['Geco', 'ispezione pareti'], wisent: ['Bisonte', 'spazzaneve'], mammut: ['Mammut', 'spaccaghiaccio'],
    biene: ['Ape', 'attiva per te la console di servizio'], schnecke: ['Lumaca', 'ti scalda e ti cura quando sei vicino'],
    motte: ['Falena', 'luce di manutenzione'], assel: ['Onisco', 'pulizia pavimenti'], grille: ['Grillo', 'servizio corriere'], krabbe: ['Granchio', 'trasporto carichi'],
    egel: ['Sanguisuga', 'manutenzione tubi'], hornisse: ['Calabrone', 'ricognizione aerea'], dachs: ['Tasso', 'trivellazione'], luchs: ['Lince', 'sorveglianza'], hirsch: ['Cervo', 'unità di comando'],
  },
};
