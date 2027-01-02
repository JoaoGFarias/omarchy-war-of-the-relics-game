// ---- What nobody should miss: the camera goes near, and the last moment of a battle is seen --------

// The camera's place over the whole map, and a spot it can go near. near: 0 over the map, 1 at the spot.
const lens = {
  home: new THREE.Vector3(),
  aim: new THREE.Vector3(0, 0, 0.1),
  spot: new THREE.Vector3(),
  share: 1,
  aside: 0,
  near: 0,
  on: false,
};

function goNear(x, y, z, share, aside = 0) {
  lens.spot.set(x, y, z);
  lens.share = share; // of the usual distance
  lens.aside = aside; // how far to the side the camera stands
  lens.on = true;
}

const goBack = () => {
  lens.on = false;
};

function placeCamera() {
  const k = lens.near * lens.near * (3 - 2 * lens.near);
  const target = lens.aim.clone().lerp(lens.spot, k);
  camera.position
    .copy(lens.home)
    .sub(lens.aim)
    .multiplyScalar(lerp(1, lens.share, k))
    .add(target);
  camera.position.x += lens.aside * k;
  camera.lookAt(target);
  camera.updateMatrixWorld();
}

function glide(dt) {
  const was = lens.near;
  const still = calm();
  // With less motion the camera never travels: it is near for the last picture, and else over the map.
  if (still) lens.near = lens.on && g.over ? 1 : 0;
  else lens.near = clamp(lens.near + (lens.on ? dt : -dt) / 1.1, 0, 1);
  if (lens.near !== was) placeCamera();
}

// ---- News in large letters, low on the map where no dragon lies ------------------------------------
let heraldTimer;
function herald(text, side = 0, { seconds = 0.95, more = '', big = false } = {}) {
  $('herald').replaceChildren(
    ...[text, more].filter(Boolean).map((line, n) => {
      const el = document.createElement(n ? 'small' : 'b');
      el.textContent = line;
      return el;
    }),
  );
  $('herald').style.setProperty('--side', tale(side).color);
  $('herald').className = `show ${big ? 'big' : ''}`;
  clearTimeout(heraldTimer);
  heraldTimer = setTimeout(() => {
    $('herald').className = '';
  }, seconds * 1000);
}

// Whose turn it is, small and at the edge. The enemy's stays for as long as the enemy moves.
let turnTimer;
function turnSign(text, side) {
  $('whose').textContent = text;
  $('whose').style.setProperty('--side', tale(side).color);
  $('whose').className = `show ${side ? 'them' : 'us'}`;
  clearTimeout(turnTimer);
  if (!side) turnTimer = setTimeout(hideTurn, 1600);
}

const hideTurn = () => {
  $('whose').className = '';
};

// How long all relics still have to be held, in words.
const holdText = held => (held ? say(held.side ? 'theyHold' : 'youHold', { n: held.left }) : '');

// ---- Light over the relics while one side holds them all -------------------------------------------
const beams = [];
let beamsUp = 0;
function drawBeams(dt) {
  const held = g.over?.how === 'relics' ? { side: g.over.winner, left: 0 } : holding();
  beamsUp = calm() ? +!!held : clamp(beamsUp + (held ? dt : -dt) * 1.4, 0, 1);
  if (!beams.length)
    for (let n = 0; n < 3; n++) {
      const beam = put(
        scene,
        new THREE.CylinderGeometry(1, 1, 1, 18, 1, true).translate(0, 0.5, 0),
        new THREE.MeshBasicMaterial({ transparent: true, side: THREE.DoubleSide, depthWrite: false, fog: false }),
        0,
        0,
        0,
        false,
      );
      beam.receiveShadow = false;
      beams.push(beam);
    }
  [...relics.keys()].forEach((i, n) => {
    const beam = beams[n];
    beam.visible = beamsUp > 0;
    if (held) beam.material.color.set(tale(held.side).color);
    beam.material.opacity = (DARK ? 0.3 : 0.42) * beamsUp;
    beam.position.set(HEX[i].x, heightAt(i), HEX[i].z);
    const wide = held ? 0.16 + (HOLD - held.left) * 0.05 : 0.16; // wider with every turn
    beam.scale.set(wide, 7 * beamsUp, wide);
  });
}

// ---- The gates: whole, and falling ------------------------------------------------------------------
const gates = [];
function buildGate(side, whole = true) {
  if (gates[side]) scrap(gates[side]);
  const i = GATES[side];
  const gate = new THREE.Group();
  gate.position.set(HEX[i].x, heightAt(i), HEX[i].z);
  const first = flags.length;
  [longhall, castle, temple, longhall][g.who[side]](gate, g.who[side]);
  gate.userData.flag = flags[first];
  gate.userData.flagAt = flags[first].position.y;
  if (whole) fuse(gate, new Set(flags));
  scene.add(gate);
  gates[side] = gate;
  return gate;
}

// Every part falls by itself, and ends low on the ground, leaning or lying.
function breakGate(side) {
  const gate = buildGate(side, false);
  gate.userData.parts = [...gate.children].map((mesh, n) => {
    const { x, y, z } = mesh.position;
    const tall = mesh.scale.y > Math.max(mesh.scale.x, mesh.scale.z) * 1.4;
    const out = 1.15 + chance(n) * 0.5;
    return {
      mesh,
      high: mesh.scale.y,
      low: tall ? 1 : 0.5, // a roof sinks in
      from: mesh.position.clone(),
      turn: mesh.rotation.clone(),
      to: new THREE.Vector3(x * out + (chance(n + 50) - 0.5) * 0.5, 0.05 + chance(n + 9) * 0.16, z * out + (chance(n + 70) - 0.5) * 0.5),
      tilt: [(chance(n + 20) - 0.5) * (tall ? 2.8 : 0.9), (chance(n + 30) - 0.5) * (tall ? 2.8 : 0.9)],
      wait: chance(n + 40) * 0.45 + (y < 0.4 ? 0.2 : 0),
      time: 0.35 + Math.sqrt(y) * 0.45,
    };
  });
  return gate;
}

function fallGate(side, t) {
  for (const { mesh, high, low, from, turn, to, tilt, wait, time } of gates[side].userData.parts) {
    const k = clamp((t - wait) / time, 0, 1);
    mesh.position.set(lerp(from.x, to.x, k), lerp(from.y, to.y, k * k), lerp(from.z, to.z, k));
    mesh.scale.y = high * lerp(1, low, k);
    mesh.rotation.set(turn.x + tilt[0] * k, turn.y, turn.z + tilt[1] * k);
  }
}

const dust = [];
function drawDust(at, t) {
  if (!dust.length) {
    const grey = new THREE.MeshBasicMaterial({
      color: mix(PALETTE.foreground, PALETTE.background, 0.45),
      transparent: true,
      depthWrite: false,
    });
    for (let n = 0; n < 12; n++) dust.push(put(scene, shapes.smooth, grey, 0, 0, 0, false));
  }
  const k = clamp(t / 1.9, 0, 1);
  dust[0].material.opacity = 0.34 * (1 - k);
  dust.forEach((puff, n) => {
    puff.visible = k > 0 && k < 1;
    const a = (n / dust.length) * TAU;
    const far = (0.4 + chance(n) * 0.5) * (1 + k * 1.3);
    puff.position.set(HEX[at].x + Math.cos(a) * far, 0.25 + k * (0.3 + chance(n + 5) * 0.7), HEX[at].z + Math.sin(a) * far);
    puff.scale.setScalar(0.2 + k * (0.3 + chance(n + 8) * 0.35));
  });
}

// ---- The last moment ---------------------------------------------------------------------------------
// What the picture shows after the battle is decided: the gate that falls, the three lit relics, where the last of an
// army fell, or the flag coming down for who gives up. The camera sets out as soon as the last blow is on its way.
let lastBlow = null; // the hex where a unit was last struck down
let ending = null; // { t, done }
let stone = null; // sword and shield left where the last of them fell
const lastMoment = () => (calm() ? 2.4 : { gate: 4.4, relics: 3.8, army: 3.6, yield: 2.8 }[g.over.how]);

function goToEnd() {
  const { how, winner } = g.over;
  const lost = HEX[GATES[1 - winner]];
  if (how === 'relics') goNear(0, 0.6, 0, 0.72);
  else if (how === 'army' && lastBlow !== null) {
    // from the side where the striker doesn't stand
    const { x, z } = HEX[lastBlow];
    const close = g.units.toSorted((a, b) => gap(a.at, lastBlow) - gap(b.at, lastBlow))[0];
    goNear(x, 0.6, z, 0.4, close && HEX[close.at].x > x ? -5 : 5);
  } else goNear(lost.x, 0.5, lost.z, 0.33, Math.sign(lost.x) * 4.5); // from outside the map, where nobody stands in front
}

function clearEnding() {
  ending = null;
  lastBlow = null;
  if (stone) scrap(stone);
  stone = null;
  for (const puff of dust) puff.visible = false;
  lens.on = false;
  lens.near = 0;
  beamsUp = 0;
  hideTurn();
  clearTimeout(heraldTimer);
  $('herald').className = '';
  placeCamera();
}

function once(name, at, run) {
  if (ending.t < at || ending.done.has(name)) return;
  ending.done.add(name);
  run();
}

const thud = loud => {
  noise(1.3, loud, 320);
  sound(90, 0.9, 'sawtooth', 38, 0.12 * loud);
};

const ENDINGS = {
  gate(loser) {
    const at = GATES[loser];
    once('break', 0, () => breakGate(loser));
    fallGate(loser, ending.t - 0.7);
    if (!calm()) drawDust(at, ending.t - 1);
    once('crack', 0.6, () => {
      noise(0.35, 0.5, 900);
      splinters(14, sideOfHex(at), 0);
    });
    once('fall', 1, () => {
      thud(0.6);
      if (calm()) return;
      shake = 0.6;
      burst(HEX[at].x, 0.8, HEX[at].z, tale(1 - loser).color, 60, 4);
    });
    once('settle', 1.7, () => thud(0.3));
  },
  relics(loser) {
    [...relics.entries()].forEach(([i, relic], n) =>
      once(`relic${n}`, 0.5 + n * 0.5, () => {
        sound(523 * 2 ** (n / 3), 0.9, 'triangle', 523 * 2 ** (n / 3), 0.14);
        if (calm()) return;
        relic.userData.pop = 1.4;
        burst(HEX[i].x, 1.9, HEX[i].z, tale(1 - loser).color, 50, 4);
      }),
    );
  },
  army(loser) {
    if (lastBlow === null) return;
    const { x, z } = HEX[lastBlow];
    once('stone', 0, () => {
      stone = new THREE.Group();
      stone.position.set(x, heightAt(lastBlow), z);
      const cloth = surfaces.cloth[g.who[loser]];
      chunk(stone, shapes.box, surfaces.steel, 0, 0.55, 0, 0.14, 1.1, 0.05);
      chunk(stone, shapes.box, surfaces.gold, 0, 1.05, 0, 0.42, 0.08, 0.08);
      chunk(stone, shapes.rod, surfaces.wood, 0, 1.2, 0, 0.04, 0.26, 0.04);
      chunk(stone, shapes.rod, cloth, 0.1, 0.3, 0.3, 0.34, 0.06, 0.34).rotation.x = 1.1;
      chunk(stone, shapes.smooth, surfaces.gold, 0.1, 0.34, 0.34, 0.1);
      stone.rotation.z = 0.12;
      stone.scale.setScalar(1.35);
      scene.add(stone);
      thud(0.3);
    });
    stone.position.y = heightAt(lastBlow) + (1 - clamp(ending.t / 0.35, 0, 1)) * 2.5;
  },
  yield(loser) {
    const { flag, flagAt } = gates[loser].userData;
    flag.position.y = flagAt - 0.5 * clamp((ending.t - 0.5) / 1.5, 0, 1);
    once('down', 0.5, () => sound(330, 1.2, 'triangle', 165, 0.12));
  },
};

// The last picture: the winners cheer, and who yields bows. It goes on behind the page with the words.
function drawEnding(dt) {
  if (!g.over || ['title', 'help', 'options'].includes(state)) return;
  if (!calm() || state !== 'playing') goToEnd();
  if (state === 'playing') return;
  ending ??= { t: 0, done: new Set() };
  ending.t = calm() ? 99 : ending.t + dt;
  const { how, winner } = g.over;
  ENDINGS[how](1 - winner);
  for (const [id, v] of views) {
    if (v.side === winner && !calm()) v.body.position.y = 0.12 + Math.abs(Math.sin(ending.t * 5.5 + id)) * 0.24;
    if (v.side === 1 - winner && how === 'yield') v.body.rotation.x = 0.4 * clamp(ending.t - 0.4, 0, 1);
  }
}
