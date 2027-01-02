// Every sound of this game, for the page that page.mjs makes. Runs inside the game's page: see render.js.
const forgetSounds = () => {};
const old_ = (noises, tones) => () => {
  for (const given of noises) noise(...given);
  for (const given of tones) sound(...given);
};

const inTurn = (list, gap) => () => list.forEach((given, i) => setTimeout(() => sound(...given), i * gap));

// Four hexes, as far apart as in the game, over one kind of land.
const along = (kind, land) => () =>
  [43, 44, 45, 46].forEach((i, n) =>
    setTimeout(() => {
      g.land[i] = land;
      march(kind, i);
    }, n * 150),
  );
const dreaming = turn => {
  Object.assign(g, { turn, woken: false });
  wingsInSleep();
};

const SOUND_LIST = [
  { name: 'Before: a step', says: 'Version 1.1.0, every unit the same', play: old_([[0.05, 0.07, 700]], []) },
  {
    name: 'Before: power',
    says: 'Version 1.1.0, all four legends',
    play: old_(
      [],
      [220, 330, 440].map(f => [f, 0.9, 'sawtooth', f, 0.05]),
    ),
  },
  {
    name: 'Before: your turn',
    says: 'Version 1.1.0',
    play: old_(
      [],
      [
        [392, 0.18, 'triangle', 392, 0.14],
        [587, 0.4, 'triangle', 587, 0.1],
      ],
    ),
  },
  { name: 'Before: their turn', says: 'Version 1.1.0', play: old_([], [[196, 0.4, 'triangle', 165, 0.14]]) },
  {
    name: 'Before: a gate is struck',
    says: 'Version 1.1.0, as any heavy blow',
    play: old_([[0.3, 0.35, 500]], [[620, 0.09, 'triangle', 240, 0.1]]),
  },
  { name: 'Before: bolt', says: 'Version 1.1.0', play: old_([[0.9, 0.5, 900]], []) },
  {
    name: 'Before: all relics held',
    says: 'Version 1.1.0, every turn the same',
    play: old_(
      [],
      [
        [392, 0.9, 'triangle', 392, 0.14],
        [587, 1.2, 'triangle', 587, 0.1],
      ],
    ),
  },
  ...[0, 1, 2, 3].flatMap(legend => [
    { name: `Horn: ${say(`t${legend}`)}`, says: 'Your turn, with the gold', play: () => (warHorn(legend, 0), coins(4)) },
    { name: `Horn: ${say(`t${legend}`)}`, says: 'Their turn, farther off', play: () => warHorn(legend, 1) },
  ]),
  ...[0, 1, 2, 3].map(legend => ({
    name: `Power: ${say(`power${legend}`)}`,
    play: () => (POWERS[legend](-0.4), legend === 2 && setTimeout(() => thunder(HEX.length >> 1), 1100)),
    seconds: 4,
  })),
  ...['warrior', 'archer', 'spear', 'hero', 'rider', 'ram', 'valkyrie', 'pegasus', 'fafnir'].map(kind => ({
    name: `Marches: ${say(`k_${kind}`)}`,
    says: 'Four hexes of plain',
    play: along(kind, 'plain'),
  })),
  { name: `Marches: ${say('k_crew')}`, says: 'Over the river', play: along('crew', 'water') },
  { name: `Marches: ${say('k_warrior')}`, says: 'Through a forest', play: along('warrior', 'forest') },
  { name: `Marches: ${say('k_warrior')}`, says: 'Over hills', play: along('warrior', 'hill') },
  { name: 'A gate is struck', says: 'By a sword, the gate nearly whole', play: () => gateBlow(2, 16, GATES[1]) },
  { name: 'A gate is struck', says: 'By a ram, the gate nearly down', play: () => gateBlow(8, 3, GATES[1]) },
  { name: 'The ranks shout', says: 'Part of the hero’s boast; the sample for voices', play: () => cheer(0) },
  { name: 'A hero falls', says: 'The ranks see it', play: () => fallSound('hero', 0.2) },
  { name: 'Fafnir sleeps', says: 'Wings, three times before he wakes', play: () => dreaming(WAKES), seconds: 3 },
  { name: 'Fafnir wakes', play: () => (noise(1.6, 0.5, 300), sound(70, 1.4, 'sawtooth', 130, 0.16), roar([62, 74, 128, 96], 1.7, 0.5)) },
  { name: 'Fafnir falls', play: () => fallSound('fafnir', 0), seconds: 3 },
  { name: 'All relics yours', says: 'Just taken', play: () => holdBell({ side: 0, left: 4 }) },
  { name: 'All relics yours', says: 'One turn to win', play: () => holdBell({ side: 0, left: 1 }), seconds: 3 },
  { name: 'All relics theirs', says: 'Two turns to win', play: () => holdBell({ side: 1, left: 2 }), seconds: 3 },
  { name: 'Favour enough for the power', play: favourFull },
  { name: 'The river', says: 'Surroundings, the cursor beside the water', each: () => ambience('river', PLACES.river), seconds: 12 },
  { name: 'River and wind', says: 'Surroundings, Fafnir awake', each: () => ambience('woken', PLACES.woken), seconds: 12 },
  { name: 'A light blow', play: old_([[0.14, 0.22, 1500]], [[620, 0.09, 'triangle', 240, 0.1]]) },
  { name: 'A heavy blow', says: 'More than 5', play: old_([[0.3, 0.35, 500]], [[620, 0.09, 'triangle', 240, 0.1]]) },
  { name: 'An arrow', play: old_([[0.1, 0.1, 3500]], []) },
  {
    name: 'A relic is taken',
    play: inTurn(
      [523, 659, 880].map(f => [f, 0.25, 'triangle', f, 0.13]),
      80,
    ),
  },
  { name: 'A unit falls', play: old_([], [[240, 0.4, 'sawtooth', 60, 0.09]]) },
  { name: 'A unit joins', play: old_([], [[330, 0.2, 'triangle', 495, 0.14]]) },
  { name: 'Healed', play: old_([], [[660, 0.25, 'sine', 990, 0.12]]) },
  { name: 'A unit is chosen', play: old_([], [[520, 0.06, 'triangle', 640, 0.1]]) },
  { name: 'Refused', play: old_([], [[160, 0.12, 'square', 120, 0.06]]) },
  { name: 'The gate has fallen', says: 'The last moment', play: () => thud(0.6) },
  {
    name: 'Won',
    play: inTurn(
      [392, 494, 587, 784].map(f => [f, 0.5, 'triangle', f, 0.16]),
      140,
    ),
  },
  {
    name: 'Lost',
    play: inTurn(
      [330, 262, 196].map(f => [f, 0.5, 'triangle', f, 0.16]),
      140,
    ),
  },
  { name: 'Music', each: () => music(130.8, [0, 2, 3, 5, 7, 9, 10], false, true), seconds: 14 },
  { name: 'Music, Fafnir awake', each: () => music(110, [0, 2, 3, 5, 7, 9, 10], true, true), seconds: 14 },
];

// Battles that play themselves, each legend in turn. Your side moves as the computer would, a third of a second after the last move.
let battles = 0;
let pause = 0;
const REAL_ROUND = {
  seconds: 240,
  begin() {
    side_ = battles++ % 4;
    fresh = true;
    startRound();
  },
  step() {
    if (state !== 'playing' || !myTurn() || scenes.length || g.over) pause = 20;
    else if (--pause <= 0) {
      const extra = spend();
      const order = extra ? null : nextOrder(roads);
      act(extra ?? (order ? carryOut(order) : endTurn()));
      dirty = true;
    }
  },
};
