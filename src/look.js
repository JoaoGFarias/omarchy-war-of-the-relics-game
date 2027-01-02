// ---- The land without seeing it: names for the hexes, and what of a turn matters for the next one ------
import { g, HEX, GATES, HOLD, gap, owned, stops, targets } from './rules.js';

// A letter for the column and a number for the row, counted from the top left: A1. The same in Descent.
export const placeOf = (x, y) => 'ABCDEFGHIJKLM'[x] + (y + 1);
export const placeAt = i => placeOf(HEX[i].c, HEX[i].r);
// The one after `at` in a list that goes round, or the first if `at` isn't in it.
export const nextOf = (list, at) => list[(list.indexOf(at) + 1) % list.length];

// The enemies, and Fafnir is everyone's, by how near they are to a hex.
export const nearestFirst = i => g.units.filter(u => u.side).sort((a, b) => gap(a.at, i) - gap(b.at, i));
// Those that some of the player's units, or one of them, can strike this turn: the weakest first.
export function inReach(units = g.units.filter(u => !u.side)) {
  const spots = new Set(units.flatMap(u => stops(u).flatMap(i => targets(u, i).map(t => t.at))));
  return g.units.filter(u => spots.has(u.at)).sort((a, b) => a.hp - b.hp);
}

// Those close to the player's gate.
export const atGate = () => nearestFirst(GATES[0]).filter(u => gap(u.at, GATES[0]) < 4);
// The enemy's turn in short. events: all that happened in it; was: every unit there has been, by id. It leaves out the
// steps: where they led is told by who can now be struck.
export function newsOf(events, was) {
  const of = type => events.filter(e => e.type === type);
  const fallen = of('fall')
    .map(e => was.get(e.id))
    .filter(Boolean);
  const hurt = events.map(e => e.foe);
  const healed = of('heal').map(e => e.id);
  const mine = g.units.filter(u => !u.side);
  return {
    lost: fallen.filter(u => !u.side),
    fallen: fallen.filter(u => u.side),
    hurt: mine.filter(u => hurt.includes(u.id)),
    healed: mine.filter(u => healed.includes(u.id) && !hurt.includes(u.id)),
    gate: events.some(e => e.gate === 0),
    taken: of('claim').map(e => e.at),
  };
}

// Who has every relic, and how many turns they still must keep them; null while nobody does.
export function holding() {
  const sites = g.land.filter(l => l === 'shrine').length;
  const side = [0, 1].find(s => owned(s) === sites);
  return side === undefined ? null : { side, left: HOLD - g.hold[side] };
}
