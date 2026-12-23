export default {
  label: 'English',
  menu: {
    tagline: 'Bring the light back into the glacier', start: 'New game', resume: 'Continue', help: 'How to play',
    back: 'Back', pause: 'Paused', quit: 'Quit to title', sound: 'Sound', on: 'on', off: 'off', best: 'Best score: {score}',
    overwrite: 'This replaces your saved run. Tap again to confirm.',
  },
  help: {
    story: 'Kaltgrund is a geothermal plant deep in the ice. Since the great cold, its machines treat anything warm as a fault. You are Moth, a small maintenance light.',
    goal: 'Shut down every machine in all eight sections. The warm light returns to each section you clear.',
    couple: 'On your own you are weak. "Couple" makes you leap at a machine. Win the Emberfield duel and its body is yours.',
    heat: 'Borrowed bodies cool down. Thermal springs warm and repair you. Inside a borrowed body, machines only notice you up close or when you shoot.',
    duel: 'Emberfield: take turns placing crystals. Stronger ones flip weaker neighbours. Whoever holds more cells at the end wins.',
    strength: 'Diamonds below machines show their level. All values are in the machine guide in the menu.',
    touch: 'Touch: drag on the left to move, use the buttons on the right.',
    keys: 'Keyboard: WASD or arrows, Space shoots, E couples, F uses shafts and consoles, P pauses. The mouse aims. Gamepads work too.',
  },
  guide: {
    title: 'Machine guide', intro: 'Diamonds show the level from 1 to 8, each half diamond is one level. The higher, the harder the duel. In the game they appear below each machine. The colour compares it with your current body: green weaker, yellow similar, red stronger.',
    hp: 'Armour', speed: 'Speed', power: 'Attack', heat: 'Heat', strength: 'Level {n}',
    bolt: 'Single shot', arc: 'Short-range arc', burst: 'Triple shot', lance: 'Fast beam', ram: 'Ramming only',
  },
  hud: {
    machines: 'Machines: {n}', score: 'Score', fire: 'Fire', couple: 'Couple', use: 'Use', heat: 'Heat', health: 'Condition',
    shaftTo: 'Shaft: {name}', console: 'Console',
  },
  msg: {
    enter: '{name}', cleared: '{name} is glowing again!', possessed: 'Taken over: {name}, {job}', lostDuel: 'Duel lost!',
    lostHost: 'Body lost!', cooling: 'Your body is going cold!', frozen: 'Frozen solid. You are Moth again.', map: 'Map of this section loaded',
    hint1: 'Use "Couple" to leap at a machine', hint2: 'Shafts take you to other sections',
  },
  end: {
    overTitle: 'The light goes out', overText: 'Moth has frozen. Kaltgrund waits for the next light.',
    winTitle: 'Kaltgrund is glowing', winText: 'All eight sections are warm. The glacier shimmers in amber.', score: 'Score: {score}', record: 'New best score!',
  },
  duel: {
    timeout: 'Out of time: placed at random', notYet: 'Not your turn yet', frozen: 'This cell is frozen', taken: 'This cell is taken',
    youStart: 'You start', foeStarts: '{name} starts', yourTurn: 'Your turn', foeTurn: "{name}'s turn", tray: 'Your crystals',
    rule: 'Stronger crystals flip weaker neighbours. Majority wins.', win: 'Taken over!', lose: 'Repelled!', tie: 'Draw',
  },
  sections: ['Airlock', 'Greenhouse', 'Pump Station', 'Workshop', 'Archive', 'Turbine Hall', 'Drill Chamber', 'Ember Core'],
  robots: {
    motte: ['Moth', 'maintenance light'], assel: ['Woodlouse', 'floor cleaning'], grille: ['Cricket', 'courier service'], krabbe: ['Crab', 'heavy haulage'],
    egel: ['Leech', 'pipe maintenance'], hornisse: ['Hornet', 'aerial scouting'], dachs: ['Badger', 'ice drilling'], luchs: ['Lynx', 'site security'], hirsch: ['Stag', 'command unit'],
  },
};
