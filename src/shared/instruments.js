// ---- Instruments: tones that glide, air, voices without words, and places made in time ---------------------
// For games that need more than sound() and noise(). It touches no page. A game says once how it gets its way out, and picks:
//   const { tone, air, voice } = createInstruments(kind =>
//     !_muted && _audio?.state === 'running' ? { context: _audio, out: speakers(kind) } : null);
// Every sound takes: volume (its loudest moment), pan (-1 left to 1 right), wait (seconds), attack (seconds until it is loudest), hold (the
// share of its time it stays there) and kind. Chance comes from `random`, never from the game's own.
export function createInstruments(way, random = Math.random) {
  // From silence to volume and back, on its side. Null when nothing can be heard.
  function begin({ seconds, volume = 0.1, pan = 0, wait = 0, attack = 0.008, hold = 0, kind = 'effects' }) {
    const found = way(kind);
    if (!found) return null;
    const { context, out } = found;
    const t = context.currentTime + wait;
    const gain = context.createGain();
    const side = context.createStereoPanner();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(volume, t + attack);
    gain.gain.setValueAtTime(volume, t + Math.max(attack, hold * seconds));
    gain.gain.exponentialRampToValueAtTime(0.0001, t + seconds);
    side.pan.value = pan;
    gain.connect(side).connect(out);
    return { context, t, gain };
  }

  // A value that goes through a list evenly: [200, 300, 100]. Or one that stays.
  function through(param, values, t, seconds) {
    const [first, ...rest] = [values].flat();
    param.setValueAtTime(first, t);
    rest.forEach((v, n) => param.exponentialRampToValueAtTime(v, t + (seconds * (n + 1)) / rest.length));
  }

  // [how often a second, by what share of an octave]
  function tremble(context, detune, [often, share], t, seconds) {
    const wave = context.createOscillator();
    const depth = context.createGain();
    wave.frequency.value = often;
    depth.gain.value = share * 1200;
    wave.connect(depth).connect(detune);
    wave.start(t);
    wave.stop(t + seconds);
  }

  let noise = null; // two seconds, made once, and begun anywhere
  function wind(context, t, seconds) {
    if (!noise) {
      noise = context.createBuffer(1, context.sampleRate * 2, context.sampleRate);
      const data = noise.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = random() * 2 - 1;
    }
    const source = context.createBufferSource();
    source.buffer = noise;
    source.loop = true;
    source.start(t, random() * 2);
    source.stop(t + seconds);
    return source;
  }

  // pitch: Hz, or a list it glides through. dull: a lowpass in Hz, or a list. shake: see tremble.
  function tone(pitch, seconds, { type = 'triangle', dull = null, shake = null, ...how } = {}) {
    const begun = begin({ ...how, seconds });
    if (!begun) return;
    const { context, t, gain } = begun;
    const osc = context.createOscillator();
    osc.type = type;
    through(osc.frequency, pitch, t, seconds);
    if (shake) tremble(context, osc.detune, shake, t, seconds);
    if (dull) {
      const filter = context.createBiquadFilter();
      through(filter.frequency, dull, t, seconds);
      osc.connect(filter).connect(gain);
    } else osc.connect(gain);
    osc.start(t);
    osc.stop(t + seconds);
  }

  // Wind, water, cloth, tyres: air around a pitch, in Hz or a list. narrow: 0.5 is wide, 10 nearly a tone.
  function air(pitch, seconds, { narrow = 0.8, ...how } = {}) {
    const begun = begin({ ...how, seconds });
    if (!begun) return;
    const { context, t, gain } = begun;
    const filter = context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = narrow;
    through(filter.frequency, pitch, t, seconds);
    wind(context, t, seconds).connect(filter).connect(gain);
  }

  // A buzz, as from a throat, through the three rooms of a mouth. vowels: which it goes through, 'ao' or 'i'. size: above 1 is a smaller
  // head. rough: how hoarse, 0 to 1. breath: how much air.
  function voice(vowels, pitch, seconds, { size = 1, rough = 0, breath = 0.12, shake = [5.5, 0.015], ...how } = {}) {
    const begun = begin({ attack: 0.03, hold: 0.55, kind: 'voices', ...how, seconds });
    if (!begun) return;
    const { context, t, gain } = begun;
    const throat = context.createOscillator();
    const breathing = context.createGain();
    throat.type = 'sawtooth';
    through(throat.frequency, pitch, t, seconds);
    tremble(context, throat.detune, shake, t, seconds);
    if (rough) tremble(context, throat.detune, [37, rough * 0.12], t, seconds);
    breathing.gain.value = breath;
    wind(context, t, seconds).connect(breathing);
    [1.6, 1, 0.5].forEach((loud, n) => {
      const room = context.createBiquadFilter();
      const share = context.createGain();
      const rooms = [...vowels].map(v => VOWEL_ROOMS[v][n] * size);
      room.type = 'bandpass';
      room.Q.value = 6 + n * 3;
      through(room.frequency, rooms, t, seconds);
      share.gain.value = loud;
      throat.connect(room);
      breathing.connect(room);
      room.connect(share).connect(gain);
    });
    throat.start(t);
    throat.stop(t + seconds);
  }

  return { tone, air, voice };
}

const VOWEL_ROOMS = {
  a: [750, 1150, 2500],
  e: [500, 1850, 2550],
  i: [290, 2250, 3000],
  o: [520, 880, 2450],
  u: [320, 800, 2250],
};

// The sound of a place is made when it is first heard, which takes long enough to be seen. So a game makes all of them while nothing moves
// yet, one for each picture. start(name, layers) begins one, unheard, and says whether it could:
//   const warmPlaces = createWarming((name, layers) => _audio?.state === 'running' && (ambience(name, layers, 1e-6), true));
//   if (warmPlaces(PLACES)) ambience('river', PLACES.river);      true once all are there
export function createWarming(start) {
  const warm = new Set();
  return places => {
    const next = Object.keys(places).find(name => !warm.has(name));
    if (!next) return true;
    if (start(next, places[next])) warm.add(next);
    return false;
  };
}
