async () => {
  const wait = ms => new Promise(r => setTimeout(r, ms));
  for (let i = 0; i < 100 && !window.T; i++) await wait(100);
  // What nobody should miss (repeat 2, the second time with less motion): labels that don't touch, the small turn sign, the dragon waking, all relics
  // in one hand, and the last moment of a battle before the page with the words.
  const out = {};
  const errs = [];
  const $ = id => document.getElementById(id);
  const again = localStorage.getItem('moments');
  const key = (k, c = k) => {
    for (const type of ['keydown', 'keyup']) window.dispatchEvent(new KeyboardEvent(type, { key: k, code: c, bubbles: true }));
  };
  const until = async f => {
    for (let i = 0; i < 400 && !f(); i++) await wait(30);
    return !!f();
  };
  const frames = async n => {
    for (; n; n--) await new Promise(requestAnimationFrame);
  };
  addEventListener('error', e => errs.push(e.message));
  const hex = (c, r) => T.HEX.find(h => h.c === c && h.r === r).i;
  const begin = async () => {
    key('n', 'KeyN');
    await until(() => T.state === 'playing');
    await until(() => {
      T.tick(20);
      return !T.busy && T.mine();
    });
    T.g.land = T.g.land.map(l => (['gate', 'shrine'].includes(l) ? l : 'plain'));
  };
  const heard = [];
  new MutationObserver(() => heard.push($('alert').textContent)).observe($('alert'), {
    childList: true,
    characterData: true,
    subtree: true,
  });
  key('o', 'KeyO');
  await until(() => T.state === 'options');
  const motion = [...document.querySelectorAll('#settings .row')].find(r => r.querySelectorAll('button').length === 3);
  motion.querySelectorAll('button')[again ? 1 : 2].click();
  out.motion = T.calm() === !!again;
  key('Escape');
  await until(() => T.state === 'title');

  // Both armies side by side: no label touches another.
  await begin();
  const spots = [];
  for (let r = 2; r < 5; r++) for (let c = 2; c < 8; c++) if (!T.GATES.includes(hex(c, r))) spots.push(hex(c, r));
  T.g.units.forEach((u, n) => (u.at = spots[n]));
  T.redraw();
  await frames(4);
  const boxes = [...document.querySelectorAll('.tag')].map(e => e.getBoundingClientRect());
  out.labels = boxes.length === 20 && boxes.every(b => b.width > 10);
  boxes.forEach((a, i) =>
    boxes.slice(i + 1).forEach(b => {
      if (a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom) errs.push('two labels touch');
    }),
  );
  const kinds = T.g.units.filter(u => !u.side).map(u => [u.kind, T.views.get(u.id).tag.querySelector('path').getAttribute('d')]);
  out.emblems = new Set(kinds.map(k => k[1])).size === new Set(kinds.map(k => k[0])).size;

  // The enemy's turn: a small sign at the edge. Then the dragon wakes.
  T.g.turn = 6;
  key('e', 'KeyE');
  out.sign = await until(() => $('whose').classList.contains('them'));
  const sign = $('whose').getBoundingClientRect();
  out.signAside = sign.right < innerWidth * 0.42 && sign.height < 40;
  T.g.units.filter(u => u.side).forEach(u => (u.moved = u.done = true));
  let went = 0;
  out.wakes = await until(() => {
    went = Math.max(went, T.near);
    return $('herald').classList.contains('big') && $('herald').textContent.includes(T.words.wakes);
  });
  out.saysWakes = await until(() => heard.some(t => t.includes(T.words.wakes) && t.includes(T.words.n_fafnir)));
  out.goesThere = again ? went === 0 : went > 0.5;
  await until(() => {
    T.tick(20);
    return !T.busy && T.mine();
  });
  out.comesBack = await until(() => T.near === 0);

  // All relics in one hand.
  const shrines = T.HEX.filter(h => T.g.land[h.i] === 'shrine').map(h => h.i);
  const hero = T.g.units.find(u => u.side === 0);
  const last = hex(6, 4);
  T.g.units = [hero, T.g.units.find(u => u.side === 1)];
  T.g.units[1].at = hex(11, 1);
  hero.at = hex(5, 4);
  hero.moved = hero.done = false;
  T.g.own = Object.fromEntries(shrines.filter(i => i !== last).map(i => [i, 0]));
  T.g.hold = [0, 0];
  T.redraw();
  await frames(4);
  out.notYet = !$('omen').classList.contains('held');
  T.press(hero.at);
  T.press(last);
  const held = T.words.youHold.other.replace('{n}', 4);
  out.holds = await until(() => $('omen').classList.contains('held') && $('omen').textContent === held);
  out.holdsBig = await until(() => $('herald').classList.contains('big') && $('herald').textContent === held);
  out.saysHolds = await until(() => heard.some(t => t.includes(held)));

  // The enemy gate breaks: the camera is there, the gate lies low, and the page follows by itself.
  const top = gate => Math.max(...gate.children.map(o => o.position.y));
  const gateFalls = async () => {
    const ram = T.g.units.find(u => u.side === 0);
    Object.assign(ram, { kind: 'ram', at: hex(11, 4), hp: 12, moved: false, done: false });
    T.g.gates[1] = 2;
    T.redraw();
    await until(() => T.mine());
    T.press(ram.at);
    T.press(T.GATES[1]);
    return until(() => T.state === 'ending');
  };
  out.ending = await gateFalls();
  out.nothingOver = !document.querySelector('.screen.show') && getComputedStyle($('tags')).visibility === 'hidden';
  out.near = await until(() => T.near === 1);
  out.falls = await until(() => T.gate(1).userData.parts && top(T.gate(1)) < 0.4);
  out.stillEnding = T.state === 'ending';
  out.pageFollows = (await until(() => T.state === 'won')) && $('over').classList.contains('show');

  // The next battle starts with everything in its place, and a key goes on at once.
  await begin();
  out.whole = !T.gate(1).userData.parts && T.near === 0;
  await gateFalls();
  await until(() => T.sinceEnd > 0.65); // by the game's clock, which falls behind on a slow computer: a key does not count before 0.6
  out.skips = T.state === 'ending';
  key(' ', 'Space');
  await frames(6);
  out.skips &&= T.state === 'won';

  // The other ways to end: each has its moment, and its page.
  for (const how of ['relics', 'army', 'yield'])
    for (const winner of how === 'yield' ? [1] : [0, 1]) {
      await begin();
      T.over(how, winner);
      const moment = await until(() => T.state === 'ending');
      const near = await until(() => T.near === 1);
      const page = await until(() => T.state === (winner ? 'over' : 'won'));
      if (!moment || !near || !page) errs.push(`${how} ${winner}: ${moment} ${near} ${page}`);
    }
  key('n', 'KeyN');
  await until(() => T.state === 'playing');
  out.back = T.near === 0;
  if (again) localStorage.removeItem('moments');
  else localStorage.setItem('moments', 1);
  return JSON.stringify({ ok: !errs.length && Object.values(out).every(Boolean), out, errs: errs.slice(0, 8) });
}
