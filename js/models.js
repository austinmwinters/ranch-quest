/*
 * models.js - what people, animals and objects look like.
 * Everything is built from coloured boxes, so there are no model files.
 * Models face +z; the game turns them to face where they are going.
 */
import * as THREE from '../vendor/three.module.min.js';

const unitBox = new THREE.BoxGeometry(1, 1, 1);
const mats = new Map();
function mat(hex) {
  if (!mats.has(hex)) mats.set(hex, new THREE.MeshLambertMaterial({ color: hex }));
  return mats.get(hex);
}

/* A box w wide, h tall, d deep, centred at (x, y, z). */
export function box(w, h, d, hex, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(unitBox, mat(hex));
  m.scale.set(w, h, d);
  m.position.set(x, y, z);
  return m;
}

/* A limb that swings from its top end. */
function limb(w, len, d, hex, x, y, z) {
  const pivot = new THREE.Group();
  pivot.position.set(x, y, z);
  pivot.add(box(w, len, d, hex, 0, -len / 2, 0));
  return pivot;
}

/* ------------------------------------------------------------- people
 * `look` says what someone looks like. Anything left out gets a default.
 *   skin, shirt, pants, hat, hair   colours
 *   hairStyle  'short' | 'long' | 'ponytail' | 'buzz' | 'bald'
 *   hatStyle   'cap' | 'cowboy' | 'beanie' | 'none'
 *   beard, glasses                  true / false
 *   height, build                   1 = average (taller / broader above 1)  */
export const DEFAULT_LOOK = { name: 'Newcomer', skin: 0xd9a882, shirt: 0xf2f2ee, pants: 0x3f5f92, hat: 0xb23a32,
  hair: 0x4a3424, hairStyle: 'short', hatStyle: 'cap', beard: false, glasses: false, height: 1, build: 1 };

export function makePerson(look = {}) {
  const L = { ...DEFAULT_LOOK, ...look };
  if (look.brim) L.hatStyle = 'cowboy';
  const { skin, shirt, pants, hat, hair } = L;
  const g = new THREE.Group();
  const legL = limb(0.22, 0.9, 0.24, pants, 0.14, 0.9, 0), legR = limb(0.22, 0.9, 0.24, pants, -0.14, 0.9, 0);
  const armL = limb(0.16, 0.7, 0.18, shirt, 0.37, 1.58, 0), armR = limb(0.16, 0.7, 0.18, shirt, -0.37, 1.58, 0);
  armL.add(box(0.15, 0.14, 0.17, skin, 0, -0.74, 0));
  armR.add(box(0.15, 0.14, 0.17, skin, 0, -0.74, 0));
  for (const leg of [legL, legR]) leg.add(box(0.24, 0.12, 0.3, 0x3a2c22, 0, -0.86, 0.03));       // boots
  const tool = box(0.06, 1.0, 0.06, 0x7a5a3a, 0, -0.8, 0.35);      // a stick held in the right hand
  tool.rotation.x = Math.PI / 2.4;
  tool.visible = false;
  armR.add(tool);
  g.add(legL, legR, armL, armR,
        box(0.58, 0.72, 0.32, shirt, 0, 1.26, 0),
        box(0.34, 0.34, 0.34, skin, 0, 1.8, 0),
        box(0.05, 0.05, 0.02, 0x2a2420, 0.08, 1.83, 0.172), box(0.05, 0.05, 0.02, 0x2a2420, -0.08, 1.83, 0.172));   // eyes

  // hair
  const hs = L.hairStyle;
  if (hs === 'buzz') g.add(box(0.35, 0.04, 0.35, hair, 0, 1.985, 0));
  if (hs === 'short' || hs === 'long' || hs === 'ponytail') {
    g.add(box(0.37, 0.09, 0.37, hair, 0, 2.0, 0), box(0.37, 0.2, 0.06, hair, 0, 1.88, -0.17),
          box(0.04, 0.14, 0.2, hair, 0.175, 1.91, -0.07), box(0.04, 0.14, 0.2, hair, -0.175, 1.91, -0.07));
  }
  if (hs === 'long') g.add(box(0.4, 0.46, 0.09, hair, 0, 1.66, -0.19), box(0.05, 0.36, 0.22, hair, 0.19, 1.72, -0.08), box(0.05, 0.36, 0.22, hair, -0.19, 1.72, -0.08));
  if (hs === 'ponytail') g.add(box(0.1, 0.36, 0.1, hair, 0, 1.72, -0.24));
  if (L.beard) g.add(box(0.3, 0.13, 0.05, hair, 0, 1.69, 0.165), box(0.04, 0.16, 0.2, hair, 0.165, 1.72, 0.07), box(0.04, 0.16, 0.2, hair, -0.165, 1.72, 0.07));
  if (L.glasses) g.add(box(0.13, 0.09, 0.02, 0x1c1c20, 0.085, 1.83, 0.185), box(0.13, 0.09, 0.02, 0x1c1c20, -0.085, 1.83, 0.185), box(0.06, 0.02, 0.02, 0x1c1c20, 0, 1.84, 0.185));

  // hat
  if (L.hatStyle === 'cap') g.add(box(0.39, 0.14, 0.39, hat, 0, 2.03, 0), box(0.34, 0.04, 0.2, hat, 0, 1.98, 0.27));
  if (L.hatStyle === 'cowboy') g.add(box(0.36, 0.18, 0.36, hat, 0, 2.08, 0), box(0.7, 0.04, 0.7, hat, 0, 1.99, 0));
  if (L.hatStyle === 'beanie') g.add(box(0.4, 0.2, 0.4, hat, 0, 2.02, 0), box(0.1, 0.08, 0.1, hat, 0, 2.15, 0));

  g.scale.set(L.build, L.height, L.build);
  g.userData = { legL, legR, armL, armR, tool, person: true };
  return g;
}

/* mode: 'idle', 'walk', 'swing' (chop, mine, fight) or 'fish' */
export function animatePerson(g, t, mode) {
  const u = g.userData;
  let leg = 0, aL = 0, aR = 0;
  if (mode === 'walk') { leg = Math.sin(t * 9) * 0.6; aL = -leg * 0.8; aR = leg * 0.8; }
  else if (mode === 'run') { leg = Math.sin(t * 15) * 1.0; aL = -leg; aR = leg; }
  else if (mode === 'swing') { aR = -1.5 + Math.sin(t * 9) * 0.9; }
  else if (mode === 'fish') { aR = -1.0 + Math.sin(t * 2) * 0.08; }
  u.legL.rotation.x = leg; u.legR.rotation.x = -leg;
  u.armL.rotation.x = aL; u.armR.rotation.x = aR;
  u.tool.visible = mode === 'swing' || mode === 'fish';
  u.tool.scale.y = mode === 'fish' ? 2.2 : 1.0;
}

/* ------------------------------------------------------------ animals */
function quadruped({ body, belly = body, len, tall, wide, leg, head, snout = 0, tail = 0, ears = 0 }) {
  const g = new THREE.Group(), legs = [];
  g.add(box(wide, tall, len, body, 0, leg + tall / 2, 0));
  for (const sx of [1, -1]) for (const sz of [1, -1]) {
    const l = limb(wide * 0.26, leg, wide * 0.26, belly, sx * wide * 0.32, leg, sz * len * 0.36);
    legs.push(l); g.add(l);
  }
  const hy = leg + tall * 0.75, hz = len / 2 + head * 0.35;
  g.add(box(head, head, head, body, 0, hy, hz));
  if (snout) g.add(box(head * 0.55, head * 0.5, snout, belly, 0, hy - head * 0.12, hz + head / 2 + snout / 2));
  if (ears) for (const sx of [1, -1]) g.add(box(head * 0.25, ears, head * 0.15, body, sx * head * 0.32, hy + head / 2 + ears / 2, hz - head * 0.2));
  if (tail) g.add(box(wide * 0.16, wide * 0.16, tail, body, 0, leg + tall * 0.8, -len / 2 - tail / 2));
  g.userData = { legs };
  return g;
}

function snake(a, b, head) {
  // a row of flat segments that wiggle
  const g = new THREE.Group(), segs = [];
  for (let i = 0; i < 6; i++) {
    const s = box(0.14, 0.1, 0.26, i % 2 ? a : b, 0, 0.06, 0.6 - i * 0.24);
    segs.push(s); g.add(s);
  }
  g.add(box(0.18, 0.11, 0.2, head, 0, 0.07, 0.82));
  g.userData = { segs };
  return g;
}

export function makeMob(kind) {
  if (kind === 'copperhead') return snake(0x8a4a2a, 0xc08a52, 0xb0703c);
  if (kind === 'cottonmouth') return snake(0x2e2a22, 0x4a4234, 0x3a3428);
  if (kind === 'rattlesnake') {
    const g = snake(0x3a3026, 0xb9a26a, 0x9a8a5a);
    g.add(box(0.08, 0.08, 0.2, 0xd8cfae, 0, 0.12, -0.74));                       // the rattle
    return g;
  }
  if (kind === 'coyote') return quadruped({ body: 0x9a8a72, belly: 0xc9bca6, len: 1.1, tall: 0.38, wide: 0.32, leg: 0.5, head: 0.3, snout: 0.22, tail: 0.5, ears: 0.16 });
  if (kind === 'armadillo') return quadruped({ body: 0x8f8778, belly: 0x6f675a, len: 0.6, tall: 0.3, wide: 0.36, leg: 0.12, head: 0.18, snout: 0.14, tail: 0.3 });
  if (kind === 'cottontail') {
    const g = quadruped({ body: 0x9a7f62, belly: 0xb89a7a, len: 0.4, tall: 0.24, wide: 0.24, leg: 0.1, head: 0.18, ears: 0.2 });
    g.add(box(0.1, 0.1, 0.08, 0xf4f0e6, 0, 0.26, -0.24));                        // the cotton tail
    return g;
  }
  if (kind === 'raccoon') {
    const g = quadruped({ body: 0x77736c, belly: 0x55524c, len: 0.6, tall: 0.3, wide: 0.32, leg: 0.16, head: 0.24, snout: 0.12, ears: 0.08 });
    g.add(box(0.26, 0.07, 0.03, 0x1c1c1e, 0, 0.42, 0.5));                        // the mask
    for (let i = 0; i < 4; i++) g.add(box(0.12, 0.12, 0.1, i % 2 ? 0x1c1c1e : 0x8a867e, 0, 0.4, -0.35 - i * 0.1));   // ringed tail
    return g;
  }
  if (kind === 'deer') {
    const g = quadruped({ body: 0xa97c50, belly: 0x8a6440, len: 1.25, tall: 0.45, wide: 0.36, leg: 0.75, head: 0.26, snout: 0.2, ears: 0.14 });
    g.add(box(0.14, 0.4, 0.16, 0xa97c50, 0, 1.3, 0.62), box(0.12, 0.14, 0.06, 0xf4f0e6, 0, 1.12, -0.66));   // neck, white tail
    for (const sx of [1, -1]) g.add(box(0.04, 0.3, 0.04, 0xd8cfae, sx * 0.1, 1.42, 0.68), box(0.2, 0.04, 0.04, 0xd8cfae, sx * 0.2, 1.52, 0.68));   // antlers
    return g;
  }
  if (kind === 'turkey') {
    const g = new THREE.Group(), legs = [];
    g.add(box(0.36, 0.36, 0.5, 0x4a3828, 0, 0.6, 0), box(0.1, 0.36, 0.1, 0x5a4634, 0, 0.9, 0.24),
          box(0.12, 0.12, 0.14, 0x9a3a32, 0, 1.1, 0.27), box(0.04, 0.04, 0.08, 0xd8b23a, 0, 1.08, 0.37),
          box(0.56, 0.44, 0.05, 0x6a4a30, 0, 0.82, -0.28), box(0.6, 0.08, 0.05, 0xd8cfae, 0, 1.06, -0.28));   // tail fan
    for (const sx of [1, -1]) { const l = limb(0.05, 0.42, 0.05, 0x8a6a48, sx * 0.1, 0.42, 0); legs.push(l); g.add(l); }
    g.userData = { legs: [legs[0], legs[1], legs[1], legs[0]] };
    return g;
  }
  if (kind === 'bobcat') {
    const g = quadruped({ body: 0xb08a5c, belly: 0xd8c4a0, len: 0.9, tall: 0.36, wide: 0.32, leg: 0.42, head: 0.3, snout: 0.1, tail: 0.12, ears: 0.14 });
    for (const [x, z] of [[0.17, 0.2], [-0.17, -0.1], [0.17, -0.3], [-0.17, 0.3]]) g.add(box(0.02, 0.08, 0.08, 0x5a4230, x, 0.62, z));   // spots
    return g;
  }
  if (kind === 'bear') {
    const g = quadruped({ body: 0x1e1a18, belly: 0x161312, len: 1.9, tall: 0.95, wide: 0.95, leg: 0.6, head: 0.62, tail: 0.1, ears: 0.14 });
    g.add(box(0.3, 0.26, 0.3, 0x8a6a48, 0, 1.2, 1.6), box(0.12, 0.1, 0.06, 0x101010, 0, 1.26, 1.77));   // tan muzzle, nose
    return g;
  }
  if (kind === 'goat' || kind === 'kid') {
    const small = kind === 'kid', coat = small ? 0xf2eee4 : 0xc8985e, k = small ? 0.62 : 1;
    const g = quadruped({ body: coat, belly: small ? 0xe4dfd2 : 0xe0c8a0, len: 0.85 * k, tall: 0.36 * k, wide: 0.3 * k, leg: 0.42 * k, head: 0.24 * k, snout: 0.16 * k, tail: 0.1, ears: 0.14 * k });
    return g;
  }
  if (kind === 'otter') {
    const g = quadruped({ body: 0x4e3a2a, belly: 0x8a705a, len: 0.85, tall: 0.2, wide: 0.24, leg: 0.1, head: 0.2, snout: 0.08, tail: 0.5 });
    g.add(box(0.16, 0.08, 0.1, 0xb8a48a, 0, 0.2, 0.5));                          // pale chin
    return g;
  }
  // bald eagle, wings out
  const g = new THREE.Group(), wings = [];
  g.add(box(0.3, 0.26, 0.8, 0x2e2620, 0, 0, 0), box(0.24, 0.24, 0.26, 0xf4f0e6, 0, 0.06, 0.5),
        box(0.08, 0.08, 0.14, 0xe0b02a, 0, 0.02, 0.68), box(0.3, 0.06, 0.34, 0xf4f0e6, 0, 0, -0.55));
  for (const sx of [1, -1]) {
    const w = new THREE.Group();
    w.position.set(sx * 0.15, 0.08, 0.05);
    w.add(box(1.2, 0.05, 0.5, 0x2e2620, sx * 0.6, 0, 0), box(0.5, 0.04, 0.36, 0x1e1814, sx * 1.4, 0, -0.04));
    wings.push(w); g.add(w);
  }
  g.userData = { wings };
  return g;
}

export function makeDog(coat) {
  return quadruped({ body: coat, belly: 0xe8e0d0, len: 0.85, tall: 0.34, wide: 0.3, leg: 0.36, head: 0.28, snout: 0.16, tail: 0.3, ears: 0.12 });
}

export function animateAnimal(g, t, moving) {
  const u = g.userData;
  if (u.legs) {
    const s = moving ? Math.sin(t * 12) * 0.6 : 0;
    u.legs[0].rotation.x = s; u.legs[3].rotation.x = s; u.legs[1].rotation.x = -s; u.legs[2].rotation.x = -s;
  }
  if (u.wings) { const f = Math.sin(t * 2.2) * 0.22; u.wings[0].rotation.z = f; u.wings[1].rotation.z = -f; }
  if (u.segs) u.segs.forEach((seg, i) => { seg.position.x = Math.sin(t * (moving ? 9 : 2) + i * 0.9) * 0.07; });
}

/* ------------------------------------------------------------ objects */
export function makeRock(hex) {
  const g = new THREE.Group();
  const m = new THREE.Mesh(new THREE.DodecahedronGeometry(0.8, 0), new THREE.MeshLambertMaterial({ color: hex, flatShading: true }));
  m.scale.set(1.2, 0.75, 1.0); m.position.y = 0.35;
  g.add(m);
  g.userData = { rock: m };
  return g;
}

/* The barrel smoker by the house, for cooking. */
export function makeSmoker() {
  const g = new THREE.Group();
  g.add(box(1.3, 0.6, 0.6, 0x26262a, 0, 1.0, 0), box(0.12, 0.9, 0.12, 0x26262a, 0.55, 1.6, 0));
  for (const sx of [1, -1]) for (const sz of [1, -1]) g.add(box(0.07, 0.7, 0.07, 0x3a3a3e, sx * 0.55, 0.35, sz * 0.22));
  g.add(box(0.5, 0.05, 0.4, 0x8a6a48, -0.95, 0.95, 0));
  return g;
}

/* A flickering fire for the fire ring. */
export function makeFire(withLogs = false) {
  const g = new THREE.Group();
  if (withLogs) {                          // a campfire the player built: crossed logs under the flame
    const l1 = box(1.0, 0.16, 0.18, 0x5c4030, 0, 0.09, 0), l2 = box(1.0, 0.16, 0.18, 0x6e4c36, 0, 0.2, 0);
    l1.rotation.y = 0.6; l2.rotation.y = -0.7;
    g.add(l1, l2, box(0.7, 0.04, 0.7, 0x2a2624, 0, 0.02, 0));
  }
  const a = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.8, 5), new THREE.MeshBasicMaterial({ color: 0xff8a2a }));
  const b = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.5, 5), new THREE.MeshBasicMaterial({ color: 0xffd84a }));
  a.material.userData.glow = b.material.userData.glow = true;        // fire stays bright after dark
  a.position.y = 0.5; b.position.y = 0.42;
  g.add(a, b);
  g.userData = { flame: a };
  return g;
}

/* Rings on the water that show where the fish are biting. */
export function makeFishingSpot() {
  const g = new THREE.Group(), rings = [];
  for (let i = 0; i < 3; i++) {
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.5, 0.62, 16),
      new THREE.MeshBasicMaterial({ color: 0xe8f4f4, transparent: true, side: THREE.DoubleSide, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.06;
    rings.push(ring); g.add(ring);
  }
  g.userData = { rings };
  return g;
}

export function animateFishingSpot(g, t) {
  g.userData.rings.forEach((ring, i) => {
    const phase = (t * 0.5 + i / 3) % 1;
    ring.scale.setScalar(0.4 + phase * 2.2);
    ring.material.opacity = 0.8 * (1 - phase);
  });
}

/* A little bundle on the ground: something you can pick up. */
export function makeLoot() {
  const g = new THREE.Group();
  g.add(box(0.4, 0.3, 0.4, 0xc8a050, 0, 0.15, 0), box(0.44, 0.06, 0.1, 0x7a3a2a, 0, 0.2, 0));
  return g;
}

/* The yellow ring under whatever you last clicked. */
/* A red steel pipe gate between two wooden posts. It is built along +x with
 * its hinge at the left post; userData.leaf is the part that swings. */
export function makeGate() {
  const g = new THREE.Group(), leaf = new THREE.Group(), RED = 0xa83a2c, POST = 0x685c4c;
  g.add(box(0.22, 1.7, 0.22, POST, -2.2, 0.75, 0), box(0.2, 1.5, 0.2, POST, 2.2, 0.65, 0));
  leaf.position.set(-2.08, 0, 0);
  for (const y of [0.3, 0.55, 0.8, 1.05, 1.3]) leaf.add(box(4.1, 0.055, 0.055, RED, 2.05, y, 0));
  for (const x of [0.03, 2.05, 4.07]) leaf.add(box(0.055, 1.05, 0.055, RED, x, 0.8, 0));
  g.add(leaf);
  g.userData.leaf = leaf;
  return g;
}

/* A pickup truck you can drive. Its front faces +z. userData.wheels spin. */
export function makeTruck(paint = 0xecece8) {
  const g = new THREE.Group(), wheels = [];
  g.add(box(2.0, 0.65, 5.4, paint, 0, 0.78, 0), box(1.9, 0.7, 2.0, paint, 0, 1.45, 0.5), box(1.94, 0.42, 1.6, 0x46607a, 0, 1.5, 0.5),
        box(1.8, 0.35, 0.1, paint, 0, 1.25, -2.65), box(1.7, 0.05, 2.0, 0x55555a, 0, 1.0, -1.6),
        box(0.4, 0.2, 0.08, 0xfff2c0, 0.65, 0.85, 2.72), box(0.4, 0.2, 0.08, 0xfff2c0, -0.65, 0.85, 2.72),
        box(2.05, 0.18, 0.2, 0x8a8a8e, 0, 0.5, 2.72), box(2.05, 0.18, 0.2, 0x8a8a8e, 0, 0.5, -2.72));
  for (const sx of [1, -1]) for (const sz of [1.7, -1.7]) {
    const w = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.3, 10).rotateZ(Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0x1e1e22 }));
    w.position.set(sx * 0.95, 0.42, sz);
    wheels.push(w); g.add(w);
  }
  g.userData.wheels = wheels;
  return g;
}

export function makeMarker() {
  const m = new THREE.Mesh(new THREE.RingGeometry(0.35, 0.5, 20),
    new THREE.MeshBasicMaterial({ color: 0xffe14a, transparent: true, side: THREE.DoubleSide, depthWrite: false }));
  m.rotation.x = -Math.PI / 2;
  return m;
}

/* A red canoe you can paddle. Its bow points +z. */
export function makeCanoe() {
  const g = new THREE.Group(), RED = 0xb8352a, IN = 0x8a2a22, WOOD = 0xb08a52;
  g.add(box(0.86, 0.1, 3.4, IN, 0, 0.05, 0), box(0.08, 0.38, 3.4, RED, 0.43, 0.24, 0), box(0.08, 0.38, 3.4, RED, -0.43, 0.24, 0));
  for (const s of [1, -1]) {                                   // the ends draw in to a point
    g.add(box(0.6, 0.4, 0.5, RED, 0, 0.25, s * 1.9), box(0.34, 0.42, 0.45, RED, 0, 0.27, s * 2.3), box(0.12, 0.46, 0.3, RED, 0, 0.3, s * 2.6));
  }
  g.add(box(0.8, 0.05, 0.22, WOOD, 0, 0.36, 0.9), box(0.8, 0.05, 0.22, WOOD, 0, 0.36, -0.9), box(0.8, 0.04, 0.08, WOOD, 0, 0.42, 0));
  return g;
}

const glowMat = (hex, opacity = 1) => {
  const m = new THREE.MeshBasicMaterial({ color: hex, transparent: opacity < 1, opacity, depthWrite: opacity >= 1 });
  m.userData.glow = true;                                      // stays bright after dark
  return m;
};
/* A firefly: a bright speck with a soft halo. userData.halo pulses. */
export function makeFirefly() {
  const g = new THREE.Group();
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.1, 6, 4), glowMat(0xf2ff8a));
  const halo = new THREE.Mesh(new THREE.SphereGeometry(0.5, 8, 6), glowMat(0xc8f050, 0.3));
  g.add(core, halo);
  g.userData.halo = halo;
  return g;
}

/* One square of an archaeologist's dig: pegs, string, and scraped earth. */
export function makeDigSquare(roped = true) {
  const g = new THREE.Group();
  g.add(box(1.9, 0.06, 1.9, 0x6b5238, 0, 0.03, 0), box(1.5, 0.05, 1.5, 0x574230, 0.05, 0.05, -0.05), box(0.5, 0.05, 0.4, 0x7a6248, -0.4, 0.07, 0.4));
  if (roped) {
    for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) g.add(box(0.06, 0.4, 0.06, 0xd8c8a0, x, 0.2, z));
    for (const s of [1, -1]) g.add(box(2, 0.02, 0.02, 0xf2f2e8, 0, 0.34, s), box(0.02, 0.02, 2, 0xf2f2e8, s, 0.34, 0));
  }
  return g;
}

/* The dig camp: a canvas wall tent, a sifting screen on legs and a folding table. */
export function makeDigCamp() {
  const g = new THREE.Group(), CANVAS = 0xd9d0b4, POLE = 0x8a7250;
  g.add(box(3.2, 1.3, 3.8, CANVAS, 0, 0.65, 0));
  for (const s of [1, -1]) { const side = box(2.0, 0.08, 3.9, 0xcfc6a8, s * 0.82, 1.72, 0); side.rotation.z = -s * 0.62; g.add(side); }
  g.add(box(0.9, 1.1, 0.05, 0x3a3428, 0, 0.55, 1.91));
  g.add(box(1.2, 0.08, 0.8, POLE, 3.4, 0.9, 0.8), box(1.0, 0.03, 0.6, 0x9a9a92, 3.4, 0.95, 0.8));
  for (const [x, z] of [[2.85, 0.45], [3.95, 0.45], [2.85, 1.15], [3.95, 1.15]]) g.add(box(0.06, 0.9, 0.06, POLE, x, 0.45, z));
  g.add(box(1.6, 0.06, 0.8, 0xb8a888, 3.3, 0.75, -1.4), box(0.3, 0.2, 0.25, 0x7a8a9a, 3.0, 0.88, -1.4), box(0.4, 0.04, 0.3, 0xf2f2e8, 3.6, 0.8, -1.4));
  for (const [x, z] of [[2.6, -1.7], [4.0, -1.7], [2.6, -1.1], [4.0, -1.1]]) g.add(box(0.05, 0.75, 0.05, 0x6a6a6a, x, 0.375, z));
  return g;
}

/* The log cabin at the Prettiest Place, as far as it has been built.
 * stage 0 = staked out, 1 = stone foundation, 2 = log walls, 3 = roofed,
 * 4 = finished (door, porch, chimney). The door and porch face +z. */
export function makeCabin(stage) {
  const g = new THREE.Group(), W = 5.4, D = 4.4, STONE = 0x8c8880, LOG = 0x8a6238, LOG2 = 0x7a5630, ROOF = 0x5a4a38;
  if (stage === 0) {
    for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) g.add(box(0.07, 0.6, 0.07, 0xd8c8a0, x * W / 2, 0.3, z * D / 2));
    for (const s of [1, -1]) g.add(box(W, 0.02, 0.02, 0xf2f2e8, 0, 0.5, s * D / 2), box(0.02, 0.02, D, 0xf2f2e8, s * W / 2, 0.5, 0));
    return g;
  }
  g.add(box(W + 0.3, 0.5, D + 0.3, STONE, 0, 0.1, 0));
  for (let i = 0; i < 10; i++) g.add(box(0.5, 0.2, 0.35, i % 2 ? 0x9a968c : 0x7c7870, -W / 2 + 0.3 + i * 0.53, 0.3, D / 2 + 0.1));
  if (stage >= 2) {
    for (let i = 0; i < 9; i++) {                             // nine courses of logs, corners crossing
      const y = 0.5 + i * 0.28, c = i % 2 ? LOG : LOG2, door = stage >= 2 && i < 7;
      g.add(box(W + 0.5, 0.26, 0.28, c, 0, y, -D / 2), box(0.28, 0.26, D + 0.5, c, W / 2, y + 0.02, 0), box(0.28, 0.26, D + 0.5, c, -W / 2, y + 0.02, 0));
      if (door) g.add(box(W / 2 - 0.3, 0.26, 0.28, c, -W / 4 - 0.4, y, D / 2), box(W / 2 - 0.3, 0.26, 0.28, c, W / 4 + 0.4, y, D / 2));
      else g.add(box(W + 0.5, 0.26, 0.28, c, 0, y, D / 2));
    }
  }
  if (stage >= 3) {
    for (const s of [1, -1]) { const r = box(W + 1.0, 0.14, 3.3, ROOF, 0, 3.85, s * 1.35); r.rotation.x = s * 0.6; g.add(r); }
    for (const s of [1, -1]) for (let i = 0; i < 4; i++) g.add(box(0.28, 0.26, D - 0.6 - i * 1.0, i % 2 ? LOG : LOG2, s * W / 2, 3.05 + i * 0.28, 0));
    g.add(box(W + 1.1, 0.16, 0.2, 0x4a3c2c, 0, 4.72, 0));
  }
  if (stage >= 4) {
    g.add(box(1.0, 1.9, 0.1, 0x5a3c24, 0, 1.45, D / 2 + 0.02), box(0.08, 0.08, 0.08, 0xd8b84a, 0.35, 1.4, D / 2 + 0.1));
    g.add(box(W + 0.3, 0.14, 1.7, 0x9a7a4c, 0, 0.5, D / 2 + 1.0));                                   // porch
    for (const s of [1, -1]) g.add(box(0.16, 2.2, 0.16, LOG, s * (W / 2 - 0.1), 1.6, D / 2 + 1.7));
    const pr = box(W + 1.0, 0.12, 2.0, ROOF, 0, 2.95, D / 2 + 1.0); pr.rotation.x = 0.28; g.add(pr);
    g.add(box(1.1, 5.2, 0.9, STONE, -W / 2 - 0.5, 2.6, -0.4), box(1.3, 0.25, 1.1, 0x7c7870, -W / 2 - 0.5, 5.2, -0.4));   // chimney
    g.add(box(0.9, 0.7, 0.06, 0xbcd4e0, W / 2 + 0.15, 1.9, 0), box(1.05, 0.08, 0.1, LOG2, W / 2 + 0.16, 2.3, 0));       // a window looking out
    g.add(box(0.5, 0.9, 0.5, LOG, 1.6, 1.0, D / 2 + 1.2), box(0.6, 0.08, 0.6, LOG2, 1.6, 1.0, D / 2 + 1.2));           // a stump to sit on
  }
  return g;
}

/* A stretch of fence that has sagged: a leaning post and loose wire. */
export function makeSaggingPost() {
  const g = new THREE.Group();
  const post = box(0.12, 1.5, 0.12, 0x685c4c, 0.25, 0.65, 0); post.rotation.z = -0.5; g.add(post);
  const w1 = box(1.8, 0.03, 0.03, 0x8a867e, 0, 0.5, 0); w1.rotation.z = 0.18; g.add(w1);
  const w2 = box(1.8, 0.03, 0.03, 0x8a867e, 0, 0.25, 0.05); w2.rotation.z = -0.1; g.add(w2);
  return g;
}

/* Wild plants to forage. Whatever can be picked is kept in its own group
 * (model.userData.fruit) so it can vanish when picked and come back later. */
export function makePlant(kind) {
  const g = new THREE.Group(), fruit = new THREE.Group();
  const r = (n) => { const v = Math.sin(n * 91.7 + kind.length * 13.3) * 43758.5453; return v - Math.floor(v); };
  const dots = (n, hex, size, spread, y0, y1) => { for (let i = 0; i < n; i++) fruit.add(box(size, size, size, hex, (r(i) - 0.5) * spread, y0 + r(i + 40) * (y1 - y0), (r(i + 80) - 0.5) * spread)); };
  if (kind === 'onion') {
    for (let i = 0; i < 9; i++) { const b = box(0.04, 0.34 + r(i) * 0.14, 0.04, 0x6aa84a, (r(i + 9) - 0.5) * 0.5, 0.2, (r(i + 19) - 0.5) * 0.5); b.rotation.z = (r(i + 29) - 0.5) * 0.5; fruit.add(b); }
    dots(4, 0xf4f0f4, 0.07, 0.45, 0.42, 0.5);
  } else if (kind === 'hickory') {
    dots(7, 0xb8a06a, 0.13, 1.1, 0.06, 0.07); dots(3, 0x6a5232, 0.11, 1.0, 0.05, 0.06);
  } else if (kind === 'walnut') {
    dots(6, 0x7c9a3c, 0.2, 1.3, 0.1, 0.11);
  } else if (kind === 'plum') {
    g.add(box(1.5, 1.1, 1.2, 0x4f7a38, 0, 0.6, 0), box(1.0, 0.9, 1.1, 0x5a8440, 0.8, 0.5, 0.3), box(0.9, 1.3, 0.9, 0x466e32, -0.6, 0.7, -0.3));
    dots(16, 0xc8363a, 0.2, 2.6, 0.5, 1.4);
  } else if (kind === 'persimmon') {
    g.add(box(0.2, 2.6, 0.2, 0x3a3028, 0, 1.3, 0), box(1.7, 1.0, 1.5, 0x5c8a3c, 0, 3.0, 0), box(1.2, 0.8, 1.3, 0x6a9a46, 0.3, 3.8, -0.1), box(1.1, 0.7, 1.0, 0x507c34, -0.5, 2.4, 0.3));
    dots(16, 0xee8a2a, 0.28, 2.2, 2.1, 4.0);
  } else if (kind === 'huckleberry') {
    g.add(box(0.9, 0.6, 0.8, 0x4a6a3a, 0, 0.35, 0), box(0.6, 0.5, 0.6, 0x567844, 0.4, 0.3, 0.3));
    dots(14, 0x34408a, 0.13, 1.2, 0.3, 0.75);
  } else if (kind === 'muscadine') {
    const vine = box(0.1, 2.6, 0.1, 0x5a4630, 0, 1.3, 0); vine.rotation.z = 0.12; g.add(vine);
    g.add(box(1.3, 0.5, 0.9, 0x3f6e30, 0.1, 2.3, 0), box(0.9, 0.5, 1.1, 0x4a7c38, -0.2, 1.7, 0.1), box(0.7, 0.4, 0.6, 0x3f6e30, 0.3, 1.2, -0.1));
    dots(16, 0x5a2a6e, 0.18, 1.5, 1.1, 2.4);
  } else if (kind === 'pawpaw') {
    g.add(box(0.14, 2.4, 0.14, 0x5a5448, 0, 1.2, 0));
    for (let i = 0; i < 7; i++) { const leaf = box(0.9, 0.06, 0.34, 0x6a9a44, 0, 0, 0), a = i * 0.9; leaf.position.set(Math.cos(a) * 0.5, 1.7 + (i % 3) * 0.35, Math.sin(a) * 0.5); leaf.rotation.set(0, -a, -0.45); g.add(leaf); }
    dots(4, 0xb8c466, 0.24, 0.8, 1.5, 2.1);
  } else if (kind === 'chanterelle') {
    for (let i = 0; i < 5; i++) { const x = (r(i) - 0.5) * 0.9, z = (r(i + 7) - 0.5) * 0.9; fruit.add(box(0.06, 0.12, 0.06, 0xf2c05a, x, 0.07, z), box(0.2, 0.05, 0.2, 0xf0a020, x, 0.15, z)); }
  } else if (kind === 'morel') {
    for (let i = 0; i < 3; i++) { const x = (r(i) - 0.5) * 0.7, z = (r(i + 7) - 0.5) * 0.7; fruit.add(box(0.07, 0.1, 0.07, 0xefe2c4, x, 0.06, z), box(0.11, 0.2, 0.11, 0x8a6a40, x, 0.2, z)); }
  }
  g.add(fruit); g.userData.fruit = fruit;
  return g;
}
