/*
 * world.js - the ranch itself: loading the land, drawing it, and answering
 * questions about it (how high is the ground here? can I walk there? what is
 * the route from A to B?).
 *
 * The data comes from web/data/world.json, which "make webdata" writes from
 * the same terrain the PS2 game uses. Positions are in metres: +x is east,
 * +z is south, +y is up.
 */
import * as THREE from '../vendor/three.module.min.js';
import { inSlough } from './data.js';

// Colours in this game are written exactly as they should appear on screen.
THREE.ColorManagement.enabled = false;

export const TILE = 1;                 // walking grid: 1 m squares (fine enough for rooms and doorways)
export const world = {};               // filled in by loadWorld()
export const nav = { w: 0, h: 0, blocked: null, reach: null };

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

// Tree kinds, in the same order as the PS2 game.
export const PINE = 0, OAK = 1, CEDAR = 2, PECAN = 3, BUSH = 4;

/* ------------------------------------------------------------ loading */

export async function loadWorld() {
  const d = await (await fetch('data/world.json')).json();
  Object.assign(world, d);
  world.vw = d.gw + 1;
  world.vh = d.gh + 1;
  world.sizeX = d.gw * d.cell;
  world.sizeZ = d.gh * d.cell;

  // Trees arrive as a flat list of numbers; turn them into objects.
  world.treeList = [];
  for (let i = 0; i < d.trees.length; i += 6) {
    addTree(d.trees[i], d.trees[i + 1], d.trees[i + 2], d.trees[i + 3], d.trees[i + 4],
            0.88 + 0.24 * d.trees[i + 5] / 31);
  }
  for (let i = 0; i < d.pecans.length; i += 3) {
    addTree(d.pecans[i], d.pecans[i + 1], PECAN, d.pecans[i + 2], 0.42, 0.9 + 0.05 * (i % 5));
  }
  buildNav();

  // The ground picture (2 pixels per metre): roads, pasture, pine straw, rock...
  // A half-size copy is kept so the game can ask "what colour is the ground here?"
  const img = new Image();
  img.src = 'data/ground.jpg';
  await img.decode();
  world.groundImage = img;
  const c = document.createElement('canvas');
  c.width = world.sizeX; c.height = world.sizeZ;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, 0, 0, c.width, c.height);
  world.groundPix = ctx.getImageData(0, 0, c.width, c.height).data;
}

/* The colour of the ground at a spot, as red, green, blue from 0 to 1. */
export function groundColour(x, z, out) {
  const i = (clamp(Math.floor(z), 0, world.sizeZ - 1) * world.sizeX + clamp(Math.floor(x), 0, world.sizeX - 1)) * 4, p = world.groundPix;
  return out.setRGB(p[i] / 255 * 0.8, p[i + 1] / 255 * 0.8, p[i + 2] / 255 * 0.8);
}

function addTree(x, z, kind, height, trunk, shade) {
  const pickRadius = [0.17, 0.24, 0.22, 0.32, 0.6][kind] * height;
  world.treeList.push({
    isTree: true, id: world.treeList.length, x, z, y: ground(x, z), kind, height, trunk, shade,
    r: pickRadius, h: height, alive: true, respawn: 0, emptyUntil: 0,
  });
}

/* ------------------------------------------------------- land lookups */

/* Underground: while you are in a cave, the land inside that cave's square
 * of floor is the cave floor, there is no water there, and the walking grid
 * is the caves' own (everything shut except their floors). */
let under = null, caveNav = null, outNav = null;
export function caveGrid() {
  if (!caveNav) caveNav = { blocked: new Uint8Array(nav.w * nav.h).fill(1), reach: new Uint8Array(nav.w * nav.h) };
  return caveNav;
}
export function setUnderground(cave) {       // cave: { x0, z0, size, y }, or null to come back up
  if (cave && !under) { outNav = { blocked: nav.blocked, reach: nav.reach }; nav.blocked = caveGrid().blocked; nav.reach = caveGrid().reach; }
  if (!cave && under) { nav.blocked = outNav.blocked; nav.reach = outNav.reach; }
  under = cave;
}
const inCave = (x, z) => under && x >= under.x0 - 4 && z >= under.z0 - 4 && x <= under.x0 + under.size + 4 && z <= under.z0 + under.size + 4;

export function ground(x, z) {
  if (inCave(x, z)) return under.y;
  const c = world.cell, fx = x / c, fz = z / c;
  const ix = Math.floor(fx), iz = Math.floor(fz), tx = fx - ix, tz = fz - iz;
  const h = (a, b) => world.height[clamp(b, 0, world.vh - 1) * world.vw + clamp(a, 0, world.vw - 1)] * 0.01;
  const h00 = h(ix, iz), h10 = h(ix + 1, iz), h01 = h(ix, iz + 1), h11 = h(ix + 1, iz + 1);
  return (h00 + (h10 - h00) * tx) * (1 - tz) + (h01 + (h11 - h01) * tx) * tz;
}

export function zoneAt(x, z) {
  if (inCave(x, z)) return 0;
  const cx = clamp(Math.floor(x / world.cell), 0, world.gw - 1);
  const cz = clamp(Math.floor(z / world.cell), 0, world.gh - 1);
  return world.zone[cz * world.gw + cx];
}

/* Height of the water surface here, or -1000 on dry land. */
export function waterLevel(x, z) {
  const zone = zoneAt(x, z);
  return zone >= 10 ? world.waterLevels[zone - 10] : -1000;
}

function onDeck(d, x, z, extra) {
  const dx = x - d.x, dz = z - d.z;
  const lx = dx * d.cos - dz * d.sin, lz = dx * d.sin + dz * d.cos;
  return Math.abs(lx) <= d.halfLen && Math.abs(lz) <= d.halfWidth + extra;
}
export function onDam(x, z, extra) { return onDeck(world.dam, x, z, extra); }
/* The low-water bridge: a deck you walk across with the river underneath. */
export function onBridge(x, z, extra) { return onDeck(world.bridge, x, z, extra); }

/* Height a person stands at: the ground, or the top of the dam. */
export function standY(x, z) {
  const g = ground(x, z);
  if (onDam(x, z, 0.9) && world.dam.top > g) return world.dam.top;
  if (onBridge(x, z, 0.3) && world.bridge.top > g) return world.bridge.top;
  return g;
}

/* ------------------------------------------------------- walking grid */

function buildNav() {
  const w = nav.w = Math.floor(world.sizeX / TILE), h = nav.h = Math.floor(world.sizeZ / TILE);
  const blocked = nav.blocked = new Uint8Array(w * h);

  for (let tz = 0; tz < h; tz++) {
    for (let tx = 0; tx < w; tx++) {
      const x = (tx + 0.5) * TILE, z = (tz + 0.5) * TILE;
      let b = 0;
      if (x < 6 || z < 6 || x > world.sizeX - 6 || z > world.sizeZ - 6) b = 1;   // map edge
      else if (onDam(x, z, 0.9) || onBridge(x, z, -0.4)) b = 0;                  // you can walk across the dam and the bridge
      else if (waterLevel(x, z) - ground(x, z) > 0.12) b = 1;                    // water: no swimming
      blocked[tz * w + tx] = b;
    }
  }
  // Buildings and vehicles: rectangles that may be turned.
  const B = world.boxes, margin = 0.65;
  for (let i = 0; i < B.length; i += 6) {
    const bx = B[i], bz = B[i + 1], hx = B[i + 2] + margin, hz = B[i + 3] + margin, s = B[i + 4], c = B[i + 5];
    const reach = Math.hypot(hx, hz) + TILE;
    for (let tz = Math.floor((bz - reach) / TILE); tz <= Math.floor((bz + reach) / TILE); tz++) {
      for (let tx = Math.floor((bx - reach) / TILE); tx <= Math.floor((bx + reach) / TILE); tx++) {
        if (tx < 0 || tz < 0 || tx >= w || tz >= h) continue;
        const dx = (tx + 0.5) * TILE - bx, dz = (tz + 0.5) * TILE - bz;
        if (Math.abs(dx * c - dz * s) < hx && Math.abs(dx * s + dz * c) < hz) blocked[tz * w + tx] = 1;
      }
    }
  }
  const blockPoint = (x, z) => {
    const tx = Math.floor(x / TILE), tz = Math.floor(z / TILE);
    if (tx >= 0 && tz >= 0 && tx < w && tz < h) blocked[tz * w + tx] = 1;
  };
  for (let i = 0; i < world.circles.length; i += 3) blockPoint(world.circles[i], world.circles[i + 1]);
  for (const t of world.treeList) if (t.trunk > 0) blockPoint(t.x, t.z);
  for (let i = 0; i < world.fences.length; i += 4) blockLine(world.fences[i], world.fences[i + 1], world.fences[i + 2], world.fences[i + 3], true);
}

/* Close (or open again) a thin wall of tiles along a line: fences and gates.
 * It is made a little thick so nobody can slip through diagonally. */
export function blockLine(x0, z0, x1, z1, shut) {
  const len = Math.hypot(x1 - x0, z1 - z0) || 1, nx = -(z1 - z0) / len * 0.45, nz = (x1 - x0) / len * 0.45;
  for (let d = 0; d <= len; d += 0.35) {
    const x = x0 + (x1 - x0) * d / len, z = z0 + (z1 - z0) * d / len;
    for (const k of [-1, 0, 1]) {
      const tx = Math.floor((x + nx * k) / TILE), tz = Math.floor((z + nz * k) / TILE);
      if (tx >= 0 && tz >= 0 && tx < nav.w && tz < nav.h) nav.blocked[tz * nav.w + tx] = shut ? 1 : 0;
    }
  }
}

/* Mark an extra spot as solid (used for things the game adds, like rocks). */
export function blockTile(x, z) {
  const tx = Math.floor(x / TILE), tz = Math.floor(z / TILE);
  if (tx >= 0 && tz >= 0 && tx < nav.w && tz < nav.h) nav.blocked[tz * nav.w + tx] = 1;
}

export function openTile(x, z) {
  const tx = Math.floor(x / TILE), tz = Math.floor(z / TILE);
  if (tx >= 0 && tz >= 0 && tx < nav.w && tz < nav.h) nav.blocked[tz * nav.w + tx] = 0;
}

/* Afloat: in a canoe the "walking" grid is swapped for one where only water
 * deep enough to float in is open. Everything that finds routes then works
 * on the river instead of the land. */
let landNav = null, waterNav = null;
export function setAfloat(on) {
  if (on === !!nav.afloat) return;
  if (on) {
    landNav = { blocked: nav.blocked, reach: nav.reach };
    if (!waterNav) {
      const { w, h } = nav, b = new Uint8Array(w * h);
      for (let tz = 0; tz < h; tz++) for (let tx = 0; tx < w; tx++) {
        const x = (tx + 0.5) * TILE, z = (tz + 0.5) * TILE;
        b[tz * w + tx] = waterLevel(x, z) - ground(x, z) > 0.3 ? 0 : 1;      // (a canoe slides over the low dam and ducks under the bridge)
      }
      waterNav = { blocked: b, reach: new Uint8Array(w * h) };
    }
    nav.blocked = waterNav.blocked; nav.reach = waterNav.reach; nav.afloat = true;
  } else {
    waterNav.reach = nav.reach;
    nav.blocked = landNav.blocked; nav.reach = landNav.reach; nav.afloat = false;
  }
}
/* Is this spot open dry ground? (True answer even while you are in the canoe.) */
export function landFree(x, z) {
  const tx = Math.floor(x / TILE), tz = Math.floor(z / TILE);
  if (tx < 0 || tz < 0 || tx >= nav.w || tz >= nav.h) return false;
  return !(nav.afloat ? landNav.blocked : nav.blocked)[tz * nav.w + tx];
}
/* The nearest dry spot you can walk on within `r` metres, or null (used to step out of the canoe). */
export function nearestLand(x, z, r) {
  let best = null, bestD = 1e9;
  const grid = nav.afloat ? landNav : nav;
  for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
    const tx = Math.floor(x / TILE) + dx, tz = Math.floor(z / TILE) + dz, d = dx * dx + dz * dz;
    if (d > r * r || d >= bestD || tx < 0 || tz < 0 || tx >= nav.w || tz >= nav.h) continue;
    if (grid.reach[tz * nav.w + tx]) { bestD = d; best = { x: (tx + 0.5) * TILE, z: (tz + 0.5) * TILE }; }
  }
  return best;
}
/* The nearest floatable water within `r` metres, or null (used to launch the canoe). */
export function nearestWater(x, z, r) {
  let best = null, bestD = 1e9;
  for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
    const px = x + dx, pz = z + dz, d = dx * dx + dz * dz;
    if (d > r * r || d >= bestD) continue;
    if (waterLevel(px, pz) - ground(px, pz) > 0.45) { bestD = d; best = { x: Math.floor(px) + 0.5, z: Math.floor(pz) + 0.5 }; }
  }
  return best;
}

/* Work out which tiles can be walked to from the starting point. */
export function computeReach(x, z) {
  const { w, h, blocked } = nav, reach = nav.reach = new Uint8Array(w * h);
  const start = Math.floor(z / TILE) * w + Math.floor(x / TILE), stack = [start];
  reach[start] = 1;
  while (stack.length) {
    const i = stack.pop(), tx = i % w, tz = (i - tx) / w;
    if (tx > 0 && !blocked[i - 1] && !reach[i - 1]) { reach[i - 1] = 1; stack.push(i - 1); }
    if (tx < w - 1 && !blocked[i + 1] && !reach[i + 1]) { reach[i + 1] = 1; stack.push(i + 1); }
    if (tz > 0 && !blocked[i - w] && !reach[i - w]) { reach[i - w] = 1; stack.push(i - w); }
    if (tz < h - 1 && !blocked[i + w] && !reach[i + w]) { reach[i + w] = 1; stack.push(i + w); }
  }
}

export function tileFree(x, z) {
  const tx = Math.floor(x / TILE), tz = Math.floor(z / TILE);
  if (tx < 0 || tz < 0 || tx >= nav.w || tz >= nav.h) return false;
  return !nav.blocked[tz * nav.w + tx];
}

function tileReachable(tx, tz) {
  if (tx < 0 || tz < 0 || tx >= nav.w || tz >= nav.h) return false;
  return nav.reach[tz * nav.w + tx] === 1;
}

/* The closest spot to (x, z) that can actually be walked to, or null. */
export function nearestFree(x, z, maxTiles = 30) {
  const cx = Math.floor(x / TILE), cz = Math.floor(z / TILE);
  let best = null, bestD = 1e9;
  for (let r = 0; r <= maxTiles; r++) {
    for (let dz = -r; dz <= r; dz++) {
      for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;     // just the ring
        if (!tileReachable(cx + dx, cz + dz)) continue;
        const px = (cx + dx + 0.5) * TILE, pz = (cz + dz + 0.5) * TILE;
        const d = (px - x) ** 2 + (pz - z) ** 2;
        if (d < bestD) { bestD = d; best = { x: px, z: pz }; }
      }
    }
    if (best && r * TILE > Math.sqrt(bestD) + TILE) break;
    if (best && r > 2) break;
  }
  return best;
}

/* Can you walk in a straight line between two points? */
export function clearLine(x0, z0, x1, z1) {
  const d = Math.hypot(x1 - x0, z1 - z0), n = Math.ceil(d / 0.5);
  for (let i = 0; i <= n; i++) {
    const t = n ? i / n : 0;
    if (!tileFree(x0 + (x1 - x0) * t, z0 + (z1 - z0) * t)) return false;
  }
  return true;
}

/* ------------------------------------------------------- route finding
 * A* search over the walking grid. Returns a list of points to walk
 * through, or null if there is no way. If `reach` is given, the route ends
 * as soon as it gets within that many metres of the target (for walking up
 * to a tree, a fishing spot, a person...). */
let gScore, cameFrom, stamp, stampNo = 0, heap, heapF, done;

export function findPath(sx, sz, tx, tz, reach = 0) {
  const { w, h, blocked } = nav;
  if (!gScore) {
    gScore = new Float32Array(w * h); cameFrom = new Int32Array(w * h);
    stamp = new Uint32Array(w * h); heap = new Int32Array(w * h * 2); heapF = new Float32Array(w * h);
    done = new Uint32Array(w * h);
  }
  // Start on a walkable tile.
  let s = { x: sx, z: sz };
  if (!tileFree(sx, sz)) { s = nearestFree(sx, sz, 6); if (!s) return null; }
  // With no reach, aim for the nearest walkable spot to the click.
  let exact = reach === 0 && tileFree(tx, tz) && tileReachable(Math.floor(tx / TILE), Math.floor(tz / TILE));
  if (reach === 0 && !exact) {
    const n = nearestFree(tx, tz); if (!n) return null;
    tx = n.x; tz = n.z;
  }
  const start = Math.floor(s.z / TILE) * w + Math.floor(s.x / TILE);
  const goalTile = Math.floor(tz / TILE) * w + Math.floor(tx / TILE);
  const reach2 = reach * reach;
  const isGoal = (i) => {
    if (reach === 0) return i === goalTile;
    const x = (i % w + 0.5) * TILE, z = (Math.floor(i / w) + 0.5) * TILE;
    return (x - tx) ** 2 + (z - tz) ** 2 <= reach2;
  };
  const heur = (i) => {
    const x = (i % w + 0.5) * TILE, z = (Math.floor(i / w) + 0.5) * TILE;
    return Math.max(0, Math.hypot(x - tx, z - tz) - reach);
  };

  stampNo++;
  let n = 0;
  const push = (i) => {                       // binary heap ordered by heapF
    let k = n++; heap[k] = i;
    while (k > 0) {
      const p = (k - 1) >> 1;
      if (heapF[heap[p]] <= heapF[heap[k]]) break;
      const t = heap[p]; heap[p] = heap[k]; heap[k] = t; k = p;
    }
  };
  const pop = () => {
    const top = heap[0]; heap[0] = heap[--n];
    let k = 0;
    for (;;) {
      const l = k * 2 + 1, r = l + 1; let m = k;
      if (l < n && heapF[heap[l]] < heapF[heap[m]]) m = l;
      if (r < n && heapF[heap[r]] < heapF[heap[m]]) m = r;
      if (m === k) break;
      const t = heap[m]; heap[m] = heap[k]; heap[k] = t; k = m;
    }
    return top;
  };

  gScore[start] = 0; cameFrom[start] = -1; stamp[start] = stampNo; heapF[start] = heur(start);
  push(start);
  let found = -1, guard = 0;
  while (n > 0 && guard++ < w * h) {                 // give up only after looking everywhere
    const cur = pop();
    if (done[cur] === stampNo) { guard--; continue; }          // already dealt with by a shorter route
    done[cur] = stampNo;
    if (isGoal(cur)) { found = cur; break; }
    const cx = cur % w, cz = (cur - cx) / w, g = gScore[cur];
    for (let dz = -1; dz <= 1; dz++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dz) continue;
        const nx = cx + dx, nz = cz + dz;
        if (nx < 0 || nz < 0 || nx >= w || nz >= h) continue;
        const ni = nz * w + nx;
        if (blocked[ni]) continue;
        if (dx && dz && (blocked[cz * w + nx] || blocked[nz * w + cx])) continue;   // no corner cutting
        const ng = g + (dx && dz ? 1.4142 : 1) * TILE;
        if (stamp[ni] === stampNo && ng >= gScore[ni]) continue;
        stamp[ni] = stampNo; gScore[ni] = ng; cameFrom[ni] = cur;
        heapF[ni] = ng + heur(ni) * 1.25;       // lean toward the goal: far faster on the big map, paths barely longer
        if (n < heap.length - 1) push(ni);
      }
    }
  }
  if (found < 0) return null;

  // Walk back from the goal to get the list of tiles, then straighten it.
  const pts = [];
  for (let i = found; i !== -1; i = cameFrom[i]) pts.push({ x: (i % w + 0.5) * TILE, z: (Math.floor(i / w) + 0.5) * TILE });
  pts.reverse();
  pts[0] = { x: s.x, z: s.z };
  if (exact) pts[pts.length - 1] = { x: tx, z: tz };

  const out = [pts[0]];
  let i = 0;
  while (i < pts.length - 1) {
    let j = Math.min(pts.length - 1, i + 60);
    while (j > i + 1 && !clearLine(pts[i].x, pts[i].z, pts[j].x, pts[j].z)) j--;
    out.push(pts[j]); i = j;
  }
  return out;
}

/* Where does a ray from the camera hit the land (or water)? */
export function rayGround(o, d) {
  let prev = 0;
  for (let t = 1; t < 900; t += 1.5) {
    const x = o.x + d.x * t, y = o.y + d.y * t, z = o.z + d.z * t;
    if (y <= Math.max(ground(x, z), waterLevel(x, z))) {
      let lo = prev, hi = t;
      for (let k = 0; k < 12; k++) {
        const m = (lo + hi) / 2, mx = o.x + d.x * m, mz = o.z + d.z * m;
        if (o.y + d.y * m <= Math.max(ground(mx, mz), waterLevel(mx, mz))) hi = m; else lo = m;
      }
      return { t: hi, x: o.x + d.x * hi, z: o.z + d.z * hi };
    }
    prev = t;
  }
  return null;
}

/* ------------------------------------------------------------ drawing */

/* Give every corner of a shape one colour, and drop what we don't need. */
export function tint(geo, hex) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  const n = g.attributes.position.count, c = new Float32Array(n * 3), col = new THREE.Color(hex);
  for (let i = 0; i < n; i++) { c[i * 3] = col.r; c[i * 3 + 1] = col.g; c[i * 3 + 2] = col.b; }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  g.deleteAttribute('uv');
  return g;
}

/* Join several shapes into one. */
export function merge(geos) {
  let total = 0;
  for (const g of geos) total += g.attributes.position.count;
  const pos = new Float32Array(total * 3), nor = new Float32Array(total * 3), col = new Float32Array(total * 3);
  let o = 0;
  for (const g of geos) {
    pos.set(g.attributes.position.array, o); nor.set(g.attributes.normal.array, o);
    col.set(g.attributes.color.array, o); o += g.attributes.position.count * 3;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return out;
}

const BARK = 0x5a4636, PINE_BARK = 0x6b4a36;
const cone = (r, h, y, hex, x = 0, z = 0) => tint(new THREE.ConeGeometry(r, h, 7).translate(x, y + h / 2, z), hex);
/* A lumpy ball of leaves: `r` wide, `halfH` tall, centred at (x, y, z). */
const lump = (r, halfH, x, y, z, hex, turn = 0) =>
  tint(new THREE.IcosahedronGeometry(1, 0).rotateY(turn).rotateX(turn * 0.7).scale(r, halfH, r).translate(x, y, z), hex);
/* A trunk that narrows towards the top. */
const trunk = (r0, r1, h, hex = BARK) => tint(new THREE.CylinderGeometry(r1, r0, h, 6, 1, true).translate(0, h / 2, 0), hex);
/* A bough leaning out from the trunk, so a crown is seen to be held up by something. */
const bough = (y, len, turn, hex = BARK) =>
  tint(new THREE.CylinderGeometry(0.006, 0.011, len, 4, 1, true).translate(0, len / 2, 0).rotateZ(-0.9).rotateY(turn).translate(0, y, 0), hex);

/* Two shapes for each kind of tree, each 1 unit tall; every tree in the game
 * is a copy of one of them, stretched to its real height. */
function treeModels() {
  const P1 = 0x2f5a3a, P2 = 0x386843, P3 = 0x274e33;          // pine greens
  const O1 = 0x4a7f3a, O2 = 0x3d6e33, O3 = 0x5a8f42;          // hardwood greens
  const C1 = 0x2a5236, C2 = 0x224630;                         // cedar
  const K1 = 0x5b9040, K2 = 0x4c8038, K3 = 0x69a048;          // pecan
  return [
    [ // pine: a tall bare trunk with the crown held high
      merge([trunk(0.020, 0.008, 0.86, PINE_BARK), cone(0.20, 0.24, 0.52, P3), cone(0.17, 0.24, 0.66, P1), cone(0.11, 0.22, 0.80, P2)]),
      merge([trunk(0.020, 0.008, 0.84, PINE_BARK), bough(0.50, 0.12, 1.0, PINE_BARK),
             lump(0.16, 0.10, 0.04, 0.64, 0.02, P3, 0.4), lump(0.14, 0.10, -0.03, 0.78, -0.02, P1, 1.3), lump(0.09, 0.09, 0.01, 0.91, 0.01, P2, 2.2),
             lump(0.08, 0.05, 0.12, 0.53, 0.03, P1, 0.9)]),
    ],
    [ // hardwood (oak, hickory, sweetgum): a short trunk, boughs, and a crown of several lumps
      merge([trunk(0.030, 0.016, 0.52), bough(0.36, 0.20, 0.3), bough(0.40, 0.18, 2.6), bough(0.33, 0.16, 4.4),
             lump(0.24, 0.19, 0.00, 0.74, 0.00, O1, 0.5), lump(0.19, 0.14, 0.15, 0.60, 0.06, O2, 1.7), lump(0.18, 0.13, -0.13, 0.62, -0.09, O3, 2.9)]),
      merge([trunk(0.027, 0.014, 0.58), bough(0.42, 0.18, 1.2), bough(0.38, 0.16, 3.7),
             lump(0.19, 0.20, 0.02, 0.78, -0.01, O3, 2.1), lump(0.20, 0.15, -0.10, 0.60, 0.08, O1, 0.2), lump(0.16, 0.12, 0.13, 0.56, -0.07, O2, 3.6)]),
    ],
    [ // cedar: dense and dark almost to the ground
      merge([trunk(0.022, 0.012, 0.3), cone(0.25, 0.50, 0.07, C2), cone(0.19, 0.42, 0.34, C1), cone(0.11, 0.30, 0.70, C2)]),
      merge([trunk(0.022, 0.012, 0.3), lump(0.22, 0.30, 0, 0.36, 0, C2, 0.8), lump(0.15, 0.24, 0.02, 0.72, 0.01, C1, 2.0)]),
    ],
    [ // pecan: broad and spreading
      merge([trunk(0.034, 0.020, 0.46), bough(0.30, 0.26, 0.5), bough(0.33, 0.26, 2.5), bough(0.31, 0.24, 4.5),
             lump(0.26, 0.17, 0, 0.76, 0, K1, 0.3), lump(0.22, 0.14, 0.22, 0.60, 0.05, K2, 1.5),
             lump(0.22, 0.14, -0.14, 0.60, 0.18, K3, 2.7), lump(0.21, 0.13, -0.10, 0.60, -0.20, K2, 3.9)]),
      merge([trunk(0.034, 0.020, 0.46), bough(0.30, 0.26, 1.4), bough(0.33, 0.26, 3.6),
             lump(0.27, 0.16, 0.02, 0.74, 0.03, K3, 1.1), lump(0.23, 0.14, -0.21, 0.58, -0.04, K1, 2.3), lump(0.22, 0.14, 0.16, 0.58, -0.16, K2, 3.3),
             lump(0.20, 0.12, 0.10, 0.60, 0.20, K1, 0.1)]),
    ],
    [ // bush
      merge([lump(0.6, 0.42, 0, 0.42, 0, 0x547c3a, 0.6), lump(0.42, 0.32, 0.42, 0.32, 0.12, 0x4a7034, 1.9)]),
      merge([lump(0.55, 0.4, 0, 0.4, 0, 0x4f7636, 2.4), lump(0.4, 0.3, -0.36, 0.3, 0.2, 0x5a843e, 0.9), lump(0.34, 0.26, 0.2, 0.26, -0.34, 0x4a7034, 3.1)]),
    ],
  ];
}

const BATCH = 160;                     // metres: size of one batch of trees
const tmpM = new THREE.Matrix4(), tmpQ = new THREE.Quaternion(), tmpS = new THREE.Vector3(), tmpP = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);

/* No two trees are quite alike: each has its own turn and is a little wider or narrower. */
const oddness = (t, n) => { const v = Math.sin(t.id * 12.9898 + n * 78.233) * 43758.5453; return v - Math.floor(v); };
function treeMatrix(t, scale, wide = 1) {
  tmpQ.setFromAxisAngle(UP, t.id * 1.7);
  return tmpM.compose(tmpP.set(t.x, t.y - 0.1, t.z), tmpQ, tmpS.set(scale * wide, scale, scale * wide));
}

/* Show a tree standing, as a stump after it has been cut down, or (when it is
 * in the way of the camera) as just a bare trunk so you can see past it. */
function drawTree(t) {
  t.mesh.setMatrixAt(t.slot, treeMatrix(t, t.alive && !t.hidden ? t.height : 0, t.wide));
  t.mesh.instanceMatrix.needsUpdate = true;
  if (t.alive && t.hidden && t.trunk > 0) {                   // a bare pole marks where the tree stands
    treeMatrix(t, 1);
    tmpM.scale(tmpS.set(Math.max(0.5, t.height * 0.035), Math.min(t.height * 0.3, 3.5) / 0.6, Math.max(0.5, t.height * 0.035)));
    t.stumps.setMatrixAt(t.slot, tmpM);
  } else t.stumps.setMatrixAt(t.slot, treeMatrix(t, t.alive || t.cleared ? 0 : 1));      // (cleared for good: no stump left)
  t.stumps.instanceMatrix.needsUpdate = true;
}
export function setTreeAlive(t, alive) { t.alive = alive; drawTree(t); }

/* Clear away the trees that stand between the camera and the player.
 * `margin` is how much extra room to clear either side of the line of sight;
 * `around` clears a circle round the player as well (used indoors). */
const CROWN = [0.26, 0.34, 0.26, 0.46, 0.75];          // how wide each kind of tree is, per metre of height
const TREE_CELL = 16;
let treeCells = null, hiddenTrees = new Set();
export function clearView(cx, cy, cz, px, py, pz, margin, around) {
  if (!treeCells) {
    treeCells = new Map();
    for (const t of world.treeList) {
      const key = Math.floor(t.x / TREE_CELL) + ':' + Math.floor(t.z / TREE_CELL);
      if (!treeCells.has(key)) treeCells.set(key, []);
      treeCells.get(key).push(t);
    }
  }
  const dx = px - cx, dz = pz - cz, len2 = dx * dx + dz * dz || 1;
  const pad = Math.max(margin, around) + 14;
  const now = new Set();
  for (let gz = Math.floor((Math.min(cz, pz) - pad) / TREE_CELL); gz <= Math.floor((Math.max(cz, pz) + pad) / TREE_CELL); gz++)
    for (let gx = Math.floor((Math.min(cx, px) - pad) / TREE_CELL); gx <= Math.floor((Math.max(cx, px) + pad) / TREE_CELL); gx++)
      for (const t of treeCells.get(gx + ':' + gz) || []) {
        const wide = CROWN[t.kind] * t.height;
        if (Math.hypot(t.x - px, t.z - pz) < around + wide) { now.add(t); continue; }
        const s = Math.max(0, Math.min(1, ((t.x - cx) * dx + (t.z - cz) * dz) / len2));      // nearest point on the line of sight
        if (Math.hypot(cx + dx * s - t.x, cz + dz * s - t.z) > wide + margin) continue;
        if (cy + (py - cy) * s > t.y + t.height + 1) continue;                               // the camera sees over it
        now.add(t);
      }
  for (const t of hiddenTrees) if (!now.has(t)) { t.hidden = false; drawTree(t); }
  for (const t of now) if (!hiddenTrees.has(t)) { t.hidden = true; drawTree(t); }
  hiddenTrees = now;
}

export function buildScene(scene) {
  const { vw, vh, cell, gw, gh } = world;

  // --- the land: one corner per grid point. The ground picture is laid over
  // it; each corner only carries how much sun it gets (slopes facing the
  // south-west are brighter).
  const pos = new Float32Array(vw * vh * 3), col = new Float32Array(vw * vh * 3);
  const hAt = (x, z) => world.height[clamp(z, 0, vh - 1) * vw + clamp(x, 0, vw - 1)] * 0.01;
  for (let z = 0; z < vh; z++) {
    for (let x = 0; x < vw; x++) {
      const i = z * vw + x;
      pos[i * 3] = x * cell; pos[i * 3 + 1] = world.height[i] * 0.01; pos[i * 3 + 2] = z * cell;
      const hx = hAt(x + 1, z) - hAt(x - 1, z), hz = hAt(x, z + 1) - hAt(x, z - 1);
      const sun = 0.8 * (1 + clamp((hx * 0.5 - hz * 0.7) / (2 * cell) * 0.9, -0.35, 0.25));
      col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = sun;
    }
  }
  const idx = new Uint32Array(gw * gh * 6);
  let k = 0;
  for (let z = 0; z < gh; z++) {
    for (let x = 0; x < gw; x++) {
      const a = z * vw + x, b = a + 1, c = a + vw, d = c + 1;
      idx[k++] = a; idx[k++] = c; idx[k++] = b; idx[k++] = b; idx[k++] = c; idx[k++] = d;
    }
  }
  const land = new THREE.BufferGeometry();
  land.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  land.setAttribute('color', new THREE.BufferAttribute(col, 3));
  land.setIndex(new THREE.BufferAttribute(idx, 1));
  const uv = new Float32Array(vw * vh * 2), uv1 = new Float32Array(vw * vh * 2);
  for (let i = 0; i < vw * vh; i++) {
    uv[i * 2] = pos[i * 3] / world.sizeX; uv[i * 2 + 1] = pos[i * 3 + 2] / world.sizeZ;
    uv1[i * 2] = pos[i * 3] / 6; uv1[i * 2 + 1] = pos[i * 3 + 2] / 6;
  }
  land.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  land.setAttribute('uv1', new THREE.BufferAttribute(uv1, 2));
  const picture = new THREE.Texture(world.groundImage);
  picture.flipY = false; picture.anisotropy = 8; picture.needsUpdate = true;
  // A small speckled picture, repeated every 6 m, makes it grainy up close.
  const grain = grainTexture();
  grain.channel = 1;
  scene.add(new THREE.Mesh(land, new THREE.MeshBasicMaterial({ vertexColors: true, map: picture, aoMap: grain, aoMapIntensity: 1.6 })));

  // --- water. Each water cell is a flat square. Its corners are clear and
  // pale where they touch the bank (so the gravel shows through) and go dark
  // and solid towards the middle of the channel, so the river reads as deep.
  const zoneOf = (x, z) => world.zone[clamp(z, 0, gh - 1) * gw + clamp(x, 0, gw - 1)];
  const far = new Uint8Array(gw * gh);                     // cells from the bank (0 on land), up to 5
  for (let i = 0; i < gw * gh; i++) far[i] = world.zone[i] >= 10 ? 5 : 0;
  for (let pass = 0; pass < 5; pass++)
    for (let z = 0; z < gh; z++) for (let x = 0; x < gw; x++) {
      const i = z * gw + x;
      if (!far[i]) continue;
      const least = Math.min(far[clamp(z - 1, 0, gh - 1) * gw + x], far[clamp(z + 1, 0, gh - 1) * gw + x],
                             far[z * gw + clamp(x - 1, 0, gw - 1)], far[z * gw + clamp(x + 1, 0, gw - 1)]);
      if (least + 1 < far[i]) far[i] = least + 1;
    }
  const farAt = (x, z) => far[clamp(z, 0, gh - 1) * gw + clamp(x, 0, gw - 1)];
  const cornerDepth = (x, z) => Math.min(farAt(x - 1, z - 1), farAt(x, z - 1), farAt(x - 1, z), farAt(x, z));
  let wp = [], wc = [], wu = [];
  const flowing = [wp, wc, wu], still = [[], [], []], pads = [];      // the slough is drawn apart, so its water can lie still
  const point = (x, y, z, c) => { wp.push(x, y, z); wc.push(c[0], c[1], c[2], c[3]); wu.push(x / 11, z / 11); };
  const mixc = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  const SHALLOW = [0.50, 0.66, 0.55, 0.30], RIVER = [0.10, 0.30, 0.30, 0.94], POND = [0.13, 0.27, 0.40, 0.95], BACKWATER = [0.13, 0.24, 0.13, 0.96], WHITE = [0.93, 0.96, 0.96, 0.9];
  for (let z = 0; z < gh; z++) {
    for (let x = 0; x < gw; x++) {
      const zone = zoneOf(x, z);
      if (zone < 10) continue;
      const y = world.waterLevels[zone - 10], x0 = x * cell, x1 = x0 + cell, z0 = z * cell, z1 = z0 + cell;
      const slough = inSlough(x * cell + cell / 2, z * cell + cell / 2);
      [wp, wc, wu] = slough ? still : flowing;
      const deep = slough ? BACKWATER : zone >= 10 + world.firstPond ? POND : RIVER;
      if (slough) for (let k = 0; k < 5; k++) {                // lily pads, thickest near the banks
        const r1 = Math.sin((x * 12.9898 + z * 78.233 + k * 37.7) * 43758.5453), r2 = Math.sin((x * 93.989 + z * 67.345 + k * 11.1) * 24634.6345);
        const px = x0 + (r1 - Math.floor(r1)) * cell, pz = z0 + (r2 - Math.floor(r2)) * cell;
        if (cornerDepth(x, z) < 3.2 - k * 0.6) pads.push(px, y + 0.03, pz, 0.2 + (r1 * 7 - Math.floor(r1 * 7)) * 0.22);
      }
      const tone = (cx, cz) => { const t = Math.min(1, cornerDepth(cx, cz) / 3); return mixc(SHALLOW, deep, t * t * (3 - 2 * t)); };
      const a = [x0, y, z0, tone(x, z)], b = [x0, y, z1, tone(x, z + 1)], c = [x1, y, z1, tone(x + 1, z + 1)], d = [x1, y, z0, tone(x + 1, z)];
      for (const p of [a, b, c, a, c, d]) point(p[0], p[1], p[2], p[3]);
      // white water where the upper pool drops to the lower river
      const east = zoneOf(x + 1, z), south = zoneOf(x, z + 1);
      const fall = (p, q, y2) => { for (const v of [[p[0], y, p[1]], [q[0], y, q[1]], [q[0], y2, q[1]], [p[0], y, p[1]], [q[0], y2, q[1]], [p[0], y2, p[1]]]) point(v[0], v[1], v[2], WHITE); };
      if (east >= 10 && east !== zone) fall([x1, z0], [x1, z1], world.waterLevels[east - 10]);
      if (south >= 10 && south !== zone) fall([x0, z1], [x1, z1], world.waterLevels[south - 10]);
    }
  }
  [wp, wc, wu] = flowing;
  const water = new THREE.BufferGeometry();
  water.setAttribute('position', new THREE.BufferAttribute(new Float32Array(wp), 3));
  water.setAttribute('color', new THREE.BufferAttribute(new Float32Array(wc), 4));
  water.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(wu), 2));
  if (still[0].length) {                                     // the slough: same water, but nothing moves on it
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(still[0]), 3));
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(still[1]), 4));
    scene.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, transparent: true, depthWrite: false })));
    const pad = new THREE.CircleGeometry(1, 7, 0.5, Math.PI * 2 - 1).rotateX(-Math.PI / 2);      // a disc with a notch out of it
    const lilies = new THREE.InstancedMesh(pad, new THREE.MeshBasicMaterial({ color: 0x4f8a3a }), pads.length / 4);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), col = new THREE.Color();
    for (let i = 0; i < pads.length; i += 4) {
      const s = pads[i + 3];
      m4.compose(new THREE.Vector3(pads[i], pads[i + 1], pads[i + 2]), q.setFromAxisAngle(up, pads[i] * 7.3), new THREE.Vector3(s, 1, s));
      lilies.setMatrixAt(i / 4, m4);
      lilies.setColorAt(i / 4, col.setHSL(0.27 + (s - 0.2) * 0.2, 0.42, 0.3 + (s - 0.2) * 0.4));
    }
    scene.add(lilies);
  }
  const waterMat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, transparent: true, opacity: 1,
                                                 depthWrite: false, map: rippleTexture() });
  scene.add(new THREE.Mesh(water, waterMat));

  // --- buildings, vehicles and the dam, exactly as modelled for the PS2 game.
  // Each building gets one mesh for its walls and one for its roof, so the
  // roof can be lifted off when you walk inside (see interiors.js).
  const groups = new Map();
  for (let t = 0; t < world.meshTag.length; t++) {
    const tag = world.meshTag[t];
    if (!groups.has(tag)) groups.set(tag, { pos: [], col: [] });
    const g = groups.get(tag);
    for (let k = t * 9; k < t * 9 + 9; k++) { g.pos.push(world.meshPos[k]); g.col.push(world.meshCol[k] / 255); }
  }
  world.propMesh = world.props.map(() => ({ walls: null, roof: null }));
  for (const [tag, g] of groups) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(g.pos), 3));
    geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.col), 3));
    const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }));
    scene.add(mesh);
    const prop = world.propMesh[tag >> 1];
    if (prop) prop[tag & 1 ? 'roof' : 'walls'] = mesh;
  }

  // --- trees: thousands of copies of five models
  const models = treeModels();
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  const shade = new THREE.Color();
  // The ranch has tens of thousands of trees. They are drawn in batches, one
  // per kind of tree per 160 m square, so the graphics card can skip every
  // batch that is behind the camera or lost in the haze.
  const stumpGeo = tint(new THREE.CylinderGeometry(0.3, 0.38, 0.6, 6).translate(0, 0.3, 0), 0x6e553f);
  const batches = new Map();
  for (const t of world.treeList) {
    t.shape = t.id % 2; t.wide = 0.82 + 0.36 * oddness(t, 1);
    const key = t.kind + ':' + t.shape + ':' + Math.floor(t.x / BATCH) + ':' + Math.floor(t.z / BATCH);
    if (!batches.has(key)) batches.set(key, []);
    batches.get(key).push(t);
  }
  for (const list of batches.values()) {
    const mesh = new THREE.InstancedMesh(models[list[0].kind][list[0].shape], mat, list.length);
    const stumps = new THREE.InstancedMesh(stumpGeo, mat, list.length);
    list.forEach((t, slot) => {
      t.slot = slot; t.mesh = mesh; t.stumps = stumps;
      mesh.setMatrixAt(slot, treeMatrix(t, t.height, t.wide));
      // some trees a touch yellower, some bluer, some darker
      mesh.setColorAt(slot, shade.setRGB(t.shade * (0.88 + 0.26 * oddness(t, 2)), t.shade * (0.94 + 0.1 * oddness(t, 3)), t.shade * (0.8 + 0.3 * oddness(t, 4))));
      stumps.setMatrixAt(slot, treeMatrix(t, 0));
    });
    mesh.computeBoundingSphere();
    stumps.boundingSphere = mesh.boundingSphere.clone();
    scene.add(mesh, stumps);
  }

  return { waterMat };
}

/* Speckle for the ground: mostly near-white (so the land keeps its colour)
 * with darker and lighter flecks and a few short blade strokes. */
/* Light and dark streaks that drift across the water. */
function rippleTexture() {
  const size = 256, c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#e4e4e4';
  ctx.fillRect(0, 0, size, size);
  let seed = 91;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  ctx.lineCap = 'round';
  for (let i = 0; i < 230; i++) {
    const x = rnd() * size, y = rnd() * size, len = 8 + rnd() * 26, bright = rnd() < 0.45;
    ctx.strokeStyle = bright ? `rgba(255,255,255,${0.35 + rnd() * 0.5})` : `rgba(150,160,160,${0.25 + rnd() * 0.35})`;
    ctx.lineWidth = 1 + rnd() * 2.2;
    for (const ox of [-size, 0, size]) for (const oy of [-size, 0, size]) {             // so it repeats without a seam
      ctx.beginPath(); ctx.moveTo(x + ox, y + oy);
      ctx.quadraticCurveTo(x + ox + len / 2, y + oy + (rnd() - 0.5) * 5, x + ox + len, y + oy + (rnd() - 0.5) * 4); ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  return tex;
}

function grainTexture() {
  const size = 128, c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#f6f6f6';
  ctx.fillRect(0, 0, size, size);
  let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let i = 0; i < 2600; i++) {
    const v = 208 + Math.floor(rnd() * 47);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(rnd() * size, rnd() * size, 1 + rnd() * 2, 1 + rnd() * 2);
  }
  for (let i = 0; i < 500; i++) {
    const x = rnd() * size, y = rnd() * size, v = rnd() < 0.5 ? 190 : 255;
    ctx.strokeStyle = `rgba(${v},${v},${v},0.55)`;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + (rnd() - 0.5) * 3, y - 2 - rnd() * 3); ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  return tex;
}

/* A small picture of the whole ranch for the corner map. */
export function minimapImage() {
  const c = document.createElement('canvas');
  c.width = world.gw; c.height = world.gh;
  const ctx = c.getContext('2d'), img = ctx.createImageData(world.gw, world.gh);
  for (let z = 0; z < world.gh; z++) {
    for (let x = 0; x < world.gw; x++) {
      const zone = world.zone[z * world.gw + x], v = (z * world.vw + x) * 3, o = (z * world.gw + x) * 4;
      let r = world.colour[v], g = world.colour[v + 1], b = world.colour[v + 2];
      if (zone >= 10) { r = zone >= 10 + world.firstPond ? 56 : 66; g = zone >= 10 + world.firstPond ? 96 : 124; b = zone >= 10 + world.firstPond ? 140 : 116; }
      else if (zone === 1 || zone === 2) { r *= 0.62; g *= 0.74; b *= 0.6; }
      img.data[o] = r; img.data[o + 1] = g; img.data[o + 2] = b; img.data[o + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  // buildings as light squares
  ctx.fillStyle = '#e8e4d8';
  for (let i = 0; i < world.boxes.length; i += 6) {
    const hx = world.boxes[i + 2], hz = world.boxes[i + 3];
    if (hx * hz < 6) continue;
    ctx.fillRect((world.boxes[i] - hx) / world.cell, (world.boxes[i + 1] - hz) / world.cell,
                 Math.max(1, hx * 2 / world.cell), Math.max(1, hz * 2 / world.cell));
  }
  return c;
}
