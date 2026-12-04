/*
 * caves.js - the caves in the hills, and the bats that live in them.
 *
 * Nobody knows exactly where the real caves on the ranch are, so the game
 * puts a few cave mouths on steep hillsides it finds in the survey. What is
 * inside each one is made up: rooms joined by winding passages, worked out
 * from a number (the "seed") so a cave is the same every time you visit.
 *
 * A cave is not dug into the land. It is a separate little floor far below
 * the map, drawn on its own layer: when you go in, the game looks only at
 * that layer, so the ranch above disappears and you see rock and darkness.
 */
import * as THREE from '../vendor/three.module.min.js';
import { TILE, nav, caveGrid } from './world.js';

export const CAVE_SIZE = 60;             // tiles (metres) along each side of a cave's floor plan
export const CAVE_LAYER = 1;             // the drawing layer that only shows underground
const WALL = 4.6;                        // how high the walls stand before they fade into the dark

function mulberry(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const glow = (hex, extra = {}) => { const m = new THREE.MeshBasicMaterial({ color: hex, ...extra }); m.userData.glow = true; return m; };   // "glow" = not dimmed at night
const lam = (hex) => new THREE.MeshLambertMaterial({ color: hex, flatShading: true });
const lump = (r, hex, x, y, z, sx = 1, sy = 1, sz = 1) => {
  const m = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 0), lam(hex));
  m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.rotation.set(x * 1.3 + r, y * 2.1, z * 0.7 + r * 3);
  return m;
};

/* ------------------------------------------------------------ the inside */

/* Work out one cave's floor plan and build what it looks like.
 * x0, z0: the corner of its square of floor; y: the height of the floor. */
export function buildCave(seed, x0, z0, y, kind) {
  const rnd = mulberry(seed), N = CAVE_SIZE, open = new Uint8Array(N * N);
  const isOpen = (i, j) => i >= 0 && j >= 0 && i < N && j < N && open[j * N + i] === 1;
  const carve = (cx, cz, r, phase = 0) => {
    for (let j = Math.floor(cz - r - 2); j <= cz + r + 2; j++) for (let i = Math.floor(cx - r - 2); i <= cx + r + 2; i++) {
      if (i < 2 || j < 2 || i >= N - 2 || j >= N - 2) continue;
      const dx = i + 0.5 - cx, dz = j + 0.5 - cz, a = Math.atan2(dz, dx);
      if (Math.hypot(dx, dz) < r * (1 + 0.22 * Math.sin(a * 3 + phase) + 0.1 * Math.sin(a * 7 + phase * 2))) open[j * N + i] = 1;
    }
  };
  const tunnel = (ax, az, bx, bz) => {
    const len = Math.hypot(bx - ax, bz - az), nx = -(bz - az) / len, nz = (bx - ax) / len, bends = 1 + Math.floor(rnd() * 2), amp = Math.min(4, len * 0.18) * (rnd() < 0.5 ? 1 : -1);
    for (let s = 0; s <= len; s += 0.5) {
      const t = s / len, off = Math.sin(t * Math.PI * bends) * amp;
      carve(ax + (bx - ax) * t + nx * off, az + (bz - az) * t + nz * off, 1.5 + 0.5 * Math.sin(s * 0.7 + amp));
    }
  };
  // rooms: the first is just inside the way in, at the middle of the south side
  const rooms = [{ x: N / 2, z: N - 11, r: 4.6 }];
  const want = 4 + Math.floor(rnd() * 2);
  for (let tries = 0; tries < 400 && rooms.length < want + 1; tries++) {
    const r = 4 + rnd() * 3.6, x = 4 + r + rnd() * (N - 8 - 2 * r), z = 4 + r + rnd() * (N - 22 - 2 * r);
    if (rooms.some(o => Math.hypot(o.x - x, o.z - z) < o.r + r + 3)) continue;
    rooms.push({ x, z, r });
  }
  rooms.forEach((o, k) => carve(o.x, o.z, o.r, k * 1.7 + seed));
  for (let k = 1; k < rooms.length; k++) {                   // join each room to the nearest one already joined
    const a = rooms[k], b = rooms.slice(0, k).reduce((best, o) => (Math.hypot(o.x - a.x, o.z - a.z) < Math.hypot(best.x - a.x, best.z - a.z) ? o : best));
    tunnel(a.x, a.z, b.x, b.z);
  }
  if (rooms.length > 3) tunnel(rooms[rooms.length - 1].x, rooms[rooms.length - 1].z, rooms[2].x, rooms[2].z);      // one way round, so it is not all dead ends
  const entry = { i: N / 2, j: N - 4 };
  tunnel(entry.i, entry.j + 0.5, rooms[0].x, rooms[0].z);
  for (let pass = 0; pass < 2; pass++) {                      // round off the corners
    const was = open.slice();
    for (let j = 2; j < N - 2; j++) for (let i = 2; i < N - 2; i++) {
      let n = 0;
      for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) if ((a || b) && was[(j + b) * N + i + a]) n++;
      if (n >= 6) open[j * N + i] = 1; else if (n <= 1) open[j * N + i] = 0;
    }
  }

  // things that stand on the floor: stone pillars in the nooks, and a pool in the biggest room
  const solid = new Uint8Array(N * N);
  const walls8 = (i, j) => { let n = 0; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) if ((a || b) && !isOpen(i + a, j + b)) n++; return n; };
  const pillars = [];
  for (let j = 2; j < N - 2; j++) for (let i = 2; i < N - 2; i++) {
    if (!open[j * N + i] || Math.hypot(i - entry.i, j - entry.j) < 6) continue;
    const w = walls8(i, j);
    if ((w >= 5 && rnd() < 0.5) || (w >= 3 && rnd() < 0.07)) { solid[j * N + i] = 1; pillars.push({ i, j, h: 0.9 + rnd() * 2.2, r: 0.22 + rnd() * 0.25 }); }
  }
  const big = rooms.slice(1).reduce((a, b) => (b.r > a.r ? b : a));
  const pa = rnd() * 6.28, pool = { x: big.x + Math.cos(pa) * big.r * 0.4, z: big.z + Math.sin(pa) * big.r * 0.4, r: Math.min(3.2, big.r * 0.42) };
  const inPool = (i, j) => Math.hypot(i + 0.5 - pool.x, j + 0.5 - pool.z) < pool.r;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) if (open[j * N + i] && inPool(i, j)) solid[j * N + i] = 2;
  // can you still get everywhere? If not, the pillars and the pool go.
  const flood = () => {
    const seen = new Uint8Array(N * N), stack = [entry.j * N + entry.i]; seen[stack[0]] = 1;
    while (stack.length) {
      const c = stack.pop(), i = c % N, j = (c - i) / N;
      for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const n = (j + b) * N + i + a;
        if (isOpen(i + a, j + b) && !solid[n] && !seen[n]) { seen[n] = 1; stack.push(n); }
      }
    }
    return seen;
  };
  let seen = flood();
  if (rooms.some(o => !seen[Math.floor(o.z) * N + Math.floor(o.x)] && !solid[Math.floor(o.z) * N + Math.floor(o.x)])) { solid.fill(0); pillars.length = 0; pool.r = 0; seen = flood(); }

  // tell the walking grid
  const grid = caveGrid(), tx0 = Math.round(x0 / TILE), tz0 = Math.round(z0 / TILE);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const ok = seen[j * N + i] === 1, g = (tz0 + j) * nav.w + tx0 + i;
    grid.blocked[g] = ok ? 0 : 1; grid.reach[g] = ok ? 1 : 0;
  }

  // ---- what it looks like: floor, walls, pillars, pool
  const pos = [], col = [], c = new THREE.Color(), hash = (i, j, k) => { const s = Math.sin(i * 12.9898 + j * 78.233 + k * 37.7 + seed) * 43758.5453; return s - Math.floor(s); };
  const quad = (a, b, cc, d, ca, cb, facing) => {             // four corners, bottom colour, top colour, and which way it must face
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = cc[0] - a[0], vy = cc[1] - a[1], vz = cc[2] - a[2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const order = nx * facing[0] + ny * facing[1] + nz * facing[2] >= 0 ? [a, b, cc, a, cc, d] : [a, cc, b, a, d, cc];
    for (const p of order) { pos.push(p[0], p[1], p[2]); c.setHex(p[1] > y + 1 ? cb : ca); const k = p[3] || 1; col.push(c.r * k, c.g * k, c.b * k); }
  };
  const FLOOR = kind === 'crystal' ? 0x6c6a72 : kind === 'river' ? 0x6a6458 : 0x70685c, ROCK = kind === 'crystal' ? 0x5a5862 : 0x5c564c, DARK = 0x0c0b0b;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    if (!open[j * N + i]) continue;
    const X = x0 + i, Z = z0 + j, k = 0.78 + 0.34 * hash(i, j, 1), wet = solid[j * N + i] === 2;
    if (!wet) quad([X, y, Z, k], [X + 1, y, Z, k], [X + 1, y, Z + 1, k], [X, y, Z + 1, k], FLOOR, FLOOR, [0, 1, 0]);
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      if (isOpen(i + a, j + b)) continue;
      const kk = 0.7 + 0.5 * hash(i + a, j + b, 2), lean = 0.35;
      const p0 = a ? [X + (a > 0 ? 1 : 0), y, Z, kk] : [X, y, Z + (b > 0 ? 1 : 0), kk];
      const p1 = a ? [p0[0], y, Z + 1, kk] : [X + 1, y, p0[2], kk];
      const t0 = [p0[0] + a * lean, y + WALL, p0[2] + b * lean, 1], t1 = [p1[0] + a * lean, y + WALL, p1[2] + b * lean, 1];
      quad(p0, p1, t1, t0, ROCK, DARK, [-a, 0, -b]);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const group = new THREE.Group();
  group.add(new THREE.Mesh(geo, glow(0xffffff, { vertexColors: true })));
  for (const p of pillars) {
    const m = new THREE.Mesh(new THREE.ConeGeometry(p.r + 0.12, p.h, 6), lam(kind === 'crystal' ? 0x9a98a6 : 0x9a9080));
    m.position.set(x0 + p.i + 0.5, y + p.h / 2, z0 + p.j + 0.5); group.add(m);
  }
  if (pool.r) {
    const water = new THREE.Mesh(new THREE.CircleGeometry(pool.r + 0.9, 18).rotateX(-Math.PI / 2), glow(0x1f5a66));
    water.position.set(x0 + pool.x, y - 0.12, z0 + pool.z); group.add(water);
    const rim = new THREE.Mesh(new THREE.RingGeometry(pool.r + 0.2, pool.r + 1.0, 18).rotateX(-Math.PI / 2), glow(0x4a463e));
    rim.position.set(x0 + pool.x, y + 0.02, z0 + pool.z); group.add(rim);
  }
  group.traverse(o => o.layers.set(CAVE_LAYER));

  // ---- places for the game to put things: floor tiles against a wall, room by room
  const spots = [];
  for (const o of rooms.slice(1)) {
    const edge = [];
    for (let j = Math.floor(o.z - o.r - 1); j <= o.z + o.r + 1; j++) for (let i = Math.floor(o.x - o.r - 1); i <= o.x + o.r + 1; i++) {
      if (!isOpen(i, j) || solid[j * N + i] || !seen[j * N + i]) continue;
      const side = [[1, 0], [-1, 0], [0, 1], [0, -1]].find(([a, b]) => !isOpen(i + a, j + b));
      if (side && walls8(i, j) <= 4) edge.push({ x: x0 + i + 0.5, z: z0 + j + 0.5, wall: Math.atan2(side[0], side[1]), room: o, far: Math.hypot(i - entry.i, j - entry.j) });
    }
    for (let k = edge.length - 1; k > 0; k--) { const m = Math.floor(rnd() * (k + 1)); [edge[k], edge[m]] = [edge[m], edge[k]]; }
    const kept = [];
    for (const e of edge) if (!kept.some(q => Math.hypot(q.x - e.x, q.z - e.z) < 3.2)) kept.push(e);
    spots.push(kept);
  }
  return { group, spots, x0, z0, y, size: N, entry: { x: x0 + entry.i + 0.5, z: z0 + entry.j + 0.5 },
           pool: pool.r ? { x: x0 + pool.x, z: z0 + pool.z, r: pool.r } : null,
           rooms: rooms.map(o => ({ x: x0 + o.x, z: z0 + o.z, r: o.r })) };
}

/* ------------------------------------------------------------ models */

/* The way in, out on the hillside: a dark hole between boulders. Faces +z. */
export function makeCaveMouth() {
  const g = new THREE.Group();
  g.add(lump(1.7, 0x7d776c, -2.2, 1.0, -0.5, 1, 1.35, 1.1), lump(1.6, 0x756f66, 2.2, 0.9, -0.5, 1, 1.3, 1.1),
        lump(1.8, 0x6f6a60, 0, 3.1, -0.9, 1.9, 0.7, 1.2), lump(1.0, 0x837c70, -1.7, 2.7, -0.4), lump(1.0, 0x7a7469, 1.8, 2.6, -0.4),
        lump(0.6, 0x8a8478, -2.6, 0.3, 1.0), lump(0.5, 0x7d776c, 2.4, 0.25, 1.2));
  const hole = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.5, 2.2), glow(0x040404));
  hole.position.set(0, 1.15, -0.9); g.add(hole);
  return g;
}

/* The way back out, seen from inside: daylight coming down a slope of rubble. */
export function makeWayOut() {
  const g = new THREE.Group();
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 1.9, 6, 10, 1, true), glow(0xcfe4ff, { transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide }));
  shaft.position.y = 3; g.add(shaft);
  const pool = new THREE.Mesh(new THREE.CircleGeometry(1.7, 14).rotateX(-Math.PI / 2), glow(0xb8c8d8, { transparent: true, opacity: 0.55 }));
  pool.position.y = 0.04; g.add(pool);
  g.add(lump(0.7, 0x8a8478, -1.2, 0.2, 0.9), lump(0.5, 0x7d776c, 1.1, 0.15, 1.0), lump(0.9, 0x756f66, 0.2, 0.3, 1.5, 1.4, 0.6, 1));
  return g;
}

/* A seam of quartz crystals. They catch what light there is. */
export function makeQuartz() {
  const g = new THREE.Group(), body = new THREE.Group();
  body.add(lump(0.7, 0x6a6660, 0, 0.25, 0, 1.3, 0.6, 1));
  const tones = [0xf4f0ff, 0xe6dcf6, 0xffffff, 0xd8e6f4];
  for (let k = 0; k < 6; k++) {
    const h = 0.5 + (k % 3) * 0.28, s = new THREE.Mesh(new THREE.ConeGeometry(0.13 + (k % 2) * 0.05, h, 5), glow(tones[k % 4]));
    s.position.set(Math.cos(k * 1.9) * 0.45, 0.4 + h / 2, Math.sin(k * 1.9) * 0.35); s.rotation.set(Math.sin(k * 2.3) * 0.5, 0, Math.cos(k * 1.7) * 0.5);
    body.add(s);
  }
  g.add(body);
  g.userData = { rock: body };
  return g;
}

/* A ledge high on the wall with bats hanging under it, packed together. Faces +z (out from the wall). */
export function makeRoost(many) {
  const g = new THREE.Group(), bats = new THREE.Group();
  const ledge = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.5, 1.5), lam(0x4a463e));
  ledge.position.set(0, 3.5, -0.2); g.add(ledge);
  const geo = new THREE.BoxGeometry(0.2, 0.38, 0.16), dark = glow(0x1c1a1e), brown = glow(0x33271f);
  for (let k = 0; k < many; k++) {
    const b = new THREE.Mesh(geo, k % 3 ? dark : brown), s = Math.sin(k * 127.1) * 43758.5453, t = Math.sin(k * 311.7) * 24634.6345;
    b.position.set(((s - Math.floor(s)) - 0.5) * 3.0, 3.06 - ((k * 7) % 5) * 0.012, ((t - Math.floor(t)) - 0.5) * 1.1 - 0.15);
    b.rotation.y = k; bats.add(b);
  }
  g.add(bats);
  g.userData = { bats };
  return g;
}

/* ------------------------------------------------------- bats on the wing */

/* A handful of bats that come out at dusk and flicker about overhead until
 * dawn. Half keep near you; the other half circle the nearest cave mouth,
 * which is how you find a cave: watch where the bats are thickest at dusk. */
export function makeBats(scene, n = 22) {
  const wing = new THREE.BufferGeometry();
  wing.setAttribute('position', new THREE.Float32BufferAttribute([
    0, 0, 0.1, 0.46, 0, -0.06, 0.16, 0, -0.16,   0, 0, 0.1, 0.16, 0, -0.16, 0, 0, -0.1,
    0, 0, 0.1, -0.16, 0, -0.16, -0.46, 0, -0.06,  0, 0, 0.1, 0, 0, -0.1, -0.16, 0, -0.16], 3));
  const m = glow(0x18161a, { side: THREE.DoubleSide });
  const bats = [];
  for (let k = 0; k < n; k++) {
    const mesh = new THREE.Mesh(wing, m);
    mesh.visible = false; mesh.frustumCulled = false; scene.add(mesh);
    bats.push({ mesh, phase: k * 2.399, speed: 0.7 + (k % 5) * 0.11, wide: 9 + (k % 7) * 4.5, high: 5 + (k % 4) * 2.6, ax: 0, az: 0, set: false });
  }
  return {
    /* dark: 0 in daylight, 1 at night. (px, pz): the player. mouth: the nearest cave mouth, or null. height(x, z): the ground. */
    update(time, dark, px, pz, mouth, height) {
      const out = Math.round(bats.length * Math.min(1, dark * 1.6));
      bats.forEach((b, k) => {
        b.mesh.visible = k < out;
        if (k >= out) { b.set = false; return; }
        const atCave = mouth && k % 2 === 1, hx = atCave ? mouth.x : px, hz = atCave ? mouth.z : pz;
        if (!b.set || Math.hypot(b.ax - hx, b.az - hz) > 45) { b.ax = hx; b.az = hz; b.set = true; }      // keeps up with you without sliding along beside you
        else { b.ax += (hx - b.ax) * 0.004; b.az += (hz - b.az) * 0.004; }
        const t = time * b.speed + b.phase, w = atCave ? b.wide * 0.55 : b.wide;
        const x = b.ax + Math.sin(t * 0.9) * w + Math.sin(t * 2.7 + b.phase) * 2.2, z = b.az + Math.cos(t * 0.7 + b.phase) * w + Math.cos(t * 3.1) * 2.2;
        const y = height(x, z) + b.high + Math.sin(t * 2.2) * 1.6 + Math.sin(t * 5.3) * 0.5;
        b.mesh.rotation.y = Math.atan2(x - b.mesh.position.x, z - b.mesh.position.z);
        b.mesh.position.set(x, y, z);
        b.mesh.scale.set(1.5 * (0.35 + 0.65 * Math.abs(Math.sin(time * 17 + b.phase * 5))), 1.5, 1.5);            // wings beating
      });
    },
  };
}
