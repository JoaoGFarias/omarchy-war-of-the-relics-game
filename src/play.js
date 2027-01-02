// ---- Names ---------------------------------------------------------------------------------------
const heroOf = side => (side === 2 ? say('k_fafnir') : say(`hero${g.who[side]}`));
const nameOf = unit => (unit.kind === 'hero' ? heroOf(unit.side) : say(`k_${unit.kind}`));
const gateName = side => say('gateOf', { where: say(`gate${g.who[side]}`) });
const powerName = side => say(`power${g.who[side]}`);
// With their hex, for those who listen: "Archer F4".
const named = unit => `${nameOf(unit)} ${placeAt(unit.at)}`;
const sided = (side, what) => say(side ? 'foe' : 'mine', { what });
const withHp = unit => say('health', { who: named(unit), n: unit.hp, all: KIND[unit.kind].hp });
const gateHp = side => say('health', { who: `${gateName(side)} ${placeAt(GATES[side])}`, n: g.gates[side], all: GATE_HP });

// ---- Acting out what happened --------------------------------------------------------------------
let scenes = [];
let clock = 0; // steps still to be acted out: { time, start, run(0..1), end }
const step = (time, more = {}) => scenes.push({ time, at: 0, ...more });
const spot = i => new THREE.Vector3(HEX[i].x, heightAt(i), HEX[i].z);
const turnTo = (view, from, to) => {
  view.face = Math.atan2(to.x - from.x, to.z - from.z);
};

function pop(i, text) {
  const el = document.createElement('div');
  const p = spot(i);
  p.y += 1.6;
  p.project(camera);
  el.className = 'pop';
  el.textContent = text;
  el.style.left = `${((p.x + 1) / 2) * innerWidth}px`;
  el.style.top = `${((1 - p.y) / 2) * innerHeight}px`;
  $('tags').append(el);
  setTimeout(() => el.remove(), 1100);
}

function struck(event) {
  const view = event.gate !== undefined ? gateViews[event.gate] : views.get(event.foe);
  const p = spot(event.to);
  if (!view) return;
  view.hp = event.left;
  view.jolt = 1;
  showHp(view);
  pop(event.to, `-${event.dealt}`);
  const heavy = event.dealt > 5 || event.gate !== undefined;
  burst(p.x, p.y + 0.6, p.z, event.gate !== undefined ? PALETTE.foreground : PALETTE.red, heavy ? 26 : 14, heavy ? 4 : 3);
  shake = heavy ? 0.22 : 0.08;
  if (!event.left && event.dealt > 4) slow = 0.28;
  if (event.gate !== undefined) return gateBlow(event.dealt, event.left, event.to);
  noise(heavy ? 0.3 : 0.14, heavy ? 0.35 : 0.22, heavy ? 500 : 1500);
  if (!event.far) sound(620, 0.09, 'triangle', 240, 0.1);
}

function fly(from, event) {
  const a = from.clone();
  const b = spot(event.to);
  a.y += 0.8;
  b.y += 0.6;
  const high = 0.5 + a.distanceTo(b) * 0.16;
  const where = k => new THREE.Vector3().lerpVectors(a, b, k).setY(lerp(a.y, b.y, k) + Math.sin(k * Math.PI) * high);
  step(0.3, {
    start() {
      arrow.visible = true;
      noise(0.1, 0.1, 3500);
    },
    run(k) {
      arrow.position.copy(where(k));
      if (k < 0.95) arrow.lookAt(where(k + 0.05));
    },
    end() {
      arrow.visible = false;
      struck(event);
    },
  });
  step(0.22);
}

function act(events) {
  const news = report(events);
  const held = holding();
  for (const event of events) {
    if (event.left === 0 && event.gate === undefined) lastBlow = event.to;
    if (event.type === 'move') {
      for (let n = 1; n < event.path.length; n++) {
        const a = spot(event.path[n - 1]);
        const b = spot(event.path[n]);
        step(0.15, {
          start() {
            turnTo(views.get(event.id), a, b);
            march(views.get(event.id).kind, event.path[n]);
          },
          run(k) {
            const p = views.get(event.id).group.position;
            p.lerpVectors(a, b, k);
            p.y += Math.sin(k * Math.PI) * 0.16;
          },
        });
      }
    } else if (event.type === 'strike') {
      const to = spot(event.to);
      const from = spot(unitSpot(event, events));
      step(0.01, {
        start() {
          turnTo(views.get(event.id), from, to);
          const foe = views.get(event.foe);
          if (foe && !event.reply) turnTo(foe, to, from);
        },
      });
      if (event.far) fly(from, event);
      else {
        step(0.12, {
          run(k) {
            views.get(event.id).group.position.lerpVectors(from, to, k * k * 0.45);
          },
          end() {
            struck(event);
          },
        });
        step(0.24, {
          run(k) {
            views.get(event.id).group.position.lerpVectors(from, to, (1 - k) * 0.45);
          },
        });
      }
    } else if (event.type === 'arrow') {
      step(0.35);
      fly(spot(GATES[event.side]).setY(0.9), event);
    } else if (event.type === 'fall')
      step(0.4, {
        start() {
          views.get(event.id).tag.style.opacity = 0;
          fallSound(views.get(event.id).kind, sideAt(views.get(event.id).group.position.x));
        },
        run(k) {
          const view = views.get(event.id);
          view.body.rotation.x = -k * 1.5;
          view.group.scale.setScalar(1 - k * k * 0.9);
        },
        end() {
          const view = views.get(event.id);
          const p = view.group.position;
          burst(p.x, p.y + 0.3, p.z, tale(view.side).color, 24, 2.6);
          dropView(event.id);
          if (view.side === 2) {
            slow = 0.8;
            shake = 0.7;
          }
        },
      });
    else if (event.type === 'claim') {
      step(0.35, {
        start() {
          const relic = relics.get(event.at);
          const p = spot(event.at);
          paintRelics(event.at, event.side);
          relic.userData.pop = 1;
          burst(p.x, p.y + 1.3, p.z, tale(event.side).color, 26, 2.6);
          [523, 659, 880].forEach((f, i) => setTimeout(() => sound(f, 0.25, 'triangle', f, 0.13), i * 80));
        },
      });
      if (held?.side === event.side) step(1.6, { start: () => showHold(held) });
    } else if (event.type === 'join')
      step(0.3, {
        start() {
          const unit = g.units.find(o => o.id === event.id);
          if (unit && !views.has(unit.id)) addView(unit);
          const view = views.get(event.id);
          if (view) burst(view.group.position.x, 0.4, view.group.position.z, tale(view.side).color, 18, 2.2);
          sound(330, 0.2, 'triangle', 495, 0.14);
        },
        run(k) {
          const view = views.get(event.id);
          if (view) view.group.scale.setScalar(0.3 + 0.7 * k);
        },
      });
    else if (event.type === 'power')
      step(1.1, {
        start() {
          tell(powerName(event.side));
          herald(powerName(event.side), event.side);
          shake = 0.25;
          for (const v of views.values())
            if (v.side === event.side) burst(v.group.position.x, 0.5, v.group.position.z, tale(event.side).color, 9, 2.4);
          powerSound(event.side);
        },
      });
    else if (event.type === 'bolt')
      step(0.35, {
        start() {
          const p = spot(event.to);
          bolt.position.set(p.x, 0, p.z);
          bolt.visible = true;
          struck({ ...event, far: true });
          thunder(event.to);
          shake = 0.5;
        },
        run(k) {
          bolt.scale.x = bolt.scale.z = 1 - k * 0.7;
        },
        end() {
          bolt.visible = false;
        },
      });
    else if (event.type === 'wake') {
      const unit = g.units.find(o => o.id === event.id);
      const a = new THREE.Vector3(-1, 0.1, -9.8);
      const b = spot(unit.at);
      if (!calm()) step(0.9, { start: () => goNear(-0.6, 0.8, -7.4, 0.55) });
      step(1.9, {
        start() {
          // read out at once, with where he is and what he does
          urge(sentences([say('wakes'), placeAt(unit.at), say('n_fafnir')], LANG));
          herald(say('wakes'), 2, { seconds: 3.4, more: say('n_fafnir'), big: true });
          dragonBeast.visible = false;
          addView(unit);
          shake = 0.8;
          noise(1.6, 0.5, 300);
          sound(70, 1.4, 'sawtooth', 130, 0.16);
          roar([62, 74, 128, 96], 1.7, 0.5);
          burst(-1, 0, -9.6, PALETTE.yellow, 70, 5);
        },
        run(k) {
          const p = views.get(event.id).group.position;
          p.lerpVectors(a, b, k * k * (3 - 2 * k));
          p.y += Math.sin(k * Math.PI) * 2.6;
        },
        end() {
          shake = 0.4;
          noise(0.4, 0.4, 400);
        },
      });
      step(0.8, { end: goBack });
    } else if (event.type === 'heal')
      step(event.quick ? 0.08 : 0.3, {
        start() {
          const view = views.get(event.id);
          const p = view.group.position;
          view.hp = event.hp;
          showHp(view);
          if (event.saved) pop(g.units.find(u => u.id === event.id)?.at ?? cursor, say('saved'));
          burst(p.x, p.y + 0.5, p.z, PALETTE.green, 14, 1.8);
          sound(660, 0.25, 'sine', 990, 0.12);
        },
      });
    else if (event.type === 'turn')
      step(0.75, {
        start() {
          const whose = event.side ? say('theirTurn', { who: heroOf(1) }) : say('turn', { n: event.turn });
          tell(whose);
          turnSign(whose, event.side);
          if (held?.side === event.side && !g.over) showHold(held);
          if (!event.side) tell(news);
          warHorn(g.who[event.side], event.side);
          if (event.side) return;
          coins(2 + owned(0));
          wingsInSleep();
        },
      });
  }
}

// The same in words, for those who can't see it: at once what the player's own orders did, but the enemy's whole turn
// only as it ends, in a few lines. Returns those lines.
// All relics in one hand. The line at the edge stays; its words are read out as it changes.
function showHold(held) {
  herald(holdText(held), held.side, { seconds: 2.2, big: true });
  holdBell(held);
}

let foeTurn = []; // what has happened in the enemy's turn so far
const MOST = 3;
const several = (key, names) =>
  names.length
    ? say(key, { list: listed([...names.slice(0, MOST), names.length > MOST && say('more', { n: names.length - MOST })], LANG) })
    : '';
function report(events) {
  for (const unit of g.units) gone.set(unit.id, { kind: unit.kind, side: unit.side });
  for (const event of events)
    if (event.type === 'fall') {
      g.lost ??= [0, 0];
      const side = gone.get(event.id)?.side;
      if (side < 2) g.lost[side]++;
    }
  if (g.side || foeTurn.length) {
    foeTurn.push(...events);
    if (g.side) return '';
    const news = newsOf(foeTurn, gone);
    foeTurn = [];
    return sentences(
      [
        several('lost', news.lost.map(nameOf)),
        ...news.fallen.map(u => say('falls', { who: sided(u.side, nameOf(u)) })),
        several('nowHurt', news.hurt.map(withHp)),
        several('nowHealed', news.healed.map(withHp)),
        news.gate && gateHp(0),
        several('taken', news.taken.map(placeAt)),
        ...outlook(),
      ],
      LANG,
    );
  }
  const who = id => {
    const unit = g.units.find(o => o.id === id);
    const was = gone.get(id);
    return unit ? sided(unit.side, named(unit)) : was ? sided(was.side, nameOf(was)) : '';
  };
  const lines = [];
  for (const event of events) {
    if (event.type === 'fall') lines.push(say('falls', { who: who(event.id) }));
    else if (['strike', 'arrow', 'bolt'].includes(event.type) && event.left)
      lines.push(
        say('struck', { who: event.gate !== undefined ? gateName(event.gate) : who(event.foe), n: event.dealt, left: event.left }),
      );
    else if (event.type === 'claim') lines.push(say('claims', { who: heroOf(event.side) }));
    else if (event.type === 'join') lines.push(say('joins', { who: who(event.id) }));
  }
  const healed = events
    .filter(e => e.type === 'heal')
    .map(e => g.units.find(u => u.id === e.id))
    .filter(Boolean);
  lines.push(several('nowHealed', healed.map(withHp)));
  const text = sentences(lines, LANG);
  if (text) tell(text);
  return '';
}

// What to think about next: whom you can strike, and who is close to your gate though out of reach.
function outlook() {
  const near = inReach();
  const gate = atGate().filter(u => !near.includes(u));
  const first = nearestFirst(GATES[0])[0];
  return [
    several('inReach', near.map(withHp)),
    several('nearGate', gate.map(named)),
    !near.length && !gate.length && first && say('nearest', { who: named(first) }),
  ];
}

const gone = new Map(); // units by id, kept after they fall
// Where the striker stands: a blow and its reply name each other's hexes.
function unitSpot(e, events) {
  const k = events.indexOf(e);
  const other = e.reply
    ? events[events.slice(0, k).findLastIndex(o => o.type === 'strike')]
    : events.slice(k + 1).find(o => o.type === 'strike' && o.reply && o.id === e.foe);
  if (other) return other.to;
  return g.units.find(u => u.id === e.id).at;
}

// ---- A round -------------------------------------------------------------------------------------
let cursor = 0;
let chosen = null;
let marks = new Map();
let before = null;
let roads;
let fresh = false;
let wantEnd = false;
let wantUndo = false;
let thinkWait = 0;
let lastPointer = new THREE.Vector2(9, 9);
let dirty = true;
let closing = 0;
let shop = false;
let shopAt = 0;
let wantUnit = null;
let wantPower = false;
let lastSide = -1;
let plan = null;
let tried = 0;
let foreseen = null; // the computer's orders, how many turns it has tried, and the best of them
let side_ = clamp(saved.get('legend', 0) | 0, 0, 3);
let level_ = clamp(saved.get('level', 1) | 0, 0, 3);
let preview_ = null;
const relicPaint = new Map();
function paintRelics(only, side) {
  for (const [i, relic] of relics) {
    const owner = i === only ? side : only === undefined ? g.own[i] : null;
    if (owner === null) continue;
    if (owner === undefined) {
      relic.material = surfaces.relic;
      relic.clear();
      continue;
    }
    const legend = g.who[owner];
    if (!relicPaint.has(legend))
      relicPaint.set(
        legend,
        new THREE.MeshStandardMaterial({
          color: TALES[legend].color,
          emissive: TALES[legend].color,
          emissiveIntensity: 0.9,
          roughness: 0.2,
        }),
      );
    relic.material = relicPaint.get(legend);
    relic.clear();
    put(relic, owner ? shapes.angles : shapes.hoop, relic.material, 0, 0, 0, false);
  }
}

// The fastest win is kept for each level; one from before there were such goes to the middle one.
const fastest = { 1: saved.get('best', undefined), ...saved.get('fastest', {}) };
function showBest() {
  best = fastest[g.level] ?? null;
  put_('best', best === null ? '—' : formatScore(best));
}

function chooseSide(n) {
  side_ = n;
  saved.set('legend', n);
  fresh = true;
  reset();
  urge(sentences([say(`t${n}`), ...$('versus').textContent.split('\n')], LANG));
  sound(440 + n * 60, 0.1, 'triangle', 520 + n * 60, 0.12);
}

function chooseLevel(n) {
  level_ = clamp(n, 0, 3);
  saved.set('level', level_);
  fresh = true;
  reset();
  urge(sentences([$('levels').children[level_].textContent, $('level-says').textContent], LANG));
  sound(400 + n * 90, 0.08, 'triangle', 400 + n * 90, 0.12);
}

const keep = () => {
  if (!FIXED_SEED) g.over ? saved.remove('state') : saved.set('state', g);
};

function reset() {
  const waiting = FIXED_SEED ? null : restore(saved.get('state', null));
  const old = fresh ? null : waiting;
  const looking = state !== 'playing';
  fresh = false;
  if (old) g = old;
  else if (!looking || !preview_ || preview_.over || preview_.who[0] !== side_ || preview_.level !== level_) {
    const others = [0, 1, 2, 3].filter(n => n !== side_);
    g = newBattle([side_, FIXED_SEED ? others[0] : others[Math.floor(random() * 3)]], level_);
  } else g = preview_;
  plan = null;
  tried = 0;
  foreseen = null;
  gone.clear();
  foeTurn = [];
  preview_ = looking && !old ? g : null;
  shop = false;
  wantUnit = null;
  wantPower = false;
  roads = [field(g.land, GATES[1]), field(g.land, GATES[0])];
  scenes = [];
  lastPointer.copy(pointer);
  chosen = before = null;
  wantEnd = wantUndo = false;
  closing = 0;
  arrow.visible = false;
  clearEnding();
  drawLand();
  syncViews();
  paintRelics();
  cursor = g.units.find(u => !u.side)?.at ?? GATES[0];
  score = g.turn;
  dirty = true;
  $('resume').hidden = !waiting;
  $('begin').hidden = !!waiting;
  put_(
    'versus',
    [
      say('versus', { a: heroOf(0), b: heroOf(1) }),
      say('colon', { a: powerName(0), b: say(`says${g.who[0]}`) }),
      say('colon', { a: say(`k_${tale(0).unique}`), b: say(`n_${tale(0).unique}`) }),
    ].join('\n'),
  );
  put_('level-says', say(['gentleSays', 'evenSays', 'fierceSays', 'legendarySays'][g.level]));
  showBest();
  [...$('legends').children].forEach((b, n) => {
    b.classList.toggle('on', n === g.who[0]);
    b.setAttribute('aria-pressed', n === g.who[0]);
  });
  [...$('levels').children].forEach((b, n) => {
    b.classList.toggle('on', n === g.level);
    b.setAttribute('aria-pressed', n === g.level);
  });
}

function screenInput(key) {
  const n = ['Digit1', 'Digit2', 'Digit3', 'Digit4'].indexOf(key);
  if (n >= 0) {
    chooseSide(n);
    return true;
  }
  if (key === 'ArrowLeft' || key === 'a') {
    chooseLevel(level_ - 1);
    return true;
  }
  if (key === 'ArrowRight' || key === 'd') {
    chooseLevel(level_ + 1);
    return true;
  }
  if (key !== 'n') return false;
  saved.remove('state');
  startRound();
  return true;
}

function finish() {
  const { winner, how } = g.over;
  score = g.turn;
  keep();
  chosen = null;
  dirty = true;
  const title = say(winner ? (how === 'yield' ? 'yielded' : 'defeat') : 'victory');
  const why = say((winner ? 'lost' : 'won') + how[0].toUpperCase() + how.slice(1), { who: heroOf(1) });
  const [mine, theirs] = g.lost ?? [0, 0];
  const detail = [why, say('after', { n: g.turn }), say('fallen', { mine, theirs })].join('\n');
  (winner ? [330, 262, 196] : [392, 494, 587, 784]).forEach((f, i) => setTimeout(() => sound(f, 0.5, 'triangle', f, 0.16), i * 140));
  showBest();
  endRound(!winner, { title, detail });
  if (best !== null) {
    fastest[g.level] = best;
    saved.set('fastest', fastest);
  }
}

function choose(unit) {
  chosen = unit;
  dirty = true;
  if (!unit) return;
  sound(520, 0.06, 'triangle', 640, 0.1);
  urge(sentences([withHp(unit), several('inReach', inReach([unit]).map(named)) || say('noneInReach')], LANG));
}

const foeAt = i => {
  const unit = unitAt(i);
  return unit ? (unit.side ? unit : null) : i === GATES[1] ? { gate: 1, at: i } : null;
};

function mark() {
  dirty = false;
  marks = new Map();
  if (state !== 'playing' || g.side || scenes.length || g.over) return;
  if (chosen) {
    const spots = stops(chosen);
    for (const i of spots) if (i !== chosen.at) marks.set(i, 'move');
    for (const i of spots) for (const t of targets(chosen, i)) marks.set(t.at, 'hit');
    return;
  }
  const unit = unitAt(cursor);
  if (!unit?.side) return;
  for (const i of stops({ ...unit, moved: false, done: false }))
    for (const hex of HEX) if (gap(i, hex.i) <= KIND[unit.kind].range && TERRAIN[g.land[hex.i]].cost < 9) marks.set(hex.i, 'threat');
}

const refuse = why => {
  sound(160, 0.12, 'square', 120, 0.06);
  tell(why);
  herald(why, 0, { seconds: 1.6 });
};

function press(i) {
  const unit = unitAt(i);
  const foe = foeAt(i);
  if (chosen && foe) {
    const stand = standFor(chosen, foe);
    if (stand < 0) return refuse(listed(info(i).flat(), LANG));
    before = null;
    const events = stand === chosen.at ? [] : doMove(chosen, stand);
    events.push(...doAttack(chosen, foe));
    act(events);
    choose(null);
    keep();
    return;
  }
  if (chosen && marks.get(i) === 'move') {
    before = JSON.stringify(g);
    act(doMove(chosen, i));
    keep();
    dirty = true;
    if (!targets(chosen, i).length) choose(null);
    return;
  }
  if (unit && !unit.side && unit !== chosen && canAct(unit)) return choose(unit);
  if (chosen) return choose(null);
  if (unit && !unit.side) refuse(say('hasActed', { who: nameOf(unit) }));
}

function nextUnit() {
  const mine = g.units.filter(u => !u.side && canAct(u));
  if (!mine.length) return;
  const next = nextOf(
    mine.map(u => u.at),
    cursor,
  );
  choose(null);
  goTo(next, false);
  choose(unitAt(next));
}

function pointAt(i) {
  if (i !== cursor) {
    cursor = i;
    dirty = true;
    sound(900, 0.02, 'triangle', 900, 0.03);
  }
}

// The cursor goes somewhere by key. If a button below the map was in focus, the map is now, so that Space acts on the hex.
function goTo(i, aloud = true) {
  shop = false;
  pointAt(i);
  if (dirty) mark();
  if (_reading || document.activeElement?.closest('#foot')) $('mirror').children[i]?.focus({ preventScroll: true });
  else if (aloud) urge(hexSays(i));
}

// The recruit list has the focus while it is open, so that Space buys what is lit; then whatever had it before.
let shopFrom = null;
function openShop(open) {
  if (open === shop) return;
  if (open) shopFrom = document.activeElement;
  shop = open;
}

function showShop(open) {
  if ($('shop').hidden === !open) return;
  $('shop').hidden = !open;
  if (open) $('shop').children[shopAt].focus({ preventScroll: true });
  else if (!shop && (document.activeElement === document.body || $('shop').contains(document.activeElement))) {
    document.activeElement.blur();
    if (shopFrom?.isConnected) shopFrom.focus({ preventScroll: true });
  }
}

function runScene(dt) {
  const s = scenes[0];
  if (!s.at) s.start?.();
  s.at += dt;
  s.run?.(Math.min(1, s.at / s.time));
  if (s.at >= s.time) {
    s.end?.();
    scenes.shift();
    if (!scenes.length) dirty = true;
  }
}

function recruitUnit() {
  const pick = wantUnit;
  wantUnit = null;
  if (canRecruit(0, pick)) {
    act(recruit(0, pick));
    before = null;
    choose(null);
    keep();
  } else refuse(say(g.gold[0] < PRICE[pick] ? 'noGold' : 'noRoom'));
}

function callPower() {
  wantPower = false;
  const events = g.boost ? null : usePower(0);
  if (events) {
    act(events);
    before = null;
    choose(null);
    keep();
  } else refuse(g.boost ? say('powerUsed') : say('costs', { what: powerName(0), n: FAVOUR }));
}

function stepBack() {
  g = JSON.parse(before);
  before = null;
  chosen = null;
  syncViews();
  paintRelics();
  dirty = true;
  keep();
  sound(500, 0.1, 'triangle', 300, 0.08);
}

function update(dt) {
  if (wasPressed('info') && !g.over) urge(standingNow());
  if (slow > 0) {
    slow -= dt;
    dt *= 0.3;
  }
  if (scenes.length) {
    runScene(dt);
    wantEnd = wantUndo = false;
    return;
  }
  if (g.over) {
    closing += dt;
    if (closing > 0.15) finish();
    return;
  }
  if (g.side) {
    thinkWait += dt;
    if (thinkWait < 0.12) return;
    thinkWait = 0;
    if (g.level > 1 && !plan) {
      // one whole turn tried in each step, so the picture goes on
      const next = foresee(roads, tried++, foreseen?.mind);
      if (!foreseen || next.worth > foreseen.worth) foreseen = next;
      thinkWait = g.level === 3 ? 0.115 : 0.1;
      if (tried < TRIES[g.level]) return;
      plan = foreseen.orders;
      log('info', 'thought', { worth: Math.round(foreseen.worth), orders: plan.length });
      tried = 0;
      foreseen = null;
    }
    if (plan) {
      const order = plan.shift();
      act(order ? obey(order) : endTurn());
      if (g.side === 0) plan = null;
    } else {
      const extra = spend();
      const order = extra ? null : nextOrder(roads);
      act(extra ?? (order ? carryOut(order) : endTurn()));
    }
    score = g.turn;
    before = null;
    keep();
    dirty = true;
    return;
  }
  const hex = HEX[cursor];
  const go = (c, r) => {
    r = clamp(r, 0, ROWS - 1);
    goTo(at(clamp(c, 0, r & 1 ? 11 : 12), r));
  };
  const wares = Object.keys(PRICE);
  const along = shop ? (wasPressed('right') || wasPressed('down') ? 1 : 0) - (wasPressed('left') || wasPressed('up') ? 1 : 0) : 0;
  const buy = shop && wasPressed('action');
  if (along) {
    shopAt = (shopAt + along + wares.length) % wares.length;
    offer();
  } else if (buy) wantUnit = wares[shopAt];
  else if (shop) {
    if (wasPressed('undo')) {
      openShop(false);
      return;
    }
  } else if (wasPressed('left')) go(hex.c - 1, hex.r);
  else if (wasPressed('right')) go(hex.c + 1, hex.r);
  else if (wasPressed('up')) go(hex.c, hex.r - 1);
  else if (wasPressed('down')) go(hex.c, hex.r + 1);
  if (pointer.distanceTo(lastPointer) > 0.002) {
    lastPointer.copy(pointer);
    const p = pickPlane(0.1);
    const near = p && HEX.find(o => Math.hypot(o.x - p.x, o.z - p.z) < 0.87);
    if (near) pointAt(near.i);
  }
  if (dirty) mark();
  const key = ['one', 'two', 'three', 'four', 'five', 'six'].findIndex(k => wasPressed(k));
  if (key >= 0) wantUnit = Object.keys(PRICE)[key];
  if (wasPressed('recruit')) openShop(!shop);
  if (wasPressed('look')) {
    names = !names;
    if (names && !_reading) urge(hexSays(cursor));
  }
  if (wasPressed('foe')) {
    const list = nearestFirst(chosen ? chosen.at : GATES[0]);
    if (list.length)
      goTo(
        nextOf(
          list.map(u => u.at),
          cursor,
        ),
      );
    return;
  }
  if (wantUnit) {
    recruitUnit();
    return;
  }
  if (wasPressed('power') || wantPower) {
    callPower();
    return;
  }
  if (wasPressed('next')) nextUnit();
  else if (wasPressed('action') || wasClicked(0)) press(cursor);
  else if (wasClicked(2)) choose(null);
  else if (wasPressed('undo') && chosen && !chosen.moved) {
    choose(null);
    sound(500, 0.06, 'triangle', 400, 0.06);
  } // B on a gamepad: let go first
  else if ((wasPressed('undo') || wantUndo) && before) {
    stepBack();
  } else if (wasPressed('end') || wantEnd) {
    shop = false;
    choose(null);
    before = null;
    act(endTurn());
    keep();
  }
  wantEnd = wantUndo = false;
}

// The unit in the recruit list that left, right and Space are at: in focus, so it is read out.
function offer() {
  sound(300, 0.025, 'triangle', 300, 0.05);
  $('shop').children[shopAt].focus({ preventScroll: true });
}

// How the battle stands, read out when asked for.
const standingNow = () =>
  sentences(
    [
      say('turn', { n: g.turn }),
      gateHp(0),
      gateHp(1),
      ...['gold', 'favour', 'sites', 'omen', 'ready'].map(id => $(id).textContent),
      ...outlook(),
      hexSays(cursor),
      !(chosen && foeAt(cursor)) && listed(info()[1], LANG),
    ],
    LANG,
  );
// Each hex in words, as the mirror for screen readers shows them. One that can be hit says what the blow would do.
let names = false; // whether the hexes show their names, with L
function hexSays(i) {
  const unit = unitAt(i);
  const side = GATES.indexOf(i);
  const kind = marks.get(i);
  const land = say(`l_${g.land[i]}`);
  return listed(
    [
      unit ? sided(unit.side, withHp(unit)) : side >= 0 ? sided(side, gateHp(side)) : `${land} ${placeAt(i)}`,
      unit && land,
      g.land[i] === 'shrine' && holder(i),
      kind === 'move' && say('canGo'),
      ...(kind === 'hit' ? [say('canHit'), ...info(i).flat()] : []),
    ],
    LANG,
  );
}

const holder = i => say(g.own[i] === undefined ? 'free' : g.own[i] ? 'theirs' : 'yours');
const hexes = () => HEX.map(h => hexSays(h.i));
const myTurn = () => state === 'playing' && !g.side && !scenes.length && !g.over;
// Giving up takes a second press, at least 0.4 s after the first. 5 seconds, or leaving the pause screen, takes the
// question back. A held key or button counts for nothing.
let givingUp = null;
function takeBack() {
  if (!givingUp) return;
  clearTimeout(givingUp.timer);
  givingUp = null;
  fill($('yield'), 'giveUp');
}

function sureToGiveUp() {
  if (!givingUp) {
    givingUp = { at: performance.now(), timer: setTimeout(takeBack, 5000) };
    fill($('yield'), 'giveUpSure');
    urge(spoken('giveUpSure'));
    return false;
  }
  if (performance.now() - givingUp.at < 400) return false;
  takeBack();
  return true;
}

new MutationObserver(() => $('paused').classList.contains('show') || takeBack()).observe($('paused'), { attributeFilter: ['class'] });
$('yield').addEventListener('keydown', e => {
  if (e.repeat) e.preventDefault();
});

function giveUp() {
  if (state !== 'paused' || !sureToGiveUp()) return;
  show('playing');
  g.over = { winner: 1, how: 'yield' };
  finish();
}

$('yield').onclick = giveUp;
addEventListener('keydown', e => {
  if (e.key.toLowerCase() === 'g' && !e.repeat && !e.ctrlKey && !e.altKey && !e.metaKey) giveUp();
});

// ---- Drawing -------------------------------------------------------------------------------------
const screenSpot = new THREE.Vector3();
function placeTag(view, base) {
  screenSpot.set(base.x, base.y, base.z + 0.62).project(camera);
  view.tag.style.transform = `translate(${(((screenSpot.x + 1) / 2) * innerWidth).toFixed(1)}px, ${(((1 - screenSpot.y) / 2) * innerHeight).toFixed(1)}px) translate(-50%, -45%)`;
}

// What the panel says of a hex, or of the blow the chosen unit would strike there: a heading, and the rest in parts.
function info(i = cursor) {
  const unit = unitAt(i);
  const foe = foeAt(i);
  const land = TERRAIN[g.land[i]];
  if (chosen && foe && !g.side && !scenes.length) {
    const stand = standFor(chosen, foe);
    const gate = foe.gate !== undefined;
    const who = gate ? say('l_gate') : nameOf(foe);
    if (stand < 0) return [say('cantReach', { who: nameOf(chosen) }), [say('closer')]];
    const fight = forecast(chosen, foe, stand);
    return [
      say(fight.left ? 'hitLeft' : gate ? 'hitBreaks' : 'hitFells', { who, n: fight.dealt, left: fight.left }),
      [fight.back ? say('hitBack', { n: fight.back }) : say('noBack'), fight.helpers && say('helpers', { n: fight.helpers })].filter(
        Boolean,
      ),
    ];
  }
  const cover = land.guard ? say('cover', { n: land.guard }) : '';
  const name = say(`l_${g.land[i]}`);
  if (unit) {
    const k = KIND[unit.kind];
    return [
      `${nameOf(unit)}  ${unit.hp}/${k.hp}`,
      [
        say('stats', {
          hit: k.hit,
          guard: k.guard,
          move: k.move,
          note: say(unit.kind === 'hero' && unit.side ? 'n_foeHero' : `n_${unit.kind}`),
        }),
        cover && `${name} ${cover}`,
      ].filter(Boolean),
    ];
  }
  if (g.land[i] === 'gate') {
    const side = i === GATES[1] ? 1 : 0;
    return [`${gateName(side)}  ${g.gates[side]}/${GATE_HP}`, [say(side ? 'gateTheirs' : 'gateYours')]];
  }
  return [
    name,
    land.cost > 9
      ? [say('noWay')]
      : [say('enter', { n: land.cost }), cover, ...(g.land[i] === 'shrine' ? [holder(i), say('pays', { n: HEAL })] : [])].filter(Boolean),
  ];
}

let lastInfo = '';
let hadFavour = null; // whether the power could be called a moment ago; null outside a battle
let frames = 0;
function money(mine) {
  const sites = relics.size;
  const held = holding();
  const wake = WAKES - g.turn;
  put_('gold', say('gold', { n: g.gold[0], more: 2 + owned(0) }));
  put_('favour', say('favour', { n: g.favour[0] }));
  put_('sites', say('sites', { n: owned(0), all: sites, them: owned(1) }));
  const omen = held ? holdText(held) : !g.woken && wake <= 2 ? (wake < 1 ? say('stirsNow') : say('stirs', { n: wake })) : '';
  if (omen && omen !== $('omen').textContent && !g.over) (held && state === 'playing' ? urge : tell)(omen);
  $('omen').style.setProperty('--side', held ? tale(held.side).color : PALETTE.yellow);
  $('omen').classList.toggle('held', !!held);
  put_('omen', omen);
  $('omen').hidden = !omen;
  Object.keys(PRICE).forEach((pick, n) => {
    const b = $('shop').children[n];
    if (!b.firstChild) b.innerHTML = '<b></b><span></span>';
    b.firstChild.textContent = `${n + 1} ${say(`k_${kindOf(0, pick)}`)}`;
    b.lastChild.textContent = say('price', { n: PRICE[pick] });
    b.title = say(`n_${kindOf(0, pick)}`);
    b.setAttribute('aria-label', sentences([listed([b.firstChild.textContent, b.lastChild.textContent], LANG), b.title], LANG));
    b.setAttribute('aria-disabled', !canRecruit(0, pick));
    b.classList.toggle('at', n === shopAt);
  });
  showShop(shop && mine);
  const able = g.favour[0] >= FAVOUR && !g.boost;
  if (able && hadFavour === false) favourFull();
  hadFavour = state === 'playing' ? able : null;
  $('power').disabled = !mine || !able;
  $('power').classList.toggle('call', mine && able);
  put_('power-name', powerName(0));
  $('power').title = say('costs', { what: say(`says${g.who[0]}`), n: FAVOUR });
  $('recruit').disabled = !mine;
  $('recruit').classList.toggle('call', mine && !shop && Object.keys(PRICE).some(p => canRecruit(0, p)));
}

let begun = false; // Where the chosen unit may go, whom it may hit, and where it would be in danger.
function drawSigns(mine) {
  glowPool.forEach((o, i) => {
    const kind = marks.get(i);
    o.visible = mine && !!kind;
    if (o.visible) {
      o.position.y = heightAt(i) + 0.03;
      [o.children[0].material, o.children[1].material] = surfaces.mark[kind];
      const sign = o.children[2];
      sign.visible = kind !== 'threat';
      sign.geometry = kind === 'hit' ? shapes.claws : shapes.dot;
      sign.material = surfaces.mark[kind][1];
    }
  });
}

// A ring under each unit that can still act.
function drawRings(ready) {
  readyRings.forEach((r, i) => {
    const unit = ready[i];
    r.visible = !!unit;
    if (unit) {
      r.position.set(HEX[unit.at].x, heightAt(unit.at) + 0.05, HEX[unit.at].z);
      r.scale.setScalar(unit === chosen ? 1.12 + Math.sin(clock * 8) * 0.06 : 1);
    }
  });
}

function drawUnits(dt, mine, ready) {
  for (const [id, v] of views) {
    v.jolt = Math.max(0, v.jolt - dt * 4);
    if (!scenes.length) v.face = v.idle;
    const turn = Math.atan2(Math.sin(v.face - v.body.rotation.y), Math.cos(v.face - v.body.rotation.y));
    v.body.rotation.y += turn * Math.min(1, dt * 14);
    v.body.position.x = Math.sin(v.jolt * 22) * v.jolt * 0.09;
    v.body.scale.y = FIGURE * (1 + (calm() ? 0 : Math.sin(clock * 2.4 + id) * 0.012));
    v.body.position.y = damp(v.body.position.y, chosen?.id === id ? 0.27 : 0.12, 14, dt);
    v.tag.classList.toggle('spent', mine && !v.side && !ready.some(u => u.id === id));
    v.tag.classList.toggle('aimed', mine && marks.get(g.units.find(u => u.id === id)?.at) === 'hit');
    placeTag(v, v.group.position);
  }
  for (const v of gateViews) {
    v.tag.classList.toggle('aimed', mine && marks.get(GATES[v.side]) === 'hit');
    placeTag(v, v.spot);
  }
}

// Waves, flags and relics.
function stirLand(dt) {
  waves.forEach((o, i) => {
    o.position.y = 0.02 + Math.sin(clock * 1.6 + i) * 0.02;
  });
  flags.forEach((o, i) => {
    o.rotation.y = Math.sin(clock * 2.6 + i) * 0.25;
  });
  for (const [i, r] of relics) {
    r.rotation.y = clock * 1.2;
    r.userData.high = damp(r.userData.high ?? 1.5, unitAt(i) ? 2.5 : 1.5, 6, dt); // above whoever stands there
    r.position.y = r.userData.high + Math.sin(clock * 2 + r.id) * 0.08;
    r.userData.pop = Math.max(0, (r.userData.pop ?? 0) - dt * 1.5);
    const k = 1 + r.userData.pop;
    r.scale.set(0.17 * k, 0.26 * k, 0.17 * k);
  }
}

function drawSparks(dt) {
  sparks.forEach((s, i) => {
    if (s.life <= 0) return;
    s.life -= dt;
    s.v.y -= 9 * dt;
    sparkAt[i * 3] += s.v.x * dt;
    sparkAt[i * 3 + 1] = s.life > 0 ? sparkAt[i * 3 + 1] + s.v.y * dt : -50;
    sparkAt[i * 3 + 2] += s.v.z * dt;
  });
  embers.geometry.attributes.position.needsUpdate = true;
}

function showInfo(mine, head, line, ready) {
  money(mine);
  $('info-head').textContent = head;
  $('info-line').textContent = line.join(' · ');
  put_('info-spot', placeAt(cursor));
  $('undo').disabled = !mine || !before;
  $('end').disabled = !mine;
  $('end').classList.toggle('call', mine && !ready.length);
  put_('ready', mine ? (ready.length ? say('ready', { n: ready.length }) : say('allDone')) : '');
  if (mine)
    mirror(say('map'), hexes(), cursor, i => {
      if (myTurn()) {
        cursor = i;
        dirty = true;
        mark();
        press(i);
      }
    });
}

// whether the turn a battle opens with has been read out
function draw(dt) {
  if (state === 'title') begun = false;
  else if (state === 'playing' && !begun) {
    begun = true;
    tell(say('turn', { n: g.turn }));
  }
  if (state !== 'paused' && state !== 'help') clock += dt;
  frames = (frames + 1) % 4;
  shadows(scenes.length > 0 || state === 'title' || dirty || !frames || (g.over && state !== 'playing')); // figures only breathe between moves
  const playing = state === 'playing';
  const mine = playing && !g.side && !scenes.length && !g.over;
  if (dirty) mark();
  glide(dt);
  drawSigns(mine);
  $('spots').hidden = !names || !playing || lens.near > 0;
  cursorMesh.visible = mine;
  cursorMesh.position.set(HEX[cursor].x, heightAt(cursor) + 0.06, HEX[cursor].z);
  cursorMesh.scale.setScalar(1 + Math.sin(clock * 5) * 0.025);
  const ready = mine ? g.units.filter(u => !u.side && canAct(u)) : [];
  drawRings(ready);
  drawUnits(dt, mine, ready);
  stirLand(dt);
  drawBeams(dt);
  drawEnding(dt);
  hearLand(playing || state === 'title' || state === 'ending');
  music(g.woken ? 110 : 130.8, [0, 2, 3, 5, 7, 9, 10], playing && g.woken, playing || state === 'title');
  dragonBeast.scale.y = 0.42 * (1 + Math.sin(clock * 1.1) * 0.035);
  if (!calm()) {
    motes.rotation.y = Math.sin(clock * 0.05) * 0.2;
    motes.position.y = Math.sin(clock * 0.4) * 0.3;
  }
  drawSparks(dt);
  document.body.classList.toggle('playing', playing || state === 'paused');
  const [head, line] = info();
  const text = `${head}|${line}|${mine}|${!!before}|${ready.length}|${g.gold}|${g.favour}|${JSON.stringify(g.own)}|${shop}|${shopAt}|${g.hold}|${g.units.length}|${g.turn}|${marks.size}|${chosen?.id}|${cursor}`;
  if (text !== lastInfo) {
    lastInfo = text;
    showInfo(mine, head, line, ready);
  }
}
