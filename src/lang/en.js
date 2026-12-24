export default {
  label: 'English',
  menu: {
    tagline: 'Bring the light back into the glacier', start: 'New game', resume: 'Continue', help: 'How to play',
    back: 'Back', pause: 'Paused', quit: 'Quit to title', music: 'Music', sfx: 'Sounds', on: 'on', off: 'off', best: 'Best score: {score}',
    overwrite: 'This replaces your saved run. Tap again to confirm.',
  },
  // Hilfe: Thema -> Titel und Einträge [Stichwort, Text]. Die Bilder dazu stehen in src/help.js.
  help: {
    goal: {
      title: 'The basics',
      entries: {
        story: ['The situation', 'Kaltgrund is a geothermal plant deep in the ice. Since the great cold, its machines treat anything warm as a fault.'],
        aim: ['Your goal', 'Shut down every hostile machine in all twelve sections. The warm light returns to each section you clear.'],
        sparks: ['Spare sparks ✦', 'When Moth goes out, a spark relights it. You start with two and earn one for every three sections cleared.'],
        save: ['Saving', 'The game saves by itself, for example when you pause or change sections.'],
      },
    },
    controls: {
      title: 'Controls',
      entries: {
        touch: ['Touch', 'Drag on the left: move. Fire: shoot, aims by itself. Couple: leap at a machine. Tap an item: use it. The yellow button appears at shafts and consoles.'],
        keys: ['Keyboard and mouse', 'WASD or arrows: move. Space or mouse button: shoot. E: couple. F: use. 1 to 3: items. P: pause. M: audio. In a duel: Q swaps, E upgrades.'],
        pad: ['Gamepad', 'Left stick: move. A or right stick: shoot. X: couple. B: use. Y: first item. In a duel: A places, X swaps, Y upgrades, LB and RB select.'],
      },
    },
    body: {
      title: 'Taking over bodies',
      entries: {
        couple: ['Coupling', 'On your own you are weak. Leap at a machine and win the duel, and its body is yours, weapon and ability included.'],
        heat: ['Heat', 'Borrowed bodies cool down, as the orange bar shows. When it is empty you are Moth again. Thermal springs give you heat.'],
        hide: ['Disguise', 'Inside a borrowed body, machines only notice you up close or when you shoot.'],
        level: ['Level', 'The diamonds below a machine show its level, each half counts as one. Green is weaker than you, yellow similar, red stronger.'],
      },
    },
    duel: {
      title: 'The duel: Emberfield',
      entries: {
        rule: ['How it works', 'You take turns placing crystals of strength 1 to 3. Stronger ones flip weaker neighbours to their side. Whoever holds more cells at the end wins.'],
        time: ['Move timer', 'You have eight seconds per move. After that a crystal is placed for you at random.'],
        charge: ['Charges', 'One charge swaps all three crystals or raises the selected one by 1. You can carry up to three. Save them for strong opponents.'],
        lose: ['Lost?', 'A borrowed body is destroyed. Moth itself loses part of its health.'],
      },
    },
    places: {
      title: 'Places and helpers',
      entries: {
        shaft: ['Shaft', 'Takes you to another section. The pause screen shows the plan.'],
        well: ['Thermal spring', 'Stand on it to warm up and repair. It slowly refills.'],
        console: ['Map console', 'Loads the map of the section and shows its machines on it.'],
        bee: ['Bee', 'A peaceful helper. It activates the service console from time to time.'],
        service: ['Service console', 'While it glows you get an advantage there and see every machine in the section for 45 seconds.'],
        snail: ['Snail', 'Peaceful too. Staying close to it warms and heals you.'],
      },
    },
    danger: {
      title: 'Dangers',
      entries: {
        plate: ['Discharges', 'Floor plates discharge in rhythm and light up as a warning. Machines chasing you get hit too.'],
        rift: ['Rifts', 'Shimmering rifts move you to another spot in the section.'],
        web: ['Webs', 'The spider slows you down with its webs.'],
        cloak: ['Cloaking', 'The gecko is almost invisible until you get close.'],
        wind: ['Red area', 'Bison and mammoth wind up first. Leave the red area before they strike.'],
      },
    },
    boss: {
      title: 'Command units',
      entries: {
        seal: ['Sealed', 'A boss guards three of the sections. Its seal halves your damage and prevents coupling.'],
        gate: ['Core chamber', 'Its door opens only for the body shown on the seal. Take over such a machine and go there.'],
        core: ['Core console', 'It breaks the seal, weakens and paralyses the boss and shows you all machines for 45 seconds.'],
      },
    },
    items: { title: 'Items', intro: 'You can carry up to three, each works once. Destroyed machines sometimes drop them. Charges are counted separately.' },
  },
  guide: {
    title: 'Machine guide', intro: 'Diamonds show the level from 1 to 10, each half diamond is one level. The higher, the harder the duel. In the game they appear below each machine. The colour compares it with your current body: green weaker, yellow similar, red stronger.',
    hp: 'Armour', speed: 'Speed', power: 'Attack', heat: 'Heat', strength: 'Level {n}',
    web: 'Web, slows', ring: 'Spikes all around', charge: 'Charge', slam: 'Shock wave', helpers: 'Peaceful helpers', items: 'Items',
    bolt: 'Single shot', arc: 'Short-range arc', burst: 'Triple shot', lance: 'Fast beam', ram: 'Ramming only',
  },
  hud: {
    machines: 'Machines: {n}', score: 'Score', fire: 'Fire', couple: 'Couple', use: 'Use', heat: 'Heat', health: 'Condition',
    core: 'Core console', service: 'Service: {gift}', boss: 'Command unit', sealed: 'sealed',
    shaftTo: 'Shaft: {name}', console: 'Console',
  },
  msg: {
    rift: 'A rift has moved you!',
    gateShut: 'Seal: opens only for {name}',
    gateOpen: 'Core chamber open',
    sealed: 'Sealed! Use the core console first',
    coreUsed: 'Seal broken, the command unit is weakened! All machines located.',
    item: 'Found: {name}',
    useItem: '{name} used',
    serviceReady: 'The bee has activated a service console',
    gift: 'Advantage: {gift}. All machines located!',
    rekindle: 'Relit! Spare sparks: {n}',
    spark: '{name} is glowing again! You gain a spare spark.',
    enter: '{name}', cleared: '{name} is glowing again!', possessed: 'Taken over: {name}, {job}', lostDuel: 'Duel lost!',
    lostHost: 'Body lost!', cooling: 'Your body is going cold!', frozen: 'Frozen solid. You are Moth again.', map: 'Map of this section loaded',
    hint1: 'Use "Couple" to leap at a machine', hint2: 'Shafts take you to other sections',
  },
  end: {
    overTitle: 'The light goes out', overText: 'Moth has frozen. Kaltgrund waits for the next light.',
    winTitle: 'Kaltgrund is glowing', winText: 'All twelve sections are warm. The glacier shimmers in amber.', score: 'Score: {score}', record: 'New best score!',
  },
  duel: {
    swap: 'Swap', upgrade: 'Upgrade', noCharge: 'No charge left', maxed: 'This crystal is already at strength 3',
    timeout: 'Out of time: placed at random', notYet: 'Not your turn yet', frozen: 'This cell is frozen', taken: 'This cell is taken',
    youStart: 'You start', foeStarts: '{name} starts', yourTurn: 'Your turn', foeTurn: "{name}'s turn", tray: 'Your crystals',
    rule: 'Stronger crystals flip weaker neighbours. Majority wins.', win: 'Taken over!', lose: 'Repelled!', tie: 'Draw',
  },
  sections: ['Airlock', 'Greenhouse', 'Pump Station', 'Workshop', 'Archive', 'Turbine Hall', 'Drill Chamber', 'Radio Centre', 'Cold Store', 'Crystal Grotto', 'Mirror Passage', 'Ember Core'],
  items: {
    ladung: ['Charge', 'Duel only: swaps all three crystals or upgrades one'],
    zelle: ['Heat cell', 'Fully warms your body and repairs it'],
    impuls: ['Jamming pulse', 'Paralyses nearby machines for 5 seconds'],
    schild: ['Ice shield', 'Absorbs damage for 15 seconds'],
    koeder: ['Decoy flare', 'Distracts machines for 7 seconds'],
    kristall: ['Duel crystal', 'Strengthens you in the next duel'],
  },
  gifts: { waerme: 'heat and repair', schild: 'ice shield', starre: 'paralyse machines', gegenstand: 'item' },
  robots: {
    spinne: ['Spider', 'cable laying'], igel: ['Hedgehog', 'ice clearing'], gecko: ['Gecko', 'wall inspection'], wisent: ['Bison', 'snow plough'], mammut: ['Mammoth', 'glacier breaker'],
    biene: ['Bee', 'operates the service console for you'], schnecke: ['Snail', 'warms and heals you when you are close'],
    motte: ['Moth', 'maintenance light'], assel: ['Woodlouse', 'floor cleaning'], grille: ['Cricket', 'courier service'], krabbe: ['Crab', 'heavy haulage'],
    egel: ['Leech', 'pipe maintenance'], hornisse: ['Hornet', 'aerial scouting'], dachs: ['Badger', 'ice drilling'], luchs: ['Lynx', 'site security'], hirsch: ['Stag', 'command unit'],
  },
};
