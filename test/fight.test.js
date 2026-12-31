import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as W from '../src/rules.js';
import { battle, lay, spots } from '../testlib/helpers.js';

const at = W.at;
const sum = f => [f.dealt, f.left, f.back, f.mine, f.helpers];

test('a unit walks as far as its pace, slower through cover', () => {
  const [w] = battle([{ kind: 'warrior', at: [6, 4] }]);
  assert.equal(W.stops(w).length, 1 + 6 + 12 + 18);
  lay('forest', ...W.NEAR[w.at].map(i => [W.HEX[i].c, W.HEX[i].r]));
  assert.equal(W.stops(w).length, 1 + 6 + 12);
  lay('peak', ...W.NEAR[w.at].map(i => [W.HEX[i].c, W.HEX[i].r]));
  assert.deepEqual(W.stops(w), [w.at]);
});

test('some fly over anything, some swim, and nobody enters a gate', () => {
  const [v, crew, w] = battle([
    { kind: 'valkyrie', at: [6, 4] },
    { kind: 'crew', at: [6, 0] },
    { kind: 'warrior', at: [1, 8] },
  ]);
  lay('peak', [6, 3], [5, 0]);
  lay('water', [7, 4], [7, 0]);
  lay('forest', [5, 4]);
  assert.deepEqual(
    [
      [6, 3],
      [7, 4],
      [5, 4],
    ].map(s => W.costFor(v, at(...s))),
    [1, 1, 1],
  );
  assert.deepEqual(
    [
      [7, 0],
      [5, 0],
      [5, 4],
    ].map(s => W.costFor(crew, at(...s))),
    [1, 99, 2],
  );
  assert.deepEqual(
    [
      [7, 0],
      [6, 3],
      [5, 4],
      [1, 1],
    ].map(s => W.costFor(w, at(...s))),
    [99, 99, 2, 1],
  );
  assert.deepEqual(
    [v, crew, w].map(u => W.costFor(u, W.GATES[0])),
    [99, 99, 99],
  );
});

test('coming beside an enemy ends a move, for all but the first step', () => {
  const [w] = battle([
    { kind: 'warrior', at: [3, 4] },
    { kind: 'warrior', side: 1, at: [5, 4] },
  ]);
  const can = spots(W.stops(w));
  assert.ok(can.includes('4,4') && can.includes('4,3'));
  assert.ok(!can.includes('5,4') && !can.includes('6,4') && !can.includes('5,3'));
  const [stuck] = battle([
    { kind: 'warrior', at: [4, 4] },
    { kind: 'warrior', side: 1, at: [5, 4] },
  ]);
  assert.ok(spots(W.stops(stuck)).includes('3,4'));
});

test('a unit passes through friends but does not stop on them, and flyers pass over enemies', () => {
  const [w] = battle([
    { kind: 'warrior', at: [0, 0] },
    { kind: 'archer', at: [1, 0] },
    { kind: 'archer', at: [0, 1] },
  ]);
  const can = spots(W.stops(w));
  assert.ok(can.includes('0,0') && can.includes('2,0') && !can.includes('1,0') && !can.includes('0,1'));
  assert.deepEqual(W.pathTo(w, at(2, 0)), [at(0, 0), at(1, 0), at(2, 0)]);
  const [v] = battle([
    { kind: 'valkyrie', at: [0, 0] },
    { kind: 'ram', side: 1, at: [1, 0] },
  ]);
  assert.ok(!spots(W.stops(v)).includes('1,0') && spots(W.stops(v)).includes('2,0'));
});

test('a unit that has moved or fought stays where it is', () => {
  const [a, b] = battle([
    { kind: 'warrior', at: [6, 4], moved: true },
    { kind: 'warrior', at: [3, 4], done: true },
  ]);
  assert.deepEqual([W.stops(a), W.stops(b)], [[a.at], [b.at]]);
});

test('a unit can act until it has fought, or has moved with nobody in reach', () => {
  const [near, far, spent, fresh] = battle([
    { kind: 'warrior', at: [6, 4], moved: true },
    { kind: 'warrior', at: [2, 0], moved: true },
    { kind: 'warrior', at: [6, 5], done: true },
    { kind: 'warrior', at: [2, 8] },
    { kind: 'warrior', side: 1, at: [7, 4] },
  ]);
  assert.deepEqual([near, far, spent, fresh].map(W.canAct), [true, false, false, true]);
});

test('targets are the enemies in range, and the enemy gate', () => {
  const [archer, w, foe, wyrm] = battle([
    { kind: 'archer', at: [10, 4] },
    { kind: 'warrior', at: [11, 4] },
    { kind: 'ram', side: 1, at: [10, 2] },
    { kind: 'fafnir', side: 2, at: [9, 4] },
  ]);
  assert.deepEqual(W.targets(archer, archer.at), [foe, wyrm, { gate: 1, at: W.GATES[1] }]);
  assert.deepEqual(W.targets(w, w.at), [{ gate: 1, at: W.GATES[1] }]);
  assert.deepEqual(W.targets(foe, at(1, 4)), [{ gate: 0, at: W.GATES[0] }]);
  assert.deepEqual(W.targets(wyrm, wyrm.at), [archer]);
  archer.done = true;
  assert.deepEqual(W.targets(archer, archer.at), []);
});

test('damage grows with attack, shrinks with defence, and is never nothing', () => {
  assert.deepEqual([W.damage(4, 2), W.damage(6, 3), W.damage(8, 1), W.damage(0.5, 9)], [4, 6, 11, 1]);
});

test('a blow and the reply to it', () => {
  const [a, b] = battle([
    { kind: 'warrior', at: [6, 4] },
    { kind: 'warrior', side: 1, at: [7, 4] },
  ]);
  assert.deepEqual(sum(W.forecast(a, b)), [4, 7, 2, 9, 0]);
  lay('forest', [7, 4]);
  assert.equal(W.forecast(a, b).dealt, 3);
  lay('forest', [6, 4]);
  assert.equal(W.forecast(a, b).back, 2);
  b.hp = 2;
  assert.deepEqual(sum(W.forecast(a, b)), [2, 0, 0, 11, 0]);
});

test('hurt units hit less hard, down to half', () => {
  const [a, b] = battle([
    { kind: 'hero', at: [6, 4], hp: 8 },
    { kind: 'warrior', side: 1, at: [7, 4] },
  ]);
  assert.equal(W.forecast(a, b).dealt, W.damage(4.5, 2));
  a.hp = 16;
  assert.equal(W.forecast(a, b).dealt, W.damage(6, 2));
  assert.equal(W.forecast(a, b).back, W.damage(4 * (0.5 + (0.5 * 4) / 11) * 0.8, 3));
});

test('allies beside the target add an attack each, up to two', () => {
  const setup = n =>
    battle([
      { kind: 'warrior', at: [6, 4] },
      { kind: 'hero', side: 1, at: [7, 4] },
      ...[
        [8, 4],
        [7, 3],
        [7, 5],
      ]
        .slice(0, n)
        .map(s => ({ kind: 'ram', at: s })),
      { kind: 'ram', side: 2, at: [6, 3] },
    ]);
  assert.deepEqual(
    [0, 1, 2, 3].map(n => {
      const [a, b] = setup(n);
      const f = W.forecast(a, b);
      return [f.helpers, f.dealt];
    }),
    [
      [0, 3],
      [1, 5],
      [2, 6],
      [2, 6],
    ],
  );
});

test('archers shoot two hexes without a reply, and are weak up close', () => {
  const [archer, far, near] = battle([
    { kind: 'archer', at: [6, 4] },
    { kind: 'warrior', side: 1, at: [8, 4] },
    { kind: 'warrior', side: 1, at: [5, 4] },
  ]);
  assert.deepEqual([W.forecast(archer, far).dealt, W.forecast(archer, far).back], [4, 0]);
  assert.equal(W.forecast(archer, near).dealt, W.damage(2.8, 2));
  assert.equal(W.forecast(near, archer).back, W.damage(4 * (0.5 + (0.5 * 2) / 7) * 0.8 * 0.7, 2));
  const [a, b] = battle([
    { kind: 'archer', at: [6, 4] },
    { kind: 'archer', side: 1, at: [8, 4] },
  ]);
  assert.equal(W.forecast(a, b).back, W.damage(4 * (0.5 + (0.5 * W.forecast(a, b).left) / 7) * 0.8, 1));
});

test('spears hit riders twice as hard, striking or replying', () => {
  const [spear, rider] = battle([
    { kind: 'spear', at: [6, 4] },
    { kind: 'rider', side: 1, at: [7, 4] },
  ]);
  assert.equal(W.forecast(spear, rider).dealt, W.damage(6, 1));
  const f = W.forecast(rider, spear);
  assert.equal(f.back, W.damage(3 * (0.5 + (0.5 * f.left) / 11) * 0.8 * 2, 1));
});

test('knights fight better together, and crews beside water', () => {
  const [k, foe] = battle([
    { kind: 'knight', at: [6, 4] },
    { kind: 'warrior', side: 1, at: [7, 4] },
    { kind: 'ram', at: [5, 4] },
    { kind: 'ram', at: [5, 3] },
    { kind: 'ram', at: [5, 5] },
  ]);
  assert.equal(W.forecast(k, foe).dealt, W.damage(6, 2));
  W.g.units.splice(3);
  assert.equal(W.forecast(k, foe).dealt, W.damage(5, 2));
  const [crew, other] = battle([
    { kind: 'crew', at: [6, 4] },
    { kind: 'warrior', side: 1, at: [7, 4] },
  ]);
  assert.equal(W.forecast(crew, other).dealt, W.damage(4, 2));
  lay('water', [5, 4]);
  assert.equal(W.forecast(crew, other).dealt, W.damage(5, 2));
  lay('plain', [5, 4]);
  lay('water', [6, 4]);
  assert.equal(W.forecast(crew, other).dealt, W.damage(5, 2));
});

test('rams break gates, and gates do not hit back', () => {
  const [ram, w] = battle([
    { kind: 'ram', at: [11, 4] },
    { kind: 'warrior', at: [11, 3] },
  ]);
  const gate = { gate: 1, at: W.GATES[1] };
  assert.deepEqual(sum(W.forecast(ram, gate)), [W.damage(12, 4), 18 - W.damage(12, 4), 0, 12, 1]);
  assert.equal(W.forecast(w, gate).dealt, W.damage(5, 4));
  ram.hp = 6;
  W.g.units.pop();
  assert.equal(W.forecast(ram, gate).dealt, W.damage(11 * 0.75, 4)); // half its health, three quarters of its strength
  ram.hp = 12;
  W.g.units.push(w);
  W.g.gates[1] = 2;
  assert.deepEqual(sum(W.forecast(ram, gate)), [2, 0, 0, 12, 1]);
});

test('a boost adds to its own side only', () => {
  const [a, b] = battle(
    [
      { kind: 'warrior', at: [6, 4] },
      { kind: 'warrior', side: 1, at: [7, 4] },
    ],
    { boost: { side: 0, move: 1, hit: 1 } },
  );
  assert.deepEqual([W.forecast(a, b).dealt, W.forecast(b, a).dealt, W.paceOf(a), W.paceOf(b)], [W.damage(5, 2), W.damage(4, 2), 4, 3]);
});

test('moving claims a relic site once, and tells the way walked', () => {
  const [w, wyrm] = battle([
    { kind: 'warrior', at: [6, 4] },
    { kind: 'fafnir', side: 2, at: [2, 2] },
  ]);
  lay('shrine', [7, 4], [3, 2]);
  assert.deepEqual(W.doMove(w, at(7, 4)), [
    { type: 'move', id: 0, path: [at(6, 4), at(7, 4)] },
    { type: 'claim', at: at(7, 4), side: 0 },
  ]);
  assert.deepEqual([w.at, w.moved, W.g.own, W.owned(0), W.owned(1)], [at(7, 4), true, { [at(7, 4)]: 0 }, 1, 0]);
  w.moved = false;
  W.doMove(w, at(8, 4));
  w.moved = false;
  assert.equal(W.doMove(w, at(7, 4)).length, 1);
  assert.equal(W.doMove(wyrm, at(3, 2)).length, 1);
});

test('a fight goes exactly as forecast', () => {
  const [a, b] = battle([
    { kind: 'warrior', at: [6, 4] },
    { kind: 'warrior', side: 1, at: [7, 4] },
  ]);
  assert.deepEqual(W.doAttack(a, b), [
    { type: 'strike', id: 0, to: b.at, foe: 1, gate: undefined, dealt: 4, left: 7, far: false },
    { type: 'strike', id: 1, to: a.at, foe: 0, dealt: 2, left: 9, far: false, reply: true },
  ]);
  assert.deepEqual([a.hp, b.hp, a.done, a.moved, W.g.over], [9, 7, true, true, null]);
});

test('felling an enemy earns favour, and the last one wins the battle', () => {
  const [a, b, c] = battle([
    { kind: 'archer', at: [6, 4] },
    { kind: 'warrior', side: 1, at: [8, 4], hp: 1 },
    { kind: 'warrior', side: 1, at: [4, 4], hp: 1 },
  ]);
  assert.deepEqual(
    W.doAttack(a, b).map(e => [e.type, e.far]),
    [
      ['strike', true],
      ['fall', undefined],
    ],
  );
  assert.deepEqual([W.g.favour, W.g.gold, W.g.over, W.g.units.length], [[1, 0], [8, 3], null, 2]);
  W.doAttack(a, c);
  assert.deepEqual(W.g.over, { winner: 0, how: 'army' });
});

test('an attacker can fall to the reply', () => {
  const [a, b] = battle([
    { kind: 'warrior', at: [6, 4], hp: 1 },
    { kind: 'hero', side: 1, at: [7, 4] },
  ]);
  const events = W.doAttack(a, b);
  assert.deepEqual(
    events.map(e => e.type),
    ['strike', 'strike', 'fall'],
  );
  assert.deepEqual([events[1].left, W.g.favour, W.g.over], [0, [0, 1], { winner: 1, how: 'army' }]);
});

test('slaying Fafnir pays gold and favour, and falling to him earns nobody anything', () => {
  const [a, wyrm] = battle([
    { kind: 'hero', at: [6, 4] },
    { kind: 'fafnir', side: 2, at: [7, 4], hp: 1 },
    { kind: 'ram', side: 1, at: [0, 0] },
  ]);
  W.doAttack(a, wyrm);
  assert.deepEqual([W.g.gold, W.g.favour, W.g.over], [[18, 3], [3, 0], null]);
  const [w, beast] = battle([
    { kind: 'warrior', at: [6, 4], hp: 1 },
    { kind: 'fafnir', side: 2, at: [7, 4] },
    { kind: 'ram', at: [0, 0] },
    { kind: 'ram', side: 1, at: [1, 1] },
  ]);
  W.doAttack(beast, w);
  assert.deepEqual([W.g.gold, W.g.favour, W.g.units.length], [[8, 3], [0, 0], 3]);
});

test('a Valkyrie saves one ally beside her, once', () => {
  const [w, v, foe] = battle([
    { kind: 'warrior', at: [6, 4], hp: 1 },
    { kind: 'valkyrie', at: [5, 4] },
    { kind: 'hero', side: 1, at: [7, 4] },
  ]);
  const events = W.doAttack(foe, w);
  assert.deepEqual(events.at(-1), { type: 'heal', id: 0, hp: 3, saved: true });
  assert.deepEqual([w.hp, v.spent, W.g.favour], [3, true, [0, 0]]);
  W.doAttack(foe, w);
  assert.ok(!W.g.units.includes(w));
});

test('a Valkyrie saves neither herself, nor enemies, nor those out of reach', () => {
  const falls = units => {
    const list = battle(units);
    W.doAttack(list[0], list[1]);
    return !W.g.units.includes(list[1]);
  };
  const hero = { kind: 'hero', side: 1, at: [7, 4] };
  assert.ok(falls([hero, { kind: 'valkyrie', at: [6, 4], hp: 1 }]));
  assert.ok(falls([hero, { kind: 'ram', at: [6, 4], hp: 1 }, { kind: 'valkyrie', at: [4, 4] }]));
  assert.ok(falls([hero, { kind: 'ram', at: [6, 4], hp: 1 }, { kind: 'valkyrie', side: 1, at: [5, 4] }]));
  assert.ok(falls([hero, { kind: 'ram', at: [6, 4], hp: 1 }, { kind: 'knight', at: [5, 4] }]));
});

test('breaking the gate wins', () => {
  const [ram] = battle([
    { kind: 'ram', at: [11, 4] },
    { kind: 'ram', side: 1, at: [0, 0] },
  ]);
  const gate = { gate: 1, at: W.GATES[1] };
  const [event, ...rest] = W.doAttack(ram, gate);
  assert.deepEqual([event.gate, event.foe, rest, W.g.gates, W.g.over], [1, undefined, [], [18, 18 - W.damage(11, 4)], null]);
  W.doAttack(ram, gate);
  assert.deepEqual([W.g.gates[1], W.g.over], [0, { winner: 0, how: 'gate' }]);
});

test('the best place to strike from hurts least, has cover, and is near', () => {
  const [w, foe] = battle([
    { kind: 'warrior', at: [4, 4] },
    { kind: 'warrior', side: 1, at: [6, 4] },
  ]);
  assert.equal(W.standFor(w, foe), at(5, 4));
  lay('hill', [5, 3]);
  assert.equal(W.standFor(w, foe), at(5, 3));
  const [archer, mark] = battle([
    { kind: 'archer', at: [2, 4] },
    { kind: 'warrior', side: 1, at: [6, 4] },
  ]);
  assert.equal(W.standFor(archer, mark), at(4, 4));
  const [mid, , farther] = battle([
    { kind: 'warrior', at: [4, 4] },
    { kind: 'warrior', side: 1, at: [5, 4] },
    { kind: 'warrior', side: 1, at: [4, 2] },
  ]);
  assert.equal(W.gap(W.standFor(mid, farther), farther.at), 1);
  const [slow, away] = battle([
    { kind: 'ram', at: [0, 0] },
    { kind: 'warrior', side: 1, at: [9, 4] },
  ]);
  assert.equal(W.standFor(slow, away), -1);
});

test('a place to strike from is worth the damage done, less the damage taken, with a little for cover and against distance', () => {
  assert.equal(W.standWorth({ dealt: 4, back: 3 }, 1.5, 2), 6 - 6 + 0.75 - 0.2);
});

test('arrows fly both ways when archers trade shots, and not up close', () => {
  for (const [spot, far] of [
    [[6, 4], true],
    [[5, 4], false],
  ]) {
    const [archer, foe] = battle([
      { kind: 'archer', at: [4, 4] },
      { kind: 'archer', side: 1, at: spot },
    ]);
    assert.deepEqual(
      W.doAttack(archer, foe).map(e => e.far),
      [far, far],
    );
  }
});
