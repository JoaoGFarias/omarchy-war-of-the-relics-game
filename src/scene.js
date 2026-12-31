const { clamp, lerp, damp } = THREE.MathUtils;
const TAU = Math.PI * 2;
const DARK = PALETTE.mode === 'dark';
const mix = (a, b, t) => new THREE.Color(a).lerp(new THREE.Color(b), t);
for (const t of [...TALES, DRAGON]) t.color = PALETTE[t.color];

// ---- Building: the land --------------------------------------------------------------------------
const chance = i => {
  const v = Math.sin(i * 127.1) * 43758.5;
  return v - Math.floor(v);
};

const matte = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.9, flatShading: true, ...extra });
const glowing = color => new THREE.MeshBasicMaterial({ color });
const dusky = (color, amount) => mix(PALETTE.background, color, DARK ? amount : Math.min(1, amount * 1.5));
const shape = points => new THREE.Shape(points.map(p => new THREE.Vector2(...p)));
const prism = (points, depth) => new THREE.ExtrudeGeometry(shape(points), { depth, bevelEnabled: false });
function put(parent, geometry, material, x = 0, y = 0, z = 0, shadow = true) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  mesh.castShadow = shadow;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

const chunk = (parent, geometry, material, x, y, z, sx, sy = sx, sz = sx) => {
  const m = put(parent, geometry, material, x, y, z);
  m.scale.set(sx, sy, sz);
  return m;
};

const TOP = { plain: 0, forest: 0, hill: 0.32, peak: 0.1, water: -0.3, shrine: 0.06, gate: 0.12 };
const heightAt = i => TOP[g.land[i]];
let relics = new Map();
let shapes;
let surfaces;
let landGroup;
let waves = [];
let flags = [];
let cursorMesh;
let glowPool = [];
let readyRings = [];
let embers;
let motes;
let dragonBeast;
let arrow;
let bolt;
function materials() {
  surfaces = {
    plain: matte(dusky(PALETTE.green, 0.34)),
    forest: matte(dusky(PALETTE.green, 0.25)),
    hill: matte(dusky(mix(PALETTE.yellow, PALETTE.green, 0.45), 0.38)),
    peak: matte(dusky(PALETTE.muted, 0.7)),
    water: new THREE.MeshStandardMaterial({
      color: dusky(PALETTE.blue, 0.5),
      roughness: 0.25,
      metalness: 0.1,
      emissive: PALETTE.blue,
      emissiveIntensity: 0.08,
    }),
    shrine: matte(dusky(PALETTE.magenta, 0.42)),
    gate: matte(dusky(PALETTE.foreground, 0.35)),
    leaf: [matte(dusky(PALETTE.green, 0.62)), matte(dusky(mix(PALETTE.green, PALETTE.cyan, 0.6), 0.6))],
    bark: matte(dusky(PALETTE.orange, 0.35)),
    rock: matte(dusky(PALETTE.foreground, 0.45)),
    snow: matte(mix(PALETTE.foreground, '#ffffff', 0.7)),
    stone: matte(dusky(PALETTE.foreground, 0.6)),
    wood: matte(dusky(PALETTE.orange, 0.5)),
    gold: new THREE.MeshStandardMaterial({
      color: mix(PALETTE.yellow, '#ffffff', 0.1),
      roughness: 0.3,
      metalness: 0.4,
      emissive: PALETTE.yellow,
      emissiveIntensity: 0.25,
    }),
    steel: new THREE.MeshStandardMaterial({ color: mix(PALETTE.foreground, '#ffffff', 0.55), roughness: 0.35, metalness: 0.3 }),
    skin: matte(mix(mix(PALETTE.orange, '#ffffff', 0.55), PALETTE.yellow, 0.15), { flatShading: false }),
    dark: matte(mix(PALETTE.background, '#000000', DARK ? 0.35 : 0.6)),
    horse: matte(mix(PALETTE.orange, '#000000', 0.55)),
    grey: matte(mix(PALETTE.foreground, '#ffffff', 0.45)),
    sail: matte(mix(PALETTE.red, PALETTE.yellow, 0.4), { side: THREE.DoubleSide }),
    down: matte(mix(PALETTE.foreground, '#ffffff', 0.7), { side: THREE.DoubleSide }),
    lamp: glowing(mix(PALETTE.yellow, PALETTE.orange, 0.3)),
    cloth: [...TALES, { color: PALETTE.red }].map(l =>
      matte(l.color, { emissive: l.color, emissiveIntensity: 0.16, side: THREE.DoubleSide }),
    ),
    trim: [
      mix(PALETTE.orange, '#000000', 0.45),
      mix(PALETTE.blue, '#ffffff', 0.5),
      mix(PALETTE.red, '#000000', 0.25),
      mix(PALETTE.magenta, '#000000', 0.5),
    ].map(c => matte(c)),
    thatch: matte(dusky(PALETTE.yellow, 0.6)),
    marble: matte(mix(PALETTE.foreground, '#ffffff', 0.6)),
    relic: new THREE.MeshStandardMaterial({ color: PALETTE.magenta, emissive: PALETTE.magenta, emissiveIntensity: 0.7, roughness: 0.2 }),
    ripple: new THREE.MeshBasicMaterial({ color: mix(PALETTE.blue, '#ffffff', 0.3), transparent: true, opacity: 0.45 }),
  };
  const flat = geometry => geometry.rotateX(-Math.PI / 2);
  const six = Array.from({ length: 6 }, (_, k) => [Math.sin((k / 6) * TAU) * 0.89, Math.cos((k / 6) * TAU) * 0.89]);
  shapes = {
    tile: flat(
      new THREE.ExtrudeGeometry(shape(six), { depth: 0.8, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.06, bevelSegments: 1 }),
    ).translate(0, -0.86, 0),
    ring: flat(new THREE.RingGeometry(0.76, 0.93, 6, 1, Math.PI / 6)),
    fill: flat(new THREE.CircleGeometry(0.86, 6, Math.PI / 6)),
    halo: flat(new THREE.RingGeometry(0.58, 0.68, 32)),
    aim: flat(new THREE.RingGeometry(0.84, 1, 6, 1, Math.PI / 6)),
    // Round is yours and angular is the enemy's, in the bases, the relics and the labels alike.
    slab: new THREE.CylinderGeometry(0.66, 0.72, 0.12, 4),
    hoop: flat(new THREE.TorusGeometry(2.5, 0.3, 6, 28)),
    angles: flat(new THREE.TorusGeometry(2.9, 0.34, 4, 4)),
    dot: flat(new THREE.CircleGeometry(0.17, 18)),
    claws: flat(
      new THREE.ShapeGeometry(
        Array.from({ length: 6 }, (_, k) => {
          const a = (k / 6) * TAU;
          const p = (turn, r) => [Math.sin(a + turn) * r, Math.cos(a + turn) * r];
          return shape([p(-0.24, 0.86), p(0.24, 0.86), p(0, 0.42)]);
        }),
      ),
    ),
    ripple: flat(new THREE.TorusGeometry(0.3, 0.018, 5, 18, 2)),
    cone: new THREE.ConeGeometry(1, 1, 7),
    ball: new THREE.IcosahedronGeometry(1, 1),
    smooth: new THREE.SphereGeometry(1, 16, 12),
    box: new THREE.BoxGeometry(1, 1, 1),
    rod: new THREE.CylinderGeometry(1, 1, 1, 10),
    disc: new THREE.CylinderGeometry(0.5, 0.56, 0.12, 28),
    stone: new THREE.DodecahedronGeometry(1, 0),
    robe: new THREE.LatheGeometry(
      [
        [0, 0],
        [0.3, 0],
        [0.27, 0.12],
        [0.19, 0.42],
        [0.22, 0.56],
        [0.12, 0.66],
        [0, 0.68],
      ].map(p => new THREE.Vector2(...p)),
      14,
    ),
    helm: new THREE.SphereGeometry(0.165, 14, 8, 0, TAU, 0, Math.PI / 2),
    cape: new THREE.CylinderGeometry(0.17, 0.33, 0.62, 10, 1, true, Math.PI * 0.6, Math.PI * 0.8),
    bow: new THREE.TorusGeometry(0.3, 0.025, 6, 18, Math.PI * 1.1),
    wing: new THREE.ShapeGeometry(
      shape([
        [0, 0],
        [1.6, 2.7],
        [4.6, 2.2],
        [3.7, 0.9],
        [2.9, 1],
        [2.3, -0.1],
        [1.3, 0.3],
      ]),
    ),
    feather: new THREE.ShapeGeometry(
      shape([
        [0, 0],
        [0.12, 0.3],
        [0.5, 0.42],
        [0.42, 0.2],
        [0.34, 0.12],
        [0.24, -0.04],
      ]),
    ),
    kite: prism(
      [
        [-0.16, 0.2],
        [0.16, 0.2],
        [0.15, -0.02],
        [0, -0.26],
        [-0.15, -0.02],
      ],
      0.05,
    ),
    turf: prism(
      [
        [-0.62, 0],
        [0.62, 0],
        [0, 0.72],
      ],
      1.3,
    ),
    tent: prism(
      [
        [-0.36, 0],
        [0.36, 0],
        [0, 0.34],
      ],
      0.8,
    ),
  };
}

function pine(parent, x, z, s, material) {
  chunk(parent, shapes.rod, surfaces.bark, x, 0.12 * s, z, 0.05 * s, 0.24 * s, 0.05 * s);
  for (const [y, w] of [
    [0.35, 0.3],
    [0.58, 0.23],
    [0.8, 0.15],
  ])
    chunk(parent, shapes.cone, material, x, y * s, z, w * s, 0.36 * s, w * s);
}

function oak(parent, x, z, s, material) {
  chunk(parent, shapes.rod, surfaces.bark, x, 0.2 * s, z, 0.05 * s, 0.4 * s, 0.05 * s);
  chunk(parent, shapes.ball, material, x, 0.56 * s, z, 0.29 * s, 0.31 * s, 0.29 * s);
}

function banner(parent, side, x, y, z, s = 1) {
  chunk(parent, shapes.rod, surfaces.wood, x, y + 0.35 * s, z, 0.02, 0.8 * s, 0.02);
  flags.push(chunk(parent, shapes.box, surfaces.cloth[side], x + 0.17 * s, y + 0.6 * s, z, 0.32 * s, 0.22 * s, 0.02));
}

function drawLand() {
  if (landGroup) scrap(landGroup);
  landGroup = new THREE.Group();
  scene.add(landGroup);
  waves = [];
  flags = [];
  relics = new Map();
  for (const hex of HEX) {
    const kind = g.land[hex.i];
    const tile = new THREE.Group();
    tile.position.set(hex.x, TOP[kind], hex.z);
    landGroup.add(tile);
    put(tile, shapes.tile, surfaces[kind], 0, 0, 0, false);
    const west = hex.x < 0 || (hex.x === 0 && hex.z < 0);
    const n = k => chance(hex.i * 7 + k);
    if (kind === 'forest')
      for (let k = 0; k < 5; k++) {
        const a = (k / 5) * TAU + n(1);
        const d = 0.55 + n(k + 2) * 0.12;
        (west ? pine : oak)(tile, Math.cos(a) * d, Math.sin(a) * d, 0.75 + n(k + 8) * 0.45, surfaces.leaf[west ? 1 : 0]);
      }
    if (kind === 'hill')
      for (let k = 0; k < 3; k++) {
        const a = n(k) * TAU;
        chunk(tile, shapes.stone, surfaces.rock, Math.cos(a) * 0.62, 0.03, Math.sin(a) * 0.62, 0.1 + n(k + 4) * 0.09);
      }
    if (kind === 'peak') {
      chunk(tile, shapes.cone, surfaces.rock, 0, 0.75, 0, 0.75, 1.6, 0.7).rotation.y = n(1) * 6;
      chunk(tile, shapes.cone, surfaces.snow, 0, 1.3, 0, 0.3, 0.6, 0.28).rotation.y = n(1) * 6;
      chunk(tile, shapes.cone, surfaces.rock, 0.42, 0.35, 0.3, 0.38, 0.8, 0.36);
      chunk(tile, shapes.cone, surfaces.rock, -0.42, 0.3, 0.28, 0.34, 0.7, 0.3);
    }
    if (kind === 'water')
      for (let k = 0; k < 3; k++) {
        const r = put(tile, shapes.ripple, surfaces.ripple, n(k) * 0.8 - 0.4, 0.02, n(k + 3) * 0.8 - 0.4, false);
        r.rotation.y = n(k + 6) * 0.8 + 0.6;
        waves.push(r);
      }
    if (kind === 'shrine') {
      const relic = chunk(tile, shapes.stone, surfaces.relic, 0, 1.5, 0, 0.17, 0.26, 0.17);
      relic.castShadow = false;
      relics.set(hex.i, relic);
    }
    if (kind === 'shrine')
      for (let k = 0; k < 6; k++) {
        const a = ((k + 0.5) / 6) * TAU;
        chunk(tile, shapes.box, surfaces.stone, Math.sin(a) * 0.72, 0.3, Math.cos(a) * 0.72, 0.2, 0.55 + n(k) * 0.25, 0.12).rotation.y = a;
      }
    if (kind === 'plain' && n(5) < 0.4)
      for (let k = 0; k < 3; k++) chunk(tile, shapes.cone, surfaces.leaf[k % 2], n(k) - 0.5, 0.06, n(k + 9) - 0.5, 0.035, 0.16, 0.035);
    if (kind === 'gate') {
      const side = hex.x < 0 ? 0 : 1;
      [longhall, castle, temple, longhall][g.who[side]](tile, g.who[side]);
    }
  }
  fuse(landGroup, new Set([...waves, ...flags, ...relics.values()]));
}

function temple(tile, t) {
  // Olympus: a columned temple
  for (let k = 0; k < 3; k++) chunk(tile, shapes.box, surfaces.marble, 0, 0.05 + k * 0.09, 0, 1.35 - k * 0.12, 0.09, 1.35 - k * 0.12);
  chunk(tile, shapes.box, surfaces.lamp, 0, 0.55, 0, 0.45, 0.6, 0.6);
  for (const x of [-0.45, -0.15, 0.15, 0.45])
    for (const z of [-0.45, 0.45]) chunk(tile, shapes.rod, surfaces.marble, x, 0.6, z, 0.06, 0.72, 0.06);
  chunk(tile, shapes.box, surfaces.marble, 0, 1, 0, 1.15, 0.1, 1.15);
  const roof = put(tile, shapes.turf, surfaces.cloth[t], 0, 1.04, -0.6);
  roof.scale.set(0.95, 0.55, 0.92);
  banner(tile, t, 0, 1.35, 0, 0.8);
}

function longhall(tile, t) {
  // Midgard under turf, Heorot under thatch, behind a stake wall
  chunk(tile, shapes.box, surfaces.wood, 0, 0.25, 0, 0.95, 0.5, 1.15);
  put(tile, shapes.turf, t ? surfaces.thatch : surfaces.leaf[0], 0, 0.45, -0.65);
  for (const s of [-1, 1]) chunk(tile, shapes.box, surfaces.wood, s * 0.13, 1.2, 0.66, 0.07, 0.45, 0.07).rotation.z = -s * 0.6;
  chunk(tile, shapes.box, surfaces.lamp, 0, 0.2, 0.58, 0.24, 0.38, 0.03);
  for (let k = 0; k < 14; k++) {
    const a = (k / 14) * TAU;
    if (Math.sin(a) < 0.85) chunk(tile, shapes.rod, surfaces.wood, Math.cos(a) * 0.82, 0.2, Math.sin(a) * 0.82, 0.045, 0.5, 0.045);
  }
  banner(tile, t, -0.55, 0.9, -0.4, 1.2);
}

function castle(tile) {
  // Camelot: towers with blue roofs
  const tower = (x, z, r, h) => {
    chunk(tile, shapes.rod, surfaces.stone, x, h / 2, z, r, h, r);
    chunk(tile, shapes.rod, surfaces.stone, x, h, z, r * 1.2, 0.09, r * 1.2);
    chunk(tile, shapes.cone, surfaces.cloth[1], x, h + r * 1.3, z, r * 1.25, r * 2.5, r * 1.25);
  };
  for (const x of [-0.56, 0.56]) for (const z of [-0.45, 0.45]) tower(x, z, 0.17, 0.75);
  tower(0, -0.12, 0.27, 1.3);
  for (const s of [-1, 1]) {
    chunk(tile, shapes.box, surfaces.stone, 0, 0.27, s * 0.45, 1, 0.54, 0.12);
    chunk(tile, shapes.box, surfaces.stone, s * 0.56, 0.27, 0, 0.12, 0.54, 0.8);
  }
  chunk(tile, shapes.box, surfaces.wood, 0, 0.2, 0.52, 0.28, 0.4, 0.04);
  chunk(tile, shapes.box, surfaces.lamp, 0, 0.95, 0.15, 0.08, 0.16, 0.04);
  banner(tile, 1, 0, 1.85, -0.12, 0.8);
}

// Beyond the map: more land running into the mist, mountains, and Fafnir asleep on his gold.
function surroundings() {
  const spots = [];
  const dummy = new THREE.Object3D();
  const rim = new THREE.Group();
  scene.add(rim);
  for (let r = -9; r < 19; r++)
    for (let c = -12; c < 25; c++)
      if (r < 0 || r >= ROWS || c < 0 || c >= (r & 1 ? 12 : 13)) spots.push([Math.sqrt(3) * (c + (r & 1) / 2 - 6), 1.5 * (r - 4)]);
  const ground = new THREE.InstancedMesh(shapes.tile, matte('#ffffff'), spots.length);
  const near = dusky(PALETTE.green, 0.13);
  const wild = dusky(PALETTE.muted, 0.32);
  spots.forEach(([x, z], i) => {
    dummy.position.set(x, -0.5 - chance(i) * 0.25, z);
    dummy.updateMatrix();
    ground.setMatrixAt(i, dummy.matrix);
    ground.setColorAt(i, near.clone().lerp(wild, chance(i + 40)));
  });
  ground.receiveShadow = true;
  scene.add(ground);
  const greens = [0.22, 0.28, 0.34].map(k => matte(dusky(PALETTE.green, k)));
  const slope = matte(dusky(PALETTE.muted, 0.5));
  const cap = matte(dusky(PALETTE.foreground, 0.55));
  for (let i = 0; i < 46; i++) {
    const x = i < 24 ? (i % 2 ? 1 : -1) * (12.6 + chance(i) * 7) : (chance(i) - 0.5) * 34;
    const z = i < 24 ? (chance(i + 60) - 0.5) * 17 : -8.4 - chance(i + 60) * 3;
    if (Math.abs(x + 1) < 3.6 && z < -8) continue; // room for the dragon
    const t = new THREE.Group();
    t.position.set(x, -0.45, z);
    rim.add(t);
    (x < 0 ? pine : oak)(t, 0, 0, 1.2 + chance(i + 90), greens[i % 3]);
  }
  for (let i = 0; i < 13; i++) {
    const x = (i - 6) * 4.4;
    const z = -15 - chance(i) * 4;
    const s = 3 + chance(i + 5) * 2.6;
    chunk(rim, shapes.cone, slope, x, s * 0.5 - 0.7, z, s * 0.9, s * 1.5, s * 0.8).rotation.y = i;
    chunk(rim, shapes.cone, cap, x, s * 0.98 - 0.7, z, s * 0.32, s * 0.55, s * 0.29).rotation.y = i;
  }
  const coins = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.1, 0.1, 0.03, 9), surfaces.gold, 160);
  for (let i = 0; i < 160; i++) {
    const t = chance(i) * TAU;
    const d = Math.sqrt(chance(i + 30)) * 2.3;
    dummy.position.set(-1 + Math.cos(t) * d, -0.35 + (1 - d / 2.3) * 0.5, -9.7 + Math.sin(t) * d * 0.7);
    dummy.rotation.set(chance(i + 60) - 0.5, 0, chance(i + 80) - 0.5);
    dummy.updateMatrix();
    coins.setMatrixAt(i, dummy.matrix);
  }
  scene.add(coins);
  dragonBeast = dragon(scene, -1, 0.1, -9.8, 0.42, dusky(PALETTE.red, 0.6));
  fuse(rim);
  fuse(dragonBeast);
  const up = new Float32Array(140 * 3);
  for (let i = 0; i < 140; i++) up.set([(chance(i) - 0.5) * 30, 0.5 + chance(i + 200) * 4, (chance(i + 400) - 0.5) * 20], i * 3);
  const dust = new THREE.BufferGeometry();
  dust.setAttribute('position', new THREE.BufferAttribute(up, 3));
  motes = new THREE.Points(
    dust,
    new THREE.PointsMaterial({ color: PALETTE.yellow, size: 0.055, transparent: true, opacity: DARK ? 0.6 : 0.3 }),
  );
  scene.add(motes);
}

function dragon(parent, x, y, z, size, color) {
  // Fafnir, as he lies in Four Legends Pinball
  const beast = new THREE.Group();
  beast.position.set(x, y, z);
  beast.scale.setScalar(size);
  beast.rotation.y = -0.3;
  parent.add(beast);
  const hide = matte(color);
  const spine = matte(mix(color, '#000000', 0.5));
  const thorn = new THREE.ConeGeometry(0.22, 0.8, 4);
  const segments = 60;
  const point = new THREE.Vector3();
  const path = new THREE.CatmullRomCurve3(
    [
      [4.8, 0.2, 2.6],
      [1.5, 0.3, 4.4],
      [-3, 0.4, 3],
      [-4, 0.5, -0.8],
      [-1.4, 0.7, -3.6],
      [2.4, 0.9, -2.8],
      [3.4, 1.1, 0],
      [1.8, 1.4, 1.9],
      [0.2, 1.5, 2.6],
    ].map(p => new THREE.Vector3(...p)),
  );
  for (let i = 0; i < segments; i++) {
    const t = i / (segments - 1);
    const w = t < 0.62 ? lerp(0.12, 1, t / 0.62) : lerp(1, 0.6, (t - 0.62) / 0.38);
    path.getPointAt(t, point);
    chunk(beast, shapes.ball, hide, point.x, point.y, point.z, w);
    if (i % 3 === 0 && i > 8) chunk(beast, thorn, spine, point.x, point.y + w * 1.08, point.z, 0.5 + w * 0.6);
  }
  const head = new THREE.Group();
  head.position.copy(point);
  head.scale.setScalar(1.35);
  beast.add(head);
  chunk(head, shapes.ball, hide, 0, 0, 0, 0.72, 0.55, 0.85);
  chunk(head, shapes.rod, hide, 0, -0.1, 0.9, 0.42, 1.2, 0.36).rotation.x = Math.PI / 2;
  for (const s of [-1, 1]) {
    chunk(head, shapes.box, surfaces.dark, s * 0.42, 0.3, 0.5, 0.3, 0.06, 0.1);
    chunk(head, shapes.cone, spine, s * 0.42, 0.55, -0.7, 0.15, 1.2, 0.15).rotation.x = -1;
  }
  return beast;
}

// ---- Building: the armies ------------------------------------------------------------------------
function wyrm(body) {
  // Fafnir awake: coiled, neck reared, wings up
  const point = new THREE.Vector3();
  const hide = matte(mix(PALETTE.red, PALETTE.background, 0.12));
  const spine = matte(mix(PALETTE.red, '#000000', 0.6));
  const path = new THREE.CatmullRomCurve3(
    [
      [1, 0.1, 0.35],
      [0.6, 0.16, -0.4],
      [-0.35, 0.22, -0.45],
      [-0.75, 0.26, 0.1],
      [-0.3, 0.32, 0.45],
      [0.3, 0.45, 0.3],
      [0.3, 0.85, -0.05],
      [0.02, 1.25, -0.08],
      [0, 1.4, 0.28],
    ].map(p => new THREE.Vector3(...p)),
  );
  for (let i = 0; i < 50; i++) {
    const k = i / 49;
    const w = k < 0.6 ? lerp(0.05, 0.3, k / 0.6) : lerp(0.3, 0.17, (k - 0.6) / 0.4);
    path.getPointAt(k, point);
    chunk(body, shapes.ball, hide, point.x, point.y, point.z, w);
    if (i % 3 === 0 && i > 6) chunk(body, shapes.cone, spine, point.x, point.y + w, point.z - 0.05, 0.06, 0.24, 0.06);
  }
  const head = new THREE.Group();
  head.position.copy(point);
  head.scale.setScalar(0.46);
  body.add(head);
  chunk(head, shapes.ball, hide, 0, 0, 0, 0.72, 0.55, 0.85);
  chunk(head, shapes.rod, hide, 0, -0.1, 0.85, 0.42, 1.1, 0.34).rotation.x = Math.PI / 2;
  for (const e of [-1, 1]) {
    chunk(head, shapes.smooth, surfaces.lamp, e * 0.42, 0.32, 0.5, 0.18);
    chunk(head, shapes.cone, spine, e * 0.42, 0.55, -0.7, 0.15, 1.2, 0.15).rotation.x = -1;
    const w = put(body, shapes.wing, surfaces.sail, e * 0.2, 0.75, -0.2);
    w.scale.set(e * 0.3, 0.36, 0.3);
    w.rotation.y = e * 0.35;
  }
}

// Norse horns, Arthur's plumes and kite shields, Greek crests, the Geats' boar-crested caps.
function figure(unit) {
  const body = new THREE.Group();
  if (unit.kind === 'fafnir') {
    wyrm(body);
    return body;
  }
  const side = g.who[unit.side];
  const cloth = surfaces.cloth[side];
  const trim = surfaces.trim[side];
  const wings = (person, y, k) => {
    for (const e of [-1, 1]) {
      const w = put(person, shapes.feather, surfaces.down, e * 0.1, y, -0.12);
      w.scale.set(e * k, k, k);
      w.rotation.y = e * 0.5;
    }
  };
  const man = (x, y, z, k = 1) => {
    const person = new THREE.Group();
    person.position.set(x, y, z);
    person.scale.setScalar(k);
    body.add(person);
    put(person, shapes.robe, cloth);
    chunk(person, shapes.rod, trim, 0, 0.3, 0, 0.235, 0.07, 0.235);
    chunk(person, shapes.smooth, surfaces.skin, 0, 0.8, 0, 0.145);
    put(person, shapes.helm, surfaces.steel, 0, 0.82, 0);
    if (side === 1) chunk(person, shapes.box, cloth, 0, 1.02, -0.02, 0.05, 0.14, 0.26);
    if (side === 2) {
      chunk(person, shapes.box, trim, 0, 1.03, -0.03, 0.06, 0.2, 0.36);
      chunk(person, shapes.box, surfaces.gold, 0, 0.86, 0.15, 0.24, 0.05, 0.05);
    }
    if (side === 3) {
      chunk(person, shapes.rod, surfaces.horse, 0, 0.84, 0, 0.185, 0.07, 0.185);
      chunk(person, shapes.cone, surfaces.gold, 0, 1.03, 0.05, 0.05, 0.16, 0.09);
    }
    if (!side) for (const e of [-1, 1]) chunk(person, shapes.cone, surfaces.gold, e * 0.19, 0.95, 0, 0.04, 0.2, 0.04).rotation.z = -e * 0.5;
    return person;
  };
  const shield = (person, x, y, z, k = 1) => {
    if (side === 1) return chunk(person, shapes.kite, trim, x, y, z, k);
    chunk(person, shapes.rod, trim, x, y, z, 0.2 * k, 0.05, 0.2 * k).rotation.x = Math.PI / 2;
    chunk(person, shapes.smooth, surfaces.gold, x, y, z + 0.04, 0.06 * k);
  };
  const sword = (person, x, y, z, k = 1) => {
    const w = new THREE.Group();
    w.position.set(x, y, z);
    w.rotation.z = -0.35;
    person.add(w);
    chunk(w, shapes.box, surfaces.steel, 0, 0.34 * k, 0, 0.06 * k, 0.56 * k, 0.025);
    chunk(w, shapes.box, surfaces.gold, 0, 0.05 * k, 0, 0.2 * k, 0.04 * k, 0.05);
    chunk(w, shapes.rod, surfaces.wood, 0, -0.04 * k, 0, 0.025 * k, 0.14 * k, 0.025 * k);
  };
  const spear = (person, x, y, z, long = 1.25) => {
    chunk(person, shapes.rod, surfaces.wood, x, y + long / 2, z, 0.022, long, 0.022);
    chunk(person, shapes.cone, surfaces.steel, x, y + long + 0.08, z, 0.055, 0.2, 0.03);
  };
  if (unit.kind === 'hero') {
    const person = man(0, 0, 0, 1.22);
    put(person, shapes.cape, surfaces.gold, 0, 0.34, -0.03);
    sword(person, 0.3, 0.42, 0.08, 1.35);
    shield(person, -0.24, 0.42, 0.17);
    chunk(person, shapes.rod, surfaces.gold, 0, 0.87, 0, 0.175, 0.05, 0.175);
  }
  if (unit.kind === 'warrior') {
    const person = man(0, 0, 0);
    shield(person, -0.2, 0.4, 0.2, 1.1);
    if (side % 3) sword(person, 0.3, 0.4, 0.05, 1.1);
    else {
      chunk(person, shapes.rod, surfaces.wood, 0.31, 0.5, 0.05, 0.025, 0.75, 0.025);
      chunk(person, shapes.box, surfaces.steel, 0.39, 0.78, 0.05, 0.18, 0.2, 0.03);
    }
  }
  if (unit.kind === 'spear') {
    const person = man(0, 0, 0);
    spear(person, 0.3, 0.05, 0.05);
    shield(person, -0.1, 0.38, 0.24, 1.35);
  }
  if (unit.kind === 'archer') {
    const person = man(0, 0, 0, 0.94);
    put(person, shapes.bow, surfaces.wood, 0.2, 0.48, 0.18).rotation.z = -Math.PI * 0.55;
    chunk(person, shapes.rod, surfaces.steel, 0.24, 0.48, 0.2, 0.008, 0.56, 0.008);
    chunk(person, shapes.rod, surfaces.wood, -0.08, 0.6, -0.22, 0.07, 0.36, 0.07).rotation.z = 0.3;
  }
  if (unit.kind === 'valkyrie') {
    const person = man(0, 0.06, 0);
    wings(person, 0.45, 1.15);
    spear(person, 0.3, 0.05, 0.05);
    shield(person, -0.22, 0.42, 0.18);
  }
  if (unit.kind === 'knight') {
    const person = man(0, 0, 0, 1.08);
    put(person, shapes.cape, trim, 0, 0.34, -0.03);
    shield(person, -0.16, 0.42, 0.24, 1.6);
    sword(person, 0.32, 0.42, 0.06, 1.25);
  }
  if (unit.kind === 'crew') {
    const hull = chunk(body, shapes.smooth, surfaces.wood, 0, 0.16, 0, 0.32, 0.2, 0.62);
    hull.castShadow = true;
    for (const e of [-1, 1]) {
      chunk(body, shapes.cone, surfaces.wood, 0, 0.42, e * 0.56, 0.06, 0.5, 0.06).rotation.x = e * 0.35;
      for (const z of [-0.25, 0.05, 0.35])
        chunk(body, shapes.rod, z ? cloth : surfaces.gold, e * 0.31, 0.24, z, 0.11, 0.03, 0.11).rotation.z = Math.PI / 2;
    }
    const person = man(0, 0.22, -0.05, 0.85);
    spear(person, 0.3, 0.05, 0.05);
    shield(person, -0.22, 0.42, 0.18);
  }
  if (unit.kind === 'rider' || unit.kind === 'pegasus') {
    if (unit.kind === 'pegasus') wings(body, 0.5, 1.5);
    const coat = unit.kind === 'pegasus' || side === 1 ? surfaces.grey : surfaces.horse;
    chunk(body, shapes.smooth, coat, 0, 0.4, 0, 0.19, 0.19, 0.4);
    chunk(body, shapes.rod, coat, 0, 0.62, 0.38, 0.09, 0.4, 0.11).rotation.x = 0.6;
    chunk(body, shapes.smooth, coat, 0, 0.8, 0.54, 0.09, 0.1, 0.19);
    for (const x of [-0.11, 0.11]) for (const z of [-0.25, 0.25]) chunk(body, shapes.rod, coat, x, 0.17, z, 0.04, 0.36, 0.04);
    chunk(body, shapes.box, cloth, 0, 0.45, -0.04, 0.42, 0.2, 0.36);
    chunk(body, shapes.cone, surfaces.dark, 0, 0.4, -0.45, 0.06, 0.4, 0.06).rotation.x = 0.4;
    const person = man(0, 0.48, -0.05, 0.72);
    spear(person, 0.3, -0.05, 0.1, 1.2);
    shield(person, -0.24, 0.4, 0.15);
  }
  if (unit.kind === 'ram') {
    put(body, shapes.tent, cloth, 0, 0.52, -0.42);
    for (const x of [-0.29, 0.29])
      for (const z of [-0.3, 0.26]) {
        chunk(body, shapes.rod, surfaces.wood, x, 0.36, z, 0.03, 0.4, 0.03);
        chunk(body, shapes.rod, surfaces.dark, x, 0.15, z, 0.15, 0.07, 0.15).rotation.z = Math.PI / 2;
      }
    chunk(body, shapes.rod, surfaces.wood, 0, 0.38, 0.12, 0.1, 1.05, 0.1).rotation.x = Math.PI / 2;
    chunk(body, shapes.cone, surfaces.steel, 0, 0.38, 0.72, 0.15, 0.24, 0.15).rotation.x = Math.PI / 2;
  }
  return body;
}

const FIGURE = 1.38;
const views = new Map();
const gateViews = []; // what is on screen for each unit: it lags g while blows are acted out
const ICON = {
  hero: 'M2 13h12v2H2zM2 11 1 4l4 3 3-6 3 6 4-3-1 7z',
  warrior: 'M7 1h2l1 2v7H6V3zM3 10h10v2H9v3H7v-3H3z',
  spear: 'M8 0l3 5-2 1v10H7V6L5 5z',
  archer: 'M4 1c8 2 8 12 0 14l1-2c4-2 4-8 0-10zM1 7h10V5l4 3-4 3V9H1z',
  rider: 'M4 15V9L1 8l5-6 2-2 1 2c4 1 5 5 5 13z',
  ram: 'M1 6h9V3l5 5-5 5v-3H1z',
  valkyrie: 'M8 15 6 8 0 7 1 1l6 4h2l6-4 1 6-6 1z',
  pegasus: 'M8 15 6 8 0 7 1 1l6 4h2l6-4 1 6-6 1z',
  knight: 'M2 1h12v7c0 4-3 6-6 7-3-1-6-3-6-7zM7 3v3H4v2h3v4h2V8h3V6H9V3z',
  crew: 'M0 9h16l-3 5H3zM7 1h2v7H7zM9 2l5 5H9z',
  fafnir: 'M1 9l3-7 2 3 2-5 2 5 2-3 3 7-4 6H5z',
  gate: 'M1 1h3v2h2V1h4v2h2V1h3v14h-5v-4a2 2 0 0 0-4 0v4H1z',
};

function tag(className, kind, color) {
  const el = document.createElement('div');
  el.className = `tag ${className}`;
  el.style.setProperty('--side', color);
  el.innerHTML = `<svg viewBox="0 0 16 16"><path fill-rule="evenodd" d="${ICON[kind]}"/></svg><b></b><i><u></u></i>`;
  $('tags').append(el);
  return el;
}

function showHp(view) {
  view.tag.querySelector('b').textContent = view.hp;
  view.tag.querySelector('u').style.width = `${(view.hp / view.max) * 100}%`;
}

function addView(unit) {
  const group = new THREE.Group();
  const body = fuse(figure(unit));
  const hex = HEX[unit.at];
  const face = unit.side ? -0.75 : 0.75;
  group.position.set(hex.x, heightAt(unit.at), hex.z);
  body.position.y = 0.12;
  body.rotation.y = face;
  body.scale.setScalar(FIGURE);
  if (unit.side === 2) body.rotation.y = 0;
  put(group, unit.side ? shapes.slab : shapes.disc, surfaces.cloth[unit.side > 1 ? 4 : g.who[unit.side]], 0, 0.06, 0);
  group.add(body);
  scene.add(group);
  const view = {
    group,
    body,
    side: unit.side,
    hp: unit.hp,
    max: KIND[unit.kind].hp,
    tag: tag(unit.side ? 'them' : 'us', unit.kind, tale(unit.side).color),
    jolt: 0,
    face,
  };
  views.set(unit.id, view);
  showHp(view);
}

function dropView(id) {
  const view = views.get(id);
  if (!view) return;
  scrap(view.group);
  view.tag.remove();
  views.delete(id);
}

function syncViews() {
  for (const id of [...views.keys()]) dropView(id);
  g.units.forEach(addView);
  dragonBeast.visible = !g.woken;
  GATES.forEach((i, side) => {
    gateViews[side]?.tag.remove();
    gateViews[side] = {
      side,
      max: GATE_HP,
      tag: tag(`gate ${side ? 'them' : 'us'}`, 'gate', tale(side).color),
      spot: new THREE.Vector3(HEX[i].x, 0, HEX[i].z),
    };
    gateViews[side].hp = g.gates[side];
    showHp(gateViews[side]);
  });
}

const SPARKS = 180;
const sparkAt = new Float32Array(SPARKS * 3).fill(-50);
const sparkTint = new Float32Array(SPARKS * 3);
const sparks = Array.from({ length: SPARKS }, () => ({ life: 0, v: new THREE.Vector3() }));
let sparkNext = 0;
function burst(x, y, z, color, count = 16, speed = 3) {
  const tint = new THREE.Color(color);
  for (let n = 0; n < count; n++) {
    const i = sparkNext++ % SPARKS;
    const a = Math.random() * TAU;
    const up = Math.random();
    sparks[i].life = 0.5 + Math.random() * 0.4;
    sparks[i].v.set(Math.cos(a) * speed * (1 - up * 0.5), up * speed * 1.4, Math.sin(a) * speed * (1 - up * 0.5));
    sparkAt.set([x, y, z], i * 3);
    tint.toArray(sparkTint, i * 3);
  }
  embers.geometry.attributes.color.needsUpdate = true;
}

function build() {
  scene.fog.near = 26;
  scene.fog.far = 48;
  Object.assign(sun.shadow.camera, { left: -15, right: 15, top: 13, bottom: -13 });
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.normalBias = 0.03;
  sun.position.set(-7, 15, 8);
  materials();
  surroundings();
  const wash = (color, opacity) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false });
  const bright = color => mix(color, DARK ? '#ffffff' : '#000000', 0.25);
  surfaces.mark = {
    move: [wash(bright(PALETTE.accent), 0.3), wash(bright(PALETTE.accent), 0.75)],
    hit: [wash(PALETTE.red, 0.45), wash(bright(PALETTE.red), 1)],
    threat: [wash(PALETTE.red, 0.24), wash(PALETTE.red, 0.4)],
  };
  for (const hex of HEX) {
    const o = new THREE.Group();
    o.visible = false;
    o.position.set(hex.x, 0, hex.z);
    scene.add(o);
    glowPool.push(o);
    put(o, shapes.fill, surfaces.mark.move[0], 0, 0, 0, false);
    put(o, shapes.ring, surfaces.mark.move[1], 0, 0.004, 0, false);
    put(o, shapes.dot, surfaces.mark.move[1], 0, 0.008, 0, false);
  }
  $('spots').replaceChildren(
    ...HEX.map(h => {
      const e = document.createElement('span');
      e.textContent = placeAt(h.i);
      return e;
    }),
  );
  cursorMesh = put(
    scene,
    shapes.aim,
    new THREE.MeshBasicMaterial({ color: bright(PALETTE.yellow), transparent: true, depthTest: false }),
    0,
    0,
    0,
    false,
  );
  cursorMesh.renderOrder = 5;
  for (let i = 0; i < ARMY; i++) {
    const r = put(scene, shapes.halo, glowing(mix(PALETTE.foreground, DARK ? '#ffffff' : '#000000', 0.6)), 0, 0, 0, false);
    r.visible = false;
    readyRings.push(r);
  }
  const e = new THREE.BufferGeometry();
  e.setAttribute('position', new THREE.BufferAttribute(sparkAt, 3));
  e.setAttribute('color', new THREE.BufferAttribute(sparkTint, 3));
  embers = new THREE.Points(e, new THREE.PointsMaterial({ size: 0.13, vertexColors: true }));
  embers.frustumCulled = false;
  scene.add(embers);
  arrow = new THREE.Group();
  chunk(arrow, shapes.rod, surfaces.wood, 0, 0, 0, 0.025, 0.6, 0.025).rotation.x = Math.PI / 2;
  chunk(arrow, shapes.cone, surfaces.steel, 0, 0, 0.36, 0.06, 0.18, 0.06).rotation.x = Math.PI / 2;
  arrow.visible = false;
  scene.add(arrow);
  bolt = new THREE.Group();
  const flash = new THREE.MeshBasicMaterial({ color: mix(PALETTE.yellow, '#ffffff', 0.5) });
  for (let k = 0; k < 7; k++) {
    const b = chunk(bolt, shapes.box, flash, k % 2 ? 0.22 : -0.22, 0.6 + k * 1.1, 0, 0.12, 1.25, 0.12);
    b.rotation.z = k % 2 ? 0.38 : -0.38;
  }
  bolt.visible = false;
  scene.add(bolt);
  buildGlow();
  $('recruit').onclick = () => {
    openShop(!shop);
  };
  $('power').onclick = () => {
    wantPower = true;
  };
  $('shop').replaceChildren(
    ...Object.keys(PRICE).map((pick, n) => {
      const b = document.createElement('button');
      b.onclick = () => {
        shopAt = n;
        wantUnit = pick;
      };
      b.onfocus = () => {
        shopAt = n;
      };
      return b;
    }),
  );
  $('legends').replaceChildren(
    ...TALES.map((t, n) => {
      const b = document.createElement('button');
      b.textContent = `${n + 1} ${say(`t${n}`)}`;
      b.onclick = () => chooseSide(n);
      return b;
    }),
  );
  $('levels').replaceChildren(
    ...['gentle', 'even', 'fierce', 'legendary']
      .map(l => say(l))
      .map((name, n) => {
        const b = document.createElement('button');
        b.textContent = name;
        b.onclick = () => chooseLevel(n);
        return b;
      }),
  );
  $('end').onclick = () => {
    wantEnd = true;
  };
  $('undo').onclick = () => {
    wantUndo = true;
  };
}

function resized() {
  camera.clearViewOffset();
  fitCamera(23.2, 14.6, { tilt: 0.86, target: [0, 0, 0.1], margin: 0.92 });
  camera.setViewOffset(innerWidth, innerHeight, 0, Math.min(46, innerHeight * 0.06), innerWidth, innerHeight); // the panel sits below the map
  fitPixels();
  shadows(true);
  [...$('spots').children].forEach((e, i) => {
    const p = new THREE.Vector3(HEX[i].x, 0, HEX[i].z - 0.62).project(camera);
    e.style.left = `${(((p.x + 1) / 2) * innerWidth).toFixed(1)}px`;
    e.style.top = `${(((1 - p.y) / 2) * innerHeight).toFixed(1)}px`;
  });
}
