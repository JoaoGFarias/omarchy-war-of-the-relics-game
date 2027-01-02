window.T = {
  show,
  calm,
  set audio(context) {
    _audio = context;
    _places = null;
    score_.bus = null;
  },
  get sinceEnd() {
    return sinceEnd();
  },
  get muted() {
    return _muted;
  },
  speakers,
  sound,
  noise,
  volumes,
  name: NAME,
  words: WORDS[LANG],
  end() {
    g.over = { winner: 1, how: 'yield' };
    finish();
  },
  over(how, winner) {
    g.over = { winner, how };
    lastBlow = HEX.find(h => h.c === 6 && h.r === 6).i;
  },
  get cursor() {
    return cursor;
  },
  set cursor(i) {
    cursor = i;
    dirty = true;
  },
  get shop() {
    return shop;
  },
  get shopAt() {
    return shopAt;
  },
  get marks() {
    return marks;
  },
  goTo,
  power: callPower,
  hexes,
  placeAt,
  PRICE,
  sign: i => glowPool[i].children[2],
  redraw() {
    syncViews();
    paintRelics();
    dirty = true;
    mark();
  },
  mine: () => myTurn(),
  tick(n) {
    for (let i = 0; i < n && state === 'playing'; i++) update(1 / 120);
  },
  get g() {
    return g;
  },
  get state() {
    return state;
  },
  get busy() {
    return scenes.length;
  },
  get chosen() {
    return chosen;
  },
  HEX,
  GATES,
  unitAt,
  stops,
  targets,
  views,
  // The camera: 0 over the whole map, 1 near a spot.
  get near() {
    return lens.near;
  },
  gate: side => gates[side],
  press(i) {
    cursor = i;
    mark();
    press(i);
  },
  auto() {
    const e = spend();
    const o = e ? null : nextOrder(roads);
    act(e ?? (o ? carryOut(o) : endTurn()));
    keep();
    dirty = true;
  },
};
