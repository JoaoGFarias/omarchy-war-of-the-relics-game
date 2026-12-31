import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as W from '../src/rules.js';
import { battle, lay, roads, seed } from '../testlib/helpers.js';

const at = W.at;
const BOTH = [
  { kind: 'ram', at: [0, 0] },
  { kind: 'ram', side: 1, at: [12, 8] },
];

test('ending a turn hands over, pays, and readies the next side', () => {
  const [a, b] = battle(
    [
      { ...BOTH[0], moved: true, done: true },
      { ...BOTH[1], moved: true, done: true },
    ],
    { boost: { side: 0, move: 1, hit: 1 } },
  );
  assert.deepEqual(W.endTurn(), [{ type: 'turn', side: 1, turn: 1 }]);
  assert.deepEqual([W.g.side, W.g.gold, W.g.boost, a.done, b.moved, b.done], [1, [8, 5], null, true, false, false]);
  W.endTurn();
  assert.deepEqual([W.g.side, W.g.turn, W.g.gold, a.moved, a.done], [0, 2, [10, 5], false, false]);
});

test('relic sites pay, and the level sets what the computer gets', () => {
  const paid = (level, own) => {
    battle(BOTH, { level, own });
    lay('shrine', [6, 4], [5, 1], [6, 7]);
    const was = [...W.g.gold];
    W.endTurn();
    W.endTurn();
    return [W.g.gold[0] - was[0], W.g.gold[1] - was[1]];
  };
  assert.deepEqual(
    [paid(0, {}), paid(1, {}), paid(2, {}), paid(1, { 1: 0, 2: 1, 3: 1 })],
    [
      [2, 1],
      [2, 2],
      [2, 2],
      [3, 4],
    ],
  );
});

test('holding every relic for four turns wins', () => {
  const sites = [
    [6, 4],
    [5, 1],
  ];
  const own = Object.fromEntries(sites.map(s => [at(...s), 1]));
  battle(BOTH, { own });
  lay('shrine', ...sites);
  for (let n = 1; n < 4; n++) {
    W.endTurn();
    assert.deepEqual([W.g.hold, W.g.over], [[0, n], null]);
    W.endTurn();
  }
  assert.deepEqual([W.endTurn().length, W.g.over], [1, { winner: 1, how: 'relics' }]);
  battle(BOTH, { own, hold: [0, 3] });
  lay('shrine', ...sites);
  W.g.own[at(...sites[0])] = 0;
  W.endTurn();
  assert.deepEqual([W.g.hold, W.g.over], [[0, 0], null]);
});

test('units on a relic site heal three at the start of their turn, up to full', () => {
  const [, a, b, c] = battle([
    BOTH[0],
    { kind: 'hero', side: 1, at: [6, 4], hp: 5 },
    { kind: 'hero', side: 1, at: [7, 4], hp: 15 },
    { kind: 'hero', side: 1, at: [3, 3], hp: 5 },
  ]);
  lay('shrine', [6, 4], [7, 4]);
  assert.deepEqual(W.endTurn().slice(1), [
    { type: 'heal', id: 1, hp: 8 },
    { type: 'heal', id: 2, hp: 16 },
  ]);
  assert.deepEqual([a.hp, b.hp, c.hp], [8, 16, 5]);
  assert.equal(W.endTurn().length, 1);
  a.hp = b.hp = 16;
  assert.equal(W.endTurn().length, 1);
});

test('the gate shoots the weakest enemy within two hexes', () => {
  const [, strong, weak, far, own] = battle([
    BOTH[1],
    { kind: 'hero', at: [11, 4], hp: 9 },
    { kind: 'archer', at: [10, 4], hp: 5 },
    { kind: 'archer', at: [9, 4], hp: 1 },
    { kind: 'archer', side: 1, at: [11, 3], hp: 1 },
  ]);
  assert.deepEqual(W.endTurn().at(-1), { type: 'arrow', side: 1, to: weak.at, foe: 2, dealt: 3, left: 2 });
  assert.deepEqual([strong.hp, weak.hp, far.hp, own.hp], [9, 2, 1, 1]);
  W.endTurn();
  assert.deepEqual(
    W.endTurn()
      .slice(1)
      .map(e => [e.type, e.dealt]),
    [
      ['arrow', 2],
      ['fall', undefined],
    ],
  );
  assert.equal(W.g.favour[1], 1);
});

test('between two just as weak, the gate shoots the one who joined first, and it can win the battle', () => {
  const list = battle([BOTH[1], { kind: 'archer', at: [11, 4], hp: 2 }, { kind: 'archer', at: [10, 4], hp: 2 }]);
  list.reverse();
  assert.equal(W.endTurn()[1].foe, 1);
  battle([BOTH[1], { kind: 'archer', at: [11, 4], hp: 2 }]);
  W.endTurn();
  assert.deepEqual(W.g.over, { winner: 1, how: 'army' });
});

test('Fafnir sleeps until turn six, then wakes in the north', () => {
  battle(BOTH, { turn: 5, side: 1 });
  assert.equal(W.endTurn()[0].type, 'turn');
  W.endTurn();
  assert.equal(W.g.woken, false);
  assert.deepEqual(W.endTurn()[0], { type: 'wake', id: 2 });
  assert.deepEqual(W.g.units.at(-1), { id: 2, side: 2, kind: 'fafnir', hp: 24, at: at(6, 0), moved: true, done: true });
  assert.equal(W.g.woken, true);
});

test('he wakes at the nearest free hex, or not at all', () => {
  const north = [6, 5, 7, 4, 8, 3];
  for (let n = 0; n <= 6; n++) {
    battle([...BOTH.map((u, i) => ({ ...u, at: [i, 8] })), ...north.slice(0, n).map(c => ({ kind: 'ram', at: [c, 0] }))], {
      turn: 6,
      side: 1,
    });
    const events = W.dragonTurn();
    assert.deepEqual(n < 6 ? W.HEX[W.g.units.at(-1).at].c : events, n < 6 ? north[n] : []);
  }
});

test('he attacks whoever he hurts most, comes closer when nobody is in reach, and stays dead', () => {
  const [wyrm, weak] = battle(
    [
      { kind: 'fafnir', side: 2, at: [6, 4] },
      { kind: 'archer', at: [8, 4] },
      { kind: 'hero', side: 1, at: [4, 4] },
    ],
    { woken: true },
  );
  W.dragonTurn();
  assert.ok(!W.g.units.includes(weak) && wyrm.done);
  const [far] = battle(
    [
      { kind: 'fafnir', side: 2, at: [0, 0] },
      { kind: 'archer', at: [12, 8] },
    ],
    { woken: true },
  );
  assert.deepEqual(
    W.dragonTurn().map(e => e.type),
    ['move'],
  );
  assert.deepEqual([W.gap(far.at, at(12, 8)), far.done], [12, true]);
  battle(BOTH, { woken: true, turn: 9 });
  assert.deepEqual(W.dragonTurn(), []);
});

test('between two he hurts just as much, he takes the one who hurts him least', () => {
  for (const kinds of [
    ['hero', 'spear'],
    ['spear', 'hero'],
  ]) {
    const [, ...both] = battle(
      [
        { kind: 'fafnir', side: 2, at: [6, 4] },
        { kind: kinds[0], at: [8, 4] },
        { kind: kinds[1], at: [4, 4] },
      ],
      { woken: true },
    );
    W.dragonTurn();
    assert.deepEqual(
      both.map(u => u.hp < W.KIND[u.kind].hp),
      kinds.map(kind => kind === 'spear'),
    );
  }
});

test('he makes for the nearest of them', () => {
  const [wyrm] = battle(
    [
      { kind: 'fafnir', side: 2, at: [6, 4] },
      { kind: 'ram', at: [0, 4] },
      { kind: 'ram', side: 1, at: [12, 8] },
    ],
    { woken: true },
  );
  W.dragonTurn();
  assert.equal(W.gap(wyrm.at, at(0, 4)), 2);
});

test('he stays put when hemmed in with nobody to reach', () => {
  const [wyrm] = battle(
    [
      { kind: 'fafnir', side: 2, at: [6, 4] },
      { kind: 'ram', at: [12, 8] },
    ],
    { woken: true },
  );
  W.g.land = W.g.land.map((l, i) => (i === wyrm.at ? l : 'gate'));
  assert.deepEqual([W.dragonTurn(), wyrm.done], [[], true]);
});

test('if Fafnir ends the battle, the turn goes no further', () => {
  battle(
    [
      { kind: 'fafnir', side: 2, at: [6, 4] },
      { kind: 'archer', at: [7, 4], hp: 1 },
      { kind: 'hero', side: 1, at: [12, 8] },
    ],
    { woken: true, side: 1 },
  );
  assert.ok(!W.endTurn().some(e => e.type === 'turn'));
  assert.deepEqual([W.g.over, W.g.side], [{ winner: 1, how: 'army' }, 1]);
});

test('gold buys a unit beside the gate, who waits for the next turn', () => {
  battle(BOTH);
  assert.deepEqual(
    ['warrior', 'archer', 'rider', 'unique'].map(p => W.canRecruit(1, p)),
    [false, false, false, false],
  );
  assert.deepEqual(
    ['warrior', 'rider', 'unique'].map(p => W.canRecruit(0, p)),
    [true, true, true],
  );
  assert.deepEqual(W.recruit(0, 'unique'), [{ type: 'join', id: 2 }]);
  const u = W.g.units.at(-1);
  assert.deepEqual([u.kind, u.side, u.hp, u.moved, u.done, W.gap(u.at, W.GATES[0]), W.g.gold], ['valkyrie', 0, 9, true, true, 1, [1, 3]]);
  W.g.gold[1] = 4;
  W.recruit(1, 'warrior');
  assert.deepEqual([W.g.units.at(-1).id, W.g.units.at(-1).kind, W.gap(W.g.units.at(-1).at, W.GATES[1]), W.g.gold[1]], [3, 'warrior', 1, 0]);
  W.g.units = [];
  assert.deepEqual(W.recruit(1, 'ram'), [{ type: 'join', id: 1 }]);
});

test('recruits stand up to two hexes off, never where nobody can walk', () => {
  battle([]);
  const around = W.HEX.filter(h => W.gap(h.i, W.GATES[0]) < 3 && h.i !== W.GATES[0]).map(h => h.i);
  lay('peak', [1, 4], [0, 3]);
  const seen = [];
  for (let i = W.musterSpot(0); i >= 0; i = W.musterSpot(0)) {
    seen.push(i);
    W.g.units.push({ id: seen.length, side: 0, kind: 'ram', hp: 1, at: i });
  }
  assert.deepEqual(
    [...seen].sort((a, b) => a - b),
    around.filter(i => W.g.land[i] === 'plain'),
  );
  assert.deepEqual(
    seen.map(i => W.gap(i, W.GATES[0])),
    seen.map(i => W.gap(i, W.GATES[0])).sort(),
  );
  W.g.gold = [99, 99];
  assert.equal(W.canRecruit(0, 'ram'), false);
});

test('an army stops at twelve', () => {
  const full = n => {
    battle([...Array.from({ length: n }, (_, c) => ({ kind: 'ram', at: [c, 8] })), { kind: 'ram', side: 1, at: [0, 0] }]);
    return W.canRecruit(0, 'ram');
  };
  assert.deepEqual([full(11), full(12)], [true, false]);
});

test('a power costs four favour', () => {
  battle(BOTH, { favour: [3, 4], who: [0, 0] });
  assert.equal(W.usePower(0), null);
  assert.deepEqual([W.usePower(1), W.g.favour, W.g.boost], [[{ type: 'power', side: 1 }], [3, 0], { side: 1, move: 1, hit: 1 }]);
});

test('the Holy Grail heals three, and a boast heals one and adds an attack', () => {
  const setup = who =>
    battle(
      [
        { kind: 'hero', at: [1, 1], hp: 5 },
        { kind: 'hero', at: [2, 2], hp: 15 },
        { kind: 'hero', at: [3, 3] },
        { kind: 'hero', side: 1, at: [4, 4], hp: 5 },
      ],
      { favour: [4, 0], who: [who, 0] },
    );
  let list = setup(1);
  assert.deepEqual(W.usePower(0), [
    { type: 'power', side: 0 },
    { type: 'heal', id: 0, hp: 8, quick: true },
    { type: 'heal', id: 1, hp: 16, quick: true },
  ]);
  assert.deepEqual([list.map(u => u.hp), W.g.boost], [[8, 16, 16, 5], null]);
  list = setup(3);
  W.usePower(0);
  assert.deepEqual([list.map(u => u.hp), W.g.boost], [[6, 16, 16, 5], { side: 0, move: 0, hit: 1 }]);
  list = setup(0);
  W.usePower(0);
  assert.deepEqual(
    list.map(u => u.hp),
    [5, 15, 16, 5],
  );
});

test("Zeus's bolt strikes the strongest enemy for eight", () => {
  const [, a, b] = battle(
    [
      { kind: 'hero', at: [1, 1] },
      { kind: 'warrior', side: 1, at: [4, 4] },
      { kind: 'warrior', side: 1, at: [5, 5] },
      { kind: 'ram', side: 1, at: [6, 6], hp: 2 },
    ],
    { favour: [4, 0], who: [2, 0] },
  );
  W.g.units.reverse();
  assert.deepEqual(W.usePower(0)[1], { type: 'bolt', to: a.at, foe: 1, dealt: 8, left: 3 });
  assert.deepEqual([a.hp, b.hp], [3, 11]);
  battle(
    [
      { kind: 'hero', at: [1, 1] },
      { kind: 'ram', side: 1, at: [6, 6], hp: 2 },
    ],
    { favour: [4, 0], who: [2, 0] },
  );
  assert.deepEqual(
    W.usePower(0)
      .slice(1)
      .map(e => [e.type, e.dealt]),
    [
      ['bolt', 2],
      ['fall', undefined],
    ],
  );
  assert.deepEqual([W.g.over, W.g.favour], [{ winner: 0, how: 'army' }, [1, 0]]);
});

test('the computer breaks a gate it can break', () => {
  battle(
    [
      { kind: 'ram', side: 1, at: [1, 4] },
      { kind: 'hero', at: [1, 5] },
    ],
    { side: 1, gates: [3, 18] },
  );
  const plan = W.nextOrder(roads());
  assert.equal(plan.foe.gate, 0);
  W.carryOut(plan);
  assert.deepEqual(W.g.over, { winner: 1, how: 'gate' });
});

test('the computer has nothing to order once everyone has moved', () => {
  battle([{ ...BOTH[1], moved: true }, { kind: 'ram', side: 1, at: [3, 3], done: true }, BOTH[0]], { side: 1 });
  assert.equal(W.nextOrder(roads()), null);
});

test('an order moves a unit, strikes, and leaves it done', () => {
  const [u, foe] = battle([
    { kind: 'warrior', at: [4, 4] },
    { kind: 'warrior', side: 1, at: [6, 4] },
  ]);
  assert.deepEqual(W.carryOut({ u, goal: u.at, foe: null }), []);
  assert.deepEqual([u.done, u.moved], [true, true]);
  u.done = u.moved = false;
  assert.deepEqual(
    W.carryOut({ u, goal: at(5, 4), foe }).map(e => e.type),
    ['move', 'strike', 'strike'],
  );
});

test('before moving, the computer uses its power; the Grail waits for enough wounds', () => {
  const setup = (who, hp, more) =>
    battle([{ kind: 'hero', side: 1, at: [6, 4], hp }, BOTH[0]], { side: 1, favour: [0, 4], who: [0, who], gold: [0, 0], ...more });
  setup(0, 16);
  assert.equal(W.spend()[0].type, 'power');
  assert.equal(W.spend(), null);
  setup(1, 7);
  assert.equal(W.spend(), null);
  setup(1, 6);
  assert.equal(W.spend()[0].type, 'power');
  setup(0, 16, { boost: { side: 1, move: 0, hit: 0 } });
  assert.equal(W.spend(), null);
  const [hero] = setup(0, 16);
  hero.moved = true;
  assert.equal(W.spend(), null);
});

test('after moving, it buys a ram, then its own unit, then whatever it has least of', () => {
  const buys = (...kinds) => {
    battle([BOTH[0], ...kinds.map((kind, c) => ({ kind, side: 1, at: [c, 8], moved: true }))], { side: 1, gold: [0, 20] });
    W.spend();
    return W.g.units.at(-1).kind;
  };
  assert.equal(buys('hero'), 'ram');
  assert.equal(buys('hero', 'ram'), 'knight');
  assert.equal(buys('ram', 'knight'), 'warrior');
  assert.equal(buys('ram', 'knight', 'warrior'), 'archer');
  assert.equal(buys('ram', 'knight', 'warrior', 'archer'), 'spear');
  assert.equal(buys('ram', 'knight', 'warrior', 'archer', 'spear'), 'rider');
  battle([BOTH[0], { ...BOTH[1], moved: true }], { side: 1, gold: [0, 6] });
  assert.equal(W.spend(), null);
});

test('a saved battle comes back, unless it is damaged or over', () => {
  seed(5);
  const save = JSON.parse(JSON.stringify(W.newBattle([1, 2], 1)));
  assert.equal(W.restore(save), save);
  for (const more of [
    { who: 'x' },
    { own: null },
    { gold: 0 },
    { units: {} },
    { land: [] },
    { land: undefined },
    { gates: [1] },
    { gates: undefined },
    { over: { winner: 0 } },
    { units: [{ kind: 'ghost', at: 1 }, save.units[0]] },
    { units: [save.units[0], { kind: 'ram', at: 999 }] },
  ])
    assert.equal(W.restore({ ...save, ...more }), null, JSON.stringify(more));
  assert.deepEqual([W.restore(null), W.restore(undefined)], [null, null]);
});
