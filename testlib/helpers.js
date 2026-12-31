// The rules take their chances from the page's random(); here it runs from a seed.
export function seed(n) {
  let s = n;
  globalThis.random = () => {
    s = (Math.imul(s, 48271) >>> 0) % 2147483647;
    return s / 2147483647;
  };
}

import * as W from '../src/rules.js';
// A battle on open plains with only the units asked for: { kind, side, at: [column, row], ... }.
export function battle(units, more = {}) {
  seed(1);
  const g = W.newBattle([0, 1], 1);
  g.land = g.land.map((kind, i) => (W.GATES.includes(i) ? 'gate' : 'plain'));
  g.units = units.map((u, id) => ({ id, side: 0, moved: false, done: false, hp: W.KIND[u.kind].hp, ...u, at: W.at(...u.at) }));
  W.use(Object.assign(g, more));
  return g.units;
}

export const lay = (kind, ...spots) => {
  for (const s of spots) W.g.land[W.at(...s)] = kind;
};

export const spots = list => list.map(i => `${W.HEX[i].c},${W.HEX[i].r}`).sort();
export const roads = () => [W.field(W.g.land, W.GATES[1]), W.field(W.g.land, W.GATES[0])];
