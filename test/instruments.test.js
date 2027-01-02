import { test, assert } from '../testlib/soft.js';
import { createInstruments, createWarming } from '../src/shared/instruments.js';

// Numbers between 0 and 1 in a fixed order.
const dice = (seed = 1) => {
  let n = seed;
  return () => (n = (n * 16807) % 2147483647) / 2147483647;
};

// An audio context that only writes down what is asked of it. Its clock stands at 10 seconds.
function pretend() {
  const nodes = [];
  const param = () => ({
    value: null,
    turns: [],
    setValueAtTime(value, at) {
      this.turns.push(['is', value, at]);
    },
    exponentialRampToValueAtTime(value, at) {
      this.turns.push(['to', value, at]);
    },
  });
  const node = (sort, params = []) => {
    const one = { sort, to: [], ran: [], connect: next => (one.to.push(next), next) };
    one.start = (...given) => one.ran.push(['start', ...given]);
    one.stop = (...given) => one.ran.push(['stop', ...given]);
    for (const name of params) one[name] = param();
    nodes.push(one);
    return one;
  };
  const made = [];
  return {
    nodes,
    made,
    sampleRate: 8,
    currentTime: 10,
    createGain: () => node('gain', ['gain']),
    createStereoPanner: () => node('side', ['pan']),
    createOscillator: () => node('osc', ['frequency', 'detune']),
    createBiquadFilter: () => node('filter', ['frequency', 'Q']),
    createBufferSource: () => node('source'),
    createBuffer: (channels, length, rate) => {
      const data = Array.from({ length: channels }, () => new Float32Array(length));
      const buffer = { channels, length, rate, getChannelData: n => data[n] };
      made.push(buffer);
      return buffer;
    },
  };
}

function band() {
  const context = pretend();
  const out = { sort: 'out' };
  const asked = [];
  const way = kind => (asked.push(kind), { context, out });
  const all = sort => context.nodes.filter(n => n.sort === sort);
  return { context, out, asked, all, ...createInstruments(way, dice()) };
}

const shape = (volume, attack, held, end, from = 10) => [
  ['is', 0.0001, from],
  ['to', volume, from + attack],
  ['is', volume, from + held],
  ['to', 0.0001, from + end],
];

test('nothing is made when nothing can be heard', () => {
  const asked = [];
  const { tone, air, voice } = createInstruments(kind => (asked.push(kind), null));
  tone(200, 1);
  air(200, 1);
  voice('a', 200, 1);
  assert.deepEqual(asked, ['effects', 'effects', 'voices']);
});

test('a plain tone: one wave, its shape, its side, and the way out', () => {
  const { tone, context, out, asked, all } = band();
  tone(200, 0.5);
  assert.deepEqual(
    context.nodes.map(n => n.sort),
    ['gain', 'side', 'osc'],
  );
  const [gain, side, osc] = context.nodes;
  assert.ok(osc.to[0] === gain && gain.to[0] === side && side.to[0] === out);
  assert.equal(osc.type, 'triangle');
  assert.deepEqual(osc.frequency.turns, [['is', 200, 10]]);
  assert.deepEqual(osc.detune.turns, []);
  assert.deepEqual(gain.gain.turns, shape(0.1, 0.008, 0.008, 0.5));
  assert.equal(side.pan.value, 0);
  assert.deepEqual(osc.ran, [['start', 10], ['stop', 10.5]]); // prettier-ignore
  assert.deepEqual([asked, all('filter'), context.made], [['effects'], [], []]);
});

test('a tone with everything: it glides, is dulled, shakes, waits and is held', () => {
  const { tone, context, asked } = band();
  tone([200, 300, 100], 2, {
    type: 'square',
    dull: [900, 400],
    shake: [6, 0.5],
    volume: 0.25,
    pan: -0.5,
    wait: 1,
    attack: 0.25,
    hold: 0.5,
    kind: 'music',
  });
  const [gain, side, osc, wave, depth, filter] = context.nodes;
  assert.equal(context.nodes.length, 6);
  assert.deepEqual(asked, ['music']);
  assert.equal(osc.type, 'square');
  assert.deepEqual(osc.frequency.turns, [['is', 200, 11], ['to', 300, 12], ['to', 100, 13]]); // prettier-ignore
  assert.deepEqual(filter.frequency.turns, [['is', 900, 11], ['to', 400, 13]]); // prettier-ignore
  assert.ok(osc.to.length === 1 && osc.to[0] === filter && filter.to[0] === gain);
  assert.deepEqual(gain.gain.turns, shape(0.25, 0.25, 1, 2, 11));
  assert.equal(side.pan.value, -0.5);
  assert.deepEqual([wave.frequency.value, depth.gain.value], [6, 600]);
  assert.ok(wave.to[0] === depth && depth.to[0] === osc.detune);
  assert.deepEqual([wave.ran, osc.ran], [[['start', 11], ['stop', 13]], [['start', 11], ['stop', 13]]]); // prettier-ignore
});

test('air: noise through a narrow door, the same two seconds begun elsewhere each time', () => {
  const { air, context, asked, all } = band();
  air([500, 250], 1, { volume: 0.5 });
  air(700, 1, { narrow: 3 });
  const [first, second] = all('source');
  const [door, other] = all('filter');
  const [gain] = all('gain');
  const roll = dice();
  const wanted = Float32Array.from({ length: 16 }, () => roll() * 2 - 1);
  const [buffer] = context.made;
  assert.deepEqual([context.made.length, buffer.channels, buffer.length, buffer.rate], [1, 1, 16, 8]);
  assert.deepEqual(buffer.getChannelData(0), wanted);
  assert.ok(first.buffer === buffer && second.buffer === buffer && first.loop && second.loop);
  assert.deepEqual(first.ran, [['start', 10, roll() * 2], ['stop', 11]]); // prettier-ignore
  assert.deepEqual(second.ran, [['start', 10, roll() * 2], ['stop', 11]]); // prettier-ignore
  assert.ok(first.to[0] === door && door.to[0] === gain);
  assert.deepEqual([door.type, door.Q.value, other.Q.value], ['bandpass', 0.8, 3]);
  assert.deepEqual(door.frequency.turns, [['is', 500, 10], ['to', 250, 11]]); // prettier-ignore
  assert.deepEqual(gain.gain.turns, shape(0.5, 0.008, 0.008, 1));
  assert.deepEqual(asked, ['effects', 'effects']);
});

test('a voice: a throat and some air through the three rooms of a mouth', () => {
  const { voice, context, asked, all } = band();
  voice('ao', [100, 150], 1);
  const [gain, side, throat, breathing, wave, depth, source] = context.nodes;
  assert.deepEqual(asked, ['voices']);
  assert.ok(gain.to[0] === side);
  assert.deepEqual(gain.gain.turns, shape(0.1, 0.03, 0.55, 1));
  assert.equal(throat.type, 'sawtooth');
  assert.deepEqual(throat.frequency.turns, [['is', 100, 10], ['to', 150, 11]]); // prettier-ignore
  assert.deepEqual([all('osc').length, wave.frequency.value, depth.gain.value], [2, 5.5, 18]);
  assert.ok(depth.to[0] === throat.detune);
  assert.equal(breathing.gain.value, 0.12);
  assert.ok(source.to[0] === breathing);
  assert.deepEqual(source.ran[1], ['stop', 11]);
  assert.deepEqual(throat.ran, [['start', 10], ['stop', 11]]); // prettier-ignore
  const rooms = all('filter');
  assert.ok(rooms.every((room, n) => room.type === 'bandpass' && throat.to[n] === room && breathing.to[n] === room));
  assert.deepEqual(
    rooms.map(room => [room.Q.value, room.to[0].gain.value, room.to[0].to[0] === gain]),
    [
      [6, 1.6, true],
      [9, 1, true],
      [12, 0.5, true],
    ],
  );
  assert.deepEqual(
    rooms.map(room => room.frequency.turns),
    [
      [['is', 750, 10], ['to', 520, 11]], // prettier-ignore
      [['is', 1150, 10], ['to', 880, 11]], // prettier-ignore
      [['is', 2500, 10], ['to', 2450, 11]], // prettier-ignore
    ],
  );
});

test('a voice of somebody else: a smaller head, hoarse, breathless, and its own trembling', () => {
  const { voice, asked, all } = band();
  voice('eiu', 300, 2, { size: 2, rough: 0.5, breath: 0.4, shake: [7, 0.25], volume: 0.2, attack: 0.5, hold: 0.75, kind: 'effects' });
  const [gain, breathing] = all('gain');
  const [throat, slow, hoarse] = all('osc');
  assert.deepEqual(asked, ['effects']);
  assert.deepEqual(gain.gain.turns, shape(0.2, 0.5, 1.5, 2));
  assert.equal(breathing.gain.value, 0.4);
  assert.deepEqual([slow.frequency.value, slow.to[0].gain.value], [7, 300]);
  assert.deepEqual([hoarse.frequency.value, hoarse.to[0].gain.value, all('osc').length], [37, 72, 3]);
  assert.ok(slow.to[0].to[0] === throat.detune && hoarse.to[0].to[0] === throat.detune);
  assert.deepEqual([slow.ran, hoarse.ran], [[['start', 10], ['stop', 12]], [['start', 10], ['stop', 12]]]); // prettier-ignore
  assert.deepEqual(
    all('filter').map(room => room.frequency.turns.map(([, hz]) => hz)),
    [
      [1000, 580, 640],
      [3700, 4500, 1600],
      [5100, 6000, 4500],
    ],
  );
});

test('without dice of its own, chance is the usual one', () => {
  const context = pretend();
  const { air } = createInstruments(() => ({ context, out: {} }));
  air(500, 1);
  const data = [...context.made[0].getChannelData(0)];
  assert.ok(new Set(data).size > 8 && data.every(v => v >= -1 && v <= 1));
});

test('places are made one at a time, each once, and only when they can be', () => {
  const begun = [];
  let can = false;
  const warm = createWarming((name, layers) => can && (begun.push([name, layers]), true));
  const places = { river: ['a'], hill: ['b'] };
  assert.equal(warm(places), false);
  can = true;
  assert.equal(warm(places), false);
  assert.deepEqual(begun, [['river', ['a']]]);
  assert.equal(warm(places), false);
  assert.equal(warm(places), true);
  assert.equal(warm(places), true);
  assert.deepEqual(begun, [['river', ['a']], ['hill', ['b']]]); // prettier-ignore
});
