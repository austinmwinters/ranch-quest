/*
 * interiors.js - the insides of buildings.
 *
 * When you walk into a building its roof is hidden and its walls are cut
 * down to knee height, so you can see the room from above. Each building is
 * described in its own coordinates, the same ones props.c uses: metres from
 * the building's centre, +z = its front.
 *
 *   rooms      rectangles you can walk in:  [centre x, centre z, half-x, half-z]
 *   doors      gaps in the walls:           [x, z, 'x' or 'z' = which way the wall runs, half-width]
 *   enclosed   true = has walls to cut down (false = just a roof on posts)
 *   furniture  [kind, x, z, turn in degrees, extra]
 */
import * as THREE from '../vendor/three.module.min.js';
import { world, TILE, openTile } from './world.js';
import { box } from './models.js';

const WOOD = 0x8a6238, DARKWOOD = 0x5a3e26, WHITE = 0xeeeeea, STEEL = 0x9a9aa0, STONE = 0x827c74;

const BUILDINGS = {
  house: {
    enclosed: true, floor: 0xb08a5c,
    rooms: [[0, 0, 8.3, 3.65], [10.15, 5.3, 4.35, 2.25]],
    doors: [[3.5, -3.65, 'x', 0.9], [7.0, 3.3, 'x', 1.0]],          // glass door on the north side; opening into the wing
    furniture: [
      ['fireplace', -7.35, 0.6, 90], ['rug', -5.3, 0.6, 90, 0x8a3a32], ['couch', -3.6, 0.6, -90, 0x4f6a8a], ['armchair', -5.6, -2.1, 0, 0x7a5a3a],
      ['table', -0.6, 1.5, 0], ['counter', 0.1, -2.75, 0, 3.0], ['stove', -2.0, -2.75, 0], ['fridge', 7.45, -1.2, -90],
      ['shelf', -3.8, -2.9, 0], ['rug', 3.5, -1.8, 0, 0x6a7a4a],
      ['bed', 12.6, 5.9, 90, 0x3f5f92], ['dresser', 13.7, 3.75, 0], ['rug', 10.4, 5.3, 0, 0xb09a6a], ['chest', 8.3, 6.6, 0],
    ],
  },
  bunkhouse: {
    enclosed: true, floor: 0xa88a62,
    rooms: [[0, 0, 1.9, 1.9]],
    doors: [[-0.5, 1.9, 'x', 0.7]],
    furniture: [['bunk', 0.75, -0.2, 0], ['rug', -0.5, 0.4, 0, 0x8a3a32]],
  },
  shop: {
    enclosed: true, floor: 0x9a968e,
    rooms: [[0, 0, 3.65, 5.05]],
    doors: [[-0.45, 5.05, 'x', 1.35]],                               // the two sliding doors
    furniture: [
      ['boat', -1.5, -1.2, 0], ['workbench', 2.75, -2.6, -90], ['shelf', 0.6, -4.45, 0], ['shelf', -1.8, -4.45, 0],
      ['barrel', 2.8, 0.3, 0], ['barrel', 2.8, 1.2, 0], ['canoe', 2.5, 3.0, 0], ['toolwall', 2.95, -0.9, -90],
    ],
  },
  adamhouse: {
    enclosed: true, floor: 0xa89878,
    rooms: [[0, 0, 8.0, 3.0]],
    doors: [[-1.5, 3.0, 'x', 0.8]],
    furniture: [
      ['couch', -4.6, -1.9, 0, 0x7a4a3a], ['tv', -4.6, 2.0, 180], ['rug', -4.6, 0.1, 0, 0x4a5a7a],
      ['counter', 2.2, -2.15, 0, 2.6], ['stove', 0.3, -2.15, 0], ['fridge', 4.2, -2.0, 0], ['table', 1.8, 0.9, 0],
      ['bed', 6.3, -0.4, 90, 0x8a3a32], ['dresser', 6.8, 2.1, 180],
    ],
  },
  carport: { enclosed: false, rooms: [[0, 0, 3.1, 3.37]] },
  eqshed: { enclosed: false, rooms: [[0, 0, 6.3, 3.15]] },
  barn: { enclosed: false, rooms: [[0, 0, 3.85, 9.95]] },
};

/* Things indoors you can use: what the click does and what it says. */
const USES = {
  stove: { name: 'Kitchen stove', cook: true, examine: 'A gas range. Always something on it.' },
  bed: { name: 'Bed', verb: 'Sleep in', rest: true, examine: 'Quilt-covered and inviting.' },
  bunk: { name: 'Bunk bed', verb: 'Rest on', rest: true, examine: 'Every kid on the ranch has fallen out of the top bunk.' },
  fireplace: { name: 'Fireplace', examine: 'River stone, laid by hand.' },
  boat: { name: 'Flat-bottom boat', examine: 'An aluminium jon boat on its trailer.' },
  workbench: { name: 'Workbench', examine: 'Covered in tools, jars of screws and half-fixed things.' },
  tv: { name: 'Television', examine: "Tuned to the game. It's always tuned to the game." },
  chest: { name: 'Cedar chest', examine: 'Full of quilts.' },
};

/* -------------------------------------------------------------- furniture
 * Each is built facing +z, sitting on the floor at the origin. */
function furniture(kind, extra) {
  const g = new THREE.Group();
  const add = (...parts) => g.add(...parts);
  if (kind === 'bed') {
    add(box(1.1, 0.3, 2.1, DARKWOOD, 0, 0.15, 0), box(1.0, 0.2, 2.0, WHITE, 0, 0.4, 0), box(1.02, 0.08, 1.35, extra || 0x3f5f92, 0, 0.53, 0.3),
        box(0.7, 0.12, 0.35, WHITE, 0, 0.56, -0.75), box(1.1, 0.9, 0.08, DARKWOOD, 0, 0.45, -1.05));
  } else if (kind === 'bunk') {
    for (const y of [0.25, 1.25]) add(box(1.0, 0.12, 2.0, DARKWOOD, 0, y, 0), box(0.92, 0.16, 1.9, WHITE, 0, y + 0.14, 0), box(0.94, 0.06, 1.2, y > 1 ? 0x8a3a32 : 0x3f5f92, 0, y + 0.24, 0.3));
    for (const sx of [1, -1]) for (const sz of [1, -1]) add(box(0.09, 1.8, 0.09, DARKWOOD, sx * 0.5, 0.9, sz * 1.0));
    add(box(0.06, 1.2, 0.5, DARKWOOD, -0.55, 0.7, 0.7));                                  // ladder
  } else if (kind === 'couch' || kind === 'armchair') {
    const w = kind === 'couch' ? 2.1 : 0.9, c = extra || 0x4f6a8a;
    add(box(w, 0.42, 0.85, c, 0, 0.21, 0), box(w, 0.5, 0.2, c, 0, 0.6, -0.33), box(0.18, 0.6, 0.85, c, w / 2 - 0.09, 0.3, 0), box(0.18, 0.6, 0.85, c, -w / 2 + 0.09, 0.3, 0));
  } else if (kind === 'table') {
    add(box(1.7, 0.08, 0.95, WOOD, 0, 0.76, 0));
    for (const sx of [1, -1]) for (const sz of [1, -1]) add(box(0.08, 0.74, 0.08, DARKWOOD, sx * 0.75, 0.37, sz * 0.38));
    for (const [x, z] of [[-0.45, 0.8], [0.45, 0.8], [-0.45, -0.8], [0.45, -0.8]]) add(box(0.42, 0.45, 0.42, DARKWOOD, x, 0.225, z), box(0.42, 0.45, 0.06, DARKWOOD, x, 0.67, z + Math.sign(z) * 0.18));
    add(box(0.25, 0.08, 0.25, 0x6a8ab0, 0, 0.84, 0));                                     // a bowl
  } else if (kind === 'counter') {
    const len = extra || 2.5;
    add(box(len, 0.88, 0.62, 0xd8d2c0, 0, 0.44, 0), box(len + 0.05, 0.05, 0.66, 0x6a5a48, 0, 0.9, 0), box(0.5, 0.04, 0.4, STEEL, len / 2 - 0.6, 0.93, 0));
  } else if (kind === 'stove') {
    add(box(0.76, 0.9, 0.64, WHITE, 0, 0.45, 0), box(0.76, 0.03, 0.64, 0x26262a, 0, 0.915, 0), box(0.76, 0.3, 0.06, WHITE, 0, 1.08, -0.29), box(0.5, 0.35, 0.03, 0x26262a, 0, 0.45, 0.33));
    for (const sx of [1, -1]) for (const sz of [1, -1]) add(box(0.18, 0.02, 0.18, 0x55555c, sx * 0.19, 0.94, sz * 0.15));
    add(box(0.26, 0.14, 0.26, STEEL, 0.19, 1.0, 0.15));                                   // a pot
  } else if (kind === 'fridge') {
    add(box(0.8, 1.8, 0.72, WHITE, 0, 0.9, 0), box(0.04, 0.5, 0.04, STEEL, 0.3, 1.2, 0.38), box(0.82, 0.02, 0.74, 0xbebeb8, 0, 1.25, 0));
  } else if (kind === 'fireplace') {
    add(box(1.9, 1.3, 0.55, STONE, 0, 0.65, 0), box(1.0, 0.7, 0.2, 0x1e1a18, 0, 0.4, 0.2), box(2.1, 0.1, 0.7, DARKWOOD, 0, 1.35, 0), box(0.9, 0.12, 0.5, STONE, 0, 0.06, 0.45));
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.5, 5), new THREE.MeshBasicMaterial({ color: 0xff8a2a }));
    flame.position.set(0, 0.35, 0.28);
    add(flame);
    g.userData.flame = flame;
  } else if (kind === 'rug') {
    add(box(2.4, 0.03, 1.5, extra || 0x8a3a32, 0, 0.015, 0), box(2.0, 0.035, 1.1, 0xd8c8a0, 0, 0.018, 0), box(1.6, 0.04, 0.7, extra || 0x8a3a32, 0, 0.02, 0));
  } else if (kind === 'dresser') {
    add(box(1.3, 0.9, 0.5, WOOD, 0, 0.45, 0));
    for (const y of [0.22, 0.5, 0.78]) add(box(1.15, 0.2, 0.03, DARKWOOD, 0, y, 0.26));
    add(box(0.3, 0.35, 0.05, 0xd8c8a0, 0.3, 1.08, 0));                                    // a framed photo
  } else if (kind === 'shelf') {
    add(box(1.8, 1.9, 0.4, DARKWOOD, 0, 0.95, 0));
    for (const y of [0.5, 1.0, 1.5]) add(box(1.7, 0.3, 0.3, [0x8a3a32, 0x3f5f92, 0x6a7a4a][Math.round(y * 2) % 3], 0, y, 0.08));
  } else if (kind === 'tv') {
    add(box(1.3, 0.5, 0.45, DARKWOOD, 0, 0.25, 0), box(1.1, 0.65, 0.06, 0x1a1a1e, 0, 0.87, 0), box(1.0, 0.55, 0.02, 0x3a5a7a, 0, 0.87, 0.04));
  } else if (kind === 'chest') {
    add(box(1.1, 0.5, 0.55, 0x9a5a3c, 0, 0.25, 0), box(1.14, 0.08, 0.59, 0x7a4630, 0, 0.54, 0), box(0.1, 0.12, 0.03, 0xd8b23a, 0, 0.4, 0.29));
  } else if (kind === 'workbench') {
    add(box(2.6, 0.08, 0.7, WOOD, 0, 0.9, 0), box(2.5, 0.06, 0.6, DARKWOOD, 0, 0.3, 0));
    for (const sx of [1, -1]) for (const sz of [1, -1]) add(box(0.09, 0.9, 0.09, DARKWOOD, sx * 1.2, 0.45, sz * 0.28));
    add(box(0.4, 0.2, 0.22, 0xb02a20, -0.8, 1.04, 0), box(0.3, 0.14, 0.14, STEEL, 0.2, 1.01, 0.1), box(0.5, 0.06, 0.08, 0xd8b23a, 0.8, 0.97, -0.1));
  } else if (kind === 'toolwall') {
    add(box(2.2, 1.1, 0.05, 0xb09a6a, 0, 1.5, 0));
    for (const [x, c] of [[-0.8, STEEL], [-0.4, 0xb02a20], [0, STEEL], [0.4, DARKWOOD], [0.8, 0xd8b23a]]) add(box(0.1, 0.7, 0.05, c, x, 1.5, 0.05));
  } else if (kind === 'barrel') {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.33, 0.9, 10), new THREE.MeshLambertMaterial({ color: 0x3a5a8a }));
    m.position.y = 0.45;
    add(m);
  } else if (kind === 'boat') {            // flat-bottom boat on its trailer
    add(box(1.5, 0.1, 4.4, STEEL, 0, 0.42, 0), box(0.14, 0.62, 0.34, 0x26262a, 0.8, 0.31, -0.6), box(0.14, 0.62, 0.34, 0x26262a, -0.8, 0.31, -0.6),
        box(0.08, 0.08, 1.4, STEEL, 0, 0.42, 2.8),
        box(1.4, 0.45, 4.0, 0x6a7a5a, 0, 0.72, -0.1), box(1.2, 0.06, 3.7, 0x8a9a7a, 0, 0.9, -0.1), box(1.2, 0.08, 0.3, STEEL, 0, 0.92, 0.6), box(1.2, 0.08, 0.3, STEEL, 0, 0.92, -1.0),
        box(0.25, 0.5, 0.3, 0x26262a, 0, 1.0, -2.2));
  } else if (kind === 'canoe') {           // a canoe leaning against the wall
    add(box(0.75, 0.4, 3.6, 0x6c967c, 0, 0.3, 0), box(0.45, 0.36, 0.6, 0x6c967c, 0, 0.32, 2.0), box(0.45, 0.36, 0.6, 0x6c967c, 0, 0.32, -2.0), box(0.6, 0.04, 3.4, 0xc4c8cc, 0, 0.5, 0));
  }
  return g;
}

/* ------------------------------------------------------------- setting up */
const built = [];                 // one entry per building that has an inside
let current = null;

/* Turn a spot in a building's own coordinates into a place on the map. */
function place(p, x, z) {
  const s = Math.sin(p.yaw), c = Math.cos(p.yaw);
  return { x: p.x + x * c + z * s, z: p.z - x * s + z * c };
}
function local(p, x, z) {
  const s = Math.sin(p.yaw), c = Math.cos(p.yaw), dx = x - p.x, dz = z - p.z;
  return { x: dx * c - dz * s, z: dx * s + dz * c };
}

/* Call once, before the game works out where it is possible to walk.
 * `game` supplies: addEnt(entity), rest() */
export function setupInteriors(scene, game) {
  world.props.forEach((p, index) => {
    const def = BUILDINGS[p.type];
    if (!def) return;
    const mesh = world.propMesh[index];
    const b = { p, def, index, mesh, clip: [new THREE.Plane(new THREE.Vector3(0, -1, 0), p.y + 1.15)], inside: false };
    built.push(b);
    if (!def.enclosed) return;

    // Hollow the building out on the walking grid: floor inside, walls round
    // the edge, a gap at each door.
    for (const [rx, rz, hx, hz] of def.rooms) {
      for (let x = rx - hx + 0.8; x <= rx + hx - 0.8; x += TILE / 2) {
        for (let z = rz - hz + 0.8; z <= rz + hz - 0.8; z += TILE / 2) { const w = place(p, x, z); openTile(w.x, w.z); }
      }
    }
    for (const [dx, dz, wall, half] of def.doors) {
      for (let along = -half + 0.3; along <= half - 0.3; along += TILE / 2) {
        for (let through = -1.9; through <= 1.9; through += TILE / 2) {
          const w = wall === 'x' ? place(p, dx + along, dz + through) : place(p, dx + through, dz + along);
          openTile(w.x, w.z);
        }
      }
    }

    // floor and furniture
    const g = new THREE.Group();
    g.position.set(p.x, p.y + 0.06, p.z);
    g.rotation.y = p.yaw;
    for (const [rx, rz, hx, hz] of def.rooms) g.add(box(hx * 2 - 0.1, 0.04, hz * 2 - 0.1, def.floor, rx, 0, rz));
    for (const [kind, x, z, turn, extra] of def.furniture) {
      const f = furniture(kind, extra);
      f.position.set(x, 0.03, z);
      f.rotation.y = turn * Math.PI / 180;
      g.add(f);
      const use = USES[kind];
      if (!use) continue;
      const w = place(p, x, z);
      game.addEnt({
        type: use.cook ? 'cook' : 'thing', prop: 'indoor', name: use.name, x: w.x, z: w.z, fixY: p.y + 0.1, indoor: index,
        r: 0.9, h: 1.2, reach: 2.6, examine: use.examine, flame: f.userData.flame,
        use: use.rest ? { label: use.verb, fn: game.rest } : null,
      });
    }
    scene.add(g);
    b.group = g;
  });
}

/* Which building (if any) is this spot inside? */
function buildingAt(x, z) {
  for (const b of built) {
    const l = local(b.p, x, z);
    for (const [rx, rz, hx, hz] of b.def.rooms) if (Math.abs(l.x - rx) < hx + 0.2 && Math.abs(l.z - rz) < hz + 0.2) return b;
  }
  return null;
}

/* Call every frame: lifts the roof off whichever building the player is in.
 * Returns that building's number, or -1 when outdoors. */
export function updateInteriors(player) {
  const now = buildingAt(player.x, player.z);
  if (now !== current) {
    for (const b of [current, now]) {
      if (!b) continue;
      const inside = b === now;
      if (b.mesh.roof) b.mesh.roof.visible = !inside;
      if (b.def.enclosed && b.mesh.walls) {             // cut the walls down so you can see in
        b.mesh.walls.material.clippingPlanes = inside ? b.clip : [];
        b.mesh.walls.material.needsUpdate = true;
      }
    }
    current = now;
  }
  return now ? now.index : -1;
}
