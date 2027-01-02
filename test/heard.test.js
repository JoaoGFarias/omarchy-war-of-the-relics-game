import { test, assert } from '../testlib/soft.js';
import { seed } from '../testlib/helpers.js';
import { newBattle, use, g, at, GATES, GATE_HP, HEX } from '../src/rules.js';
import { sideAt, sideOfHex, gaitOf, riverLoud, splintersOf, strokesOf, wingBeats } from '../src/heard.js';

seed(1);
use(newBattle());

test('a hex is heard from its side of the map', () => {
  assert.equal(sideOfHex(at(6, 4)), 0);
  assert.equal(sideAt(7.5), 0.5);
  assert.ok(sideOfHex(GATES[0]) < -0.6 && sideOfHex(GATES[0]) > -0.75);
  assert.equal(sideOfHex(GATES[1]), -sideOfHex(GATES[0]));
});

test('every kind goes in its own way', () => {
  for (const kind of ['valkyrie', 'pegasus', 'fafnir']) assert.equal(gaitOf(kind, 'water'), 'wings');
  assert.equal(gaitOf('rider', 'plain'), 'hooves');
  assert.equal(gaitOf('ram', 'hill'), 'wheels');
  assert.equal(gaitOf('crew', 'water'), 'oars');
  for (const kind of ['crew', 'hero', 'warrior', 'archer']) assert.equal(gaitOf(kind, 'forest'), 'feet');
});

test('the river is loudest beside it, and never gone', () => {
  g.land = HEX.map(() => 'plain');
  g.land[at(6, 4)] = 'water';
  assert.equal(riverLoud(at(6, 4)), 1);
  assert.equal(riverLoud(at(7, 4)), 1);
  assert.equal(riverLoud(at(8, 4)), 0.88);
  assert.equal(riverLoud(at(9, 4)), 0.76);
  assert.equal(riverLoud(at(0, 4)), 0.4);
  g.land[at(6, 4)] = 'plain';
  assert.equal(riverLoud(at(6, 4)), 0.4); // a land without water
});

test('a gate splinters more the weaker it is', () => {
  assert.equal(splintersOf(GATE_HP), 1);
  assert.equal(splintersOf(GATE_HP / 2), 4);
  assert.equal(splintersOf(0), 7);
});

test('the bell counts to four while every relic is held', () => {
  assert.deepEqual(
    [4, 3, 2, 1].map(left => strokesOf({ side: 0, left })),
    [1, 2, 3, 4],
  );
});

test('Fafnir’s wings are heard in the three turns before he wakes', () => {
  const beats = turn => {
    g.turn = turn;
    return wingBeats();
  };
  g.woken = false;
  assert.deepEqual([1, 3, 4, 5, 6, 7].map(beats), [0, 0, 1, 2, 3, 3]);
  g.woken = true;
  assert.deepEqual([4, 6, 9].map(beats), [0, 0, 0]);
});
