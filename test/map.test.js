import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as W from '../src/rules.js';
import { battle, lay, seed, spots } from '../testlib/helpers.js';

const at = W.at;
const SHUT = [49, 66, 73]; // seeds whose first map has a hex shut in

test('the map has nine rows, thirteen and twelve wide by turns', () => {
  assert.equal(W.HEX.length, 5 * 13 + 4 * 12);
  assert.deepEqual([at(0, 0), at(12, 0), at(0, 1), at(11, 1), at(12, 8)], [0, 12, 13, 24, 112]);
  assert.deepEqual([at(12, 1), at(0, 9), at(-1, 0)], [-1, -1, -1]);
  assert.deepEqual(
    W.HEX.map(h => h.i),
    [...W.HEX.keys()],
  );
});

test('hexes sit where they are drawn, the middle one at the centre', () => {
  const near = (i, x, z) => assert.ok(Math.hypot(W.HEX[i].x - x, W.HEX[i].z - z) < 1e-9, `${i}`);
  near(at(6, 4), 0, 0);
  near(at(0, 0), -6 * Math.sqrt(3), -6);
  near(at(0, 1), -5.5 * Math.sqrt(3), -4.5);
});

test('neighbours are one apart, and distances count hexes', () => {
  assert.deepEqual(spots(W.NEAR[at(6, 4)]), ['5,3', '5,4', '5,5', '6,3', '6,5', '7,4']);
  assert.deepEqual(spots(W.NEAR[at(6, 3)]), ['5,3', '6,2', '6,4', '7,2', '7,3', '7,4']);
  assert.deepEqual(spots(W.NEAR[0]), ['0,1', '1,0']);
  assert.deepEqual([W.gap(0, at(12, 0)), W.gap(at(0, 0), at(0, 8)), W.gap(at(0, 4), at(12, 4)), W.gap(at(2, 1), at(7, 6))], [12, 8, 12, 7]);
});

test('the map looks the same from either end', () => {
  assert.deepEqual([W.opposite(0), W.opposite(at(0, 4)), W.opposite(at(6, 4))], [112, at(12, 4), at(6, 4)]);
  for (let n = 1; n < 40; n++) {
    seed(n * 7919);
    const land = W.newMap();
    const count = kind => land.filter(l => l === kind).length;
    land.forEach((kind, i) => assert.equal(kind, land[W.opposite(i)]));
    assert.deepEqual([land[W.GATES[0]], land[W.GATES[1]], land[at(6, 4)]], ['gate', 'gate', 'shrine']);
    assert.deepEqual([count('gate'), count('shrine'), count('peak'), count('forest'), count('hill')], [2, 3, 6, 20, 12]);
    for (const h of W.HEX) if (W.gap(h.i, W.GATES[0]) < 3 && h.i !== W.GATES[0]) assert.equal(land[h.i], 'plain');
    const reach = W.walk(land, W.GATES[1]);
    for (const h of W.HEX) if (!W.solid(land[h.i])) assert.ok(reach[h.i] < 99);
  }
});

test('chance decides where the river can be crossed', () => {
  const from = first => {
    seed(11);
    const rest = globalThis.random;
    let n = 0;
    globalThis.random = () => (n++ < 3 ? first : rest());
    const land = W.newMap();
    return [
      land[at(5, 2)] === 'water',
      land[at(6, 2)] === 'water',
      land[at(6, 3)] === 'water',
      land[at(5, 1)] === 'shrine',
      land[at(6, 1)] === 'shrine',
    ];
  };
  assert.deepEqual(
    [from(0.49), from(0.5)],
    [
      [true, false, true, true, false],
      [false, true, false, false, true],
    ],
  );
});

test('a map with a hex shut in by mountains is thrown away', () => {
  let thrown = 0;
  for (const n of SHUT) {
    seed(n);
    let calls = 0;
    const next = globalThis.random;
    globalThis.random = () => {
      calls++;
      return next();
    };
    const land = W.newMap();
    const way = W.walk(land, W.GATES[1]);
    assert.ok(W.HEX.every(h => W.solid(land[h.i]) || way[h.i] < 99));
    if (calls > 22) thrown++;
  }
  assert.equal(thrown, SHUT.length);
});

test('the way to a gate goes round what cannot be crossed, and slows in cover', () => {
  battle([]);
  const plain = W.field(W.g.land, W.GATES[1]);
  assert.deepEqual([plain[W.GATES[1]], plain[at(11, 4)], plain[at(6, 4)], plain[at(1, 4)]], [0, 1, 6, 11]);
  lay('forest', [11, 3], [11, 4], [11, 5]);
  const slow = W.field(W.g.land, W.GATES[1]);
  assert.deepEqual([slow[at(11, 4)], slow[at(10, 4)]], [1, 3]);
  lay('peak', [11, 3], [11, 5]);
  lay('peak', [6, 4]);
  assert.deepEqual(
    [
      [11, 3],
      [6, 4],
    ].map(s => W.field(W.g.land, W.GATES[1])[at(...s)]),
    [1, 7],
  ); // for those who fly: one more than the nearest hex you can walk to
});

test('a battle starts with nine units a side, facing each other', () => {
  seed(3);
  const b = W.newBattle([2, 3], 1);
  assert.deepEqual(
    b.units.filter(u => !u.side).map(u => [u.kind, W.HEX[u.at].c, W.HEX[u.at].r]),
    [
      ['hero', 1, 4],
      ['warrior', 2, 3],
      ['warrior', 2, 5],
      ['spear', 1, 5],
      ['archer', 1, 3],
      ['archer', 1, 6],
      ['rider', 1, 2],
      ['ram', 0, 5],
      ['pegasus', 0, 3],
    ],
  );
  assert.equal(b.units[17].kind, 'crew');
  b.units.forEach((u, i) => {
    assert.deepEqual([u.id, u.side, u.hp, u.moved, u.done], [i, i > 8 ? 1 : 0, W.KIND[u.kind].hp, false, false]);
    if (i < 8) assert.equal(b.units[i + 9].at, W.opposite(u.at));
  });
  const { land, units, ...rest } = b;
  assert.deepEqual(rest, {
    turn: 1,
    side: 0,
    gates: [18, 18],
    who: [2, 3],
    level: 1,
    own: {},
    gold: [8, 3],
    favour: [0, 0],
    hold: [0, 0],
    boost: null,
    woken: false,
    over: null,
  });
});

test('whoever goes second starts with more gold, whatever the level', () => {
  seed(3);
  assert.deepEqual(
    [W.newBattle([0, 1], 0, 0).gold, W.newBattle([0, 1], 1, 1).gold, W.newBattle([0, 1], 2, 0).gold],
    [
      [8, 3],
      [3, 8],
      [8, 3],
    ],
  );
  const d = W.newBattle();
  assert.deepEqual([d.who, d.level, d.gold], [[0, 1], 1, [8, 3]]);
});

test('everything the rules know by an id has its words', () => {
  const WORDS = new Function(`${fs.readFileSync(new URL('../src/words.js', import.meta.url), 'utf8')}\nreturn WORDS;`)().en;
  const keys = [
    ...Object.keys(W.KIND).flatMap(k => [`k_${k}`, `n_${k}`]),
    ...Object.keys(W.TERRAIN).map(k => `l_${k}`),
    ...W.TALES.flatMap((_, n) => ['t', 'hero', 'gate', 'power', 'says'].map(k => `${k}${n}`)),
    ...['Gate', 'Relics', 'Army'].flatMap(k => [`won${k}`, `lost${k}`]),
  ];
  assert.deepEqual(
    keys.filter(key => !WORDS[key]),
    [],
  );
  assert.deepEqual(
    W.TALES.map(t => [W.KIND[t.unique].worth, typeof t.color]),
    Array(4).fill([6, 'string']),
  );
  for (const k of Object.values(W.KIND)) assert.ok(k.hp && k.hit && k.guard && k.move && k.range && k.worth);
  assert.deepEqual(Object.values(W.PRICE), [4, 4, 5, 6, 6, 7]);
});

test('each side fights under its legend, and the dragon under his own colour', () => {
  battle([]);
  assert.deepEqual([W.tale(0), W.tale(1), W.tale(2), W.DRAGON], [W.TALES[0], W.TALES[1], W.DRAGON, { color: 'red' }]);
  assert.deepEqual(
    W.TALES.map(t => t.color),
    ['orange', 'blue', 'yellow', 'magenta'],
  );
});
