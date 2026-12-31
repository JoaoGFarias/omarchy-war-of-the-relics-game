// The computers: the gentle one, the even one, and the fierce and legendary ones that try whole turns ahead.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as W from '../src/rules.js';
import { battle, roads, seed } from '../testlib/helpers.js';

const { at } = W;
// Plays out side 1's turn the way the fierce computer does, and says what it thought.
function fierceTurn(way, tries) {
  const seen = [];
  let best = null;
  for (let k = 0; k < tries; k++) {
    const next = W.foresee(way, k, best?.mind);
    seen.push(next);
    if (!best || next.worth > best.worth) best = next;
  }
  for (const order of best.orders) W.obey(order);
  if (W.g.side) W.endTurn();
  return seen;
}

test('the minds it tries differ in what they mind', () => {
  const minds = Array.from({ length: 16 }, (_, k) => W.mindFor(k));
  assert.equal(minds[0], W.PLAIN);
  assert.deepEqual(
    [minds[1], minds[3], minds[4], minds[7], minds[15]].map(({ fear, back, prey, ...rest }) => {
      assert.deepEqual(rest, { push: 1, pack: 1, relic: 1, whim: 0, wild: 0 });
      return { fear, back, prey };
    }),
    [
      { fear: 1, back: 0.4, prey: 'archer' },
      { fear: 2.4, back: 0.4, prey: 'ram' },
      { fear: 0.5, back: 0.7, prey: null },
      { fear: 2.4, back: 0.7, prey: 'rider' },
      { fear: 2.4, back: 1.3, prey: 'hero' },
    ],
  );
  assert.equal(new Set(minds.map(m => JSON.stringify(m))).size, 16);
});

test('how a battle stands counts units, gates, relics, gold and favour', () => {
  battle(
    [
      { kind: 'warrior', at: [1, 1] },
      { kind: 'warrior', side: 1, at: [5, 5] },
      { kind: 'fafnir', side: 2, at: [6, 1] },
    ],
    { gold: [4, 4] },
  );
  const worth = (more = {}) => {
    const was = structuredClone(W.g);
    Object.assign(W.g, more);
    const v = [W.standing(0), W.standing(1)].map(x => Math.round(x * 100) / 100 + 0);
    W.use(was);
    return v;
  };
  assert.deepEqual(worth(), [0, 0]);
  assert.deepEqual(
    [
      worth({ gates: [18, 8] }),
      worth({ own: { 3: 0, 4: 0, 5: 1 } }),
      worth({ hold: [2, 0] }),
      worth({ gold: [14, 4] }),
      worth({ favour: [0, 5] }),
    ],
    [
      [9, -9],
      [1.5, -1.5],
      [6, -6],
      [3.5, -3.5],
      [-4, 4],
    ],
  );
  W.g.units[1].hp = 1;
  assert.deepEqual(worth(), [2, -2]);
  assert.deepEqual(
    [worth({ over: { winner: 0 } }), worth({ over: { winner: 1 } })],
    [
      [10000, -10000],
      [-10000, 10000],
    ],
  );
});

test('trying a turn changes nothing, and its orders do what was foreseen', () => {
  seed(5);
  W.use(W.newBattle([2, 3], 2));
  const way = roads();
  W.endTurn();
  const battle = W.g;
  const before = structuredClone(battle);
  for (const k of [0, 5]) {
    const { orders } = W.foresee(way, k);
    assert.equal(W.g, battle);
    assert.deepEqual(battle, before);
    assert.equal(orders.filter(o => o.id !== undefined).length, 9);
  }
});

test('it breaks a gate it can break, and takes the gate as its foe', () => {
  battle(
    [
      { kind: 'warrior', at: [12, 8] },
      { kind: 'ram', side: 1, at: [2, 4] },
    ],
    { side: 1, level: 2, gates: [5, 18] },
  );
  const [first] = [W.foresee(roads(), 0)];
  assert.deepEqual([first.worth, first.orders.at(-1)], [10000, { id: 1, goal: at(1, 4), foe: 'gate' }]);
  W.obey(first.orders.at(-1));
  assert.deepEqual([W.g.over, W.g.gates], [{ winner: 1, how: 'gate' }, [0, 18]]);
});

test('a blow on a gate counts one and a half times what it does, and breaking it a hundred more', () => {
  const [ram] = battle([{ kind: 'ram', at: [11, 4] }]);
  const way = roads();
  const hit = (goal, gate) => {
    W.g.gates[1] = gate;
    return W.forecast(ram, { gate: 1, at: W.GATES[1] }, goal).dealt;
  };
  const weigh = gate => {
    W.g.gates[1] = gate;
    const { score, goal, foe } = W.think(ram, way, W.PLAIN);
    assert.equal(foe.gate, 1);
    return { score, dealt: hit(goal, gate) };
  };
  const whole = weigh(18);
  const broken = weigh(1);
  assert.equal(broken.dealt, 1);
  assert.ok(Math.abs(broken.score - whole.score - (100 - (whole.dealt - 1) * 1.5)) < 1e-9 && whole.dealt > 2);
});

test('the gentle computer starts with its poorest blow, and is not afraid', () => {
  const units = [
    { kind: 'warrior', at: [2, 1], hp: 1 },
    { kind: 'hero', at: [9, 7] },
    { kind: 'warrior', side: 1, at: [4, 1] },
    { kind: 'warrior', side: 1, at: [10, 7] },
  ];
  const first = level => {
    battle(units, { side: 1, level });
    return W.nextOrder(roads());
  };
  const [gentle, even] = [first(0), first(1)];
  assert.deepEqual(
    [
      [gentle.u.id, gentle.foe.id],
      [even.u.id, even.foe.id],
    ],
    [
      [2, 0],
      [3, 1],
    ],
  );
  battle(units, { side: 1, level: 0 });
  assert.equal(gentle.score, W.think(W.g.units[2], roads(), W.CARELESS).score);
  battle(units, { side: 0, level: 0 });
  const mine = W.nextOrder(roads());
  battle(units, { side: 0, level: 1 });
  assert.equal(W.nextOrder(roads()).score, mine.score, 'the level is about side 1 alone');
  assert.deepEqual(W.CARELESS, { fear: 0, back: 0, prey: null, push: 1, pack: 1, relic: 1, whim: 0, wild: 0 });
});

test('after sixteen tries the legendary computer changes the best mind so far, with the same luck each time', () => {
  assert.deepEqual(W.TRIES, { 2: 16, 3: 160 });
  const some = Array.from({ length: 400 }, (_, k) => W.stray({ ...W.PLAIN, fear: 2, prey: 'ram', whim: 7 }, k + 1));
  const share = f => some.filter(f).length / 400;
  const round = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, typeof v === 'number' ? +v.toFixed(4) : v]));
  assert.deepEqual(W.stray(W.PLAIN, 1016), W.stray(W.PLAIN, 1016));
  for (const [key, was] of [
    ['fear', 2],
    ['back', 0.7],
    ['push', 1],
    ['pack', 1],
    ['relic', 1],
  ])
    for (const m of some) assert.ok(m[key] > was * 0.548 && m[key] < was * 1.823);
  assert.ok(
    share(m => m.prey === 'ram') > 0.7 &&
      share(m => m.prey === null) > 0.02 &&
      share(m => m.whim === 7) > 0.33 &&
      share(m => m.whim === 7) < 0.47 &&
      share(m => m.wild > 3) > 0.4,
  );
  assert.ok(Array.from({ length: 50 }, (_, k) => W.stray(W.PLAIN, k + 1).whim).every(whim => whim > 0 && Number.isInteger(whim)));
  assert.deepEqual(
    [1, 2016].map(n => round(W.stray({ ...W.PLAIN, whim: 7 }, n))),
    [
      { fear: 0.6078, back: 0.7905, prey: null, push: 1.7534, pack: 0.6891, relic: 1.0181, whim: 262906166, wild: 4.4611 },
      { fear: 0.9144, back: 0.5687, prey: null, push: 0.8855, pack: 0.9026, relic: 0.6904, whim: 18829548, wild: 5.5266 },
    ],
  );
  const likes = [
    [1, 2, 3, null],
    [1, 2, 3, { id: 4 }],
    [1, 2, 3, { gate: 0 }],
    [2, 2, 3, null],
    [1, 3, 3, null],
    [1, 2, 4, null],
  ].map(a => +W.liking(...a).toFixed(6));
  assert.deepEqual(likes, [-0.095842, -0.303599, -0.363813, 0.135889, -0.098177, -0.408823]);
  assert.ok(Array.from({ length: 999 }, (_, k) => W.liking(k, 1, 2, null)).every(v => v >= -0.5 && v < 0.5));
});

test('a whim is worth as much as the mind is wild', () => {
  const [u] = battle([
    { kind: 'warrior', at: [3, 4] },
    { kind: 'warrior', side: 1, at: [10, 4] },
  ]);
  const way = roads();
  const score = mind => W.think(u, way, { ...W.PLAIN, ...mind });
  const calm = score({ whim: 5 });
  const wild = score({ whim: 5, wild: 500 });
  assert.equal(calm.score, score({}).score);
  const all = W.stops(u).map(i => W.liking(5, u.id, i, null));
  assert.equal(W.liking(5, u.id, wild.goal, null), Math.max(...all));
});

// Recorded: every turn the fierce and legendary computers weighed in the first turns of three battles.
const file = new URL('./fierce.json', import.meta.url);
function recorded() {
  return [
    [3, [1, 0], 2, 16],
    [8, [3, 2], 2, 16],
    [5, [2, 1], 3, 60],
  ].map(([n, who, level, tries]) => {
    seed(n);
    W.use(W.newBattle(who, level, 1));
    const way = roads();
    const out = [];
    for (let turn = 0; turn < 2 && !W.g.over; turn++) {
      while (!W.g.side && !W.g.over) {
        if (W.spend()) continue;
        const o = W.nextOrder(way);
        if (o) W.carryOut(o);
        else W.endTurn();
      }
      if (W.g.over) break;
      const seen = fierceTurn(way, tries);
      const best = seen.reduce((a, b) => (b.worth > a.worth ? b : a));
      out.push(
        `${seen.map(o => o.worth.toFixed(2)).join(' ')} | ${best.orders.map(o => (o === 'spend' ? o : `${o.id}>${o.goal}${o.foe === null ? '' : `!${o.foe}`}`)).join(' ')}`,
      );
    }
    return out;
  });
}

if (process.env.RECORD) fs.writeFileSync(file, JSON.stringify(recorded(), null, 1) + '\n');
test('they weigh the recorded turns as they did', () => assert.deepEqual(recorded(), JSON.parse(fs.readFileSync(file, 'utf8'))));
