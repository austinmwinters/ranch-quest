/*
 * scenery.js - small outdoor details scattered over the ranch: grass tufts,
 * wildflowers, rocks along the water, reeds and lily pads on the ponds,
 * fallen logs in the woods. None of it gets in the way; it is only to look at.
 *
 * Everything is placed by a repeatable "random" recipe, so the ranch looks
 * the same on every visit.
 */
import * as THREE from '../vendor/three.module.min.js';
import { world, ground, groundColour, zoneAt, waterLevel, tileFree, tint, merge, onDam, onBridge } from './world.js';

let seed = 12345;
const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const between = (a, b) => a + rnd() * (b - a);

/* The colour of the land at a spot, read from the ground picture. */
const landColour = groundColour;
/* Is this spot inside (or right against) a building? Keeps grass off floors. */
function inBuilding(x, z) {
  const B = world.boxes;
  for (let i = 0; i < B.length; i += 6) {
    const dx = x - B[i], dz = z - B[i + 1], s = B[i + 4], c = B[i + 5];
    if (Math.abs(dx * c - dz * s) < B[i + 2] + 0.4 && Math.abs(dx * s + dz * c) < B[i + 3] + 0.4) return true;
  }
  return false;
}
const isWater = (x, z) => waterLevel(x, z) - ground(x, z) > 0.1;
const nearWater = (x, z, r) => isWater(x + r, z) || isWater(x - r, z) || isWater(x, z + r) || isWater(x, z - r);

/* Many copies of one small shape. `items` is a list of
 * { x, y, z, scale, turn, colour (optional THREE.Color) }. */
function scatter(scene, geometry, material, items) {
  // Split into 160 m squares so anything out of view is skipped when drawing.
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  const pos = new THREE.Vector3(), scl = new THREE.Vector3(), white = new THREE.Color(1, 1, 1);
  const squares = new Map();
  for (const it of items) {
    if (onDam(it.x, it.z, 1.5) || onBridge(it.x, it.z, 1.0)) continue;   // nothing grows on the concrete dam or the bridge
    const key = Math.floor(it.x / 160) + ':' + Math.floor(it.z / 160);
    if (!squares.has(key)) squares.set(key, []);
    squares.get(key).push(it);
  }
  for (const list of squares.values()) {
    const mesh = new THREE.InstancedMesh(geometry, material, list.length);
    list.forEach((it, i) => {
      q.setFromAxisAngle(up, it.turn || 0);
      const s = it.scale || 1;
      mesh.setMatrixAt(i, m.compose(pos.set(it.x, it.y, it.z), q, scl.set(s * (it.wide || 1), s, s * (it.wide || 1))));
      mesh.setColorAt(i, it.colour || white);
    });
    mesh.computeBoundingSphere();
    scene.add(mesh);
  }
}

/* Barbed-wire fences: a wooden post at the start of each short piece, and
 * three strands of wire to the next post, following the ground. */
function buildFences(scene, lit) {
  const F = world.fences, posts = [], pos = [];
  const postGeo = tint(new THREE.BoxGeometry(0.1, 1.5, 0.1).translate(0, 0.6, 0), 0x685c4c);
  for (let i = 0; i < F.length; i += 4) {
    const ax = F[i], az = F[i + 1], bx = F[i + 2], bz = F[i + 3], ay = ground(ax, az), by = ground(bx, bz);
    posts.push({ x: ax, y: ay, z: az });
    for (const h of [0.45, 0.8, 1.15]) {
      pos.push(ax, ay + h, az, bx, by + h, bz, bx, by + h + 0.035, bz, ax, ay + h, az, bx, by + h + 0.035, bz, ax, ay + h + 0.035, az);
    }
  }
  scatter(scene, postGeo, lit, posts);
  const wires = new THREE.BufferGeometry();
  wires.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
  const mesh = new THREE.Mesh(wires, new THREE.MeshBasicMaterial({ color: 0x8a867e, side: THREE.DoubleSide }));
  mesh.frustumCulled = false;
  scene.add(mesh);
}

export function buildScenery(scene) {
  const lit = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  const W = world.sizeX, H = world.sizeZ, c = new THREE.Color();
  const AREA = W * H / (1640 * 1940);          // the counts below were tuned on the first map; scale them as it grows
  buildFences(scene, lit);

  // --- grass tufts on open ground, tinted to match the land under them
  const blade = (x, z, h, lean) => tint(new THREE.ConeGeometry(0.07, h, 3).translate(0, h / 2, 0).rotateZ(lean).translate(x, 0, z), 0xffffff);
  const tuft = merge([blade(0, 0, 0.55, 0.15), blade(0.12, 0.06, 0.4, -0.3), blade(-0.1, 0.08, 0.45, 0.4), blade(0.02, -0.12, 0.35, -0.1)]);
  const tufts = [];
  for (let i = 0; i < 400000 && tufts.length < 60000; i++) {
    const x = between(8, W - 8), z = between(8, H - 8);
    if (zoneAt(x, z) !== 0 || !tileFree(x, z) || inBuilding(x, z)) continue;
    landColour(x, z, c);
    if (c.r > c.g * 1.02 || c.b > c.g * 0.8) continue;    // bare dirt, pine straw, rock or gravel: no grass
    const k = between(1.05, 1.5);                        // a little brighter than the ground, so blades catch the light
    tufts.push({ x, y: ground(x, z), z, scale: between(0.7, 1.5), turn: rnd() * 6.28, colour: new THREE.Color(c.r * k, c.g * k, c.b * k * 0.9) });
  }
  scatter(scene, tuft, lit, tufts);

  // --- wildflowers in patches: yellow, white, paintbrush red, purple
  const bloom = merge([tint(new THREE.ConeGeometry(0.03, 0.3, 3).translate(0, 0.15, 0), 0x4a7a3a),
                       tint(new THREE.OctahedronGeometry(0.1).translate(0, 0.34, 0), 0xffffff)]);
  const petals = [0xf2d23c, 0xf4f0e6, 0xe2572c, 0x8a6ac8, 0xf2d23c];
  const flowers = [];
  for (let patch = 0; patch < 2200 * AREA; patch++) {
    const px = between(10, W - 10), pz = between(10, H - 10);
    if (zoneAt(px, pz) !== 0) continue;
    const colour = new THREE.Color(petals[Math.floor(rnd() * petals.length)]);
    for (let n = 0; n < 9; n++) {
      const x = px + between(-3.5, 3.5), z = pz + between(-3.5, 3.5);
      if (zoneAt(x, z) !== 0 || !tileFree(x, z) || inBuilding(x, z)) continue;
      landColour(x, z, c);
      if (c.r > c.g * 1.02 || c.b > c.g * 0.8) continue;
      flowers.push({ x, y: ground(x, z), z, scale: between(0.8, 1.4), turn: rnd() * 6.28, colour });
    }
  }
  scatter(scene, bloom, lit, flowers);

  // --- along the water: rocks on the river banks, reeds and lily pads at the ponds
  const rockGeo = tint(new THREE.DodecahedronGeometry(0.5, 0).scale(1.2, 0.7, 1.0), 0xffffff);
  const stem = (x, z, h) => merge([tint(new THREE.BoxGeometry(0.05, h, 0.05).translate(x, h / 2, z), 0x5a8a42),
                                   tint(new THREE.BoxGeometry(0.1, 0.28, 0.1).translate(x, h + 0.1, z), 0x6a4426)]);
  const reedGeo = merge([stem(0, 0, 1.3), stem(0.18, 0.1, 1.0), stem(-0.12, 0.16, 1.5), stem(0.05, -0.18, 1.1)]);
  const padGeo = merge([tint(new THREE.CylinderGeometry(0.42, 0.42, 0.03, 7), 0x4f8a3e),
                        tint(new THREE.OctahedronGeometry(0.09).translate(0.1, 0.08, 0.05), 0xf6e8f0)]);
  const rocks = [], reeds = [], pads = [];
  const zoneOfCell = (cx, cz) => world.zone[Math.max(0, Math.min(world.gh - 1, cz)) * world.gw + Math.max(0, Math.min(world.gw - 1, cx))];
  for (let cz = 1; cz < world.gh - 1; cz++) {
    for (let cx = 1; cx < world.gw - 1; cx++) {
      const zone = zoneOfCell(cx, cz);
      const x0 = cx * world.cell, z0 = cz * world.cell;
      if (zone >= 10) {
        // a pond cell next to dry land gets lily pads
        const shore = [zoneOfCell(cx + 1, cz), zoneOfCell(cx - 1, cz), zoneOfCell(cx, cz + 1), zoneOfCell(cx, cz - 1)].some(n => n < 10);
        if (zone >= 10 + world.firstPond && shore) {
          for (let n = 0; n < 2; n++) {
            const x = x0 + between(0, 4), z = z0 + between(0, 4);
            if (isWater(x, z)) pads.push({ x, y: waterLevel(x, z) + 0.03, z, scale: between(0.7, 1.3), turn: rnd() * 6.28 });
          }
        }
        continue;
      }
      const beside = [zoneOfCell(cx + 1, cz), zoneOfCell(cx - 1, cz), zoneOfCell(cx, cz + 1), zoneOfCell(cx, cz - 1)].filter(n => n >= 10);
      if (!beside.length) continue;
      const pond = beside.some(n => n >= 10 + world.firstPond);
      for (let n = 0; n < (pond ? 3 : 2); n++) {
        const x = x0 + between(0, 4), z = z0 + between(0, 4);
        if (isWater(x, z) || !nearWater(x, z, 2.5)) continue;
        if (pond || rnd() < 0.25) reeds.push({ x, y: ground(x, z) - 0.05, z, scale: between(0.8, 1.3), turn: rnd() * 6.28 });
        else {
          const g = between(0.5, 0.72);
          rocks.push({ x, y: ground(x, z) + 0.05, z, scale: between(0.5, 1.6), turn: rnd() * 6.28, colour: new THREE.Color(g, g * 0.98, g * 0.94) });
        }
      }
    }
  }
  // boulders and slabs wherever the ground is steep: the ledges and bluffs
  const steepness = (x, z) => Math.hypot(ground(x + 2, z) - ground(x - 2, z), ground(x, z + 2) - ground(x, z - 2)) / 4;
  let ledge = 0;
  for (let i = 0; i < 600000 * AREA && ledge < 9000 * AREA; i++) {
    if (rnd() > 0.35) { rnd(); rnd(); continue; }
    const x = between(8, W - 8), z = between(8, H - 8);
    const s = steepness(x, z);
    if (s < 0.3 || rnd() > (s - 0.22) * 3 || isWater(x, z) || inBuilding(x, z)) continue;
    landColour(x, z, c);
    if (c.b < c.g * 0.8) continue;                        // only where the ground picture shows bare rock
    const g = between(0.42, 0.66), big = rnd() < 0.1;
    rocks.push({ x, y: ground(x, z) - 0.1, z, scale: big ? between(1.8, 3.2) : between(0.5, 1.5), wide: between(0.9, 1.7), turn: rnd() * 6.28,
                 colour: new THREE.Color(g, g * 0.97, g * 0.91) });
    ledge++;
  }
  // and more stones strewn along the river's edge, a few of them big
  for (let i = 0; i < 400000 && rocks.length < 22000; i++) {
    const x = between(8, W - 8), z = between(8, H - 8);
    if (isWater(x, z) || !nearWater(x, z, 3) || zoneAt(x, z) >= 10 + world.firstPond) continue;
    const g = between(0.5, 0.74), big = rnd() < 0.08;
    rocks.push({ x, y: ground(x, z) - 0.05, z, scale: big ? between(1.6, 3.0) : between(0.3, 1.1), wide: between(0.9, 1.5), turn: rnd() * 6.28,
                 colour: new THREE.Color(g, g * 0.98, g * 0.93) });
  }
  scatter(scene, rockGeo, lit, rocks);
  scatter(scene, reedGeo, lit, reeds);
  scatter(scene, padGeo, lit, pads);

  // --- fallen logs and ferns on the forest floor
  const logGeo = merge([tint(new THREE.CylinderGeometry(0.22, 0.26, 3.2, 6).rotateZ(Math.PI / 2).translate(0, 0.2, 0), 0x6a5038),
                        tint(new THREE.CylinderGeometry(0.07, 0.09, 0.9, 5).rotateX(0.9).translate(0.6, 0.5, 0.2), 0x5a4430)]);
  const fernGeo = merge([0, 1, 2, 3, 4].map(k => tint(new THREE.ConeGeometry(0.12, 0.7, 3).translate(0, 0.35, 0).rotateZ(0.9).rotateY(k * 1.256), 0x3f7a3a)));
  const logs = [], ferns = [];
  for (let i = 0; i < 200000 * AREA && (logs.length < 1400 * AREA || ferns.length < 13000 * AREA); i++) {
    const x = between(8, W - 8), z = between(8, H - 8), zone = zoneAt(x, z);
    if ((zone !== 1 && zone !== 2) || !tileFree(x, z)) continue;
    if (logs.length < 1400 * AREA && rnd() < 0.12) logs.push({ x, y: ground(x, z), z, scale: between(0.7, 1.3), turn: rnd() * 6.28 });
    else if (ferns.length < 13000 * AREA) { const k = between(0.8, 1.15); ferns.push({ x, y: ground(x, z), z, scale: between(0.7, 1.4), turn: rnd() * 6.28, colour: new THREE.Color(k, k, k) }); }
  }
  scatter(scene, logGeo, lit, logs);
  scatter(scene, fernGeo, lit, ferns);

  return { tufts: tufts.length, flowers: flowers.length, rocks: rocks.length, reeds: reeds.length, pads: pads.length, logs: logs.length, ferns: ferns.length };
}
