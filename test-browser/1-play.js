async () => {
  const wait = ms => new Promise(r => setTimeout(r, ms));
  for (let i = 0; i < 100 && !window.T; i++) await wait(100);
  const errs = [];
  const out = {};
  const $ = id => document.getElementById(id);
  const key = (k, c = k) => window.dispatchEvent(new KeyboardEvent('keydown', { key: k, code: c, bubbles: true }));
  addEventListener('error', e => errs.push(e.message));
  const settle = () => {
    for (let i = 0; i < 400 && T.busy; i++) T.tick(20);
    T.tick(2);
  };
  key('3', 'Digit3');
  await wait(200);
  key(' ', 'Space');
  await wait(200);
  settle();
  out.started = T.state === 'playing' && T.g.who[0] === 2 && T.g.units.length === 18 && T.views.size === 18;
  const u = T.g.units.find(u => !u.side && T.stops(u).length > 3);
  const from = u.at;
  const to = T.stops(u).find(i => i !== from);
  T.press(from);
  out.chosen = T.chosen?.id === u.id;
  T.press(to);
  settle();
  out.moved = T.unitAt(to)?.id === u.id;
  for (let i = 0; i < 100 && $('undo').disabled; i++) await wait(50);
  out.undoLit = !$('undo').disabled;
  $('undo').click();
  T.tick(2);
  out.undone = T.unitAt(from)?.id === u.id && !T.unitAt(to);
  $('recruit').click();
  T.tick(2);
  await wait(100);
  out.shop = !$('shop').hidden;
  $('shop').children[0].click();
  T.tick(2);
  settle();
  out.recruited = T.g.units.length === 19 && T.views.size === 19;
  key('Escape');
  await wait(150);
  out.paused = T.state === 'paused';
  key('Escape');
  await wait(150);
  $('end').click();
  T.tick(2);
  for (let i = 0; i < 600 && (T.g.side || T.busy); i++) {
    settle();
    T.tick(30);
    if (i % 20 === 0) await wait(0);
  }
  out.answered = T.g.turn === 2 && !T.g.side;
  localStorage.setItem('probe', JSON.stringify(T.g));
  return JSON.stringify({ ok: !errs.length && Object.values(out).every(Boolean), out, errs });
}
