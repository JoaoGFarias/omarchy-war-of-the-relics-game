// ---- Sound: a river, two armies, and a dragon -------------------------------------------------------
const { tone, air, voice } = createInstruments(kind =>
  !_muted && _audio?.state === 'running' ? { context: _audio, out: speakers(kind) } : null,
);
const warmPlaces = createWarming(
  (name, layers) => !_muted && _audio?.state === 'running' && !document.hidden && (ambience(name, layers, 1e-6), true),
);
const SOUND_KINDS = { effects: 5, surroundings: 5, voices: 5, music: 5 };
const SOUND_SAMPLES = {
  effects: () => warHorn(g.who[0], 0),
  voices: () => cheer(0),
};

const RIVER = [
  { kind: 'hiss', low: 900, high: 180, volume: 0.009, sway: [5, 0.35] }, // the stream
  { kind: 'hiss', low: 4200, high: 1400, volume: 0.0035, sway: [7, 0.7] }, // over the stones
  { kind: 'drops', times: 60, tone: [420, 1300], decay: 38, volume: 0.007 }, // it gurgles
];
const PLACES = {
  river: RIVER,
  // Once Fafnir is awake a wind goes over the land.
  woken: [
    ...RIVER,
    { kind: 'hiss', low: 420, high: 110, volume: 0.014, sway: [3, 0.85] },
    { kind: 'hiss', low: 1100, high: 600, volume: 0.004, sway: [2, 0.95] },
  ],
};

function hearLand(on) {
  if (warmPlaces(PLACES)) ambience(g.woken ? 'woken' : 'river', PLACES[g.woken ? 'woken' : 'river'], on && riverLoud(cursor));
}

// ---- Who marches -----------------------------------------------------------------------------------
const BOOT = { hit: [0.8, 95, 1100], rings: [], thump: [150, 70, 0.8, 52] };
const HOOF = {
  hit: [0.5, 480, 4200],
  rings: [
    [690, 0.8, 60],
    [1380, 0.45, 85],
  ],
  thump: [160, 85, 0.6, 46],
};

// How heavy, how high, and what hangs on them.
const FEET = {
  hero: [1.25, 0.85, 'mail'],
  knight: [1.1, 0.9, 'mail'],
  warrior: [1, 1],
  spear: [0.9, 1.05, 'staff'],
  archer: [0.6, 1.35],
  crew: [1, 0.95],
};

const GAIT = {
  feet(kind, pan) {
    const [heavy, pitch, more] = FEET[kind];
    for (const wait of [0, 0.075]) {
      knockOn(BOOT, { volume: 0.06 * heavy, pitch, pan, wait });
      knockOn(BOOT, { volume: 0.03 * heavy, pitch: pitch * 1.2, pan, wait: wait + 0.02 + Math.random() * 0.02 }); // not one man, a company
    }
    if (more === 'mail') knockOn('brass', { volume: 0.02, pitch: 1.5, pan, wait: 0.03 });
    if (more === 'staff') knockOn('wood', { volume: 0.035, pitch: 0.9, pan, wait: 0.075 });
  },
  hooves(_, pan) {
    for (const [n, wait] of [0, 0.035, 0.09].entries())
      knockOn(HOOF, { volume: [0.05, 0.055, 0.085][n], pitch: [1.1, 1.2, 0.92][n], pan, wait });
  },
  wheels(_, pan) {
    air([110, 90], 0.2, { volume: 0.2, pan });
    tone([310, 250, 290], 0.17, { type: 'sawtooth', dull: 900, shake: [31, 0.03], volume: 0.022, pan, attack: 0.03 });
    knockOn('wood', { volume: 0.06, pitch: 0.55, pan, wait: 0.06 });
  },
  wings(kind, pan) {
    const big = kind === 'fafnir' ? 0.4 : kind === 'pegasus' ? 1 : 1.5;
    air([260 * big, 900 * big, 300 * big], 0.22, { volume: big < 1 ? 0.8 : 0.22, pan, attack: 0.07 });
  },
  oars(_, pan) {
    air([500, 1500, 700], 0.2, { volume: 0.12, pan, attack: 0.04 });
    knockOn('wood', { volume: 0.05, pitch: 0.75, pan });
    tone([420, 760], 0.07, { type: 'sine', volume: 0.05, pan, wait: 0.11 });
  },
};

// One hex further. What grows or lies there is heard under all who don't fly.
function march(kind, i) {
  const land = g.land[i];
  const pan = sideOfHex(i);
  const gait = gaitOf(kind, land);
  GAIT[gait](kind, pan);
  if (gait === 'wings') return;
  if (land === 'forest') air([3200, 5200], 0.14, { volume: 0.07, pan, attack: 0.03 });
  if (land === 'hill') for (const wait of [0.05, 0.1]) knockOn('stone', { volume: 0.05, pitch: 0.7 + Math.random() * 0.4, pan, wait });
}

// ---- A gate ----------------------------------------------------------------------------------------
const TIMBER = {
  hit: [0.5, 160, 900],
  rings: [
    [98, 0.9, 11],
    [171, 0.6, 16],
    [263, 0.4, 24],
  ],
  thump: [95, 46, 1, 13],
};

function splinters(count, pan, wait = 0.06) {
  for (let n = 0; n < count; n++)
    knockOn('wood', {
      volume: 0.05 + Math.random() * 0.07,
      pitch: 1.2 + Math.random() * 1.1,
      pan,
      wait: wait + n * 0.035 + Math.random() * 0.03,
    });
}

function gateBlow(dealt, left, i) {
  const pan = sideOfHex(i);
  knockOn(TIMBER, { volume: 0.2 + Math.min(0.12, dealt * 0.012), pan });
  splinters(splintersOf(left), pan);
}

// ---- Horns, a bell, coins ---------------------------------------------------------------------------
// Each legend has a horn of its own, and two notes.
const HORNS = [
  { notes: [147, 196], type: 'sawtooth', dull: [300, 1100, 700], shake: [6, 0.006] }, // Norse: a long bronze lur
  { notes: [392, 587], type: 'sawtooth', dull: [1200, 3600, 2400], shake: [5, 0.003] }, // King Arthur: a herald's trumpet
  { notes: [440, 415], type: 'square', loud: 0.55, dull: [1500, 2600, 1900], shake: [7, 0.012] }, // Greek myth: a reed
  { notes: [131, 117], type: 'sawtooth', dull: [220, 620, 380], shake: [4, 0.012], breath: 0.05 }, // Beowulf: an ox horn, more air than brass
];
function warHorn(legend, side) {
  const { notes, breath = 0, loud = 1, type, dull, shake } = HORNS[legend];
  const pan = side ? 0.5 : -0.5;
  const far = side ? 0.7 : 1; // the enemy's comes from across the land
  notes.forEach((hz, n) => {
    const how = { volume: (n ? 0.13 : 0.11) * far * loud, pan, wait: n * 0.19, attack: 0.03, hold: 0.5 };
    const long = n ? 0.55 : 0.2;
    tone(hz, long, { ...how, type, dull: dull.map(v => v * far), shake });
    tone(hz * 2.003, long, { ...how, type, dull: dull.map(v => v * far), volume: how.volume * 0.3 });
    if (breath) air(hz * 4, long, { ...how, volume: breath });
  });
}

// One stroke for each turn all relics were held, and one for the taking. The enemy's bell is lower, and cracked.
function holdBell(held) {
  const root = held.side ? 196 : 392;
  const parts = held.side ? [1, 1.19, 1.5, 2.07] : [1, 1.2, 1.5, 2, 2.67];
  for (let n = 0; n < strokesOf(held); n++)
    parts.forEach((k, m) =>
      tone(root * k, 1.5 / (1 + m * 0.35), { type: 'sine', volume: 0.12 / (1 + m * 0.5), wait: n * 0.32, attack: 0.004 }),
    );
}

const coins = count => {
  for (let n = 0; n < count; n++) knockOn('brass', { volume: 0.05, pitch: 1.05 + (n % 3) * 0.12, pan: -0.5, wait: 0.75 + n * 0.07 });
};

const favourFull = () => [784, 988, 1319].forEach((hz, n) => tone(hz, 0.5, { type: 'sine', volume: 0.06, wait: 0.1 + n * 0.09 }));

// ---- The four powers ---------------------------------------------------------------------------------
const POWERS = [
  // Gjallarhorn: one endless low note that grows until the whole land has it
  pan => {
    for (const [hz, loud] of [
      [73.5, 0.12],
      [110, 0.08],
      [147.6, 0.055],
    ])
      tone([hz * 0.94, hz, hz], 2, { type: 'sawtooth', dull: [160, 1500, 500], volume: loud, pan, attack: 0.5, hold: 0.6 });
  },
  // Holy Grail: a rim of glass, and a chord that has no beginning
  pan => {
    for (const [n, hz] of [523, 659, 784, 1047, 1568].entries())
      tone(hz, 1.9, {
        type: 'sine',
        volume: 0.04,
        pan: pan * (1 - n / 3),
        wait: n * 0.07,
        attack: 0.45,
        hold: 0.5,
        shake: [4 + n * 0.6, 0.004],
      });
  },
  // Zeus’s bolt: the air crackles and rises, then the bolt itself
  pan => {
    for (let n = 0; n < 16; n++)
      air(3000 + Math.random() * 4000, 0.03, {
        volume: 0.05 + n * 0.012,
        pan: Math.random() * 1.2 - 0.6,
        wait: 1.05 * (1 - ((16 - n) / 16) ** 1.6),
      });
    tone([90, 760], 1.08, { type: 'sawtooth', dull: [200, 2400], volume: 0.06, pan, attack: 0.7 });
  },
  // Hero’s boast: three blows on the shields, and a shout from all
  pan => {
    for (const wait of [0, 0.26, 0.52]) {
      knockOn(TIMBER, { volume: 0.3, pitch: 2.1, pan, wait });
      knockOn('brass', { volume: 0.1, pitch: 0.5, pan, wait });
    }
    cheer(pan, 0.62);
  },
];
const powerSound = side => POWERS[g.who[side]](side ? 0.4 : -0.4);
function thunder(i) {
  const pan = sideOfHex(i);
  noise(0.9, 0.5, 900);
  air(5200, 0.12, { volume: 0.4, pan, attack: 0.002 });
  air([180, 60], 1.9, { volume: 0.9, pan, wait: 0.1, attack: 0.06 });
}

// ---- Voices ------------------------------------------------------------------------------------------
const RANKS = [112, 131, 148, 171, 196, 236];
function cheer(pan, wait = 0) {
  for (const [n, hz] of RANKS.entries())
    voice('eo', [hz * 1.25, hz * 1.5, hz * 1.3], 0.5 + Math.random() * 0.12, {
      volume: 0.08,
      rough: 0.3,
      size: 0.94 + n * 0.03,
      pan: pan + (n - 2.5) * 0.1,
      wait: wait + Math.random() * 0.05,
    });
}

// A hero falls, and the ranks see it. A low, long oh.
function mourn(pan) {
  for (const [n, hz] of RANKS.entries())
    voice('ou', [hz * 1.12, hz * 1.06, hz * 0.8], 1 + Math.random() * 0.4, {
      volume: 0.05,
      size: 0.92 + n * 0.03,
      pan: clamp(pan + (n - 2.5) * 0.14, -1, 1),
      wait: 0.1 + Math.random() * 0.16,
      attack: 0.12,
    });
}

// ---- Fafnir ------------------------------------------------------------------------------------------
// In the turns before he wakes: wings, far up in the middle.
function wingsInSleep() {
  const beats = wingBeats();
  for (let n = 0; n < beats; n++) air([70, 260, 80], 0.5, { volume: 0.22 + beats * 0.1, wait: 0.95 + n * 0.5, attack: 0.18 });
}

function roar(pitch, seconds, volume, pan = 0) {
  voice('oau', pitch, seconds, { volume, size: 0.55, rough: 1, breath: 0.5, pan, kind: 'effects', attack: 0.08 });
}

// Whoever falls.
function fallSound(kind, pan) {
  if (kind === 'fafnir') {
    roar([95, 120, 42], 1.9, 0.35, pan);
    return air([300, 60], 1.4, { volume: 0.6, pan, wait: 0.3, attack: 0.1 });
  }
  sound(240, 0.4, 'sawtooth', 60, 0.09);
  if (kind === 'hero') mourn(pan);
}
