// What is read out: names of hexes, and the few things of the enemy's turn that matter for the next.
import { test, assert } from '../testlib/soft.js';
import * as W from '../src/rules.js';
import * as L from '../src/look.js';

const unit = (id, side, kind, c, r, more = {}) => ({
  id,
  side,
  kind,
  hp: W.KIND[kind].hp,
  at: W.at(c, r),
  moved: false,
  done: false,
  ...more,
});

const field = (...units) => {
  W.use({
    turn: 3,
    side: 0,
    who: [0, 1],
    level: 1,
    land: W.HEX.map(h => (W.GATES.includes(h.i) ? 'gate' : 'plain')),
    units,
    gates: [18, 18],
    own: {},
    gold: [0, 0],
    favour: [0, 0],
    hold: [0, 0],
    boost: null,
    woken: false,
    over: null,
  });
  return units;
};

const ids = list => list.map(u => u.id);
test('hexes are named by a letter and a number, from the top left', () => {
  assert.deepEqual(
    [
      [0, 0],
      [4, 5],
      [12, 8],
    ].map(([c, r]) => L.placeOf(c, r)),
    ['A1', 'E6', 'M9'],
  );
  assert.deepEqual([W.GATES[0], W.GATES[1], W.at(11, 7)].map(L.placeAt), ['A5', 'M5', 'L8']);
  assert.equal(new Set(W.HEX.map(h => L.placeAt(h.i))).size, W.HEX.length);
});

test('a list goes round, from its start when nothing in it was chosen', () => {
  assert.deepEqual(
    [null, 7, 9, 4].map(i => L.nextOf([7, 9, 4], i)),
    [7, 9, 4, 7],
  );
});

test('enemies come nearest first, Fafnir among them', () => {
  field(unit(1, 0, 'hero', 1, 4), unit(2, 1, 'archer', 9, 4), unit(3, 1, 'ram', 3, 4), unit(4, 2, 'fafnir', 5, 4));
  assert.deepEqual(ids(L.nearestFirst(W.GATES[0])), [3, 4, 2]);
  assert.deepEqual(ids(L.nearestFirst(W.at(10, 4))), [2, 4, 3]);
  assert.deepEqual(ids(W.g.units), [1, 2, 3, 4], 'the units themselves stay in their order');
});

test('whom the units can strike, the weakest first', () => {
  const [hero, archer] = field(
    unit(1, 0, 'hero', 1, 4),
    unit(2, 0, 'archer', 6, 0),
    unit(3, 1, 'hero', 6, 4),
    unit(4, 1, 'ram', 8, 0, { hp: 5 }),
    unit(5, 1, 'warrior', 11, 7),
    unit(6, 0, 'ram', 0, 8),
  );
  assert.deepEqual(ids(L.inReach()), [4, 3]);
  assert.deepEqual(ids(L.inReach([hero])), [3]);
  assert.deepEqual(ids(L.inReach([archer])).includes(4), true);
  hero.done = archer.done = true;
  assert.deepEqual(L.inReach(), []);
});

test('who is close to the gate', () => {
  field(unit(1, 0, 'hero', 1, 4), unit(2, 1, 'archer', 4, 4), unit(3, 1, 'ram', 3, 4), unit(4, 1, 'ram', 1, 5));
  assert.deepEqual(ids(L.atGate()), [4, 3]);
});

test('the enemy turn in short', () => {
  const [hero, , ram] = field(unit(1, 0, 'hero', 1, 4), unit(2, 1, 'archer', 4, 4), unit(3, 0, 'ram', 3, 4));
  const mine = { side: 0, kind: 'spear' };
  const theirs = { side: 1, kind: 'rider' };
  const was = new Map([
    [8, mine],
    [9, theirs],
    [1, hero],
  ]);
  assert.deepEqual(L.newsOf([], was), { lost: [], fallen: [], hurt: [], healed: [], gate: false, taken: [] });
  const news = L.newsOf(
    [
      { type: 'move', id: 2 },
      { type: 'strike', id: 2, foe: 1, dealt: 3 },
      { type: 'heal', id: 1 },
      { type: 'heal', id: 3 },
      { type: 'heal', id: 2 },
      { type: 'strike', id: 1, foe: 2, dealt: 1 },
      { type: 'fall', id: 8 },
      { type: 'fall', id: 9 },
      { type: 'fall', id: 77 },
      { type: 'claim', at: 40, side: 1 },
      { type: 'strike', id: 2, gate: 1, dealt: 2 },
    ],
    was,
  );
  assert.deepEqual(news, { lost: [mine], fallen: [theirs], hurt: [hero], healed: [ram], gate: false, taken: [40] });
  assert.equal(L.newsOf([{ type: 'strike', id: 2, gate: 0, dealt: 2 }], was).gate, true);
});

test('who holds every relic, and for how many turns more', () => {
  field(unit(1, 0, 'hero', 1, 4));
  const [a, b, c] = [W.at(6, 1), W.at(6, 4), W.at(6, 7)];
  for (const i of [a, b, c]) W.g.land[i] = 'shrine';
  W.g.hold = [1, 3];
  assert.equal(L.holding(), null, 'nobody has any');
  W.g.own = { [a]: 0, [b]: 0 };
  assert.equal(L.holding(), null, 'one is still free');
  W.g.own = { [a]: 0, [b]: 0, [c]: 1 };
  assert.equal(L.holding(), null, 'one is the enemy’s');
  W.g.own = { [a]: 0, [b]: 0, [c]: 0 };
  assert.deepEqual(L.holding(), { side: 0, left: 3 });
  W.g.own = { [a]: 1, [b]: 1, [c]: 1 };
  assert.deepEqual(L.holding(), { side: 1, left: 1 });
  W.g.hold = [0, 0];
  assert.deepEqual(L.holding(), { side: 1, left: 4 }, 'as soon as the last one is taken');
});
