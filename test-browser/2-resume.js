async () => {
  const wait = ms => new Promise(r => setTimeout(r, ms));
  for (let i = 0; i < 100 && !window.T; i++) await wait(100);
  const errs = [];
  const out = {};
  const $ = id => document.getElementById(id);
  const key = (k, c = k) => window.dispatchEvent(new KeyboardEvent('keydown', { key: k, code: c, bubbles: true }));
  addEventListener('error', e => errs.push(e.message));
  out.offered = !$('resume').hidden;
  key(' ', 'Space');
  await wait(200);
  out.resumed = JSON.stringify(T.g) === localStorage.getItem('probe');
  key('Escape');
  await wait(150);
  const before = $('yield').textContent;
  $('yield').click();
  $('yield').click();
  await wait(450);
  out.asks = T.state === 'paused' && $('yield').textContent !== before;
  $('yield').click();
  await wait(100);
  for (let i = 0; i < 40 && T.state === 'playing'; i++) T.tick(30);
  out.yielded = $('over-title').textContent === 'YOU YIELD';
  const ends = [];
  const t0 = Date.now(); // whole battles, both sides played by the computer, every blow drawn
  const page = async () => {
    for (let i = 0; i < 300 && T.state === 'ending'; i++) await wait(50);
  }; // the last moment of a battle comes before its page
  await page();
  for (let n = 0; n < 4 && Date.now() - t0 < 25000; n++) {
    key('n', 'KeyN');
    for (let i = 0; i < 100 && T.state !== 'playing'; i++) await wait(50);
    if (T.state !== 'playing') {
      errs.push('no new battle');
      break;
    }
    for (let k = 0; k < 1500 && T.state === 'playing'; k++) {
      if (!T.busy && !T.g.over) T.auto();
      T.tick(60);
      if (k % 40 === 0) await wait(0);
    }
    await page();
    ends.push(`${$('over-title').textContent}: ${$('over-detail').textContent}`);
  }
  out.ended = ends.length > 1 && new Set(ends).size > 1 && T.state !== 'playing';
  return JSON.stringify({ ok: !errs.length && Object.values(out).every(Boolean), out, ends, errs: errs.slice(0, 5) });
}
