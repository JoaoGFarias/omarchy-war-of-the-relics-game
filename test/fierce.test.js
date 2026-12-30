// The three computers: the gentle one, the even one, and the fierce one that tries whole turns ahead.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as W from '../src/rules.js';
import { battle, roads, seed } from '../testlib/helpers.js';

const { at } = W;
// Plays out side 1's turn the way the fierce computer does, and says what it thought.
function fierceTurn(way) {
  const seen = Array.from({ length: W.TRIES }, (_, k) => W.foresee(way, k)), best = seen.reduce((a, b) => b.worth > a.worth ? b : a);
  for (const order of best.orders) W.obey(order);
  if (W.g.side) W.endTurn();
  return seen;
}

test('the minds it tries differ in what they mind', () => {
  const minds = Array.from({ length: W.TRIES }, (_, k) => W.mindFor(k));
  assert.equal(minds[0], W.PLAIN);
  assert.deepEqual([minds[1], minds[3], minds[4], minds[7], minds[15]], [{ fear: 1, back: 0.4, prey: 'archer' }, { fear: 2.4, back: 0.4, prey: 'ram' }, { fear: 0.5, back: 0.7, prey: null }, { fear: 2.4, back: 0.7, prey: 'rider' }, { fear: 2.4, back: 1.3, prey: 'hero' }]);
  assert.equal(new Set(minds.map(m => JSON.stringify(m))).size, 16);
});

test('how a battle stands counts units, gates, relics, gold and favour', () => {
  battle([{ kind: 'warrior', at: [1, 1] }, { kind: 'warrior', side: 1, at: [5, 5] }, { kind: 'fafnir', side: 2, at: [6, 1] }], { gold: [4, 4] });
  const worth = (more = {}) => { const was = structuredClone(W.g); Object.assign(W.g, more); const v = [W.standing(0), W.standing(1)].map(x => Math.round(x * 100) / 100 + 0); W.use(was); return v; };
  assert.deepEqual(worth(), [0, 0]);
  assert.deepEqual([worth({ gates: [18, 8] }), worth({ own: { 3: 0, 4: 0, 5: 1 } }), worth({ hold: [2, 0] }), worth({ gold: [14, 4] }), worth({ favour: [0, 5] })], [[9, -9], [1.5, -1.5], [6, -6], [3.5, -3.5], [-4, 4]]);
  W.g.units[1].hp = 1;
  assert.deepEqual(worth(), [2, -2]);
  assert.deepEqual([worth({ over: { winner: 0 } }), worth({ over: { winner: 1 } })], [[10000, -10000], [-10000, 10000]]);
});

test('trying a turn changes nothing, and its orders do what was foreseen', () => {
  seed(5); W.use(W.newBattle([2, 3], 2)); const way = roads(); W.endTurn();
  const battle = W.g, before = structuredClone(battle);
  for (const k of [0, 5]) {
    const { orders } = W.foresee(way, k);
    assert.equal(W.g, battle);
    assert.deepEqual(battle, before);
    assert.equal(orders.filter(o => o.id !== undefined).length, 9);
  }
});

test('it breaks a gate it can break, and takes the gate as its foe', () => {
  battle([{ kind: 'warrior', at: [12, 8] }, { kind: 'ram', side: 1, at: [2, 4] }], { side: 1, level: 2, gates: [5, 18] });
  const [first] = [W.foresee(roads(), 0)];
  assert.deepEqual([first.worth, first.orders.at(-1)], [10000, { id: 1, goal: at(1, 4), foe: 'gate' }]);
  W.obey(first.orders.at(-1));
  assert.deepEqual([W.g.over, W.g.gates], [{ winner: 1, how: 'gate' }, [0, 18]]);
});

test('a blow on a gate counts one and a half times what it does, and breaking it a hundred more', () => {
  const [ram] = battle([{ kind: 'ram', at: [11, 4] }]), way = roads(), hit = (goal, gate) => { W.g.gates[1] = gate; return W.forecast(ram, { gate: 1, at: W.GATES[1] }, goal).dealt; };
  const weigh = gate => { W.g.gates[1] = gate; const { score, goal, foe } = W.think(ram, way, W.PLAIN); assert.equal(foe.gate, 1); return { score, dealt: hit(goal, gate) }; };
  const whole = weigh(18), broken = weigh(1);
  assert.equal(broken.dealt, 1);
  assert.ok(Math.abs(broken.score - whole.score - (100 - (whole.dealt - 1) * 1.5)) < 1e-9 && whole.dealt > 2);
});

test('the gentle computer starts with its poorest blow, and is not afraid', () => {
  const units = [{ kind: 'warrior', at: [2, 1], hp: 1 }, { kind: 'hero', at: [9, 7] }, { kind: 'warrior', side: 1, at: [4, 1] }, { kind: 'warrior', side: 1, at: [10, 7] }];
  const first = level => { battle(units, { side: 1, level }); return W.nextOrder(roads()); };
  const [gentle, even] = [first(0), first(1)];
  assert.deepEqual([[gentle.u.id, gentle.foe.id], [even.u.id, even.foe.id]], [[2, 0], [3, 1]]);
  battle(units, { side: 1, level: 0 });
  assert.equal(gentle.score, W.think(W.g.units[2], roads(), W.CARELESS).score);
  battle(units, { side: 0, level: 0 });
  const mine = W.nextOrder(roads()); battle(units, { side: 0, level: 1 });
  assert.equal(W.nextOrder(roads()).score, mine.score, 'the level is about side 1 alone');
  assert.deepEqual(W.CARELESS, { fear: 0, back: 0, prey: null });
});

// Recorded: every turn the fierce computer weighed in the first turns of two battles.
const file = new URL('./fierce.json', import.meta.url);
function recorded() {
  return [[3, [1, 0]], [8, [3, 2]]].map(([n, who]) => {
    seed(n); W.use(W.newBattle(who, 2, 1)); const way = roads(), out = [];
    for (let turn = 0; turn < 2 && !W.g.over; turn++) {
      while (!W.g.side && !W.g.over) { if (W.spend()) continue; const o = W.nextOrder(way); if (o) W.carryOut(o); else W.endTurn(); }
      if (W.g.over) break;
      const seen = fierceTurn(way), best = seen.reduce((a, b) => b.worth > a.worth ? b : a);
      out.push(`${seen.map(o => o.worth.toFixed(2)).join(' ')} | ${best.orders.map(o => o === 'spend' ? o : `${o.id}>${o.goal}${o.foe === null ? '' : `!${o.foe}`}`).join(' ')}`);
    }
    return out;
  });
}
if (process.env.RECORD) fs.writeFileSync(file, JSON.stringify(recorded(), null, 1) + '\n');
test('the fierce computer weighs the recorded turns as it did', () => assert.deepEqual(recorded(), JSON.parse(fs.readFileSync(file, 'utf8'))));
