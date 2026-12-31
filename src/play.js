// ---- Names ---------------------------------------------------------------------------------------
const heroOf = side => (side === 2 ? say('k_fafnir') : say(`hero${g.who[side]}`));
const nameOf = u => (u.kind === 'hero' ? heroOf(u.side) : say(`k_${u.kind}`));
const gateName = side => say('gateOf', { where: say(`gate${g.who[side]}`) });
const powerName = side => say(`power${g.who[side]}`);
// With their hex, for those who listen: "Archer F4".
const named = u => `${nameOf(u)} ${placeAt(u.at)}`;
const sided = (side, what) => say(side ? 'foe' : 'mine', { what });
const withHp = u => say('health', { who: named(u), n: u.hp, all: KIND[u.kind].hp });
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

function struck(e) {
  const view = e.gate !== undefined ? gateViews[e.gate] : views.get(e.foe);
  const p = spot(e.to);
  if (!view) return;
  view.hp = e.left;
  view.jolt = 1;
  showHp(view);
  pop(e.to, `-${e.dealt}`);
  const heavy = e.dealt > 5 || e.gate !== undefined;
  burst(p.x, p.y + 0.6, p.z, e.gate !== undefined ? PALETTE.foreground : PALETTE.red, heavy ? 26 : 14, heavy ? 4 : 3);
  shake = heavy ? 0.22 : 0.08;
  if (!e.left && e.dealt > 4) slow = 0.28;
  noise(heavy ? 0.3 : 0.14, heavy ? 0.35 : 0.22, heavy ? 500 : 1500);
  if (!e.far) sound(620, 0.09, 'triangle', 240, 0.1);
}

function fly(from, e) {
  const a = from.clone();
  const b = spot(e.to);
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
      struck(e);
    },
  });
  step(0.22);
}

function act(events) {
  const news = report(events);
  for (const e of events) {
    if (e.type === 'move') {
      for (let n = 1; n < e.path.length; n++) {
        const a = spot(e.path[n - 1]);
        const b = spot(e.path[n]);
        step(0.15, {
          start() {
            turnTo(views.get(e.id), a, b);
            noise(0.05, 0.07, 700);
          },
          run(k) {
            const p = views.get(e.id).group.position;
            p.lerpVectors(a, b, k);
            p.y += Math.sin(k * Math.PI) * 0.16;
          },
        });
      }
    } else if (e.type === 'strike') {
      const to = spot(e.to);
      const from = spot(unitSpot(e, events));
      step(0.01, {
        start() {
          turnTo(views.get(e.id), from, to);
          const foe = views.get(e.foe);
          if (foe && !e.reply) turnTo(foe, to, from);
        },
      });
      if (e.far) fly(from, e);
      else {
        step(0.12, {
          run(k) {
            views.get(e.id).group.position.lerpVectors(from, to, k * k * 0.45);
          },
          end() {
            struck(e);
          },
        });
        step(0.24, {
          run(k) {
            views.get(e.id).group.position.lerpVectors(from, to, (1 - k) * 0.45);
          },
        });
      }
    } else if (e.type === 'arrow') {
      step(0.35);
      fly(spot(GATES[e.side]).setY(0.9), e);
    } else if (e.type === 'fall')
      step(0.4, {
        start() {
          views.get(e.id).tag.style.opacity = 0;
          sound(240, 0.4, 'sawtooth', 60, 0.09);
        },
        run(k) {
          const v = views.get(e.id);
          v.body.rotation.x = -k * 1.5;
          v.group.scale.setScalar(1 - k * k * 0.9);
        },
        end() {
          const v = views.get(e.id);
          const p = v.group.position;
          burst(p.x, p.y + 0.3, p.z, tale(v.side).color, 24, 2.6);
          dropView(e.id);
          if (v.side === 2) {
            slow = 0.8;
            shake = 0.7;
          }
        },
      });
    else if (e.type === 'claim')
      step(0.35, {
        start() {
          const r = relics.get(e.at);
          const p = spot(e.at);
          paintRelics(e.at, e.side);
          r.userData.pop = 1;
          burst(p.x, p.y + 1.3, p.z, tale(e.side).color, 26, 2.6);
          [523, 659, 880].forEach((f, i) => setTimeout(() => sound(f, 0.25, 'triangle', f, 0.13), i * 80));
        },
      });
    else if (e.type === 'join')
      step(0.3, {
        start() {
          const u = g.units.find(o => o.id === e.id);
          if (u && !views.has(u.id)) addView(u);
          const v = views.get(e.id);
          if (v) burst(v.group.position.x, 0.4, v.group.position.z, tale(v.side).color, 18, 2.2);
          sound(330, 0.2, 'triangle', 495, 0.14);
        },
        run(k) {
          const v = views.get(e.id);
          if (v) v.group.scale.setScalar(0.3 + 0.7 * k);
        },
      });
    else if (e.type === 'power')
      step(1.1, {
        start() {
          herald(powerName(e.side), e.side);
          shake = 0.25;
          for (const v of views.values())
            if (v.side === e.side) burst(v.group.position.x, 0.5, v.group.position.z, tale(e.side).color, 9, 2.4);
          [220, 330, 440].forEach(f => sound(f, 0.9, 'sawtooth', f, 0.05));
        },
      });
    else if (e.type === 'bolt')
      step(0.35, {
        start() {
          const p = spot(e.to);
          bolt.position.set(p.x, 0, p.z);
          bolt.visible = true;
          struck({ ...e, far: true });
          noise(0.9, 0.5, 900);
          shake = 0.5;
        },
        run(k) {
          bolt.scale.x = bolt.scale.z = 1 - k * 0.7;
        },
        end() {
          bolt.visible = false;
        },
      });
    else if (e.type === 'wake') {
      const u = g.units.find(o => o.id === e.id);
      const a = new THREE.Vector3(-1, 0.1, -9.8);
      const b = spot(u.at);
      step(1.5, {
        start() {
          herald(say('wakes'), 2);
          dragonBeast.visible = false;
          addView(u);
          shake = 0.8;
          noise(1.6, 0.5, 300);
          sound(70, 1.4, 'sawtooth', 130, 0.16);
          burst(-1, 0, -9.6, PALETTE.yellow, 70, 5);
        },
        run(k) {
          const p = views.get(e.id).group.position;
          p.lerpVectors(a, b, k * k * (3 - 2 * k));
          p.y += Math.sin(k * Math.PI) * 2.6;
        },
        end() {
          shake = 0.4;
          noise(0.4, 0.4, 400);
        },
      });
    } else if (e.type === 'heal')
      step(e.quick ? 0.08 : 0.3, {
        start() {
          const v = views.get(e.id);
          const p = v.group.position;
          v.hp = e.hp;
          showHp(v);
          if (e.saved) pop(g.units.find(u => u.id === e.id)?.at ?? cursor, say('saved'));
          burst(p.x, p.y + 0.5, p.z, PALETTE.green, 14, 1.8);
          sound(660, 0.25, 'sine', 990, 0.12);
        },
      });
    else if (e.type === 'turn')
      step(0.75, {
        start() {
          herald(e.side ? say('theirTurn', { who: heroOf(1) }) : say('turn', { n: e.turn }), e.side);
          if (!e.side) tell(news);
          if (e.side) sound(196, 0.4, 'triangle', 165, 0.14);
          else {
            sound(392, 0.18, 'triangle', 392, 0.14);
            sound(587, 0.4, 'triangle', 587, 0.1);
          }
        },
      });
  }
}

// The same in words, for those who can't see it: at once what the player's own orders did, but the enemy's whole turn
// only as it ends, in a few lines. Returns those lines.
let foeTurn = []; // what has happened in the enemy's turn so far
const MOST = 3;
const several = (key, names) =>
  names.length
    ? say(key, { list: listed([...names.slice(0, MOST), names.length > MOST && say('more', { n: names.length - MOST })], LANG) })
    : '';
function report(events) {
  for (const u of g.units) gone.set(u.id, { kind: u.kind, side: u.side });
  for (const e of events)
    if (e.type === 'fall') {
      g.lost ??= [0, 0];
      const side = gone.get(e.id)?.side;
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
    const u = g.units.find(o => o.id === id);
    const was = gone.get(id);
    return u ? sided(u.side, named(u)) : was ? sided(was.side, nameOf(was)) : '';
  };
  const lines = [];
  for (const e of events) {
    if (e.type === 'fall') lines.push(say('falls', { who: who(e.id) }));
    else if (['strike', 'arrow', 'bolt'].includes(e.type) && e.left)
      lines.push(say('struck', { who: e.gate !== undefined ? gateName(e.gate) : who(e.foe), n: e.dealt, left: e.left }));
    else if (e.type === 'claim') lines.push(say('claims', { who: heroOf(e.side) }));
    else if (e.type === 'join') lines.push(say('joins', { who: who(e.id) }));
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

let heraldTimer;
function herald(text, side = 0, seconds = 0.95) {
  tell(text);
  $('herald').textContent = text;
  $('herald').style.setProperty('--side', tale(side).color);
  $('herald').className = `show ${side ? 'them' : 'us'}`;
  clearTimeout(heraldTimer);
  heraldTimer = setTimeout(() => {
    $('herald').className = '';
  }, seconds * 1000);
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
  for (const [i, r] of relics) {
    const s = i === only ? side : only === undefined ? g.own[i] : null;
    if (s === null) continue;
    if (s === undefined) {
      r.material = M.relic;
      r.clear();
      continue;
    }
    const t = g.who[s];
    if (!relicPaint.has(t))
      relicPaint.set(
        t,
        new THREE.MeshStandardMaterial({ color: TALES[t].color, emissive: TALES[t].color, emissiveIntensity: 0.9, roughness: 0.2 }),
      );
    r.material = relicPaint.get(t);
    r.clear();
    put(r, s ? G.angles : G.hoop, r.material, 0, 0, 0, false);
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

function choose(u) {
  chosen = u;
  dirty = true;
  if (!u) return;
  sound(520, 0.06, 'triangle', 640, 0.1);
  urge(sentences([withHp(u), several('inReach', inReach([u]).map(named)) || say('noneInReach')], LANG));
}

const foeAt = i => {
  const u = unitAt(i);
  return u ? (u.side ? u : null) : i === GATES[1] ? { gate: 1, at: i } : null;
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
  const u = unitAt(cursor);
  if (!u?.side) return;
  for (const i of stops({ ...u, moved: false, done: false }))
    for (const h of HEX) if (gap(i, h.i) <= KIND[u.kind].range && TERRAIN[g.land[h.i]].cost < 9) marks.set(h.i, 'threat');
}

const refuse = why => {
  sound(160, 0.12, 'square', 120, 0.06);
  herald(why, 0, 1.6);
};

function press(i) {
  const u = unitAt(i);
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
  if (u && !u.side && u !== chosen && canAct(u)) return choose(u);
  if (chosen) return choose(null);
  if (u && !u.side) refuse(say('hasActed', { who: nameOf(u) }));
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

function update(dt) {
  if (wasPressed('info') && !g.over) urge(standingNow());
  if (slow > 0) {
    slow -= dt;
    dt *= 0.3;
  }
  if (scenes.length) {
    const s = scenes[0];
    if (!s.at) s.start?.();
    s.at += dt;
    s.run?.(Math.min(1, s.at / s.time));
    if (s.at >= s.time) {
      s.end?.();
      scenes.shift();
      if (!scenes.length) dirty = true;
    }
    wantEnd = wantUndo = false;
    return;
  }
  if (g.over) {
    closing += dt;
    if (closing > 0.5) finish();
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
  const h = HEX[cursor];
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
  } else if (wasPressed('left')) go(h.c - 1, h.r);
  else if (wasPressed('right')) go(h.c + 1, h.r);
  else if (wasPressed('up')) go(h.c, h.r - 1);
  else if (wasPressed('down')) go(h.c, h.r + 1);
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
    const pick = wantUnit;
    wantUnit = null;
    if (canRecruit(0, pick)) {
      act(recruit(0, pick));
      before = null;
      choose(null);
      keep();
    } else refuse(say(g.gold[0] < PRICE[pick] ? 'noGold' : 'noRoom'));
    return;
  }
  if (wasPressed('power') || wantPower) {
    wantPower = false;
    const events = g.boost ? null : usePower(0);
    if (events) {
      act(events);
      before = null;
      choose(null);
      keep();
    } else refuse(g.boost ? say('powerUsed') : say('costs', { what: powerName(0), n: FAVOUR }));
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
    g = JSON.parse(before);
    before = null;
    chosen = null;
    syncViews();
    dirty = true;
    keep();
    sound(500, 0.1, 'triangle', 300, 0.08);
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
  const u = unitAt(i);
  const side = GATES.indexOf(i);
  const kind = marks.get(i);
  const land = say(`l_${g.land[i]}`);
  return listed(
    [
      u ? sided(u.side, withHp(u)) : side >= 0 ? sided(side, gateHp(side)) : `${land} ${placeAt(i)}`,
      u && land,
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
  const u = unitAt(i);
  const foe = foeAt(i);
  const land = TERRAIN[g.land[i]];
  if (chosen && foe && !g.side && !scenes.length) {
    const stand = standFor(chosen, foe);
    const gate = foe.gate !== undefined;
    const who = gate ? say('l_gate') : nameOf(foe);
    if (stand < 0) return [say('cantReach', { who: nameOf(chosen) }), [say('closer')]];
    const f = forecast(chosen, foe, stand);
    return [
      say(f.left ? 'hitLeft' : gate ? 'hitBreaks' : 'hitFells', { who, n: f.dealt, left: f.left }),
      [f.back ? say('hitBack', { n: f.back }) : say('noBack'), f.helpers && say('helpers', { n: f.helpers })].filter(Boolean),
    ];
  }
  const cover = land.guard ? say('cover', { n: land.guard }) : '';
  const name = say(`l_${g.land[i]}`);
  if (u) {
    const k = KIND[u.kind];
    return [
      `${nameOf(u)}  ${u.hp}/${k.hp}`,
      [
        say('stats', { hit: k.hit, guard: k.guard, move: k.move, note: say(u.kind === 'hero' && u.side ? 'n_foeHero' : `n_${u.kind}`) }),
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
let frames = 0;
function money(mine) {
  const sites = relics.size;
  const most = Math.max(...g.hold);
  const who = g.hold[0] >= g.hold[1] ? 0 : 1;
  const wake = WAKES - g.turn;
  put_('gold', say('gold', { n: g.gold[0], more: 2 + owned(0) }));
  put_('favour', say('favour', { n: g.favour[0] }));
  put_('sites', say('sites', { n: owned(0), all: sites, them: owned(1) }));
  const omen = most
    ? say(who ? 'theyHold' : 'youHold', { n: HOLD - most })
    : !g.woken && wake <= 2
      ? wake < 1
        ? say('stirsNow')
        : say('stirs', { n: wake })
      : '';
  if (omen && omen !== $('omen').textContent) tell(omen);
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
  $('power').disabled = !mine || !able;
  $('power').classList.toggle('call', mine && able);
  put_('power-name', powerName(0));
  $('power').title = say('costs', { what: say(`says${g.who[0]}`), n: FAVOUR });
  $('recruit').disabled = !mine;
  $('recruit').classList.toggle('call', mine && !shop && Object.keys(PRICE).some(p => canRecruit(0, p)));
}

let begun = false; // whether the turn a battle opens with has been read out
function draw(dt) {
  if (state === 'title') begun = false;
  else if (state === 'playing' && !begun) {
    begun = true;
    tell(say('turn', { n: g.turn }));
  }
  if (state !== 'paused' && state !== 'help') clock += dt;
  frames = (frames + 1) % 4;
  shadows(scenes.length > 0 || state === 'title' || dirty || !frames); // figures only breathe between moves
  const playing = state === 'playing';
  const mine = playing && !g.side && !scenes.length && !g.over;
  if (dirty) mark();
  glowPool.forEach((o, i) => {
    const kind = marks.get(i);
    o.visible = mine && !!kind;
    if (o.visible) {
      o.position.y = heightAt(i) + 0.03;
      [o.children[0].material, o.children[1].material] = M.mark[kind];
      const sign = o.children[2];
      sign.visible = kind !== 'threat';
      sign.geometry = kind === 'hit' ? G.claws : G.dot;
      sign.material = M.mark[kind][1];
    }
  });
  $('spots').hidden = !names || !playing;
  cursorMesh.visible = mine;
  cursorMesh.position.set(HEX[cursor].x, heightAt(cursor) + 0.06, HEX[cursor].z);
  cursorMesh.scale.setScalar(1 + Math.sin(clock * 5) * 0.025);
  const ready = mine ? g.units.filter(u => !u.side && canAct(u)) : [];
  readyRings.forEach((r, i) => {
    const u = ready[i];
    r.visible = !!u;
    if (u) {
      r.position.set(HEX[u.at].x, heightAt(u.at) + 0.05, HEX[u.at].z);
      r.scale.setScalar(u === chosen ? 1.12 + Math.sin(clock * 8) * 0.06 : 1);
    }
  });
  for (const [id, v] of views) {
    v.jolt = Math.max(0, v.jolt - dt * 4);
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
  waves.forEach((o, i) => {
    o.position.y = 0.02 + Math.sin(clock * 1.6 + i) * 0.02;
  });
  flags.forEach((o, i) => {
    o.rotation.y = Math.sin(clock * 2.6 + i) * 0.25;
  });
  for (const r of relics.values()) {
    r.rotation.y = clock * 1.2;
    r.position.y = 1.5 + Math.sin(clock * 2 + r.id) * 0.08;
    r.userData.pop = Math.max(0, (r.userData.pop ?? 0) - dt * 1.5);
    const k = 1 + r.userData.pop;
    r.scale.set(0.17 * k, 0.26 * k, 0.17 * k);
  }
  music(g.woken ? 110 : 130.8, [0, 2, 3, 5, 7, 9, 10], playing && g.woken, playing || state === 'title');
  dragonBeast.scale.y = 0.42 * (1 + Math.sin(clock * 1.1) * 0.035);
  if (!calm()) {
    motes.rotation.y = Math.sin(clock * 0.05) * 0.2;
    motes.position.y = Math.sin(clock * 0.4) * 0.3;
  }
  sparks.forEach((s, i) => {
    if (s.life <= 0) return;
    s.life -= dt;
    s.v.y -= 9 * dt;
    sparkAt[i * 3] += s.v.x * dt;
    sparkAt[i * 3 + 1] = s.life > 0 ? sparkAt[i * 3 + 1] + s.v.y * dt : -50;
    sparkAt[i * 3 + 2] += s.v.z * dt;
  });
  embers.geometry.attributes.position.needsUpdate = true;
  document.body.classList.toggle('playing', playing || state === 'paused');
  const [head, line] = info();
  const text = `${head}|${line}|${mine}|${!!before}|${ready.length}|${g.gold}|${g.favour}|${JSON.stringify(g.own)}|${shop}|${shopAt}|${g.hold}|${g.units.length}|${g.turn}|${marks.size}|${chosen?.id}|${cursor}`;
  if (text !== lastInfo) {
    lastInfo = text;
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
}
