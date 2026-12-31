// Whole battles between two computer players, from fixed seeds. The recording pins down every order
// and event, so any change to the rules or the computer shows up. Meant it? Run `npm run record`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import * as W from '../src/rules.js';
import { roads, seed } from '../testlib/helpers.js';

function fight(n) {
  seed(n + 1);
  W.use(W.newBattle([n % 4, (n + 1 + (n % 3)) % 4], n % 3, n % 2));
  const way = roads();
  const hash = createHash('sha256');
  const marks = [];
  for (let k = 0; !W.g.over && k < 900; k++) {
    const order = W.spend();
    const plan = order ? null : W.nextOrder(way);
    if (k % 15 === 0)
      hash.update(
        JSON.stringify(
          W.g.units.map(u =>
            W.g.units
              .filter(o => o.side !== u.side)
              .slice(0, 4)
              .map(o => W.standFor(u, o)),
          ),
        ),
      ); // where a player would be sent to strike
    hash.update(JSON.stringify([order ?? (plan ? [plan.score, W.carryOut(plan)] : W.endTurn()), W.g]));
    if (k % 25 === 0) marks.push(hash.copy().digest('hex').slice(0, 8));
    for (const u of W.g.units)
      assert.ok(u.hp > 0 && u.hp <= W.KIND[u.kind].hp && W.unitAt(u.at) === u, 'every unit is alive and alone on its hex');
  }
  return `${JSON.stringify(W.g.over)} turn ${W.g.turn} ${marks.join(' ')}`;
}

const file = new URL('./recorded.json', import.meta.url);
const games = () => Array.from({ length: 6 }, (_, n) => fight(n));
if (process.env.RECORD) fs.writeFileSync(file, JSON.stringify(games(), null, 1) + '\n');
test('the recorded battles go as they did', () => {
  for (const [n, was] of JSON.parse(fs.readFileSync(file, 'utf8')).entries()) assert.equal(fight(n), was, `battle ${n}`);
});
