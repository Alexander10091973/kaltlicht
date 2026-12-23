export default {
  label: 'Italiano',
  menu: {
    tagline: 'Riporta la luce nel ghiacciaio', start: 'Nuova partita', resume: 'Continua', help: 'Come si gioca',
    back: 'Indietro', pause: 'Pausa', quit: 'Torna al titolo', sound: 'Audio', on: 'sì', off: 'no', best: 'Record: {score}',
    overwrite: 'La partita salvata verrà sostituita. Tocca di nuovo per confermare.',
  },
  help: {
    story: 'Kaltgrund è una centrale geotermica nel cuore del ghiaccio. Dopo la grande gelata le macchine considerano un guasto tutto ciò che è caldo. Tu sei Falena, una piccola luce di manutenzione.',
    goal: 'Spegni tutte le macchine nelle otto sezioni. In ogni sezione liberata torna la luce calda.',
    couple: 'Da sola sei debole. Con «Aggancia» salti su una macchina. Se vinci il duello Campo di brace, il suo corpo è tuo.',
    heat: 'I corpi presi in prestito si raffreddano. Le sorgenti termali scaldano e riparano. In un corpo altrui le macchine ti notano solo da vicino o quando spari.',
    duel: 'Campo di brace: a turno si posano cristalli. I più forti ribaltano i vicini più deboli. Vince chi alla fine ha più celle.',
    strength: 'I rombi sotto le macchine ne indicano il livello. Tutti i valori sono nella guida alle macchine del menu.',
    touch: 'Touch: trascina a sinistra per muoverti, usa i pulsanti a destra.',
    keys: 'Tastiera: WASD o frecce, Spazio spara, E aggancia, F usa pozzi e console, P pausa. Il mouse mira. Funzionano anche i gamepad.',
  },
  guide: {
    title: 'Guida alle macchine', intro: 'I rombi indicano il livello da 1 a 8, ogni mezzo rombo vale un livello. Più è alto, più duro è il duello. Nel gioco appaiono sotto ogni macchina. Il colore fa il confronto con il tuo corpo attuale: verde più debole, giallo simile, rosso più forte.',
    hp: 'Corazza', speed: 'Velocità', power: 'Attacco', heat: 'Calore', strength: 'Livello {n}',
    bolt: 'Colpo singolo', arc: 'Scarica a corto raggio', burst: 'Colpo triplo', lance: 'Raggio veloce', ram: 'Solo speronamento',
  },
  hud: {
    machines: 'Macchine: {n}', score: 'Punti', fire: 'Fuoco', couple: 'Aggancia', use: 'Usa', heat: 'Calore', health: 'Stato',
    shaftTo: 'Pozzo: {name}', console: 'Console',
  },
  msg: {
    enter: '{name}', cleared: '{name}: la luce è tornata!', possessed: 'Conquistato: {name}, {job}', lostDuel: 'Duello perso!',
    lostHost: 'Corpo perduto!', cooling: 'Il tuo corpo si sta raffreddando!', frozen: 'Congelato. Sei di nuovo Falena.', map: 'Mappa della sezione caricata',
    hint1: 'Usa «Aggancia» per saltare su una macchina', hint2: 'I pozzi portano alle altre sezioni',
  },
  end: {
    overTitle: 'La luce si spegne', overText: 'Falena è congelata. Kaltgrund attende la prossima luce.',
    winTitle: 'Kaltgrund risplende', winText: 'Tutte le otto sezioni sono calde. Il ghiacciaio brilla color ambra.', score: 'Punti: {score}', record: 'Nuovo record!',
  },
  duel: {
    timeout: 'Tempo scaduto: mossa casuale', notYet: 'Non è ancora il tuo turno', frozen: 'Questa cella è ghiacciata', taken: 'Questa cella è occupata',
    youStart: 'Inizi tu', foeStarts: 'Inizia {name}', yourTurn: 'Tocca a te', foeTurn: 'Turno di {name}', tray: 'I tuoi cristalli',
    rule: 'I cristalli forti ribaltano i vicini più deboli. Vince la maggioranza.', win: 'Conquistato!', lose: 'Respinto!', tie: 'Pareggio',
  },
  sections: ['Camera stagna', 'Serra', 'Stazione pompe', 'Officina', 'Archivio', 'Sala turbine', 'Sala trivelle', 'Nucleo di brace'],
  robots: {
    motte: ['Falena', 'luce di manutenzione'], assel: ['Onisco', 'pulizia pavimenti'], grille: ['Grillo', 'servizio corriere'], krabbe: ['Granchio', 'trasporto carichi'],
    egel: ['Sanguisuga', 'manutenzione tubi'], hornisse: ['Calabrone', 'ricognizione aerea'], dachs: ['Tasso', 'trivellazione'], luchs: ['Lince', 'sorveglianza'], hirsch: ['Cervo', 'unità di comando'],
  },
};
