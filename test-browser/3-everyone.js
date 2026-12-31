async () => {
  const wait = ms => new Promise(r => setTimeout(r, ms));
  for (let i = 0; i < 100 && !window.T; i++) await wait(100);
  const frames = async n => {
    for (; n; n--) await new Promise(requestAnimationFrame);
  };
  const out = {};
  const errs = [];
  const $ = id => document.getElementById(id);
  const key = (k, c = k) => {
    for (const type of ['keydown', 'keyup'])
      (document.activeElement ?? window).dispatchEvent(new KeyboardEvent(type, { key: k, code: c, bubbles: true, cancelable: true }));
  };
  const until = async f => {
    for (let i = 0; i < 100 && !f(); i++) await wait(30);
    return !!f();
  };
  addEventListener('error', e => errs.push(e.message));
  const cut = () =>
    [...document.querySelectorAll('.screen.show > div, .screen.show button, #hud > span, #panel button')]
      .filter(e => e.offsetParent && e.scrollWidth > e.clientWidth + 1)
      .map(e => e.id || e.textContent.slice(0, 20));
  out.titleFocus = document.activeElement.closest('#title') !== null;
  const button = document.querySelector('#title .row button:not(.on)');
  button.focus();
  key('Enter');
  await frames(4);
  out.enterStaysOnButton = T.state === 'title';
  document.activeElement.blur();
  key('o', 'KeyO');
  out.options = await until(() => T.state === 'options');
  out.optionsFocus = document.activeElement.closest('#options') !== null;
  out.behindIsShut = $('title').inert;
  const rows = [...document.querySelectorAll('#settings .row')];
  rows.find(r => r.querySelectorAll('button').length === 3).children[2].click();
  out.calm = T.calm();
  rows.at(-1).children[1].click();
  out.log = $('log').value.includes('screen') && !/file:|\/home\//.test($('log').value);
  if (cut().length) errs.push(`options cut off: ${cut()}`);
  key('Escape');
  await until(() => T.state === 'title');
  if (cut().length) errs.push(`title cut off: ${cut()}`);
  const heard = async (f, id = 'alert') => {
    for (let i = 0; i < 60; i++) {
      await wait(40);
      if (f($(id).textContent)) return true;
    }
    errs.push(`heard "${$(id).textContent}"`);
    return false;
  }; // a choice on the title is read out, with what it means
  key('ArrowRight', 'ArrowRight');
  await frames(4);
  const level = document.querySelector('#levels .on');
  out.saysLevel = await heard(t => t.includes(level.textContent) && t.includes($('level-says').textContent));
  key('2', 'Digit2');
  out.saysLegend = await heard(t => t.includes($('versus').textContent.split('\n')[0]));
  key('ArrowLeft', 'ArrowLeft');
  await frames(4);
  out.bestInWords = $('score').textContent === T.words.turn.replace('{n}', T.g.turn);
  key('n', 'KeyN');
  out.started = await until(() => T.state === 'playing');
  await until(() => {
    T.tick(20);
    return !T.busy && T.mine();
  });
  await wait(700);
  out.told = $('live').textContent.length > 3;
  out.board = $('mirror').children.length > 0;
  const first = $('mirror').querySelector('[tabindex="0"]');
  first?.focus();
  key('ArrowRight');
  T.tick(2);
  await wait(150);
  out.focusFollows = document.activeElement.parentElement === $('mirror');
  const pads = [{ connected: true, axes: [0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) }];
  const hold = async (b, ms = 120) => {
    pads[0].buttons[b] = { pressed: true, value: 1 };
    await wait(ms);
    await frames(2);
    pads[0].buttons[b] = { pressed: false, value: 0 };
    await wait(120);
    await frames(2);
  };
  navigator.getGamepads = () => pads;
  await hold(3);
  const wares = [...document.querySelectorAll('#shop button')];
  const at = () => wares.findIndex(b => b.classList.contains('at'));
  out.padShop = !$('shop').hidden && at() === 0;
  await hold(15);
  out.padAlong = at() === 1;
  await hold(14);
  const army = T.g.units.length;
  const able = wares[0].getAttribute('aria-disabled') !== 'true';
  await hold(0);
  out.padRecruits = !able || (await until(() => T.g.units.length === army + 1));
  await until(() => !T.busy);
  const turn = T.g.turn;
  await hold(5);
  out.padEndsTurn = await until(() => T.g.side === 1 || T.g.turn > turn || !T.mine());
  await until(() => {
    T.tick(20);
    return !T.busy && T.mine();
  });
  key('i', 'KeyI');
  T.tick(2);
  await wait(250);
  out.info = $('alert').textContent.length > 10;
  key('Escape');
  await until(() => T.state === 'paused');
  await frames(4);
  out.pauseFocus = document.activeElement.closest('#paused') !== null;
  if (cut().length) errs.push(`pause cut off: ${cut()}`);
  // Names of the hexes, going from enemy to enemy, and what is said of them.
  key('Escape');
  await until(() => T.state === 'playing');
  document.activeElement?.blur();
  const shown = e => e.getClientRects().length > 0;
  const ready = async () => {
    await until(() => {
      T.tick(20);
      return !T.busy && T.mine();
    });
    await frames(4);
  };
  const i = (c, r) => T.HEX.find(h => h.c === c && h.r === r).i;
  const press = async (k, c = k) => {
    const e = document.activeElement;
    if (['Enter', 'Space'].includes(c) && e?.tagName === 'BUTTON') {
      e.click();
    } else key(k, c);
    await frames(3);
  }; // as a browser does: Space on a button presses it
  const mine = T.g.units.filter(u => !u.side).slice(0, 2);
  const theirs = T.g.units.filter(u => u.side === 1).slice(0, 2);
  T.g.units = [...mine, ...theirs];
  T.g.land = T.g.land.map(l => (l === 'gate' ? l : 'plain'));
  T.g.level = 1;
  T.g.turn = 2;
  [
    [mine[0], 2, 4, 'hero'],
    [mine[1], 1, 6, 'archer'],
    [theirs[0], 4, 4, 'warrior'],
    [theirs[1], 11, 2, 'ram'],
  ].forEach(([u, c, r, kind]) => Object.assign(u, { at: i(c, r), kind, moved: false, done: false, hp: 7 }));
  T.cursor = i(2, 4);
  T.redraw();
  await ready();
  out.spotsHidden = !shown($('spots'));
  await press('l', 'KeyL');
  await frames(4);
  out.spotsShown = shown($('spots')) && $('spots').children[i(2, 4)].textContent === 'C5';
  out.saysHere = await heard(t => t.includes('C5'));
  await press('l', 'KeyL');
  await frames(4);
  out.spotsGone = !shown($('spots'));
  await press('k', 'KeyK');
  out.nextFoe = T.cursor === i(4, 4) && (await heard(t => t.includes('E5') && t.includes(T.words.k_warrior)));
  await press('k', 'KeyK');
  out.otherFoe = T.cursor === i(11, 2) && (await heard(t => t.includes('L3')));
  await press('ArrowLeft');
  out.saysMoves = await heard(t => t.includes('K3'));
  out.spotInPanel = $('info-spot').textContent === 'K3';
  // Sides and highlights differ in shape, not only in colour.
  T.cursor = i(2, 4);
  await frames(4);
  await press(' ', 'Space');
  out.chosen = T.chosen === mine[0] && (await heard(t => t.includes('E5')));
  await frames(4);
  const look = id => {
    const s = getComputedStyle(T.views.get(id).tag);
    return [s.backgroundColor, s.borderTopLeftRadius];
  };
  out.sides = look(mine[0].id).every((v, k) => v !== look(theirs[0].id)[k]);
  out.bases = T.views.get(mine[0].id).group.children[0].geometry !== T.views.get(theirs[0].id).group.children[0].geometry;
  out.aimed = T.views.get(theirs[0].id).tag.classList.contains('aimed');
  const signs = ['move', 'hit'].map(kind => T.sign([...T.marks].find(([, k]) => k === kind)[0]));
  out.signs = signs.every(s => s.visible) && signs[0].geometry !== signs[1].geometry;
  // After Tab, Space: on a button it presses it; in the open list it buys what is lit; once the cursor has moved it acts on the hex.
  const u = T.chosen;
  await press('u', 'KeyU');
  out.letsGo = !!u && !T.chosen;
  T.g.gold = [30, 0];
  $('recruit').focus();
  await press(' ', 'Space');
  await frames(4);
  out.listHasFocus = T.shop && document.activeElement === wares[T.shopAt];
  await press('ArrowRight');
  await press('ArrowRight');
  await frames(4);
  const lit = T.shopAt;
  const had = T.g.units.length;
  out.focusIsLit = document.activeElement === wares[lit] && wares[lit].classList.contains('at');
  const box = [...wares, $('info'), ...document.querySelectorAll('#panel button')].filter(shown).map(e => [e, e.getBoundingClientRect()]);
  for (const [e, a] of box) {
    if (a.left < 0 || a.top < 0 || a.right > innerWidth || a.bottom > innerHeight || e.scrollWidth > e.clientWidth + 1)
      errs.push(`"${e.textContent.slice(0, 20)}" is cut off`);
    for (const [o, b] of box)
      if (o !== e && a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1)
        errs.push(`"${e.textContent.slice(0, 20)}" lies over "${o.textContent.slice(0, 20)}"`);
  }
  await press(' ', 'Space');
  out.buys = T.g.units.length === had + 1 && T.g.gold[0] === 30 - Object.values(T.PRICE)[lit];
  await ready();
  await press('r', 'KeyR');
  await frames(4);
  out.listShuts = !T.shop && document.activeElement === $('recruit');
  $('end').focus();
  T.cursor = i(2, 3);
  const now = T.g.turn;
  await frames(4);
  await press('ArrowDown');
  await frames(4);
  out.mapHasFocus = document.activeElement === $('mirror').children[i(2, 4)];
  await press(' ', 'Space');
  out.spaceChooses = T.chosen === mine[0] && T.g.turn === now && !T.g.side;
  await press('u', 'KeyU');
  document.activeElement.blur();
  T.g.gold = [0, 0];
  await frames(4);
  await press('1', 'Digit1');
  out.saysWhyNot = await heard(t => t.includes(T.words.noGold), 'live');
  // The enemy's turn in a few words: who is hurt, and whom you can strike.
  const all = [];
  new MutationObserver(() => all.push($('live').textContent)).observe($('live'), { childList: true, characterData: true, subtree: true });
  mine[0].hp = 16;
  Object.assign(theirs[0], { at: i(3, 4) });
  T.redraw();
  await frames(4);
  await press('e', 'KeyE');
  await until(() => T.g.side === 1 || T.g.turn > now);
  for (let n = 0; n < 400 && (T.g.side || T.busy); n++) {
    T.tick(20);
    if (n % 5 === 0) await wait(5);
  }
  await wait(900);
  const said = all.join(' | ');
  const part = key => T.words[key].split(':')[0].split('：')[0];
  out.tellsTurn = said.includes(part('nowHurt')) && said.includes(part('inReach'));
  const news = all.find(t => t.includes(part('inReach'))) ?? '';
  out.short = news.length > 0 && news.length < 260;
  if (!out.tellsTurn || !out.short) errs.push(said);
  return JSON.stringify({ ok: !errs.length && Object.values(out).every(Boolean), out, lang: document.documentElement.lang, errs });
};
