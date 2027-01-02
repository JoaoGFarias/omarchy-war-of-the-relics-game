// Every sound of this game, for the page that page.mjs makes. Runs inside the game's page: see render.js.
const forgetSounds = () => {};
const old_ = (noises, tones) => () => {
  for (const given of noises) noise(...given);
  for (const given of tones) sound(...given);
};

const inTurn = (list, gap) => () => list.forEach((given, i) => setTimeout(() => sound(...given), i * gap));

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
  { name: 'Fafnir wakes', play: old_([[1.6, 0.5, 300]], [[70, 1.4, 'sawtooth', 130, 0.16]]) },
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
