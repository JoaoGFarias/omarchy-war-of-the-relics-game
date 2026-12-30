window.T = { show, calm, name: NAME, mine: () => myTurn(), tick(n) { for (let i = 0; i < n && state === 'playing'; i++) update(1 / 120); }, get g() { return g; }, get state() { return state; }, get busy() { return scenes.length; }, get chosen() { return chosen; },
  HEX, GATES, unitAt, stops, targets, views, press(i) { cursor = i; mark(); press(i); },
  auto() { const e = spend(), o = e ? null : nextOrder(roads); act(e ?? (o ? carryOut(o) : endTurn())); keep(); dirty = true; } };
