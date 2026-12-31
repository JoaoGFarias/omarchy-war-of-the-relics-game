// The rules of War of the Relics and its computer player. No drawing in here, so all of it can be tested.
// Everything works on g, the battle. build.mjs puts this file into index.html without the word `export`.

// ---- Rules: the map ------------------------------------------------------------------------------
// Rows are offset hexes, 13 wide and 12 wide by turns, so the map looks the same from either end.
export const ROWS = 9;
export const HEX = [];
for (let r = 0; r < ROWS; r++)
  for (let c = 0; c < (r & 1 ? 12 : 13); c++)
    HEX.push({ i: HEX.length, c, r, q: c - (r - (r & 1)) / 2, x: Math.sqrt(3) * (c + (r & 1) / 2 - 6), z: 1.5 * (r - 4) });
export const at = (c, r) => HEX.find(h => h.c === c && h.r === r)?.i ?? -1;
export const gap = (a, b) => {
  const A = HEX[a];
  const B = HEX[b];
  const dq = A.q - B.q;
  const dr = A.r - B.r;
  return (Math.abs(dq) + Math.abs(dr) + Math.abs(dq + dr)) / 2;
};

export const NEAR = HEX.map(h => HEX.filter(o => gap(h.i, o.i) === 1).map(o => o.i));
export const opposite = i => HEX.length - 1 - i;
export const GATES = [at(0, 4), at(12, 4)];
export const TERRAIN = {
  plain: { cost: 1, guard: 0 },
  forest: { cost: 2, guard: 1.5 },
  hill: { cost: 2, guard: 1 },
  peak: { cost: 99, guard: 0 },
  water: { cost: 99, guard: 0 },
  shrine: { cost: 1, guard: 0 },
  gate: { cost: 99, guard: 0 },
};

export const HEAL = 3;
export const GATE_HP = 18;
export const GATE_GUARD = 4;
export const GATE_ARROW = 3;
export const KIND = {
  hero: { hp: 16, hit: 6, guard: 3, move: 4, range: 1, worth: 9 },
  warrior: { hp: 11, hit: 4, guard: 2, move: 3, range: 1, worth: 4 },
  spear: { hp: 11, hit: 3, guard: 3, move: 3, range: 1, worth: 4 },
  archer: { hp: 7, hit: 4, guard: 1, move: 3, range: 2, worth: 5 },
  rider: { hp: 10, hit: 5, guard: 1, move: 5, range: 1, worth: 5 },
  ram: { hp: 12, hit: 1, guard: 2, move: 2, range: 1, worth: 6 },
  valkyrie: { hp: 9, hit: 4, guard: 2, move: 4, range: 1, worth: 6, fly: true },
  knight: { hp: 10, hit: 4, guard: 2, move: 3, range: 1, worth: 6 },
  pegasus: { hp: 9, hit: 5, guard: 1, move: 5, range: 1, worth: 6, fly: true },
  crew: { hp: 10, hit: 4, guard: 2, move: 4, range: 1, worth: 6, swims: true },
  fafnir: { hp: 24, hit: 6, guard: 3, move: 4, range: 1, worth: 12, fly: true },
};

export const MUSTER = [
  ['hero', 1, 4],
  ['warrior', 2, 3],
  ['warrior', 2, 5],
  ['spear', 1, 5],
  ['archer', 1, 3],
  ['archer', 1, 6],
  ['rider', 1, 2],
  ['ram', 0, 5],
];
export const TALES = [
  { unique: 'valkyrie', color: 'orange' },
  { unique: 'knight', color: 'blue' },
  { unique: 'pegasus', color: 'yellow' },
  { unique: 'crew', color: 'magenta' },
];
export const DRAGON = { color: 'red' };
export const PRICE = { warrior: 4, spear: 4, archer: 5, rider: 6, ram: 6, unique: 7 };
export const FAVOUR = 4;
export const ARMY = 12;
export const WAKES = 6;
export const HOLD = 4;
export const tale = side => TALES[g.who[side]] ?? DRAGON;
export const owned = side => Object.values(g.own).filter(s => s === side).length;
export const use = battle => {
  g = battle;
};

export let g; // the battle: { turn, side, who, level, land, units, gates, own, gold, favour, hold, boost, woken, over }

export function newMap() {
  for (;;) {
    const land = HEX.map(() => 'plain');
    const set = (i, kind) => {
      land[i] = land[opposite(i)] = kind;
    };
    set(at(6, 0), 'water');
    set(at(random() < 0.5 ? 5 : 6, 2), 'water');
    set(at(5, 3), 'water');
    if (random() < 0.5) set(at(6, 3), 'water');
    set(at(6, 4), 'shrine');
    set(at(random() < 0.5 ? 5 : 6, 1), 'shrine');
    const free = HEX.slice(0, at(6, 4))
      .filter(h => land[h.i] === 'plain' && gap(h.i, GATES[0]) > 2 && gap(h.i, GATES[1]) > 2)
      .map(h => h.i);
    for (const [kind, count] of [
      ['peak', 3],
      ['forest', 10],
      ['hill', 6],
    ])
      for (let n = 0; n < count && free.length; n++) set(free.splice(Math.floor(random() * free.length), 1)[0], kind);
    land[GATES[0]] = land[GATES[1]] = 'gate';
    const reach = walk(land, GATES[1]);
    if (HEX.every(h => solid(land[h.i]) || reach[h.i] !== 99)) return land; // no hex is shut off
  }
}

export const solid = kind => TERRAIN[kind].cost === 99;
// Walking distance from everywhere to one hex, whoever stands in the way; 99 where nobody can walk.
export function walk(land, goal) {
  const far = HEX.map(() => 99);
  const open = [goal];
  far[goal] = 0;
  while (open.length) {
    const i = open.shift();
    for (const n of NEAR[i]) {
      const less = Math.min(far[n], far[i] + (i === goal ? 1 : TERRAIN[land[i]].cost));
      if (!solid(land[n]) && less !== far[n]) {
        far[n] = less;
        open.push(n);
      }
    }
  }
  return far;
}

// The same, with a distance for mountains and rivers too, for those who fly or swim.
export function field(land, goal) {
  const far = walk(land, goal);
  for (const hex of HEX) if (far[hex.i] === 99) far[hex.i] = Math.min(...NEAR[hex.i].map(n => far[n])) + 1;
  return far;
}

export function newBattle(who = [0, 1], level = 1, first = 0) {
  const units = [];
  for (const side of [0, 1])
    for (const [kind, c, r] of [...MUSTER, [TALES[who[side]].unique, 0, 3]]) {
      const i = at(c, r);
      units.push({ id: units.length, side, kind, hp: KIND[kind].hp, at: side ? opposite(i) : i, moved: false, done: false });
    }
  return {
    turn: 1,
    side: 0,
    land: newMap(),
    units,
    gates: [GATE_HP, GATE_HP],
    who,
    level,
    own: {},
    gold: [first ? 3 : 8, first ? 8 : 3],
    favour: [0, 0],
    hold: [0, 0],
    boost: null,
    woken: false,
    over: null,
  };
}

// ---- Rules: moving and fighting ------------------------------------------------------------------
export const unitAt = i => g.units.find(u => u.at === i);
export const costFor = (unit, i) => {
  const land = g.land[i];
  const k = KIND[unit.kind];
  return land === 'gate' ? 99 : k.fly || (k.swims && land === 'water') ? 1 : TERRAIN[land].cost;
};

export const paceOf = unit => KIND[unit.kind].move + (g.boost?.side === unit.side ? g.boost.move : 0);
export const beside = (unit, i) => g.units.filter(o => o.id !== unit.id && o.side === unit.side && gap(o.at, i) === 1).length;
export const wet = i => g.land[i] === 'water' || NEAR[i].some(n => g.land[n] === 'water');
export const canAct = unit => !unit.done && (!unit.moved || targets(unit, unit.at).length > 0);
// Every hex a unit can walk to, each with the hex before it. Stepping beside an enemy ends the move.
export function reachable(unit) {
  const found = new Map([[unit.at, { cost: 0, from: -1 }]]);
  if (unit.moved || unit.done) return found;
  const foe = i => {
    const o = unitAt(i);
    return o && o.side !== unit.side;
  };
  const open = [unit.at];
  while (open.length) {
    const i = open.shift();
    const here = found.get(i);
    if (i !== unit.at && NEAR[i].some(foe)) continue;
    for (const n of NEAR[i]) {
      const cost = here.cost + costFor(unit, n);
      if (cost > paceOf(unit) || (foe(n) && !KIND[unit.kind].fly) || (found.get(n)?.cost ?? 99) <= cost) continue;
      found.set(n, { cost, from: i });
      open.push(n);
    }
  }
  for (const i of [...found.keys()]) if (i !== unit.at && unitAt(i)) found.get(i).pass = true; // through a friend, not onto one
  return found;
}

export const stops = unit => {
  const all = reachable(unit);
  return [...all.keys()].filter(i => !all.get(i).pass);
};

export function pathTo(unit, goal) {
  const all = reachable(unit);
  const path = [];
  for (let i = goal; i !== -1; i = all.get(i).from) path.unshift(i);
  return path;
}

// What a unit could strike from a hex: enemies, and the enemy gate (written as { gate: side }).
export function targets(unit, from) {
  if (unit.done) return [];
  const list = g.units.filter(o => o.side !== unit.side && gap(from, o.at) <= KIND[unit.kind].range);
  if (unit.side < 2 && gap(from, GATES[1 - unit.side]) <= KIND[unit.kind].range)
    list.push({ gate: 1 - unit.side, at: GATES[1 - unit.side] });
  return list;
}

export const damage = (hit, guard) => Math.max(1, Math.round((1.5 * hit * hit) / (hit + guard)));
// The exact outcome of a fight, with no luck in it: what the player is shown is what happens.
export function forecast(unit, foe, from = unit.at) {
  const me = KIND[unit.kind];
  const far = gap(from, foe.at);
  const vigour = (hp, max) => 0.5 + (0.5 * hp) / max;
  const helpers = Math.min(2, g.units.filter(o => o.id !== unit.id && o.side === unit.side && gap(o.at, foe.at) === 1).length);
  let hit =
    me.hit * vigour(unit.hp, me.hp) +
    helpers +
    (unit.kind === 'knight' ? Math.min(2, beside(unit, from)) : 0) +
    (unit.kind === 'crew' && wet(from) ? 1 : 0) +
    (g.boost?.side === unit.side ? g.boost.hit : 0);
  if (me.range > 1 && far === 1) hit *= 0.7;
  if (foe.gate !== undefined) {
    if (unit.kind === 'ram') hit = 11 * vigour(unit.hp, me.hp) + helpers;
    const dealt = Math.min(g.gates[foe.gate], damage(hit, GATE_GUARD));
    return { dealt, left: g.gates[foe.gate] - dealt, back: 0, mine: unit.hp, helpers };
  }
  const you = KIND[foe.kind];
  if (unit.kind === 'spear' && foe.kind === 'rider') hit *= 2;
  const dealt = Math.min(foe.hp, damage(hit, you.guard + TERRAIN[g.land[foe.at]].guard));
  const left = foe.hp - dealt;
  let back = 0;
  if (left > 0 && far <= you.range) {
    let reply = you.hit * vigour(left, you.hp) * 0.8;
    if (you.range > 1 && far === 1) reply *= 0.7;
    if (foe.kind === 'spear' && unit.kind === 'rider') reply *= 2;
    back = Math.min(unit.hp, damage(reply, me.guard + TERRAIN[g.land[from]].guard));
  }
  return { dealt, left, back, mine: unit.hp - back, helpers };
}

// Each of these changes g and returns what happened, for the drawing to act out.
export function doMove(unit, goal) {
  const path = pathTo(unit, goal);
  unit.at = goal;
  unit.moved = true;
  const events = [{ type: 'move', id: unit.id, path }];
  if (g.land[goal] === 'shrine' && unit.side < 2 && g.own[goal] !== unit.side) {
    g.own[goal] = unit.side;
    events.push({ type: 'claim', at: goal, side: unit.side });
  }
  return events;
}

// A unit out of health falls, unless a Valkyrie beside it has her one rescue left.
export function fall(unit, by, events) {
  const saver = g.units.find(o => o.kind === 'valkyrie' && !o.spent && o.side === unit.side && gap(o.at, unit.at) === 1);
  if (saver) {
    saver.spent = true;
    unit.hp = 3;
    events.push({ type: 'heal', id: unit.id, hp: 3, saved: true });
    return;
  }
  g.units = g.units.filter(o => o !== unit);
  events.push({ type: 'fall', id: unit.id });
  if (by < 2) {
    g.favour[by] += unit.kind === 'fafnir' ? 3 : 1;
    if (unit.kind === 'fafnir') g.gold[by] += 10;
  }
}

export const routed = () => {
  for (const side of [0, 1]) if (!g.over && !g.units.some(o => o.side === side)) g.over = { winner: 1 - side, how: 'army' };
};

export function doAttack(unit, foe) {
  const fight = forecast(unit, foe);
  const events = [
    {
      type: 'strike',
      id: unit.id,
      to: foe.at,
      foe: foe.id,
      gate: foe.gate,
      dealt: fight.dealt,
      left: fight.left,
      far: gap(unit.at, foe.at) > 1,
    },
  ];
  unit.done = unit.moved = true;
  if (foe.gate !== undefined) {
    g.gates[foe.gate] = fight.left;
    if (!fight.left) g.over = { winner: unit.side, how: 'gate' };
    return events;
  }
  foe.hp = fight.left;
  if (!foe.hp) fall(foe, unit.side, events);
  if (fight.back) {
    unit.hp = fight.mine;
    events.push({
      type: 'strike',
      id: foe.id,
      to: unit.at,
      foe: unit.id,
      dealt: fight.back,
      left: fight.mine,
      far: gap(unit.at, foe.at) > 1,
      reply: true,
    });
  }
  if (!unit.hp) fall(unit, foe.side, events);
  routed();
  return events;
}

export function endTurn() {
  const events = [];
  g.boost = null;
  if (g.side) {
    events.push(...dragonTurn());
    if (g.over) return events;
  }
  g.side = 1 - g.side;
  if (!g.side) g.turn++;
  const side = g.side;
  const sites = g.land.filter(l => l === 'shrine').length;
  events.push({ type: 'turn', side, turn: g.turn });
  g.gold[side] += Math.max(1, 2 + owned(side) + (side && !g.level ? -1 : 0));
  g.hold[side] = owned(side) === sites ? g.hold[side] + 1 : 0;
  if (g.hold[side] >= HOLD) {
    g.over = { winner: side, how: 'relics' };
    return events;
  }
  for (const unit of g.units.filter(o => o.side === g.side)) {
    unit.moved = unit.done = false;
    if (g.land[unit.at] === 'shrine' && unit.hp < KIND[unit.kind].hp) {
      unit.hp = Math.min(KIND[unit.kind].hp, unit.hp + HEAL);
      events.push({ type: 'heal', id: unit.id, hp: unit.hp });
    }
  }
  // The gate's archers loose at the weakest enemy within two hexes.
  const mark = g.units.filter(u => u.side !== g.side && gap(u.at, GATES[g.side]) <= 2).sort((a, b) => a.hp - b.hp || a.id - b.id)[0];
  if (mark) {
    const dealt = Math.min(mark.hp, GATE_ARROW);
    mark.hp -= dealt;
    events.push({ type: 'arrow', side: g.side, to: mark.at, foe: mark.id, dealt, left: mark.hp });
    if (!mark.hp) fall(mark, g.side, events);
    routed();
  }
  return events;
}

// Fafnir wakes on turn six and falls on whoever he can hurt most, both sides alike.
export function dragonTurn() {
  if (!g.woken) {
    if (g.turn < WAKES) return [];
    g.woken = true;
    const i = [at(6, 0), at(5, 0), at(7, 0), at(4, 0), at(8, 0), at(3, 0)].find(k => !unitAt(k));
    if (i === undefined) return [];
    g.units.push({
      id: Math.max(...g.units.map(u => u.id)) + 1,
      side: 2,
      kind: 'fafnir',
      hp: KIND.fafnir.hp,
      at: i,
      moved: true,
      done: true,
    });
    return [{ type: 'wake', id: g.units.at(-1).id }];
  }
  const fafnir = g.units.find(u => u.side === 2);
  if (!fafnir) return [];
  fafnir.moved = fafnir.done = false;
  let best = null;
  for (const i of stops(fafnir))
    for (const foe of targets(fafnir, i)) {
      const fight = forecast(fafnir, foe, i);
      const v = fight.dealt + (fight.left ? 0 : 5) - fight.back * 0.6;
      if (!best || v > best.v) best = { v, i, foe };
    }
  if (!best) {
    const near = i => Math.min(...g.units.filter(u => u.side < 2).map(u => gap(i, u.at)));
    const i = stops(fafnir).sort((a, b) => near(a) - near(b))[0];
    const events = i === fafnir.at ? [] : doMove(fafnir, i);
    fafnir.done = true;
    return events;
  }
  const events = best.i === fafnir.at ? [] : doMove(fafnir, best.i);
  events.push(...doAttack(fafnir, best.foe));
  return events;
}

// Gold buys units, who stand ready beside the gate next turn. Favour, won by felling enemies, buys the legend's power.
export const musterSpot = side =>
  HEX.filter(h => gap(h.i, GATES[side]) <= 2 && !solid(g.land[h.i]) && !unitAt(h.i)).sort(
    (a, b) => gap(a.i, GATES[side]) - gap(b.i, GATES[side]),
  )[0]?.i ?? -1;
export const kindOf = (side, pick) => (pick === 'unique' ? tale(side).unique : pick);
export const canRecruit = (side, pick) =>
  g.gold[side] >= PRICE[pick] && musterSpot(side) !== -1 && g.units.filter(u => u.side === side).length < ARMY;
export function recruit(side, pick) {
  const kind = kindOf(side, pick);
  const unit = {
    id: Math.max(0, ...g.units.map(o => o.id)) + 1,
    side,
    kind,
    hp: KIND[kind].hp,
    at: musterSpot(side),
    moved: true,
    done: true,
  };
  g.gold[side] -= PRICE[pick];
  g.units.push(unit);
  return [{ type: 'join', id: unit.id }];
}

export function usePower(side) {
  if (g.favour[side] < FAVOUR) return null;
  g.favour[side] -= FAVOUR;
  const events = [{ type: 'power', side }];
  const mine = g.units.filter(u => u.side === side);
  if (g.who[side] === 0) g.boost = { side, move: 1, hit: 1 };
  if (g.who[side] === 3) g.boost = { side, move: 0, hit: 1 };
  const heal = [0, 3, 0, 1][g.who[side]];
  if (heal)
    for (const unit of mine)
      if (unit.hp < KIND[unit.kind].hp) {
        unit.hp = Math.min(KIND[unit.kind].hp, unit.hp + heal);
        events.push({ type: 'heal', id: unit.id, hp: unit.hp, quick: true });
      }
  if (g.who[side] === 2) {
    const foe = g.units.filter(u => u.side !== side).sort((a, b) => b.hp - a.hp || a.id - b.id)[0];
    const dealt = Math.min(8, foe.hp);
    foe.hp -= dealt;
    events.push({ type: 'bolt', to: foe.at, foe: foe.id, dealt, left: foe.hp });
    if (!foe.hp) fall(foe, side, events);
    routed();
  }
  return events;
}

// ---- The computer's turn -------------------------------------------------------------------------
// What a side minds: danger ahead, being hit back, and whom it is after. The gentle computer sees no danger,
// and starts with its poorest blow. The rest is for the legendary one: how it values pushing on, keeping together
// and relics, and a whim, a liking for some moves over others that changes from try to try.
export const PLAIN = { fear: 1, back: 0.7, prey: null, push: 1, pack: 1, relic: 1, whim: 0, wild: 0 };
export const CARELESS = { ...PLAIN, fear: 0, back: 0 };
const mindOf = side => (side && !g.level ? CARELESS : PLAIN);
// One unit's best plan: where to stand and whom to strike, weighing blows given, taken and risked.
export function think(unit, roads, mind = PLAIN) {
  const me = KIND[unit.kind];
  const foes = g.units.filter(o => o.side !== unit.side);
  const friends = g.units.filter(o => o.side === unit.side && o !== unit);
  const road = roads[unit.side];
  const pack = friends.length ? friends.reduce((sum, o) => sum + road[o.at], 0) / friends.length : 0;
  const raiders = foes.filter(o => gap(o.at, GATES[unit.side]) <= 4);
  let best = null;
  for (const i of stops(unit)) {
    const land = TERRAIN[g.land[i]];
    let place = -road[i] * (unit.kind === 'ram' ? 0.75 : 0.6) * mind.push + land.guard * 0.7;
    place -= Math.max(0, pack - 2.5 - road[i]) * 0.9 * mind.pack; // don't outrun the others
    if (raiders.length && unit.kind !== 'ram') place -= Math.min(...raiders.map(o => gap(i, o.at))) * 0.7;
    if (g.land[i] === 'shrine' && g.own[i] !== unit.side) place += 3.5 * mind.relic;
    if (g.own[unit.at] === unit.side && i !== unit.at && unit.kind !== 'ram') place -= 0.6;
    if (g.land[i] === 'shrine') place += Math.min(HEAL, me.hp - unit.hp) * 0.9 + 0.4;
    const risk = foes.reduce((sum, o) => sum + (gap(i, o.at) <= KIND[o.kind].move + KIND[o.kind].range - 1 ? KIND[o.kind].hit : 0), 0);
    place -=
      risk *
      mind.fear *
      (unit.kind === 'hero' ? 0.16 : unit.kind === 'archer' || unit.kind === 'ram' ? 0.12 : 0.06) *
      (1.5 - (0.5 * unit.hp) / me.hp);
    for (const foe of [null, ...targets(unit, i)]) {
      let score = place + mind.wild * liking(mind.whim, unit.id, i, foe);
      if (foe) {
        const fight = forecast(unit, foe, i);
        if (foe.gate !== undefined) score += fight.dealt * 1.5 + (fight.left ? 0 : 100);
        else
          score +=
            fight.dealt * (KIND[foe.kind].worth / 5) * (foe.kind === mind.prey ? 1.8 : 1) +
            (fight.left ? 0 : KIND[foe.kind].worth) -
            fight.back * mind.back -
            (fight.mine ? 0 : me.worth * 1.2);
        score += 1;
      }
      if (!best || score > best.score) best = { score, u: unit, goal: i, foe };
    }
  }
  return best;
}

// Between minus and plus a half, always the same for the same whim and move.
export function liking(whim, id, i, foe) {
  let h = Math.imul(whim ^ (id * 7919) ^ (i * 104729) ^ ((foe ? (foe.id ?? 99) + 1 : 0) * 1299709), 2654435761);
  h = Math.imul(h ^ (h >>> 15), 2246822519);
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296 - 0.5;
}

// The next thing the side to play does, or null when it is finished.
export function nextOrder(roads, mind = mindOf(g.side)) {
  const plans = g.units.filter(u => u.side === g.side && !u.done && !u.moved).map(u => think(u, roads, mind));
  if (!plans.length) return null;
  const blows = plans.filter(p => p.foe).sort((a, b) => b.score - a.score);
  return (mind === CARELESS ? blows.at(-1) : blows[0]) ?? plans.sort((a, b) => roads[g.side][a.u.at] - roads[g.side][b.u.at])[0];
}

// What the computer does before moving, and once everyone has moved.
export function spend() {
  const side = g.side;
  const mine = g.units.filter(u => u.side === side);
  const hurt = mine.reduce((sum, u) => sum + KIND[u.kind].hp - u.hp, 0);
  if (mine.some(u => !u.moved)) return !g.boost && (g.who[side] !== 1 || hurt > 9) ? usePower(side) : null;
  const count = kind => mine.filter(u => u.kind === kind).length;
  const want = !count('ram')
    ? 'ram'
    : !count(tale(side).unique)
      ? 'unique'
      : ['warrior', 'archer', 'spear', 'rider'].sort((a, b) => count(a) - count(b))[0];
  return canRecruit(side, want) ? recruit(side, want) : null;
}

export function carryOut({ u: unit, goal, foe }) {
  const events = goal === unit.at ? [] : doMove(unit, goal);
  if (foe) events.push(...doAttack(unit, foe));
  unit.done = unit.moved = true;
  return events;
}

// The fierce computer tries whole turns on a copy of the battle, each with other things in mind, looks at how
// the other side would answer, and keeps the turn that leaves it best off. The legendary one goes on from there:
// each further try is a change to the best so far.
export const TRIES = { 2: 16, 3: 160 };
export const PREY = ['hero', 'archer', 'rider', 'ram', null];
export const mindFor = k =>
  k ? { ...PLAIN, fear: [0.5, 1, 1.6, 2.4][k % 4], back: [0.4, 0.7, 1, 1.3][k >> 2], prey: PREY[k % 5] } : PLAIN;
// A mind a little unlike another. seed: a whole number above 0, whose luck is always the same.
export function stray(mind, seed) {
  let s = seed;
  const luck = () => {
    s = (s * 48271) % 2147483647;
    return s / 2147483647;
  };
  const near = v => v * Math.exp((luck() - 0.5) * 1.2);
  luck();
  return {
    fear: near(mind.fear),
    back: near(mind.back),
    prey: Math.floor(luck() * 10) < 3 ? PREY[Math.floor(luck() * 5)] : mind.prey,
    push: near(mind.push),
    pack: near(mind.pack),
    relic: near(mind.relic),
    whim: Math.floor(luck() * 10) < 6 || !mind.whim ? 1 + Math.floor(luck() * 1e9) : mind.whim,
    wild: luck() * 6,
  };
}

// How a battle stands for a side.
export function standing(side) {
  const other = 1 - side;
  const sign = u => (u.side === side ? 1 : u.side === other ? -1 : 0);
  if (g.over) return g.over.winner === side ? 1e4 : -1e4;
  return (
    g.units.reduce((sum, u) => sum + sign(u) * KIND[u.kind].worth * (0.45 + (0.55 * u.hp) / KIND[u.kind].hp), 0) +
    (g.gates[side] - g.gates[other]) * 0.9 +
    (owned(side) - owned(other)) * 1.5 +
    (g.hold[side] - g.hold[other]) * 3 +
    (g.gold[side] - g.gold[other]) * 0.35 +
    (g.favour[side] - g.favour[other]) * 0.8
  );
}

// Plays the rest of a turn, and tells its orders: 'spend', or { id, goal, foe }.
function playTurn(roads, mind) {
  const orders = [];
  const side = g.side;
  while (!g.over && g.side === side) {
    const order = spend() ? 'spend' : nextOrder(roads, mind);
    if (order === 'spend') orders.push(order);
    else if (order) {
      orders.push({ id: order.u.id, goal: order.goal, foe: order.foe && (order.foe.id ?? 'gate') });
      carryOut(order);
    } else endTurn();
  }
  return orders;
}

// k: which try this is. best: the mind behind the best turn so far.
export function foresee(roads, k, best) {
  const battle = g;
  const side = g.side;
  const mind = k < 16 ? mindFor(k) : stray(best, g.turn * 1000 + k);
  g = structuredClone(battle);
  const orders = playTurn(roads, mind);
  playTurn(roads);
  const worth = standing(side);
  g = battle;
  return { orders, worth, mind };
}

export function obey(order) {
  if (order === 'spend') return spend();
  const unit = g.units.find(o => o.id === order.id);
  const foe = order.foe === 'gate' ? { gate: 1 - unit.side, at: GATES[1 - unit.side] } : g.units.find(o => o.id === order.foe);
  return carryOut({ u: unit, goal: order.goal, foe });
}

// ---- Help for the player ------------------------------------------------------------------------
// The hex to strike from: the one that hurts least, then the best cover, then the shortest walk.
export const standWorth = (fight, guard, cost) => fight.dealt * 1.5 - fight.back * 2 + guard * 0.5 - cost * 0.1;
export function standFor(unit, foe) {
  const all = reachable(unit);
  return (
    stops(unit)
      .filter(i => targets(unit, i).some(t => t.at === foe.at))
      .map(i => ({ i, worth: standWorth(forecast(unit, foe, i), TERRAIN[g.land[i]].guard, all.get(i).cost) }))
      .sort((a, b) => b.worth - a.worth)[0]?.i ?? -1
  );
}

// A saved battle, or null if it isn't one worth going back to.
export function restore(s) {
  return s &&
    Array.isArray(s.who) &&
    s.own &&
    s.gold &&
    Array.isArray(s.units) &&
    s.land?.length === HEX.length &&
    s.gates?.length === 2 &&
    !s.over &&
    s.units.every(u => KIND[u.kind] && HEX[u.at])
    ? s
    : null;
}
