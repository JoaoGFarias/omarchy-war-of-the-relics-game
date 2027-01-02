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
    down: matte(mix(PALETTE.foreground, '#ffffff', 0.7), { side: THREE.DoubleSide, emissive: '#ffffff', emissiveIntensity: 0.16 }),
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
        const a = Math.PI * (0.86 + k * 0.32) + n(1) * 0.2; // open to the front, so that whoever stands here is seen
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
  }
  fuse(landGroup, new Set([...waves, ...relics.values()]));
  buildGate(0);
  buildGate(1);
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

// Norse horns, Arthur's plumes and kite shields, Greek crests, the Geats' boar-crested caps. Each kind has an outline of
// its own, so that it is known from above without its colour: the hero's raised sword and crown, the warrior's broad disc,
// the long pike beside a tall shield, the archer's big bow, horse, sail, wheels and wings.
function figure(unit) {
  const body = new THREE.Group();
  if (unit.kind === 'fafnir') {
    wyrm(body);
    return body;
  }
  const side = g.who[unit.side];
  const cloth = surfaces.cloth[side];
  const trim = surfaces.trim[side];
  const wings = (parent, y, k, lift = 0.55) => {
    for (const e of [-1, 1]) {
      const w = put(parent, shapes.feather, surfaces.down, e * 0.1, y, -0.12);
      w.scale.set(e * k, k, k);
      w.rotation.set(0, e * 0.3, e * lift);
    }
  };
  const crest = person => {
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
  };
  const man = ({ x = 0, y = 0, z = 0, k = 1, wide = k, robe = cloth, belt = trim, helm = surfaces.steel, crested = true }) => {
    const person = new THREE.Group();
    person.position.set(x, y, z);
    person.scale.set(wide, k, wide);
    body.add(person);
    put(person, shapes.robe, robe);
    chunk(person, shapes.rod, belt, 0, 0.3, 0, 0.245, 0.09, 0.245);
    chunk(person, shapes.smooth, surfaces.skin, 0, 0.8, 0, 0.145);
    if (helm) put(person, shapes.helm, helm, 0, 0.82, 0);
    if (crested) crest(person);
    return person;
  };
  const disc = (parent, x, y, z, r) => {
    chunk(parent, shapes.rod, surfaces.steel, x, y, z, r, 0.05, r).rotation.x = Math.PI / 2;
    chunk(parent, shapes.rod, trim, x, y, z + 0.015, r * 0.8, 0.05, r * 0.8).rotation.x = Math.PI / 2;
    chunk(parent, shapes.smooth, surfaces.gold, x, y, z + 0.05, r * 0.3);
  };
  const pike = (parent, x, y, z, long) => {
    const pole = new THREE.Group();
    pole.position.set(x, y, z);
    parent.add(pole);
    chunk(pole, shapes.rod, surfaces.wood, 0, long / 2, 0, 0.03, long, 0.03);
    chunk(pole, shapes.cone, surfaces.steel, 0, long + 0.12, 0, 0.085, 0.3, 0.05);
    return pole;
  };
  const horse = coat => {
    chunk(body, shapes.smooth, coat, 0, 0.45, 0, 0.23, 0.23, 0.5);
    chunk(body, shapes.rod, coat, 0, 0.74, 0.45, 0.1, 0.5, 0.14).rotation.x = 0.6;
    chunk(body, shapes.smooth, coat, 0, 0.96, 0.66, 0.1, 0.12, 0.23);
    for (const x of [-0.13, 0.13]) {
      chunk(body, shapes.cone, coat, x * 0.5, 1.1, 0.52, 0.035, 0.14, 0.035);
      for (const z of [-0.33, 0.33]) chunk(body, shapes.rod, coat, x, 0.19, z, 0.05, 0.4, 0.05);
    }
    chunk(body, shapes.box, cloth, 0, 0.5, -0.04, 0.5, 0.24, 0.42);
    chunk(body, shapes.cone, surfaces.dark, 0, 0.45, -0.56, 0.08, 0.5, 0.08).rotation.x = 0.4;
  };
  const draw = {
    hero() {
      const person = man({ k: 1.34, wide: 1.3, helm: surfaces.gold, crested: false });
      put(person, shapes.cape, surfaces.gold, 0, 0.34, -0.05);
      for (let n = 0; n < 6; n++) {
        const a = (n / 6) * TAU;
        chunk(person, shapes.cone, surfaces.gold, Math.sin(a) * 0.15, 0.98, Math.cos(a) * 0.15, 0.045, 0.22, 0.045);
      }
      const sword = new THREE.Group();
      sword.position.set(0.3, 0.55, 0.1);
      sword.rotation.z = -0.3;
      person.add(sword);
      chunk(sword, shapes.box, surfaces.steel, 0, 0.5, 0, 0.11, 0.85, 0.035);
      chunk(sword, shapes.box, surfaces.gold, 0, 0.06, 0, 0.3, 0.06, 0.06);
    },
    warrior() {
      const person = man({ k: 0.98, wide: 1.22 });
      disc(person, -0.12, 0.38, 0.27, 0.27);
      chunk(person, shapes.rod, surfaces.wood, 0.34, 0.62, 0.05, 0.03, 0.85, 0.03);
      chunk(person, shapes.box, surfaces.steel, 0.37, 0.94, 0.05, 0.3, 0.24, 0.04);
    },
    spear() {
      const person = man({ k: 1.02, wide: 0.9, robe: surfaces.steel, belt: cloth });
      const pole = pike(body, 0.33, 0, 0.05, 1.5);
      chunk(pole, shapes.box, cloth, 0.14, 1.32, 0, 0.26, 0.17, 0.02);
      chunk(person, shapes.box, trim, -0.1, 0.37, 0.28, 0.42, 0.68, 0.05);
      chunk(person, shapes.box, cloth, -0.1, 0.37, 0.3, 0.1, 0.68, 0.05);
    },
    archer() {
      const person = man({ k: 0.9, wide: 0.82, robe: surfaces.horse, belt: cloth, helm: null, crested: false });
      chunk(person, shapes.cone, cloth, 0, 0.94, -0.03, 0.23, 0.42, 0.23);
      const bow = put(body, shapes.bow, surfaces.down, 0.2, 0.5, 0.28);
      bow.scale.set(1.75, 1.75, 2.2);
      bow.rotation.z = -Math.PI * 0.55;
      chunk(body, shapes.rod, surfaces.down, 0.12, 0.5, 0.28, 0.012, 1, 0.012);
      chunk(body, shapes.rod, surfaces.gold, 0.28, 0.5, 0.3, 0.025, 0.85, 0.025).rotation.z = Math.PI / 2;
    },
    valkyrie() {
      const person = man({ y: 0.34, robe: surfaces.down, belt: cloth, crested: false });
      wings(person, 0.5, 1.5);
      wings(person, 0.84, 0.55);
      pike(person, 0.3, -0.1, 0.1, 1.1);
    },
    knight() {
      const person = man({ k: 1.08, wide: 1.1, robe: surfaces.steel, belt: surfaces.steel });
      put(person, shapes.cape, cloth, 0, 0.34, -0.05);
      chunk(person, shapes.kite, surfaces.down, 0, 0.42, 0.25, 1.7);
      chunk(person, shapes.box, cloth, 0, 0.42, 0.34, 0.1, 0.62, 0.03);
      chunk(person, shapes.box, cloth, 0, 0.52, 0.34, 0.44, 0.1, 0.03);
      chunk(person, shapes.cone, cloth, 0, 1.2, -0.05, 0.09, 0.5, 0.09).rotation.x = -0.3;
    },
    crew() {
      chunk(body, shapes.smooth, surfaces.wood, 0, 0.2, 0, 0.32, 0.22, 0.72);
      for (const e of [-1, 1]) {
        chunk(body, shapes.cone, surfaces.wood, 0, 0.52, e * 0.68, 0.08, 0.62, 0.08).rotation.x = e * 0.35;
        for (const z of [-0.3, 0, 0.3])
          chunk(body, shapes.rod, z ? cloth : surfaces.gold, e * 0.32, 0.3, z, 0.13, 0.03, 0.13).rotation.z = Math.PI / 2;
      }
      chunk(body, shapes.rod, surfaces.wood, 0, 0.75, 0, 0.03, 1.2, 0.03);
      const sail = new THREE.Group();
      sail.position.set(0, 0.95, 0);
      sail.rotation.y = -0.85;
      body.add(sail);
      for (let n = 0; n < 5; n++) chunk(sail, shapes.box, n % 2 ? surfaces.down : cloth, (n - 2) * 0.17, 0, 0.04, 0.17, 0.56, 0.03);
      man({ y: 0.24, z: -0.38, k: 0.62 });
    },
    rider() {
      horse(surfaces.horse);
      const person = man({ y: 0.55, z: -0.05, k: 0.72 });
      const lance = pike(person, 0.3, 0.3, -0.5, 1.4);
      lance.rotation.x = 1.25;
      disc(person, -0.25, 0.36, 0.1, 0.2);
    },
    pegasus() {
      const before = body.children.length;
      wings(body, 0.6, 2, 1);
      horse(surfaces.down);
      man({ y: 0.55, z: -0.05, k: 0.66 });
      for (const o of body.children.slice(before)) o.position.y += 0.3; // he flies
    },
    ram() {
      put(body, shapes.tent, cloth, 0, 0.58, -0.5).scale.set(1.15, 1, 1.1);
      for (const x of [-0.33, 0.33])
        for (const z of [-0.34, 0.24]) {
          chunk(body, shapes.rod, surfaces.wood, x, 0.4, z, 0.035, 0.42, 0.035);
          chunk(body, shapes.rod, surfaces.dark, x, 0.19, z, 0.19, 0.08, 0.19).rotation.z = Math.PI / 2;
          chunk(body, shapes.rod, surfaces.gold, x * 1.12, 0.19, z, 0.06, 0.09, 0.06).rotation.z = Math.PI / 2;
        }
      chunk(body, shapes.rod, surfaces.wood, 0, 0.42, 0.2, 0.13, 1.2, 0.13).rotation.x = Math.PI / 2;
      chunk(body, shapes.cone, surfaces.steel, 0, 0.42, 0.86, 0.21, 0.34, 0.21).rotation.x = Math.PI / 2;
    },
  };
  draw[unit.kind]();
  return body;
}

const FIGURE = 1.38;
// Where a unit looks while it waits: on foot towards the player, what is long to the side, so that its outline shows.
const waiting = unit => (unit.side > 1 ? 0 : (unit.side ? -1 : 1) * (['rider', 'pegasus', 'crew', 'ram'].includes(unit.kind) ? 1.1 : 0.5));
const views = new Map();
const gateViews = []; // what is on screen for each unit: it lags g while blows are acted out
const ICON = {
  hero: 'M2 13h12v2H2zM2 11 1 4l4 3 3-6 3 6 4-3-1 7z',
  warrior: 'M7 1h2v1c4 0 6 2 6 6-2-2-4-2-6-1v8H7V7C5 6 4 6 2 7 2 4 4 2 7 2z',
  spear: 'M1 4h7v8l-3.5 3L1 12zM12 0l2.5 5H13v11h-2V5H9.5z',
  archer: 'M5 0c9 3 9 13 0 16l1-2.5c5-3 5-8 0-11zM0 7h11V5l5 3-5 3V9H0z',
  rider: 'M4 15V9L1 8l5-6 2-2 1 2c4 1 5 5 5 13z',
  ram: 'M1 5l4-4h6l3 4v2H1zM0 8h12V6.5L16 9.5l-4 2V11H0zM2 12h3v3H2zM8 12h3v3H8z',
  valkyrie: 'M8 15 6 8 0 7 1 1l6 4h2l6-4 1 6-6 1z',
  pegasus: 'M7 16c0-4 1-5 2-7l-2 1-2-2 4-5 2-2 1 2c3 1 4 5 4 13zM0 1l6 2-3 3zM0 7l4 1-1 3z',
  knight: 'M2 1h12v7c0 4-3 6-6 7-3-1-6-3-6-7zM7 3v3H4v2h3v4h2V8h3V6H9V3z',
  crew: 'M0 11h16l-3 4H3zM7 9h2v2H7zM2 1h12c-1 3-1 5 0 8H2c1-3 1-5 0-8z',
  fafnir: 'M1 9l3-7 2 3 2-5 2 5 2-3 3 7-4 6H5z',
  gate: 'M1 1h3v2h2V1h4v2h2V1h3v14h-5v-4a2 2 0 0 0-4 0v4H1z',
};

function tag(className, kind, color) {
  const el = document.createElement('div');
  el.className = `tag ${className}`;
  el.style.setProperty('--side', color);
  el.innerHTML = `<svg viewBox="-1 -1 18 18"><path fill-rule="evenodd" d="${ICON[kind]}"/></svg><b></b><i><u></u></i>`;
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
  const face = waiting(unit);
  group.position.set(hex.x, heightAt(unit.at), hex.z);
  body.position.y = 0.12;
  body.rotation.y = face;
  body.scale.setScalar(FIGURE);
  const base = put(group, unit.side ? shapes.slab : shapes.disc, surfaces.cloth[unit.side > 1 ? 4 : g.who[unit.side]], 0, 0.06, 0);
  if (unit.kind === 'hero') {
    // a larger base with a golden edge
    base.scale.set(1.2, 1, 1.2);
    chunk(group, unit.side ? shapes.slab : shapes.disc, surfaces.gold, 0, 0.03, 0, 1.34, 0.5, 1.34);
  }
  group.add(body);
  scene.add(group);
  const view = {
    group,
    body,
    side: unit.side,
    kind: unit.kind,
    hp: unit.hp,
    max: KIND[unit.kind].hp,
    tag: tag(unit.side ? 'them' : 'us', unit.kind, tale(unit.side).color),
    jolt: 0,
    face,
    idle: face,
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
  lens.home.copy(camera.position);
  placeCamera();
  fitPixels();
  shadows(true);
  // Labels are as wide as half a hex, whatever the window, so that they never reach those of the neighbours.
  const px = i => new THREE.Vector3(HEX[i].x, 0, HEX[i].z).project(camera).x * innerWidth * 0.5;
  $('tags').style.setProperty('--tag', `${clamp((px(1) - px(0)) * 0.195, 10, 28).toFixed(1)}px`);
  [...$('spots').children].forEach((e, i) => {
    const p = new THREE.Vector3(HEX[i].x, 0, HEX[i].z - 0.62).project(camera);
    e.style.left = `${(((p.x + 1) / 2) * innerWidth).toFixed(1)}px`;
    e.style.top = `${(((1 - p.y) / 2) * innerHeight).toFixed(1)}px`;
  });
}
