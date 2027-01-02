// ---- Instruments: tones that glide, air, and voices --------------------------------------------------
// Made while they play, like sound() and noise() in the frame, but they have a side (pan: -1 left to 1 right), a wait in seconds and
// a shape. Every one goes through speakers(kind), so the volumes count. They take their chance from Math.random, never from the game's.
const canPlay = () => !_muted && _audio?.state === 'running';

// A way out for one sound: from silence to volume in `attack`, held until `hold` of its time, and to silence at the end.
function wayOut({ seconds, volume, pan = 0, wait = 0, attack = 0.008, hold = 0, kind = 'effects' }) {
  const t = _audio.currentTime + wait;
  const gain = _audio.createGain();
  const side = _audio.createStereoPanner();
  const held = Math.max(attack, hold * seconds);
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(volume, t + attack);
  if (held > attack) gain.gain.setValueAtTime(volume, t + held);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + seconds);
  side.pan.value = pan;
  gain.connect(side).connect(speakers(kind));
  return { t, gain };
}

// A value that goes through a list evenly: [200, 300, 100].
function through(param, values, t, seconds) {
  const list = [values].flat();
  param.setValueAtTime(list[0], t);
  list.slice(1).forEach((v, n) => param.exponentialRampToValueAtTime(v, t + (seconds * (n + 1)) / (list.length - 1)));
}

// A tone. pitch: Hz, or a list it glides through. dull: a lowpass in Hz, or a list. shake: [how often, by what share of the pitch].
function tone(pitch, seconds, { type = 'triangle', dull = null, shake = null, ...how } = {}) {
  if (!canPlay()) return;
  const { t, gain } = wayOut({ volume: 0.1, ...how, seconds });
  const osc = _audio.createOscillator();
  osc.type = type;
  through(osc.frequency, pitch, t, seconds);
  if (shake) tremble(osc.detune, shake, t, seconds);
  if (dull) {
    const filter = _audio.createBiquadFilter();
    through(filter.frequency, dull, t, seconds);
    osc.connect(filter).connect(gain);
  } else osc.connect(gain);
  osc.start(t);
  osc.stop(t + seconds);
}

function tremble(detune, [often, share], t, seconds) {
  const wave = _audio.createOscillator();
  const depth = _audio.createGain();
  wave.frequency.value = often;
  depth.gain.value = share * 1200;
  wave.connect(depth).connect(detune);
  wave.start(t);
  wave.stop(t + seconds);
}

let _air = null; // two seconds of noise, made once
function airSource(t, seconds) {
  if (!_air) {
    _air = _audio.createBuffer(1, _audio.sampleRate * 2, _audio.sampleRate);
    const data = _air.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  const source = _audio.createBufferSource();
  source.buffer = _air;
  source.loop = true;
  source.start(t, Math.random() * 2);
  source.stop(t + seconds);
  return source;
}

// Air around a pitch: wind, water, cloth, tyres. pitch: Hz, or a list it goes through. narrow: 0.5 is wide, 10 nearly a tone.
function air(pitch, seconds, { narrow = 0.8, ...how } = {}) {
  if (!canPlay()) return;
  const { t, gain } = wayOut({ volume: 0.1, ...how, seconds });
  const filter = _audio.createBiquadFilter();
  filter.type = 'bandpass';
  filter.Q.value = narrow;
  through(filter.frequency, pitch, t, seconds);
  airSource(t, seconds).connect(filter).connect(gain);
}

// A voice without words: a buzz, as from a throat, through the three rooms of a mouth. vowels: which it goes through, 'ao' or 'i'.
// size: above 1 is a smaller head. rough: how hoarse, 0 to 1. breath: how much air.
const MOUTH = { a: [750, 1150, 2500], e: [500, 1850, 2550], i: [290, 2250, 3000], o: [520, 880, 2450], u: [320, 800, 2250] };
function voice(vowels, pitch, seconds, { size = 1, rough = 0, breath = 0.12, shake = [5.5, 0.015], ...how } = {}) {
  if (!canPlay()) return;
  const { t, gain } = wayOut({ volume: 0.1, attack: 0.03, hold: 0.55, kind: 'voices', ...how, seconds });
  const throat = _audio.createOscillator();
  const wind = _audio.createGain();
  throat.type = 'sawtooth';
  through(throat.frequency, pitch, t, seconds);
  tremble(throat.detune, shake, t, seconds);
  if (rough) tremble(throat.detune, [37, rough * 0.12], t, seconds);
  wind.gain.value = breath;
  airSource(t, seconds).connect(wind);
  const mouths = [...vowels].map(v => MOUTH[v]);
  [1.6, 1, 0.5].forEach((loud, n) => {
    const room = _audio.createBiquadFilter();
    const share = _audio.createGain();
    room.type = 'bandpass';
    room.Q.value = 6 + n * 3;
    through(
      room.frequency,
      mouths.map(m => m[n] * size),
      t,
      seconds,
    );
    share.gain.value = loud;
    throat.connect(room);
    wind.connect(room);
    room.connect(share).connect(gain);
  });
  throat.start(t);
  throat.stop(t + seconds);
}

// Places are made when they are first heard, which takes long enough to be seen. So each is made while nothing moves yet, one for each
// picture: as soon as there is sound, in the title or in the first moments of a round. True once all are there.
const _warm = new Set();
function warmPlaces(places) {
  const next = Object.keys(places).find(name => !_warm.has(name));
  if (!next) return true;
  if (!canPlay() || document.hidden) return false;
  ambience(next, places[next], 1e-6);
  _warm.add(next);
  return false;
}
