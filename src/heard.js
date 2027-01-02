// ---- What is heard, and why: the rules behind the sounds ----------------------------------------------
import { g, HEX, KIND, GATE_HP, HOLD, WAKES, gap } from './rules.js';

// From which side a place on the map is heard: -0.7 at the left edge to 0.7 at the right.
export const sideAt = x => x / 15;
export const sideOfHex = i => sideAt(HEX[i].x);
// How a unit goes: on wings, hooves, wheels, by oar over a river, or on its feet.
export function gaitOf(kind, land) {
  if (KIND[kind].fly) return 'wings';
  if (kind === 'rider') return 'hooves';
  if (kind === 'ram') return 'wheels';
  return land === 'water' ? 'oars' : 'feet';
}

// The river is loudest beside the water, and never quite gone: 1 down to 0.4, by how far the cursor is from it.
export function riverLoud(i) {
  const far = Math.min(...HEX.filter(h => g.land[h.i] === 'water').map(h => gap(h.i, i)));
  return Math.max(0.4, 1 - Math.max(0, far - 1) * 0.12);
}

// The more a gate has suffered, the more wood flies off.
export const splintersOf = left => 1 + Math.round((1 - left / GATE_HP) * 6);
// The bell for who holds every relic: once as the last is taken, and four times when one turn is left.
export const strokesOf = held => HOLD - held.left + 1;
// Fafnir in his sleep: how often his wings beat as a turn begins. More often the nearer he is to waking, 0 while he is quiet or up.
export const wingBeats = () => (g.woken ? 0 : Math.max(0, 3 - Math.max(0, WAKES - g.turn)));
