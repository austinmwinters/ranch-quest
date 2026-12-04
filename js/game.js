/*
 * game.js - Ranch Quest: the rules and the main loop.
 *
 * How it fits together:
 *   world.js   the land, trees, buildings, and finding walking routes
 *   models.js  what people, animals and objects look like
 *   data.js    numbers: skills, items, creatures, shop prices
 *   ui.js      the panels around the 3D view
 *   game.js    (this file) everything that happens when you click
 */
import * as THREE from '../vendor/three.module.min.js';
import { world, nav, TILE, loadWorld, buildScene, ground, standY, waterLevel, zoneAt, onDam, onBridge, findPath, clearView, nearestFree, groundColour, setAfloat, landFree, nearestLand, nearestWater,
         tileFree, computeReach, blockTile, openTile, blockLine, rayGround, setTreeAlive, minimapImage, setUnderground } from './world.js';
import * as M from './models.js';
import { setupInteriors, updateInteriors } from './interiors.js';
import { buildScenery } from './scenery.js';
import { buildCave, makeCaveMouth, makeWayOut, makeQuartz, makeRoost, makeBats, CAVE_SIZE, CAVE_LAYER } from './caves.js';
import { ITEMS, SKILLS, COOKING, FISH, WATERS, TACKLE, TREES, MOBS, SHOP, PLACES, QUEST_NAMES, RECIPES, KITCHEN, FINDS, CABIN, PLANTS, inSlough, xpForLevel, levelForXp } from './data.js';
import { UI } from './ui.js';
import { Music } from './music.js';

const SAVE_KEY = 'ranch-quest-save-1';
const NORTH = 1040, WEST = 400;        // metres of map north and west of the old top-left corner; positions below are measured from that old corner
const START = { x: 566 + WEST, z: 422 + NORTH };
const MAP_VERSION = 4;                 // 2 = true-size map (1.52 m per aerial pixel), 3 = map extended 320 m north, 4 = 720 m more north and 400 m west
const PX = 1.52;                       // far-away spots below were read off the aerial photo, in pixels
const DONE = 100;                      // quest stage meaning "finished"
const WALK_SPEED = 4.6, RUN_SPEED = 8.2;  // metres per second
const TRUCK_SPEED = 20;                  // about 45 miles an hour (a practised driver goes faster)
const DAY_SECONDS = 15 * 60;             // one day on the ranch, sunrise to sunrise, at daytime speed
const rand = Math.random;
let cave = null;                         // the cave you are in, if you are underground
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

/* ====================================================================== */
/* Saved state: everything that should survive closing the browser        */
/* ====================================================================== */

function freshState() {
  const xp = {};
  for (const s of SKILLS) xp[s] = 0;
  xp.Health = xpForLevel(10);          // everyone starts with 10 health
  return {
    xp, hp: 10, inv: Array(24).fill(null),
    gear: { weapon: null, head: null, body: null, hands: null, feet: null },
    style: 'Attack', run: false, energy: 100, quests: {}, counts: {}, dogs: [0, 0, 0, 0, 0], places: [],
    kit: false, look: null, x: START.x, z: START.z, mapv: MAP_VERSION,
    clock: 0.34, truckWear: 0, truckBroken: null,          // clock: 0 = midnight, 0.25 = sunrise, 0.5 = noon, 0.75 = sunset
  };
}

function loadState() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) {
      const fresh = freshState(), s = Object.assign(fresh, JSON.parse(raw));
      s.xp = Object.assign(freshState().xp, s.xp);                             // skills added since the save start at zero
      s.inv = s.inv.map(slot => (slot && ITEMS[slot.id] ? slot : null));     // forget items that no longer exist
      if (!s.mapv) { s.x *= PX; s.z *= PX; }                                 // saved before the map grew to true size
      if ((s.mapv || 0) < 3) s.z += 320;                                       // saved before the map grew north
      if ((s.mapv || 0) < 4) for (const p of [s, s.truck, s.canoe]) if (p) { p.x += 400; p.z += 720; }   // ... and before it grew north and west again
      s.mapv = MAP_VERSION;
      return s;
    }
  } catch (e) { /* no saved game, or storage is blocked: start fresh */ }
  return freshState();
}

function saveState() {
  state.x = cave ? cave.out.x : player.x; state.z = cave ? cave.out.z : player.z;       // (saved from inside a cave, you come back at its mouth)
  if (afloat && canoe) state.canoe = { x: canoe.x, z: canoe.z, turn: canoe.model.rotation.y };
  if (driving && truck) state.truck = { x: truck.x, z: truck.z, turn: truck.model.rotation.y };
  state.riding = afloat ? 'canoe' : driving ? 'truck' : '';        // so a reload puts you back in the seat
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(state)); } catch (e) { /* ignore */ }
}

let state = loadState();

/* ------------------------------------------------------------ skills */
const level = (skill) => levelForXp(state.xp[skill]);
const maxHp = () => level('Health');
const combatLevel = () => Math.floor((level('Attack') + level('Strength') + level('Defence') + level('Health')) / 4);

/* Running. Energy is 0-100; a higher Endurance level makes it drain slower
 * and come back faster. Level 1 runs for about 25 seconds, level 30 for
 * nearly two minutes. */
let runXp = 0;
function toggleRun(on = !state.run) {
  if (on && state.energy < 5) return UI.log("You're too winded to run. Catch your breath first.");
  state.run = on;
}
function updateEnergy(dt, moving) {
  const lv = level('Endurance');
  if (moving && state.run) {
    state.energy -= dt * 100 / (22 + lv * 3);
    if ((runXp += dt * 2.5) >= 15) { runXp -= 15; addXp('Endurance', 15); }
    if (state.energy <= 0) { state.energy = 0; state.run = false; UI.log("You're out of breath, and slow to a walk."); }
  } else {
    state.energy = Math.min(100, state.energy + dt * (moving ? 1.2 : 3.2) * (1 + lv * 0.04));
  }
  UI.energy(state.energy, state.run);
}

function addXp(skill, amount) {
  const before = level(skill);
  state.xp[skill] += amount;
  floatText(player, `+${amount} ${skill}`, 'xp');
  const after = level(skill);
  if (after > before) {
    UI.log(`Your ${skill} is now level ${after}!`, 'good');
    UI.banner(`${skill} level ${after}`);
    if (skill === 'Health') state.hp = Math.min(maxHp(), state.hp + (after - before));
  }
}

/* --------------------------------------------------------- backpack */
function countItem(id) {
  let n = 0;
  for (const s of state.inv) if (s && s.id === id) n += s.n;
  return n;
}
function freeSlots() { return state.inv.filter(s => !s).length; }

/* Put items in the backpack. Returns how many did not fit. */
function addItem(id, n = 1) {
  const it = ITEMS[id];
  if (it.stack) {
    let slot = state.inv.find(s => s && s.id === id);
    if (slot) { slot.n += n; return 0; }
    const i = state.inv.indexOf(null);
    if (i < 0) return n;
    state.inv[i] = { id, n };
    return 0;
  }
  while (n > 0) {
    const i = state.inv.indexOf(null);
    if (i < 0) break;
    state.inv[i] = { id, n: 1 };
    n--;
  }
  return n;
}

/* Give the player something; anything that doesn't fit lands at their feet. */
function give(id, n = 1) {
  const left = addItem(id, n);
  if (left > 0) { dropLoot(id, left, player.x, player.z); UI.log('Your backpack is full, so it falls on the ground.', 'bad'); }
}

function removeItem(id, n = 1) {
  for (let i = 0; i < state.inv.length && n > 0; i++) {
    const s = state.inv[i];
    if (!s || s.id !== id) continue;
    const take = Math.min(n, s.n);
    s.n -= take; n -= take;
    if (s.n <= 0) state.inv[i] = null;
  }
}

/* The best tool of a kind in the backpack: its bonus, or -1 if none. */
function toolBonus(kind) {
  let best = -1;
  for (const s of state.inv) {
    const t = s && ITEMS[s.id].tool;
    if (t && t[0] === kind) best = Math.max(best, t[1]);
  }
  return best;
}

function bonuses() {
  const b = { attack: 0, strength: 0, defence: 0 };
  for (const id of Object.values(state.gear)) {
    if (!id) continue;
    const e = ITEMS[id].equip;
    b.attack += e[1]; b.strength += e[2]; b.defence += e[3];
  }
  return b;
}

function refresh() {
  UI.status(state.hp, maxHp(), countItem('coins'));
  UI.render();
}

/* ====================================================================== */
/* The 3D view                                                            */
/* ====================================================================== */

const canvas = document.getElementById('view');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.localClippingEnabled = true;       // lets a building's walls be cut down when you are inside
const scene = new THREE.Scene();
scene.background = new THREE.Color(0xb2d0e4);
scene.fog = new THREE.Fog(0xb2d0e4, 150, 620);
const camera = new THREE.PerspectiveCamera(45, 1, 0.5, 760);    // nothing shows through the haze beyond this
const skyLight = new THREE.HemisphereLight(0xffffff, 0x9a9478, 2.1);
scene.add(skyLight);
const sun = new THREE.DirectionalLight(0xfff4dc, 1.6);
sun.position.set(-0.63, 1.0, 0.77);        // from the south-west, like the land's baked light
scene.add(sun);

const cam = { yaw: 2.7, pitch: 0.8, dist: 30 };

/* ---------------------------------------------------------- day and night
 * state.clock runs 0 to 1 through a day. The sun's strength follows it, the
 * sky and haze darken, and everything painted (land, water, buildings) is
 * tinted blue-dark. Night runs faster than day so nobody waits long for
 * morning. Anything marked "glow" (fire, fireflies) stays bright. */
const smoothstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const daylight = () => Math.min(smoothstep(0.21, 0.29, state.clock), 1 - smoothstep(0.73, 0.81, state.clock));
const isNight = () => daylight() < 0.3;
const DAY_SKY = new THREE.Color(0xb2d0e4), NIGHT_SKY = new THREE.Color(0x0a1220), DUSK_SKY = new THREE.Color(0xd89a6a);
const NIGHT_TINT = new THREE.Color(0.30, 0.38, 0.58), WHITE = new THREE.Color(1, 1, 1), tintNow = new THREE.Color();
const painted = [];                          // every unlit material in the scene, with its daytime colour
let litAs = -1, paintedCount = 0;
function findPainted() {
  scene.traverse((o) => {
    const m = o.material;
    if (!m || !m.isMeshBasicMaterial || m.userData.glow || m.userData.day) return;
    m.userData.day = m.color.clone();
    painted.push(m);
  });
}
function updateLight(dt) {
  state.clock = (state.clock + dt / DAY_SECONDS * (daylight() < 0.5 ? 2.6 : 1)) % 1;
  if (cave) {                                  // underground it is always the same: dark, with a little warm light round you
    if (litAs === -2) return;
    litAs = -2;
    skyLight.intensity = 2.6; skyLight.color.setHex(0xffe6c4); sun.intensity = 0;
    scene.background.setHex(0x040405); scene.fog.color.setHex(0x040405);
    return;
  }
  const k = daylight();
  if (Math.abs(k - litAs) < 0.004 && painted.length === paintedCount) return;
  litAs = k; paintedCount = painted.length;
  tintNow.copy(NIGHT_TINT).lerp(WHITE, k);
  for (const m of painted) m.color.copy(m.userData.day).multiply(tintNow);
  skyLight.intensity = 2.1 * (0.5 + 0.5 * k); skyLight.color.copy(tintNow);
  sun.intensity = 1.6 * k;
  const glow = Math.sin(k * Math.PI);                                       // strongest half-way through sunrise and sunset
  scene.background.copy(NIGHT_SKY).lerp(DAY_SKY, k).lerp(DUSK_SKY, glow * 0.45);
  scene.fog.color.copy(scene.background);
}
function clockLabel() {
  const h = state.clock * 24, hour = Math.floor(h), names = ['Night', 'Night', 'Night', 'Night', 'Night', 'Dawn', 'Morning', 'Morning', 'Morning', 'Morning', 'Morning', 'Midday',
    'Midday', 'Afternoon', 'Afternoon', 'Afternoon', 'Afternoon', 'Evening', 'Dusk', 'Night', 'Night', 'Night', 'Night', 'Night'];
  return `${isNight() ? '🌙' : '☀️'} ${names[hour]}, ${((hour + 11) % 12) + 1} ${hour < 12 ? 'am' : 'pm'}`;
}
function resize() {
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);

function updateCamera() {
  if (creating) {                           // close-up while building your character
    camera.position.set(player.x + Math.sin(cam.yaw) * 7, player.y + 2.2, player.z + Math.cos(cam.yaw) * 7);
    camera.lookAt(player.x - Math.cos(cam.yaw) * 0.8, player.y + 1.0, player.z + Math.sin(cam.yaw) * 0.8);
    return;
  }
  const cp = Math.cos(cam.pitch), tx = player.x, ty = player.y + 1.4, tz = player.z;
  camera.position.set(tx + Math.sin(cam.yaw) * cp * cam.dist, ty + Math.sin(cam.pitch) * cam.dist,
                      tz + Math.cos(cam.yaw) * cp * cam.dist);
  const floor = cave ? cave.y + 1.5 : Math.max(ground(camera.position.x, camera.position.z), waterLevel(camera.position.x, camera.position.z)) + 1.5;
  if (camera.position.y < floor) camera.position.y = floor;
  camera.lookAt(tx, ty, tz);
  if (cave) return;
  // trees in the way step aside: a narrow gap outdoors, the whole yard when you are in a building
  const c = camera.position;
  if (indoors >= 0) clearView(c.x, c.y, c.z, tx, ty, tz, 5, 11);
  else clearView(c.x, c.y, c.z, tx, ty, tz, 0.8, 0);
}

/* Words that float up from something (damage numbers, experience). */
const floats = [];
function floatText(target, text, cls) {
  floats.push({ el: UI.label(cls, text), x: target.x, y: (target.y || 0) + (target.h || 1.9) + 0.3, z: target.z, age: 0, life: cls === 'xp' ? 1.6 : 1.0 });
}

const proj = new THREE.Vector3();
function placeLabel(el, x, y, z) {
  proj.set(x, y, z).project(camera);
  if (proj.z > 1 || Math.abs(proj.x) > 1.1 || Math.abs(proj.y) > 1.1) { el.style.display = 'none'; return; }
  el.style.display = '';
  el.style.left = ((proj.x * 0.5 + 0.5) * innerWidth) + 'px';
  el.style.top = ((-proj.y * 0.5 + 0.5) * innerHeight) + 'px';
}

/* ====================================================================== */
/* Things in the world                                                    */
/* ====================================================================== */

const player = { x: state.x, z: state.z, y: 0, h: 1.9, yaw: 0, path: null, pi: 0, onArrive: null,
                 chase: null, activity: null, fighting: null, attackT: 0, swingT: 0, model: null };
const ents = [];          // everything clickable except trees
const marker = M.makeMarker();
let time = 0, waterMat = null, mapBase = null, creating = false;

function addEnt(e) {
  e.y = e.fixY !== undefined ? e.fixY : e.onWater ? waterLevel(e.x, e.z) : standY(e.x, e.z);
  if (e.model) { e.model.position.set(e.x, e.y, e.z); scene.add(e.model); }
  if (cave && !e.cave) e.cave = cave;                         // anything made while you are underground (a campfire, dropped loot) is in that cave
  if (e.cave && e.model) e.model.traverse(o => o.layers.set(CAVE_LAYER));
  ents.push(e);
  return e;
}
function removeEnt(e) {
  if (e.model) scene.remove(e.model);
  if (e.bar) e.bar.remove();
  if (e.mark) e.mark.remove();
  const i = ents.indexOf(e);
  if (i >= 0) ents.splice(i, 1);
}
const spot = (x, z) => nearestFree(x, z) || { x, z };
const face = (e, x, z) => { if (e.model) e.model.rotation.y = Math.atan2(x - e.x, z - e.z); };

/* A repeatable "random" number from 0 to 1, so the world is the same each visit. */
function seeded(n) { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); }

function dropLoot(id, n, x, z) {
  const p = spot(x + (rand() - 0.5) * 1.6, z + (rand() - 0.5) * 1.6);
  addEnt({ type: 'loot', item: id, n, name: ITEMS[id].name + (n > 1 ? ` (${n})` : ''), x: p.x, z: p.z,
           r: 0.6, h: 0.5, reach: 2.2, model: M.makeLoot(), ttl: 150, examine: ITEMS[id].examine });
}

/* --------------------------------------------------------- populate */
const NANA = { x: 565.9 + WEST, z: 429.8 + NORTH };     // in the kitchen
const DELL = { x: 512 + WEST, z: 404 + NORTH };
const DIG = { x: 290 + WEST, z: 256 + NORTH };       // the dig site. An invented spot for the game, not a place anything was really found.
const NPCS = [
  { id: 'granddad', name: 'Granddad', x: 569.5 + WEST, z: 424.5 + NORTH, look: { shirt: 0x6e8fb3, pants: 0x4a4a52, hat: 0xd8cfae, brim: true },
    chat: "Fine day. The fish are biting and the pecans are falling.", examine: 'He built most of this place himself.' },
  { id: 'adam', name: 'Adam', x: 477 + WEST, z: 417 + NORTH, look: { shirt: 0xb5533c, pants: 0x3f5f92, hat: 0x6b4a2e, hatStyle: 'cap' },
    chat: "Need tools? I keep spares, and I'll buy fish, logs, hides, about anything.", examine: 'The ranch hand. He keeps the whole place running.' },
  { id: 'mark', name: 'Mark', x: 614 * PX + WEST, z: 321 * PX + NORTH, look: { shirt: 0x4f7a4a, pants: 0x8a7a5a, hat: 0x2f4f7a },
    chat: "Shh. You'll spook the bass.", examine: 'The pond is named after him.' },
  { id: 'ranger', name: 'Ranger Hale', x: 432 * PX + WEST, z: 60 * PX + NORTH, look: { shirt: 0x7a8a5a, pants: 0x4f5a3a, hat: 0x5a4a32, brim: true },
    chat: "National forest starts just past that ridge. Mind the bobcats. And watch where the bats come from at dusk: there are caves in these hills.", examine: 'A forest ranger from the Ouachita.' },
  { id: 'nana', name: 'Nana', x: NANA.x, z: NANA.z, look: { shirt: 0xc8708c, pants: 0x5a6a8a, hair: 0xe6e4de, hairStyle: 'short', hatStyle: 'none', glasses: true, height: 0.93 },
    chat: "Have you eaten? There's pie. Mind you wipe your feet before you come in.", examine: "Granddad's wife. Nothing happens on this ranch that she doesn't know about." },
  { id: 'dell', name: 'Dell', x: DELL.x, z: DELL.z, look: { shirt: 0x8a7a5a, pants: 0x3f4f6a, hat: 0xc8b88a, hatStyle: 'cowboy', hair: 0xa8a8a4, beard: true },
    chat: "I worked this place thirty years before Adam ever saw it. Wind's from the west today. Deer will be bedded on the east slopes.", examine: 'The ranch hand before Adam. He can read a track like a newspaper.' },
  { id: 'wren', name: 'Dr. Wren', x: DIG.x + 5, z: DIG.z + 3, look: { shirt: 0xd8cfae, pants: 0x6a6048, hat: 0xb8a878, hatStyle: 'cowboy', glasses: true, hair: 0x4a3424, hairStyle: 'ponytail' },
    chat: "People have camped on this bend of the river for thousands of years. Every flake of stone here was dropped by somebody's hand.", examine: 'An archaeologist. Granddad lets her dig here in the summers.' },
];
const DOGS = [['Yellow dog', 0xd9b36a, 348, 256], ['Black dog', 0x2a2a2e, 296, 248], ['Brown dog', 0x7a5236, 153, 118],
              ['Spotted dog', 0xd8d2c4, 640, 316], ['Old hound', 0xa06a3c, 436, 150]];
const ROCKS = [[388, 302, 'stone'], [396, 298, 'stone'], [352, 306, 'stone'], [124, 140, 'stone'],
               [925, -150, 'iron_ore', 'metres'], [985, -95, 'iron_ore', 'metres'], [940, -70, 'iron_ore', 'metres'], [990, -160, 'iron_ore', 'metres']];   // up on the overlook
const SPAWNS = [ // kind, centre x, z, radius, how many
  ['cottontail', 330, 240, 45, 4], ['cottontail', 440, 210, 50, 3], ['cottontail', 620, 300, 35, 2],
  ['armadillo', 300, 225, 40, 3], ['armadillo', 420, 200, 50, 2],
  ['turkey', 255, 200, 50, 3], ['turkey', 500, 250, 50, 3],
  ['deer', 230, 230, 60, 3], ['deer', 520, 120, 50, 3], ['deer', 560, 300, 50, 2],
  ['copperhead', 135, 150, 30, 2], ['copperhead', 395, 95, 40, 2], ['copperhead', 330, 330, 22, 1],
  ['cottonmouth', 120, 118, 22, 2], ['cottonmouth', 470, 64, 22, 2], ['cottonmouth', 405, 348, 22, 1],
  ['raccoon', 185, 110, 60, 6], ['raccoon', 275, 140, 40, 2],
  ['rattlesnake', 630, 100, 30, 2], ['rattlesnake', 682, 92, 24, 2],
  ['coyote', 560, 170, 60, 3], ['coyote', 690, 150, 50, 2],
  ['bobcat', 700, 200, 50, 2], ['bobcat', 600, 60, 35, 1], ['bobcat', 730, 330, 40, 2],
  ['bear', 930, -205, 6, 1, 'metres'],                           // Old Blackjack, in the woods behind the overlook
  ['otter', 112, 124, 12, 2], ['otter', 372, 334, 12, 2],
  // the land east and south, inside and around the big loop of the river
  ['deer', 1100, 1050, 120, 4, 'metres'], ['deer', 760, 1450, 90, 3, 'metres'], ['turkey', 560, 1050, 90, 3, 'metres'],
  ['cottontail', 1050, 950, 80, 4, 'metres'], ['armadillo', 500, 900, 80, 3, 'metres'], ['raccoon', 900, 1250, 70, 3, 'metres'],
  ['copperhead', 700, 1200, 60, 2, 'metres'], ['cottonmouth', 1430, 1480, 30, 2, 'metres'], ['otter', 1440, 1520, 15, 2, 'metres'],
  ['coyote', 300, 1300, 120, 3, 'metres'], ['coyote', 1450, 250, 90, 2, 'metres'], ['bobcat', 250, 1500, 90, 2, 'metres'],
  ['eagle', 1300, 1000, 1, 1, 'metres'],
  // the woods north and west, round the next bend of the river
  ['deer', 150, -480, 110, 4, 'metres'], ['turkey', 330, -330, 80, 3, 'metres'], ['deer', -220, 250, 100, 3, 'metres'],
  ['coyote', 620, -560, 110, 3, 'metres'], ['bobcat', -150, -550, 90, 2, 'metres'], ['raccoon', 60, -250, 70, 3, 'metres'],
  ['copperhead', 250, -520, 50, 2, 'metres'], ['otter', 190, -560, 15, 2, 'metres'], ['armadillo', -60, 420, 80, 3, 'metres'],
  ['goat', 538.7, 362.5, 4, 3, 'metres'], ['kid', 537.5, 362, 3.5, 2, 'metres'],     // the goat pen by the old barn
  ['eagle', 470, 40, 1, 1], ['eagle', 250, 330, 1, 1], ['eagle', 625, 330, 1, 1],
];
// turn the pixel positions above into metres (entries marked 'metres' already are)
for (const d of DOGS) { d[2] = d[2] * PX + WEST; d[3] = d[3] * PX + NORTH; }
for (const r of ROCKS) { if (r[3] !== 'metres') { r[0] *= PX; r[1] *= PX; } r[0] += WEST; r[1] += NORTH; }
for (const s of SPAWNS) { if (s[5] !== 'metres') { s[1] *= PX; s[2] *= PX; s[3] *= PX; } s[1] += WEST; s[2] += NORTH; }
const MOB_SIZE = { cottontail: [0.5, 0.5], armadillo: [0.6, 0.6], turkey: [0.6, 1.2], copperhead: [0.7, 0.4], cottonmouth: [0.7, 0.4],
                   rattlesnake: [0.7, 0.4], deer: [0.9, 1.7], raccoon: [0.6, 0.6], coyote: [0.8, 1.1], bobcat: [0.8, 1.0],
                   bear: [1.4, 1.8], otter: [0.7, 0.5], eagle: [2.2, 1.0], goat: [0.7, 1.0], kid: [0.5, 0.7] };

const ORES = { stone: [1, 18], iron_ore: [10, 45], quartz: [20, 95] };      // Mining level needed, experience each
let indoors = -1;                          // which building the player is inside (-1 = outdoors)

function populate() {
  setupInteriors(scene, { addEnt, rest, tackle: tackleBox });  // rooms, doors and furniture (changes where you can walk)
  blockTile(589 + WEST, 424 + NORTH);             // the smoker is solid
  computeReach(START.x, START.z);          // work out where it is possible to walk

  // people
  for (const n of NPCS) {
    const p = spot(n.x, n.z);
    addEnt({ type: 'npc', ...n, x: p.x, z: p.z, r: 0.6, h: 2.0, reach: 3.0, model: M.makePerson(n.look), mark: UI.label('quest') });
  }
  // dogs: lost ones wait where they are, found ones are back in the yard
  DOGS.forEach(([name, coat, x, z], i) => {
    const home = spot(556 + WEST + i * 2.2, 414 + NORTH);
    const p = state.dogs[i] ? home : spot(x, z);
    addEnt({ type: 'dog', idx: i, name, x: p.x, z: p.z, home, r: 0.6, h: 0.9, reach: 2.6, model: M.makeDog(coat), examine: 'A good dog.' });
  });
  // the smoker by the house and the fire ring in the orchard, for cooking
  addEnt({ type: 'cook', name: 'Smoker', x: 589 + WEST, z: 424 + NORTH, r: 1.0, h: 1.6, reach: 3.2, model: M.makeSmoker(), examine: "Granddad's barrel smoker. Always warm." });
  for (const p of world.props) {
    if (p.type === 'firering') {
      addEnt({ type: 'cook', name: 'Fire ring', x: p.x, z: p.z, r: 1.3, h: 1.0, reach: 3.4, model: M.makeFire(), examine: 'A campfire in a ring of river stones.' });
    } else if (p.type === 'court') {
      // the hoop stands on the west side of the concrete slab by Adam's place
      addEnt({ type: 'thing', prop: 'hoop', name: 'Basketball hoop', x: p.x - 2.05 * Math.cos(p.yaw), z: p.z + 2.05 * Math.sin(p.yaw),
               r: 1.3, h: 3.6, reach: 6, examine: "Adam's hoop. The net is long gone." });
    } else if (p.caption && p.type !== 'canoe') {               // (the canoe is made separately: you can paddle it)
      addEnt({ type: 'thing', prop: p.type, name: { bell: 'Dinner bell', birdhouse: 'Martin house', sign: 'Sign', canoe: 'Red canoe',
               carwreck: 'Old car', gate: 'Red gate', swing: 'Swing set' }[p.type] || p.type,
               x: p.x, z: p.z, r: 1.2, h: 1.8, reach: 4.0, examine: p.caption });
    }
  }

  // Fishing spots, found all along the rivers and round every pond. What kind
  // of water each one is comes from the place itself:
  //   deep hole      = deep water well out from the bank (you cast further)
  //   shady bank     = by the bank with a tree overhanging
  //   weedy shallows = by the bank in the open
  const treeGrid = new Map();
  for (const t of world.treeList) {
    const key = Math.floor(t.x / 8) + ':' + Math.floor(t.z / 8);
    if (!treeGrid.has(key)) treeGrid.set(key, []);
    treeGrid.get(key).push(t);
  }
  const shaded = (x, z) => {
    const gx = Math.floor(x / 8), gz = Math.floor(z / 8);
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++)
      for (const t of treeGrid.get((gx + a) + ':' + (gz + b)) || []) if (t.height > 7 && Math.hypot(t.x - x, t.z - z) < 7.5) return true;
    return false;
  };
  const standNear = (x, z, r) => {                           // is there ground you can walk to within r metres?
    const tx = Math.floor(x / TILE), tz = Math.floor(z / TILE), n = Math.ceil(r / TILE);
    for (let dz = -n; dz <= n; dz++) for (let dx = -n; dx <= n; dx++)
      if (dx * dx + dz * dz <= (r / TILE) ** 2 && nav.reach[(tz + dz) * nav.w + tx + dx]) return true;
    return false;
  };
  const found = [];
  for (let gz = 12; gz < world.sizeZ - 12; gz += 5) {
    for (let gx = 12; gx < world.sizeX - 12; gx += 5) {
      const x = gx + (seeded(gx * 7.1 + gz) - 0.5) * 4, z = gz + (seeded(gx + gz * 3.3) - 0.5) * 4;
      const depth = waterLevel(x, z) - ground(x, z);
      if (depth < 0.3 || onDam(x, z, 3) || onBridge(x, z, 3)) continue;
      let kind = null;
      if (depth >= 0.8 && !standNear(x, z, 13)) kind = 'channel';
      else if (depth >= 0.8 && !standNear(x, z, 5) && standNear(x, z, WATERS.deep.cast - 1.2)) kind = 'deep';
      else if (standNear(x, z, WATERS.shade.cast - 1.2)) kind = shaded(x, z) ? 'shade' : 'shallows';
      if (kind && inSlough(x, z)) kind = 'slough';             // the still backwater has its own fish
      if (kind) found.push({ x, z, kind, order: seeded(gx * 1.37 + gz * 9.1) });
    }
  }
  found.sort((a, b) => a.order - b.order);
  const kept = [];
  for (const f of found) {
    if (kept.some(k => Math.hypot(k.x - f.x, k.z - f.z) < (k.kind === f.kind ? 46 : 20))) continue;
    kept.push(f);
    const W = WATERS[f.kind], pond = zoneAt(f.x, f.z) >= 10 + world.firstPond;
    addEnt({ type: 'fish', kind: f.kind, pond, name: W.name, x: f.x, z: f.z, onWater: true, r: 1.6, h: 0.4, reach: W.cast,
             tag: Math.hypot(f.x - PLACES[3][1], f.z - PLACES[3][2]) < 70 ? 'mark' : '',
             model: M.makeFishingSpot(), examine: W.examine });
  }

  // the worm bed behind the old barn: free bait for anyone who will dig
  const barn = world.props.find(p => p.type === 'barn');
  if (barn) {
    const bed = new THREE.Group();
    bed.add(M.box(2.4, 0.3, 1.4, 0x6a4a2c, 0, 0.15, 0), M.box(2.2, 0.08, 1.2, 0x2e2118, 0, 0.3, 0), M.box(0.5, 0.06, 0.3, 0x3a2a1e, 0.4, 0.36, 0.1));
    const e = { type: 'thing', name: 'Worm bed', x: barn.x - 9, z: barn.z - 15, r: 1.5, h: 0.8, reach: 2.8, model: bed, emptyUntil: 0,
                examine: 'A box of black dirt and kitchen scraps, crawling with red worms.' };
    e.use = { label: 'Dig for worms in the', fn: () => {
      if (time < e.emptyUntil) return UI.log('You have just turned it all over. Give the worms a minute.');
      const n = 4 + Math.floor(rand() * 4);
      give('worms', n); e.emptyUntil = time + 45;
      if (!state.tackle) state.tackle = 'worms';
      UI.log(`You turn over the dirt and pick out ${n} worms.`, 'good'); refresh();
    } };
    const p = spot(e.x, e.z); e.x = p.x; e.z = p.z;
    addEnt(e);
  }

  // fireflies: they only come out after dark, over the open ground round the house
  for (let i = 0, made = 0; i < 1600 && made < 90; i++) {
    const far = i > 1000;                                                       // most round the yard, some out over the pasture
    const x = START.x + (seeded(i * 3.1) - 0.5) * (far ? 520 : 150), z = START.z + (seeded(i * 7.7 + 2) - 0.5) * (far ? 520 : 150);
    if (zoneAt(x, z) !== 0 || !tileFree(x, z) || !nav.reach[Math.floor(z / TILE) * nav.w + Math.floor(x / TILE)]) continue;
    made++;
    addEnt({ type: 'firefly', name: 'Firefly', x, z, hx: x, hz: z, r: 0.9, h: 2.2, reach: 1.9, phase: seeded(i) * 60, backAt: 0, dead: true,
             model: M.makeFirefly(), examine: 'A lightning bug, blinking slow and green.' });
  }

  // the dig: Dr. Wren's camp and six roped squares, and a few cut banks along the river where things wash out
  const camp = M.makeDigCamp();
  camp.rotation.y = 0.4;
  addEnt({ type: 'thing', name: 'Dig camp', x: DIG.x + 10, z: DIG.z + 5, r: 2.6, h: 2.2, reach: 4.5, model: camp,
           examine: 'A canvas tent, a sifting screen and a table of labelled paper bags. Every find is written down with exactly where it lay.' });
  for (let i = 0; i < 6; i++) {
    const p = spot(DIG.x - 5 + (i % 3) * 3.2, DIG.z - 2 + Math.floor(i / 3) * 3.2);
    addEnt({ type: 'dig', name: 'Dig square', x: p.x, z: p.z, r: 1.3, h: 0.6, reach: 2.4, rich: 1, emptyUntil: 0, model: M.makeDigSquare(),
             examine: 'A square metre of ground, scraped down a finger-width at a time.' });
  }
  const banks = [];
  for (let i = 0; i < 6000 && banks.length < 12; i++) {
    const x = 20 + seeded(i * 1.7 + 5) * (world.sizeX - 40), z = 20 + seeded(i * 2.9 + 11) * (world.sizeZ - 40);
    if (!tileFree(x, z) || !nav.reach[Math.floor(z / TILE) * nav.w + Math.floor(x / TILE)]) continue;
    const wet = [[5, 0], [-5, 0], [0, 5], [0, -5]].some(([a, b]) => { const zn = zoneAt(x + a, z + b); return zn >= 10 && zn < 10 + world.firstPond; });
    if (!wet || banks.some(b => Math.hypot(b.x - x, b.z - z) < 170) || Math.hypot(x - DIG.x, z - DIG.z) < 120) continue;
    banks.push({ x, z });
    addEnt({ type: 'dig', name: 'Cut bank', x, z, r: 1.3, h: 0.6, reach: 2.4, rich: 0.55, emptyUntil: 0, model: M.makeDigSquare(false),
             examine: 'The river has cut into the bank here and the dirt is crumbling out. Old things wash out of banks like this.' });
  }

  // the cabin site at the Prettiest Place: the flattest reachable ground near the middle of it
  {
    const [, px0, pz0] = PLACES[6];
    let best = null, bestRough = 1e9;
    for (let dz = -36; dz <= 36; dz += 4) for (let dx = -36; dx <= 36; dx += 4) {
      const x = px0 + dx, z = pz0 + dz;
      if (!nav.reach[Math.floor(z / TILE) * nav.w + Math.floor(x / TILE)]) continue;
      let lo = 1e9, hi = -1e9;
      for (const [a, b] of [[0, 0], [4, 0], [-4, 0], [0, 4], [0, -4], [4, 4], [-4, -4]]) { const h = ground(x + a, z + b); lo = Math.min(lo, h); hi = Math.max(hi, h); }
      const rough = hi - lo + Math.hypot(dx, dz) * 0.01;
      if (rough < bestRough) { bestRough = rough; best = { x, z }; }
    }
    if (best) makeCabin(best.x, best.z);
  }
  // sagging stretches of fence to mend: practice for anybody learning to build
  for (let i = 0, made = 0; i * 4 < world.fences.length && made < 16; i += 23) {
    const F = world.fences, k = i * 4, mx = (F[k] + F[k + 2]) / 2, mz = (F[k + 1] + F[k + 3]) / 2;
    const p = nearestFree(mx, mz, 4);
    if (!p || ents.some(e => e.sag && Math.hypot(e.x - mx, e.z - mz) < 90)) continue;
    made++;
    const e = { type: 'thing', sag: true, name: 'Sagging fence', x: p.x, z: p.z, r: 1.2, h: 1.4, reach: 2.6, model: M.makeSaggingPost(), backAt: 0,
                examine: 'A post has rotted off at the ground and the wire hangs slack. A fresh post would fix it.' };
    e.model.rotation.y = -Math.atan2(F[k + 3] - F[k + 1], F[k + 2] - F[k]);
    e.use = { label: 'Mend', fn: () => mendFence(e) };
    addEnt(e);
  }

  // Wild plants to forage, each put where it would really grow.
  {
    const W = world.sizeX, H = world.sizeZ;
    const reach = (x, z) => tileFree(x, z) && nav.reach[Math.floor(z / TILE) * nav.w + Math.floor(x / TILE)];
    const ring = (x, z, r, test) => { for (let a = 0; a < 8; a++) if (test(x + Math.cos(a * 0.785) * r, z + Math.sin(a * 0.785) * r)) return true; return false; };
    const river = (x, z) => { const zn = zoneAt(x, z); return zn >= 10 && zn < 10 + world.firstPond; };
    const nearRiver = (x, z, r) => ring(x, z, r, river) || ring(x, z, r * 0.5, river);
    const woods = (x, z) => zoneAt(x, z) === 1;
    const bigTree = (x, z, kind, tall, r) => {
      const gx = Math.floor(x / 8), gz = Math.floor(z / 8);
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++)
        for (const t of treeGrid.get((gx + a) + ':' + (gz + b)) || []) if (t.kind === kind && t.height > tall && Math.hypot(t.x - x, t.z - z) < r) return true;
      return false;
    };
    const steep = (x, z) => { let lo = 1e9, hi = -1e9; for (const [a, b] of [[0, 0], [4, 0], [-4, 0], [0, 4], [0, -4]]) { const h = ground(x + a, z + b); lo = Math.min(lo, h); hi = Math.max(hi, h); } return hi - lo; };
    const plant = (key, x, z) => {
      const P = PLANTS[key], tree = key === 'persimmon' || key === 'pawpaw' || key === 'muscadine' || key === 'plum';
      const e = { type: 'thing', plant: key, name: P.name, x, z, r: tree ? 1.2 : 0.8, h: tree ? 2.6 : 0.7, reach: tree ? 2.6 : 1.8, model: M.makePlant(key), emptyUntil: 0, examine: P.examine };
      e.model.rotation.y = seeded(x * 3.3 + z) * 6.28;
      e.use = { label: P.verb, fn: () => gather(e) };
      addEnt(e);
    };
    const grow = (key, want, gap, ok, salt) => {
      for (let i = 0, made = 0; i < 9000 && made < want; i++) {
        const x = 20 + seeded(i * 1.93 + salt) * (W - 40), z = 20 + seeded(i * 2.71 + salt * 3.1) * (H - 40);
        if (zoneAt(x, z) >= 10 || !reach(x, z) || !ok(x, z)) continue;
        if (ents.some(e => e.plant && Math.hypot(e.x - x, e.z - z) < (e.plant === key ? gap : 4))) continue;
        plant(key, x, z); made++;
      }
    };
    const home = (x, z) => Math.hypot(x - START.x, z - START.z);
    // wild onions: along the way up to the Prettiest Place, and in damp woods by the river
    const [, px, pz] = PLACES[6];
    for (const g of gates) gateTiles(g, false);
    const way = findPath(START.x, START.z, cabin ? cabin.x + 3 : px, cabin ? cabin.z + 3 : pz, 0);
    for (const g of gates) gateTiles(g, !g.open);
    if (way) for (let k = 0, made = 0; k < 400 && made < 14; k++) {
      const at = way[Math.floor(way.length * (0.5 + 0.48 * seeded(k * 5.3)))];
      const x = at.x + (seeded(k * 1.7) - 0.5) * 9, z = at.z + (seeded(k * 2.9 + 4) - 0.5) * 9;
      if (zoneAt(x, z) >= 10 || !reach(x, z) || ents.some(e => e.plant && Math.hypot(e.x - x, e.z - z) < 12)) continue;
      plant('onion', x, z); made++;
    }
    grow('onion', 8, 60, (x, z) => woods(x, z) && nearRiver(x, z, 30), 11);
    // persimmons: old-field trees, at the edge where pasture meets woods
    grow('persimmon', 14, 90, (x, z) => zoneAt(x, z) === 0 && home(x, z) > 110 && ring(x, z, 10, woods) && !ring(x, z, 4, woods), 23);
    // wild plums: thickets along the fence rows
    for (let i = 7, made = 0; i * 4 < world.fences.length && made < 10; i += 31) {
      const F = world.fences, k = i * 4, p = nearestFree((F[k] + F[k + 2]) / 2 + 2, (F[k + 1] + F[k + 3]) / 2 + 2, 5);
      if (!p || zoneAt(p.x, p.z) >= 10 || home(p.x, p.z) < 90 || ents.some(e => (e.plant || e.sag) && Math.hypot(e.x - p.x, e.z - p.z) < 60)) continue;
      plant('plum', p.x, p.z); made++;
    }
    // hickory nuts: under the big hardwoods, away from the river
    grow('hickory', 26, 55, (x, z) => woods(x, z) && bigTree(x, z, 1, 14, 6) && !nearRiver(x, z, 50), 37);
    // black walnuts: rich bottom land near the river
    grow('walnut', 12, 80, (x, z) => bigTree(x, z, 1, 16, 7) && nearRiver(x, z, 45) && !nearRiver(x, z, 10), 41);
    // muscadines: climbing at the edge of the woods by the water
    grow('muscadine', 12, 90, (x, z) => woods(x, z) && nearRiver(x, z, 30) && bigTree(x, z, 1, 10, 6), 53);
    // huckleberries: thin, rocky soil on the steep pine ridges
    grow('huckleberry', 18, 60, (x, z) => zoneAt(x, z) > 0 && ground(x, z) > 14 && (steep(x, z) > 1.6 || bigTree(x, z, 0, 8, 7)), 61);
    // pawpaws: deep shade right by the river and the slough
    grow('pawpaw', 9, 110, (x, z) => woods(x, z) && nearRiver(x, z, 18), 71);
    // chanterelles: under oaks on the hills;  morels: river bottoms, and few of them
    grow('chanterelle', 12, 110, (x, z) => woods(x, z) && bigTree(x, z, 1, 12, 5) && !nearRiver(x, z, 70) && ground(x, z) > 8, 83);
    grow('morel', 6, 200, (x, z) => woods(x, z) && nearRiver(x, z, 28) && !nearRiver(x, z, 8), 97);
  }

  // rocks to mine
  ROCKS.forEach(([x, z, ore]) => {
    const p = spot(x, z);
    addEnt({ type: 'rock', ore, name: ore === 'stone' ? 'River rock' : 'Iron rock', x: p.x, z: p.z, r: 1.0, h: 1.0, reach: 2.8,
             model: M.makeRock(ore === 'stone' ? 0x8e8a82 : 0x8a5a44), emptyUntil: 0,
             examine: ore === 'stone' ? 'Smooth grey river stone.' : 'Reddish rock, heavy with iron.' });
  });
  // creatures
  let n = 0;
  for (const [kind, cx, cz, radius, count] of SPAWNS) {
    for (let i = 0; i < count; i++) {
      n++;
      const a = seeded(n) * Math.PI * 2, r = Math.sqrt(seeded(n + 50)) * radius;
      const p = spot(cx + Math.cos(a) * r, cz + Math.sin(a) * r);
      const def = MOBS[kind];
      addEnt({ type: 'mob', kind, def, name: def.name, x: p.x, z: p.z, sx: p.x, sz: p.z, hp: def.hp || 1, phase: seeded(n + 9) * 6.28, r: MOB_SIZE[kind][0], h: MOB_SIZE[kind][1],
               reach: kind === 'bear' ? 2.8 : 2.2, model: M.makeMob(kind), target: null, attackT: 1, wanderT: rand() * 5,
               goal: null, dead: false, respawnT: 0, moving: false, examine: def.examine });
    }
  }
  makeCaves();
}

/* ---------------------------------------------------------------- caves and bats
 * There are caves in these hills (the bats that come out at night have to live
 * somewhere), but nobody has mapped them, so both where the mouths are and what
 * is inside are made up. The game looks for a steep face with level footing
 * below it: two you can walk to, and one round the far bend of the river that
 * you need the canoe for. Inside is a separate little world: see caves.js. */
const CAVES = [
  { name: 'Bat Cave', kind: 'bats', seed: 11, roost: 110, iron: 3, quartz: 1, tale: 'The air is full of small rustlings.' },
  { name: 'Crystal Cave', kind: 'crystal', seed: 23, roost: 30, iron: 2, quartz: 5, tale: 'Something back in the dark glitters.' },
  { name: 'The River Cave', kind: 'river', seed: 37, roost: 45, iron: 2, quartz: 3, digs: 2, tale: 'Water is dripping, a long way in.' },
];
let bats = null, batsNoted = false;

function findCaveMouths() {
  const isRiver = (x, z) => { const zn = zoneAt(x, z); return zn >= 10 && zn < 10 + world.firstPond; };
  const onFoot = (x, z) => nav.reach[Math.floor(z / TILE) * nav.w + Math.floor(x / TILE)] === 1;
  const found = [];
  for (let z = 60; z < world.sizeZ - 60; z += 6) {
    for (let x = 60; x < world.sizeX - 60; x += 6) {
      if (!tileFree(x, z) || zoneAt(x, z) >= 10) continue;
      const h = ground(x, z), gx = ground(x + 4, z) - ground(x - 4, z), gz = ground(x, z + 4) - ground(x, z - 4), g = Math.hypot(gx, gz);
      if (g < 2) continue;
      const ux = gx / g, uz = gz / g;                                      // the way uphill
      const rise = ground(x + ux * 12, z + uz * 12) - h, drop = h - ground(x - ux * 6, z - uz * 6);
      if (rise < 6 || drop > 2.6 || !tileFree(x - ux * 4, z - uz * 4)) continue;      // a steep face above, somewhere to stand below
      found.push({ x, z, ux, uz, h, score: rise - drop + Math.min(h, 40) * 0.12, foot: onFoot(x, z), fromHome: Math.hypot(x - START.x, z - START.z) });
    }
  }
  found.sort((a, b) => b.score - a.score);
  // can you get to it from the river bank? (for the one you reach by canoe)
  const fromRiver = (c) => {
    const w = nav.w, seen = new Set([Math.floor(c.z) * w + Math.floor(c.x)]), stack = [...seen];
    while (stack.length && seen.size < 40000) {
      const i = stack.pop(), tx = i % w, tz = (i - tx) / w;
      if (isRiver(tx + 3.5, tz + 0.5) || isRiver(tx - 2.5, tz + 0.5) || isRiver(tx + 0.5, tz + 3.5) || isRiver(tx + 0.5, tz - 2.5)) return true;
      for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const n = (tz + b) * w + tx + a;
        if (!nav.blocked[n] && !seen.has(n)) { seen.add(n); stack.push(n); }
      }
    }
    return false;
  };
  const apart = (c, list, d) => list.every(o => Math.hypot(o.x - c.x, o.z - c.z) > d);
  const hills = found.filter(c => c.h > 12);                               // up on a hill, not a cut bank of the river
  const a = hills.find(c => c.foot && c.fromHome > 260 && c.fromHome < 800);
  const b = a && hills.find(c => c.foot && c.fromHome > 350 && apart(c, [a], 600));
  const beyond = found.filter(c => c.h > 5 && c.x < 950 && c.z < NORTH - 350 && apart(c, [a, b].filter(Boolean), 400));   // out round the far bend, past the old edge of the map
  const c = beyond.slice(0, 80).find(q => q.foot || fromRiver(q));
  return [a, b, c];
}

function makeCaves() {
  const mouths = findCaveMouths();
  CAVES.forEach((C, i) => {
    const m = mouths[i];
    if (!m) return;
    const x0 = clamp(Math.round(m.x + m.ux * 34 - CAVE_SIZE / 2), 10, world.sizeX - CAVE_SIZE - 10), z0 = clamp(Math.round(m.z + m.uz * 34 - CAVE_SIZE / 2), 10, world.sizeZ - CAVE_SIZE - 10);
    Object.assign(C, buildCave(C.seed, x0, z0, -40, C.kind), { mouth: { x: m.x, z: m.z }, out: nearestFree(m.x - m.ux * 3.5, m.z - m.uz * 3.5) || { x: m.x, z: m.z } });
    scene.add(C.group);
    PLACES.push([C.name, m.x, m.z, 16]);
    for (const t of world.treeList) if (Math.hypot(t.x - m.x, t.z - m.z) < 6) { t.cleared = true; t.respawn = Infinity; t.alive = false; }   // nothing grows in the mouth itself
    // the way in, on the hillside, set a little into the slope and facing downhill
    const mouth = makeCaveMouth();
    mouth.rotation.y = Math.atan2(-m.ux, -m.uz);
    addEnt({ type: 'thing', name: C.name, x: m.x + m.ux * 1.2, z: m.z + m.uz * 1.2, fixY: ground(m.x, m.z) - 0.2, r: 2.6, h: 3.2, reach: 4.2, model: mouth,
             use: { label: 'Go into', fn: () => enterCave(C) }, examine: 'A hole in the hillside, breathing cool air. It goes back a long way.' });
    // and what is inside
    const inside = (e) => addEnt({ ...e, cave: C, fixY: C.y });
    inside({ type: 'thing', name: 'the daylight', x: C.entry.x, z: C.entry.z, r: 1.6, h: 2.4, reach: 2.6, model: makeWayOut(),
             use: { label: 'Climb out to', fn: () => leaveCave() }, examine: 'Daylight, coming down a slope of fallen rock. The way out.' });
    const places = C.spots.flat().sort((p, q) => q.far - p.far);                  // the best things are furthest in
    const take = () => places.shift();
    const roostAt = places.find(p => p.room === (C.rooms.length > 2 ? C.spots.find(r => r.length)[0].room : p.room)) || places[0];
    if (roostAt) {
      places.splice(places.indexOf(roostAt), 1);
      const model = makeRoost(C.roost);
      model.rotation.y = roostAt.wall + Math.PI;
      C.roostEnt = inside({ type: 'thing', name: 'bats', x: roostAt.x, z: roostAt.z, r: 1.4, h: 3.8, reach: 3.0, model, examine: '' });
    }
    for (let k = 0; k < C.quartz; k++) { const p = take(); if (p) inside({ type: 'rock', ore: 'quartz', name: 'Quartz seam', x: p.x, z: p.z, r: 1.0, h: 1.2, reach: 2.8, model: makeQuartz(), emptyUntil: 0, examine: 'Clear crystals growing out of the rock, each one six-sided and sharp.' }); }
    for (let k = 0; k < C.iron; k++) { const p = places.pop(); if (p) inside({ type: 'rock', ore: 'iron_ore', name: 'Iron rock', x: p.x, z: p.z, r: 1.0, h: 1.0, reach: 2.8, model: M.makeRock(0x8a5a44), emptyUntil: 0, examine: 'Reddish rock, heavy with iron.' }); }
    for (let k = 0; k < (C.digs || 0); k++) { const p = take(); if (p) inside({ type: 'dig', name: 'Dry cave floor', x: p.x, z: p.z, r: 1.3, h: 0.6, reach: 2.4, rich: 1, emptyUntil: 0, model: M.makeDigSquare(), examine: 'Dust as fine as flour, with a dark band of very old ash showing in it. People sheltered here once.' }); }
  });
  bats = makeBats(scene);
  for (const o of [skyLight, sun, marker]) o.traverse(q => q.layers.enable(CAVE_LAYER));        // these show above ground and below
}

function enterCave(C) {
  if (driving || afloat || cave) return;
  stopAll();
  cave = C; setUnderground(C);
  const p = nearestFree(C.entry.x, C.entry.z - 2.5) || C.entry;
  player.x = p.x; player.z = p.z; player.y = C.y; player.model.rotation.y = Math.PI;
  camera.layers.set(CAVE_LAYER);
  scene.fog.near = 12; scene.fog.far = 58; litAs = -1; marker.visible = false;
  const first = !count('cave:' + C.name);
  state.counts['cave:' + C.name] = 1;
  UI.banner(C.name, first ? C.tale : 'Cool, dark and quiet.');
  UI.log(`You duck into ${C.name === 'The River Cave' ? 'the River Cave' : C.name}. ${first ? 'Click the daylight behind you when you want to come out.' : ''}`);
}

function leaveCave() {
  if (!cave) return;
  const C = cave;
  stopAll();
  cave = null; setUnderground(null);
  player.x = C.out.x; player.z = C.out.z; player.y = standY(player.x, player.z);
  camera.layers.set(0);
  scene.fog.near = 150; scene.fog.far = 620; litAs = -1; marker.visible = false;
  for (const e of ents) if ((e.type === 'mob' || e.type === 'dog') && !e.cave) { e.y = standY(e.x, e.z); if (e.model) e.model.position.y = e.y; }   // anything that moved overhead meanwhile
  UI.log(isNight() ? 'You climb out into the night.' : 'You climb out, blinking, into the daylight.');
}

function updateCaves(night) {
  if (!bats) return;
  if (cave && !player.model.userData.caveLayer) { player.model.traverse(o => o.layers.enable(CAVE_LAYER)); player.model.userData.caveLayer = true; }
  for (const C of CAVES) if (C.roostEnt) {                              // by day the bats are asleep in the cave; at night they are out
    C.roostEnt.model.userData.bats.visible = !night;
    C.roostEnt.name = night ? 'empty roost' : 'bats';
    C.roostEnt.examine = night ? 'The ledge is bare and the floor under it is not. They are all out hunting.'
      : C.kind === 'bats' ? 'Hundreds of them, hanging packed together, fast asleep. One opens an eye at you and shuts it again.' : 'A cluster of bats asleep under a ledge, wrapped in their wings.';
  }
  if (cave) { scene.fog.near = cam.dist + 6; scene.fog.far = cam.dist + 52; return; }      // you can see about as far as a lantern throws
  const dark = clamp((0.55 - daylight()) / 0.4, 0, 1);
  let near = null;
  for (const C of CAVES) if (C.mouth && Math.hypot(C.mouth.x - player.x, C.mouth.z - player.z) < 260 && (!near || dist(C.mouth, player) < dist(near, player))) near = C.mouth;
  bats.update(time, creating ? 0 : dark, player.x, player.z, near, ground);
  if (dark > 0.6 && !batsNoted && indoors < 0) { batsNoted = true; UI.log('Bats are out, flickering over the treetops after the evening bugs.'); }
  if (dark === 0) batsNoted = false;
}

/* ---------------------------------------------------------------- the truck
 * The white pickup by the carport can be driven. Click it and choose Drive;
 * then click anywhere (or on the map) to drive there. You get out by pressing
 * E or the Get out button, and automatically when you go to do something on
 * foot. The truck stays wherever you leave it. */
let truck = null, driving = false;
function makeTruck() {
  const i = world.props.findIndex(p => p.type === 'truck_white');
  if (i < 0) return;
  const p = world.props[i], mesh = world.propMesh[i];
  if (mesh.walls) mesh.walls.visible = false;                 // the parked one becomes the one you drive
  if (mesh.roof) mesh.roof.visible = false;
  for (let dx = -3; dx <= 3; dx++) for (let dz = -3; dz <= 3; dz++) openTile(p.x + dx, p.z + dz);
  const at = state.truck || { x: p.x, z: p.z, turn: p.yaw };
  truck = { type: 'thing', name: 'White truck', x: at.x, z: at.z, r: 2.2, h: 1.9, reach: 4.2, model: M.makeTruck(),
            examine: "Granddad's white pickup. The keys are always in it." };
  setTruckUse();
  truck.model.rotation.y = at.turn;
  addEnt(truck);
}
function setTruckUse() {
  truck.use = state.truckBroken ? { label: 'Fix', fn: () => startActivity('fix', truck) } : { label: 'Drive', fn: () => getIn() };
}
const truckSpeed = () => TRUCK_SPEED + Math.min(8, (level('Driving') - 1) * 0.3);
/* Miles tell on a truck, rough ground most of all. A better driver is easier on it. */
let driveXp = 0;
const underWheels = new THREE.Color();
function wearTruck(metres) {
  if ((driveXp += metres) >= 150) { driveXp -= 150; addXp('Driving', 12); }
  questEvent('drive', { metres });
  groundColour(player.x, player.z, underWheels);
  const road = underWheels.r > underWheels.g * 1.02;                        // red dirt or ruts under the wheels
  state.truckWear += metres * (road ? 0.006 : 0.03) * (1 - Math.min(0.6, level('Driving') * 0.02));
  if (state.truckWear < 100) return;
  state.truckBroken = ['flat', 'hot', 'belt', 'stuck'][Math.floor(rand() * 4)];
  player.path = null;
  setTruckUse();
  UI.log({ flat: 'BANG. The truck sags to one side: a flat tyre.', hot: 'Steam pours out from under the hood. She has boiled over.',
           belt: 'A squeal, a slap, and the engine dies. The fan belt has gone.', stuck: 'The engine coughs twice and quits. Something has shaken loose.' }[state.truckBroken], 'bad');
  UI.log('Get out (E) and click the truck to fix it.' + (toolBonus('wrench') < 0 ? ' It goes quicker with a toolbox; Adam sells them.' : ''));
}
function getIn() {
  if (state.truckBroken) return startActivity('fix', truck);
  if (driving || !truck) return;
  stopAll();
  driving = true;
  player.x = truck.x; player.z = truck.z; player.y = standY(player.x, player.z);
  player.model.visible = false;
  document.getElementById('getout').classList.remove('hidden');
  UI.log('You climb in. Click where you want to go. Press E to get out.');
}
function getOut() {
  if (afloat) { stepOut(); return; }
  if (!driving) return;
  driving = false;
  player.path = null;
  const turn = truck.model.rotation.y;                        // step out of the driver's door
  const side = nearestFree(truck.x + Math.cos(turn) * 2.2, truck.z - Math.sin(turn) * 2.2, 8) || { x: truck.x, z: truck.z };
  player.x = side.x; player.z = side.z; player.y = standY(player.x, player.z);
  player.model.visible = true;
  state.truck = { x: truck.x, z: truck.z, turn };
  document.getElementById('getout').classList.add('hidden');
  saveState();
}
document.getElementById('getout').addEventListener('click', getOut);

/* ---------------------------------------------------------------- the canoe
 * The red canoe waits at the landing. Click it and choose Paddle: you are
 * then on the river, and clicking sends you across the water instead of the
 * land. Fishing spots can be fished straight from the boat, and the channel
 * in mid-river can only be reached this way. Step out (E) at any bank; the
 * canoe stays where you leave it. */
let canoe = null, afloat = false, paddleXp = 0;
const paddleSpeed = () => 5 + Math.min(5, level('Canoeing') * 0.14);
function makeCanoe() {
  const i = world.props.findIndex(p => p.type === 'canoe');
  if (i < 0) return;
  const p = world.props[i], mesh = world.propMesh[i];
  if (mesh.walls) mesh.walls.visible = false;
  if (mesh.roof) mesh.roof.visible = false;
  const at = state.canoe || { x: p.x, z: p.z, turn: p.yaw };
  canoe = { type: 'thing', name: 'Red canoe', x: at.x, z: at.z, r: 1.8, h: 0.9, reach: 4.5, model: M.makeCanoe(),
            examine: 'The red canoe. Two paddles and a coffee can for bailing.' };
  canoe.use = { label: 'Paddle', fn: () => launch() };
  canoe.model.rotation.y = at.turn;
  addEnt(canoe);
  floatCanoe();
}
function floatCanoe() {                                       // sit on the water if it is on water, else on the bank
  const wl = waterLevel(canoe.x, canoe.z);
  canoe.y = wl > ground(canoe.x, canoe.z) + 0.1 ? wl - 0.12 : standY(canoe.x, canoe.z);
  canoe.model.position.set(canoe.x, canoe.y, canoe.z);
}
function launch() {
  if (afloat || driving || !canoe) return;
  const w = nearestWater(canoe.x, canoe.z, 16);
  if (!w) return UI.log('The canoe is too far from the water to launch.');
  stopAll();
  afloat = true;
  setAfloat(true);
  computeReach(w.x, w.z);
  player.x = w.x; player.z = w.z;
  const btn = document.getElementById('getout');
  btn.textContent = 'Step out'; btn.classList.remove('hidden');
  UI.log('You push off and step in. Click the water to paddle there. Press E at a bank to step out.');
}
/* Out of the canoe onto the nearest bank. Returns false if there is no bank close enough. */
function stepOut() {
  if (!afloat) return true;
  const land = nearestLand(player.x, player.z, 6);
  if (!land) { UI.log('Paddle up to the bank first.'); return false; }
  afloat = false;
  setAfloat(false);
  player.path = null;
  canoe.x = player.x; canoe.z = player.z;
  floatCanoe();
  state.canoe = { x: canoe.x, z: canoe.z, turn: canoe.model.rotation.y };
  player.x = land.x; player.z = land.z; player.y = standY(land.x, land.z);
  const btn = document.getElementById('getout');
  btn.textContent = 'Get out'; btn.classList.add('hidden');
  saveState();
  return true;
}

/* ---------------------------------------------------------------- building
 * Mending fence is how you learn. The cabin is the real job: four stages,
 * each needing a Building level and a pile of one material carried up to the
 * site. Click the site to set in place whatever you are carrying. */
/* Pick, pull or gather from a wild plant. It grows back after a while. */
function gather(e) {
  const P = PLANTS[e.plant], what = ITEMS[P.item].name.toLowerCase();
  if (e.emptyUntil > time) return UI.log(`The ${P.name.toLowerCase().replace(/s$/, '')} has been picked over. Give it a while.`.replace('The wild onion ', 'These wild onions ').replace('has been', /onion|nut|chanterelle|morel/.test(e.plant) ? 'have been' : 'has been'));
  if (level('Foraging') < P.level) return UI.log(`You need Foraging level ${P.level} to know ${what} when you see them.`, 'bad');
  if (freeSlots() === 0 && !countItem(P.item)) return UI.log('Your backpack is full.', 'bad');
  const n = P.n[0] + Math.floor(rand() * (P.n[1] - P.n[0] + 1));
  addItem(P.item, n); addXp('Foraging', P.xp);
  UI.log(`You ${P.verb.toLowerCase()} ${n === 1 ? 'a ' + what.replace(/s$/, '') : n + ' ' + what}.`, 'good');
  e.emptyUntil = time + P.back; e.model.userData.fruit.visible = false;
  refresh();
}

function mendFence(e) {
  if (e.dead) return;
  if (!logCount()) return UI.log('You need a log to cut a new post from.');
  if (toolBonus('axe') < 0) return UI.log('You need an axe to shape a post.');
  takeAny(ANY_LOG, 1);
  player.swingT = 0.6;
  addXp('Building', 60);
  questEvent('fence', {});
  e.dead = true; e.model.visible = false; e.backAt = time + 300;
  UI.log('You cut a post, tamp it in and pull the wire tight. Good as new.', 'good');
  refresh();
}
let cabin = null;
const cabinState = () => (state.cabin = state.cabin || { stage: 0, placed: 0 });
function makeCabin(x, z) {
  cabin = { type: 'thing', name: 'Cabin site', x, z, r: 3.4, h: 2.5, reach: 5.2, examine: '' };
  cabin.use = { label: 'Build at', fn: () => (cabinState().stage >= CABIN.length ? rest() : startActivity('build', cabin)) };
  for (const t of world.treeList) if (Math.hypot(t.x - x, t.z - z) < 7) { t.cleared = true; t.respawn = Infinity; t.alive = false; }   // the site itself is clear
  addEnt(cabin);
  showCabin();
}
function showCabin() {
  const c = cabinState(), done = c.stage >= CABIN.length;
  if (cabin.model) scene.remove(cabin.model);
  cabin.model = M.makeCabin(c.stage);
  cabin.model.rotation.y = Math.PI / 2;                       // the door and porch look east, out over the river
  cabin.model.position.set(cabin.x, cabin.y, cabin.z);
  scene.add(cabin.model);
  cabin.name = done ? 'Log cabin' : c.stage ? 'Cabin (unfinished)' : 'Cabin site';
  cabin.use.label = done ? 'Rest in' : 'Build at';
  cabin.examine = done ? 'Your cabin at the Prettiest Place in Oklahoma. You built every log of it.'
    : c.stage === 0 ? 'Four stakes and a string line on the only level ground up here. Somebody meant to build.'
    : `${CABIN[c.stage - 1].done} Next: ${CABIN[c.stage].name}.`;
  if (c.stage >= 2) {                                         // once the walls are up you can't walk through it
    for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) blockTile(cabin.x + dx, cabin.z + dz);
    if (Math.abs(player.x - cabin.x) < 3 && Math.abs(player.z - cabin.z) < 3) { player.x = cabin.x + 4.5; player.z = cabin.z; player.y = standY(player.x, player.z); }
    computeReach(START.x, START.z);
  }
  if (done) {                                                 // and the view east is cut open again, the way it used to be
    for (const t of world.treeList) {
      const dx = t.x - cabin.x, dz = t.z - cabin.z;
      if (dx > 3 && dx < 80 && Math.abs(dz) < 9 + dx * 0.55 && !t.cleared) { t.cleared = true; t.respawn = Infinity; setTreeAlive(t, false); }
    }
  }
}

/* ---------------------------------------------------------------- gates
 * Red pipe gates in the fences. Click one to swing it open or shut. A shut
 * gate is solid, like the fence either side of it. */
const gates = [];
function gateTiles(g, shut) {
  const c = Math.cos(g.ang) * 2.2, s = Math.sin(g.ang) * 2.2;
  blockLine(g.x - c, g.z - s, g.x + c, g.z + s, shut);
}
function setGate(g, open) {
  g.open = open;
  g.use.label = open ? 'Close' : 'Open';
  g.model.userData.leaf.rotation.y = open ? Math.PI / 2 : 0;
  gateTiles(g, !open);
  state.gatesOpen[g.gate] = open ? 1 : 0;
}
function toggleGate(g) {
  setGate(g, !g.open);
  computeReach(player.x, player.z);                        // what you can walk to has changed
  UI.log(g.open ? 'You swing the gate open.' : 'You pull the gate shut.');
  saveState();
}
function makeGates() {
  if (!Array.isArray(state.gatesOpen)) state.gatesOpen = [];
  for (let i = 0; i < world.gates.length; i += 3) {
    const g = { type: 'thing', name: 'Gate', x: world.gates[i], z: world.gates[i + 1], ang: world.gates[i + 2], gate: i / 3,
                r: 2.1, h: 1.5, reach: 3.4, model: M.makeGate(), examine: 'A red steel pipe gate.', open: false };
    g.use = { label: 'Open', fn: () => toggleGate(g) };
    g.model.rotation.y = -g.ang;
    addEnt(g);
    gates.push(g);
    setGate(g, !!state.gatesOpen[g.gate]);
  }
  computeReach(START.x, START.z);
}

/* ====================================================================== */
/* Clicking on things                                                     */
/* ====================================================================== */

/* Distance along a ray to a standing cylinder-ish shape, or -1 for a miss. */
function rayHit(o, d, x, y0, z, h, r) {
  const wx = o.x - x, wy = o.y - y0, wz = o.z - z;
  const b = d.y * h, dw = d.x * wx + d.y * wy + d.z * wz, den = h * h - b * b;
  const s = clamp(den > 1e-6 ? (wy * h - dw * b) / den : 0, 0, 1);
  const t = s * b - dw;
  if (t < 0) return -1;
  const px = wx + d.x * t, py = wy + d.y * t - s * h, pz = wz + d.z * t;
  return px * px + py * py + pz * pz <= r * r ? t : -1;
}

const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
function pick(clientX, clientY) {
  ndc.set(clientX / innerWidth * 2 - 1, -(clientY / innerHeight) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  const o = ray.ray.origin, d = ray.ray.direction;
  let g = rayGround(o, d);
  if (cave) {                                                 // underground: where the ray meets the cave floor
    const t = d.y < -0.01 ? (cave.y - o.y) / d.y : -1;
    g = t > 0 ? { t, x: o.x + d.x * t, z: o.z + d.z * t } : null;
  }
  let best = null, bestT = g ? g.t + 0.5 : 1e9;
  for (const e of ents) {
    if (e.dead || (e.indoor !== undefined && e.indoor !== indoors) || (e.cave || null) !== cave) continue;      // can't click furniture through a roof, or the ranch from underground
    const t = rayHit(o, d, e.x, e.y, e.z, e.h, e.r);
    if (t >= 0 && t < bestT) { bestT = t; best = e; }
  }
  for (const tr of cave ? [] : world.treeList) {
    if (tr.cleared) continue;
    // quick reject: is the tree anywhere near the ray's path over the ground?
    const t = tr.alive && !tr.hidden ? rayHit(o, d, tr.x, tr.y, tr.z, tr.h, tr.r) : tr.alive ? rayHit(o, d, tr.x, tr.y, tr.z, 3, 0.5) : rayHit(o, d, tr.x, tr.y, tr.z, 0.7, 0.6);
    if (t >= 0 && t < bestT) { bestT = t; best = tr; }
  }
  return { target: best, ground: g };
}

/* Everything you can do with a thing. The first choice is what a plain click does. */
function optionsFor(t) {
  const name = `<b>${t.name || (t.isTree && (t.alive ? TREES[t.kind].name : 'Tree stump'))}</b>`;
  const opts = [];
  const examine = (text) => opts.push({ label: `Examine ${name}`, fn: () => UI.log(text) });

  if (t.isTree) {
    const def = TREES[t.kind];
    if (!t.alive) { examine('It will grow back before long.'); return opts; }
    opts.push({ label: `${def.verb} ${name}`, fn: () => approach(t, t.trunk > 0 ? 3.2 : 2.6, () => startActivity(def.skill === 'Woodcutting' ? 'chop' : 'forage', t)) });
    examine(def.examine);
  } else if (t.type === 'npc') {
    opts.push({ label: `Talk to ${name}`, fn: () => approach(t, t.reach, () => talkTo(t)) });
    if (t.id === 'adam') opts.push({ label: `Trade with ${name}`, fn: () => approach(t, t.reach, () => UI.openShop(SHOP)) });
    examine(t.examine);
  } else if (t.type === 'mob') {
    if (t.def.watch) opts.push({ label: `Watch ${name}`, fn: () => UI.log(t.def.watch) });
    else opts.push({ label: `${usingBow() ? 'Shoot' : 'Attack'} ${name} <span class="small">(level ${t.def.level})</span>`, fn: () => attack(t) });
    examine(t.examine);
  } else if (t.type === 'dog') {
    if (state.quests.dogs === 1 && !state.dogs[t.idx]) opts.push({ label: `Send ${name} home`, fn: () => approach(t, t.reach, () => sendDogHome(t)) });
    opts.push({ label: `Pet ${name}`, fn: () => approach(t, t.reach, () => UI.log(`You scratch the ${t.name.toLowerCase()} behind the ears. Its tail thumps.`)) });
    examine(t.examine);
  } else if (t.type === 'fish') {
    if (WATERS[t.kind].boat && !afloat) opts.push({ label: `Cast your line at ${name}`, fn: () => UI.log('That is out in the middle of the river, too far to cast from the bank. You would need the canoe.') });
    else opts.push({ label: `Cast your line at ${name}`, fn: () => approach(t, t.reach, () => startActivity('fish', t)) });
    examine(t.examine);
  } else if (t.type === 'firefly') {
    opts.push({ label: `Catch ${name}`, fn: () => approach(t, t.reach, () => catchFirefly(t)) });
    examine(t.examine);
  } else if (t.type === 'dig') {
    opts.push({ label: `Dig carefully at ${name}`, fn: () => approach(t, t.reach, () => startActivity('dig', t)) });
    examine(t.examine);
  } else if (t.type === 'rock') {
    opts.push({ label: `Mine ${name}`, fn: () => approach(t, t.reach, () => startActivity('mine', t)) });
    examine(t.examine);
  } else if (t.type === 'cook') {
    opts.push({ label: `Cook on ${name}`, fn: () => approach(t, t.reach, () => startActivity('cook', t)) });
    examine(t.examine);
  } else if (t.type === 'loot') {
    opts.push({ label: `Take ${name}`, fn: () => approach(t, t.reach, () => takeLoot(t)) });
    examine(t.examine);
  } else if (t.type === 'thing') {
    if (t.use) opts.push({ label: `${t.use.label} ${name}`, fn: () => approach(t, t.reach, t.use.fn) });
    if (t.prop === 'bell') opts.push({ label: `Ring ${name}`, fn: () => approach(t, t.reach, () => UI.log('CLANG! CLANG! The dinner bell rings out across the ranch.', 'say')) });
    if (t.prop === 'hoop') opts.push({ label: `Shoot a basket at ${name}`, fn: () => approach(t, t.reach, () => shootHoop()) });
    opts.push({ label: `Look at ${name}`, fn: () => approach(t, t.reach, () => lookAt(t)) });
  }
  return opts;
}

/* Fireflies. Nana's jar is what you need; bare hands mostly miss. */
function catchFirefly(f) {
  if (f.dead) return;
  player.swingT = 0.4;
  if (!countItem('jar')) return UI.log(rand() < 0.5 ? 'You cup your hands round it, but it slips out between your fingers. Nana keeps a jar for this.' : 'It blinks off just as you grab. You need a jar.');
  if (rand() > 0.72) return UI.log(['It drifts up out of reach.', 'You clap the jar down on empty air.', 'Missed. It lights up again a yard away.'][Math.floor(rand() * 3)]);
  f.backAt = time + 70; f.dead = true; f.model.visible = false;
  give('firefly');
  const n = countItem('firefly');
  UI.log(`Got it. ${n} in the jar${n >= 10 && stage('fireflies') === 1 ? '. That is plenty of light. Take them to Nana.' : '.'}`, n >= 10 && stage('fireflies') === 1 ? 'quest' : 'good');
  refresh();
}

function shootHoop() {
  player.swingT = 0.5;
  const made = rand() < 0.45, n = state.counts.baskets = (state.counts.baskets || 0) + (made ? 1 : 0);
  UI.log(made ? ['Swish!', 'Off the backboard and in!', 'Nothing but rim... and it drops!'][Math.floor(rand() * 3)] + ` That's ${n} made.`
              : ['Clang. Off the rim.', 'Air ball. Nobody saw that.', 'It rolls around the rim and out.'][Math.floor(rand() * 3)], made ? 'good' : '');
}

/* Sleeping in a bed: back to full health and energy. */
/* Granddad's tackle box in the fishing office: help yourself, within reason. */
let tackleNext = 0;
function tackleBox() {
  if (time < tackleNext) return UI.log('You have already been through it. Leave some for Granddad.');
  tackleNext = time + 240;
  give('worms', 8);
  const lure = countItem('spinner') === 0;
  if (lure) give('spinner', 1);
  if (!state.tackle) state.tackle = 'worms';
  UI.log(`You take a handful of worms from the coffee can${lure ? ' and a spinner from the top tray' : ''}.`, 'good');
  refresh();
}

function rest() {
  state.hp = maxHp(); state.energy = 100;
  if (stage('ranch') === 1 && !count('sawRanch') && Math.hypot(player.x - PLACES[6][1], player.z - PLACES[6][2]) < PLACES[6][3]) {
    state.counts.sawRanch = 1;
    UI.log('From the porch you can see all of it: the bend of the river, the pastures, the smoke from the house. Go and tell Granddad.', 'quest');
  }
  const slept = isNight();
  if (slept) { state.clock = 0.27; litAs = -1; }
  UI.log(slept ? 'You sleep the night through and wake at sunrise.' : 'You lie down for a while and wake up rested.', 'good');
  UI.banner('Zzz...', 'Health and energy restored');
  refresh();
}

function lookAt(t) {
  UI.log(t.examine);
  if (t.prop === 'carwreck' && state.quests.car === 1) {
    setStage('car', 2);
    UI.log('So there really is a car up here. Ranger Hale will want to hear about this.', 'quest');
  }
}

/* ---------------------------------------------------- mouse and keys */
const mouse = { x: 0, y: 0, over: false, rightDown: false, dragged: false, lastX: 0, lastY: 0 };
const keys = {};

function onClick(x, y) {
  if (creating) return;
  const p = pick(x, y);
  if (p.target) { optionsFor(p.target)[0].fn(); return; }
  if (p.ground) walkTo(p.ground.x, p.ground.z);
}

function onMenu(x, y) {
  if (creating) return;
  const p = pick(x, y), opts = p.target ? optionsFor(p.target) : [];
  if (p.ground) opts.push({ label: 'Walk here', fn: () => walkTo(p.ground.x, p.ground.z) });
  UI.menu(x, y, 'Choose', opts);
}

canvas.addEventListener('pointerdown', (e) => {
  if (e.button === 0 && !e.ctrlKey) onClick(e.clientX, e.clientY);
  else if (e.button === 2 || (e.button === 0 && e.ctrlKey)) {
    mouse.rightDown = true; mouse.dragged = false; mouse.lastX = e.clientX; mouse.lastY = e.clientY;
    canvas.setPointerCapture(e.pointerId);
  }
});
canvas.addEventListener('pointermove', (e) => {
  mouse.x = e.clientX; mouse.y = e.clientY; mouse.over = true;
  if (mouse.rightDown) {
    const dx = e.clientX - mouse.lastX, dy = e.clientY - mouse.lastY;
    if (Math.abs(dx) + Math.abs(dy) > 4) mouse.dragged = true;
    if (mouse.dragged) {
      cam.yaw -= dx * 0.008; cam.pitch = clamp(cam.pitch + dy * 0.006, 0.25, 1.4);
      mouse.lastX = e.clientX; mouse.lastY = e.clientY;
    }
  }
});
canvas.addEventListener('pointerup', (e) => {
  if (!mouse.rightDown) return;
  mouse.rightDown = false;
  if (!mouse.dragged) onMenu(e.clientX, e.clientY);     // a right-click without dragging opens the menu
});
canvas.addEventListener('pointerleave', () => { mouse.over = false; });
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
canvas.addEventListener('wheel', (e) => {
  e.preventDefault();
  cam.dist = clamp(cam.dist * Math.exp(e.deltaY * 0.0022), 7, 90);
  cam.yaw -= e.deltaX * 0.003;
}, { passive: false });
addEventListener('keydown', (e) => { if (e.target.tagName === 'INPUT') return; keys[e.key.toLowerCase()] = true; if (e.key.toLowerCase() === 'r' && !creating) toggleRun(); if (e.key.toLowerCase() === 'e' && !creating) getOut(); if (e.key.toLowerCase() === 'm' && !creating) toggleMusic(); if (e.key === 'Escape') { UI.closeMenu(); UI.closeDialog(); UI.closeShop(); } });
addEventListener('keyup', (e) => { keys[e.key.toLowerCase()] = false; });

document.getElementById('compass').addEventListener('click', () => { cam.yaw = -5 * Math.PI / 180; });   // face true north
document.getElementById('minimap').addEventListener('click', (e) => {
  const r = e.target.getBoundingClientRect();
  walkTo((e.clientX - r.left) / r.width * world.sizeX, (e.clientY - r.top) / r.height * world.sizeZ);
});

/* ====================================================================== */
/* Walking                                                                */
/* ====================================================================== */

function stopAll() {
  player.path = null; player.onArrive = null; player.chase = null; player.activity = null; player.fighting = null;
  UI.closeDialog(); UI.closeShop();
}

function showMarker(x, z, y) {
  marker.position.set(x, (y === undefined ? standY(x, z) : y) + 0.12, z);
  marker.visible = true;
}

function walkTo(x, z) {
  stopAll();
  if (driving && state.truckBroken) return UI.log("The truck won't go. Get out (E) and click it to fix it.");
  const path = findPath(player.x, player.z, x, z, 0);
  if (!path) { UI.log(afloat ? "You can't paddle there." : "You can't get there. If a gate is in the way, click it to open it."); return; }
  player.path = path; player.pi = 1;
  const end = path[path.length - 1];
  showMarker(end.x, end.z);
}

/* Walk up to something (within `reach` metres), then do `fn`. */
function approach(t, reach, fn) {
  stopAll();
  if (driving && state.truckBroken && t !== truck) getOut();
  if (driving && t !== truck) { const act = fn; fn = () => { getOut(); act(); }; reach += 2.5; }      // drive up, then get out to do it
  if (afloat && t.type !== 'fish') {                                                                  // paddle to the nearest bank, step out, and walk the rest
    const shore = nearestFree(t.x, t.z, 80);
    const path = shore && findPath(player.x, player.z, shore.x, shore.z, 0);
    if (!path) return UI.log('You cannot get near that by water. Step out (E) at a bank and walk.');
    showMarker(t.x, t.z, t.y);
    player.path = path; player.pi = 1;
    player.onArrive = () => { if (stepOut()) approach(t, reach, fn); };
    return;
  }
  showMarker(t.x, t.z, t.y);
  if (t.type === 'mob' || t.type === 'dog') { player.chase = { t, reach, fn, repath: 0 }; return; }
  if (dist(player, t) <= reach) { face(player, t.x, t.z); fn(); return; }
  const path = findPath(player.x, player.z, t.x, t.z, reach);
  if (!path) { UI.log("You can't reach that."); return; }
  player.path = path; player.pi = 1;
  player.onArrive = () => { face(player, t.x, t.z); fn(); };
}

/* Move something along its path. Returns true while still walking. */
function followPath(e, speed, dt) {
  if (!e.path) return false;
  let step = speed * dt;
  while (step > 0 && e.path) {
    const p = e.path[e.pi];
    if (!p) { e.path = null; break; }
    const dx = p.x - e.x, dz = p.z - e.z, d = Math.hypot(dx, dz);
    if (d <= step) { e.x = p.x; e.z = p.z; step -= d; e.pi++; if (e.pi >= e.path.length) e.path = null; }
    else { e.x += dx / d * step; e.z += dz / d * step; face(e, p.x, p.z); step = 0; }
  }
  e.y = standY(e.x, e.z);
  return true;
}

function updatePlayer(dt) {
  // following something that moves: keep re-planning the route
  const c = player.chase;
  if (c) {
    if (c.t.dead || !ents.includes(c.t)) player.chase = null;
    else if (dist(player, c.t) <= c.reach) { player.chase = null; player.path = null; face(player, c.t.x, c.t.z); c.fn(); }
    else if ((c.repath -= dt) <= 0) {
      c.repath = 0.4;
      const path = findPath(player.x, player.z, c.t.x, c.t.z, c.reach * 0.8);
      if (path) { player.path = path; player.pi = 1; } else { player.chase = null; UI.log("You can't reach that."); }
    }
  }
  const fromX = player.x, fromZ = player.z;
  const walking = followPath(player, driving ? truckSpeed() : afloat ? paddleSpeed() : state.run ? RUN_SPEED : WALK_SPEED, dt);
  if (afloat) {                                               // the canoe goes where you go, riding on the water
    const wl = waterLevel(player.x, player.z);
    player.y = (wl > -500 ? wl : ground(player.x, player.z)) - 0.12;
    canoe.x = player.x; canoe.z = player.z; canoe.y = player.y;
    canoe.model.position.set(canoe.x, canoe.y, canoe.z);
    if (walking) {
      canoe.model.rotation.y = player.model.rotation.y;
      const paddled = Math.hypot(player.x - fromX, player.z - fromZ);
      if ((paddleXp += paddled) >= 70) { paddleXp -= 70; addXp('Canoeing', 10); }
      questEvent('paddle', { metres: paddled });
    }
    canoe.model.rotation.z = Math.sin(time * 1.7) * 0.03;      // rocking a little
  }
  if (driving && walking) wearTruck(Math.hypot(player.x - fromX, player.z - fromZ));
  if (driving) {                                              // the truck goes where you go
    truck.x = player.x; truck.z = player.z; truck.y = player.y;
    truck.model.position.set(truck.x, truck.y, truck.z);
    truck.model.rotation.y = player.model.rotation.y;
    if (walking) for (const w of truck.model.userData.wheels) w.rotation.x += dt * truckSpeed() / 0.42;
  }
  indoors = driving || afloat ? -1 : updateInteriors(player);
  updateEnergy(dt, walking && !driving && !afloat);
  if (!walking && player.onArrive) { const fn = player.onArrive; player.onArrive = null; fn(); }
  if (!walking && !player.chase) marker.visible = marker.visible && (player.activity || player.fighting) ? true : false;

  const aim = player.fighting || (player.chase && player.chase.t);       // keep the ring under a moving target
  if (aim) showMarker(aim.x, aim.z, aim.y);
  if (player.activity) updateActivity(dt);
  if (player.fighting) updateFight(dt);
  player.swingT -= dt;

  const mode = afloat ? (player.activity ? player.activity.anim : walking ? 'swing' : 'idle')
    : walking ? (state.run ? 'run' : 'walk') : player.activity ? player.activity.anim : player.swingT > 0 ? 'swing' : 'idle';
  M.animatePerson(player.model, time, mode);
  player.model.position.set(player.x, player.y - (afloat ? 0.45 : 0), player.z);      // sitting down in the canoe
}

/* ====================================================================== */
/* Gathering and cooking                                                  */
/* ====================================================================== */

/* An "activity" is something you keep doing every couple of seconds until
 * you walk away: chopping, fishing, mining, foraging, cooking. */
function startActivity(type, target) {
  const a = { type, target, timer: 1.4, anim: type === 'fish' ? 'fish' : type === 'cook' || type === 'forage' || type === 'light' ? 'idle' : 'swing' };

  if (type === 'build') {
    const c = cabinState(), S = CABIN[c.stage];
    if (!S) return;
    if (stage('cabin') === 0) return UI.log('Somebody has staked out a cabin here and never built it. Granddad would know about that.');
    if (level('Building') < S.level) return UI.log(`You need Building level ${S.level} for ${S.name}. Mending sagging fence is good practice: look along the fence lines.`, 'bad');
    if (!have(S.need)) return UI.log(`For ${S.name} you need ${S.n - c.placed} more ${materialName(S.need)}. You have none with you.`);
    a.timer = 1.0;
    UI.log(`You set to work on ${S.name}.`);
  } else if (type === 'dig') {
    if (toolBonus('dig') < 0) return UI.log('Best not to go hacking holes in it. Dr. Wren, at the dig camp west of the compound, can show you how it is done properly.');
    if (target.emptyUntil > time) return UI.log('This spot has been worked down as far as it should go for now. Try another, or come back later.');
    UI.log('You kneel and scrape the dirt back with the trowel, a thin layer at a time.');
  } else if (type === 'fix') {
    if (!state.truckBroken) return;
    if (driving) getOut();
    a.left = 4; a.timer = 1.6;
    UI.log({ flat: 'You drag out the jack and the spare.', hot: 'You wait for it to stop hissing, then ease the radiator cap off with a rag.',
             belt: 'You lean in under the hood to see what is left of the belt.', stuck: 'You lift the hood and start checking wires.' }[state.truckBroken]);
  }

  if (type === 'chop') {
    const def = TREES[target.kind];
    if (!target.alive) return;
    if (toolBonus('axe') < 0) return UI.log('You need an axe to chop down a tree.', 'bad');
    if (level('Woodcutting') < def.level) return UI.log(`You need Woodcutting level ${def.level} to chop a ${def.name.toLowerCase()}.`, 'bad');
    UI.log(`You swing your axe at the ${def.name.toLowerCase()}.`);
  } else if (type === 'forage') {
    const def = TREES[target.kind];
    if (level('Foraging') < def.level) return UI.log(`You need Foraging level ${def.level} for that.`, 'bad');
    if (target.emptyUntil > time) return UI.log('It has been picked clean. Give it a while.');
    UI.log(target.kind === 3 ? 'You look for pecans under the tree.' : 'You reach carefully into the thorns.');
  } else if (type === 'fish') {
    if (WATERS[target.kind].boat && !afloat) return UI.log('You would need the canoe to fish out there.');
    if (toolBonus('rod') < 0) return UI.log('You need a fishing pole.', 'bad');
    if (!state.tackle || !countItem(state.tackle)) {
      state.tackle = null;
      return UI.log(countItem('worms') + countItem('spinner') > 0
        ? 'Your hook is bare. Click the worms or a lure in your backpack to put one on.'
        : 'Your hook is bare and you have nothing to put on it. Dig worms at the worm bed behind the old barn, or buy worms or a lure from Adam.', 'bad');
    }
    if (freeSlots() === 0) return UI.log('Your backpack is full.', 'bad');
    // one cast per click; the wait gets shorter as you get better at it
    a.timer = (4 + rand() * 5) * (1 - Math.min(0.55, level('Fishing') * 0.012)) * (1 - 0.5 * Math.max(0, toolBonus('rod')));
    UI.log(state.tackle === 'worms' ? 'You thread on a worm and swing it out.' : 'You flick the spinner out and work it back.');
  } else if (type === 'mine') {
    if (toolBonus('pick') < 0) return UI.log('You need a pickaxe. Adam sells them, over at his house.', 'bad');
    if (level('Mining') < ORES[target.ore][0]) return UI.log(`You need Mining level ${ORES[target.ore][0]} for ${target.ore === 'quartz' ? 'quartz' : 'iron'}.`, 'bad');
    if (target.emptyUntil > time) return UI.log('There is nothing left to break off just now.');
    UI.log('You swing your pickaxe at the rock.');
  } else if (type === 'light') {
    a.log = target.log; a.timer = 1.2;
    UI.log('You stack the wood and strike a match.');
  } else if (type === 'cook') {
    if (!ents.includes(target)) return;
    if (!state.inv.some(s => s && ITEMS[s.id].raw)) return UI.log('You have nothing to cook.');
    a.timer = 0.9;
  }
  player.activity = a;
}

/* What comes of one cast. Three things decide it: the water you are fishing
 * (which fish live there), what is on your hook (which of them want it), and
 * your Fishing level (more bites, bigger fish, fewer that get away). */
function reelIn(spotEnt) {
  const lv = level('Fishing'), rod = Math.max(0, toolBonus('rod')), tk = state.tackle, W = WATERS[spotEnt.kind], bait = !!ITEMS[tk].bait;
  const lose = () => { removeItem(tk); if (!countItem(tk)) state.tackle = null; };
  const say = (list) => list[Math.floor(rand() * list.length)];

  // which fish might take it, and how likely each is
  const odds = []; let total = 0;
  for (const [f, common] of Object.entries(W.fish)) {
    if (((f === 'gar' || f === 'flathead') && spotEnt.pond) || (f === 'flathead' && !afloat) || FISH[f].level > lv) continue;       // no gar in the ponds; flatheads only out in a boat; big fish need skill
    const w = common * (TACKLE[tk][f] || 0.2) * (1 + (lv - FISH[f].level) * 0.02 * FISH[f].level / 10);
    odds.push([f, w]); total += w;
  }
  // how good a match the hook is for this water: the wrong bait in the wrong place gets few bites
  const fit = total / Object.entries(W.fish).reduce((n, [f, c]) => n + (FISH[f].level <= lv && !(f === 'gar' && spotEnt.pond) ? c : 0), 0.001);
  const bite = total > 0 && rand() < clamp((0.34 + lv * 0.007 + rod * 0.5 + (afloat ? 0.12 : 0)) * clamp(0.55 + fit * 0.35, 0.6, 1.35), 0.15, 0.92);
  if (!bite) {
    if (bait && rand() < 0.3) { lose(); return UI.log('You reel in a bare hook. Something stole your worm.'); }
    if (!bait && rand() < W.snag) { lose(); return UI.log('The lure hangs up on something down there. The line snaps and it is gone.', 'bad'); }
    return UI.log(say(['Nothing bites.', 'Not a nibble.', 'The cork never moves.', 'You reel in. Nothing.']));
  }
  let pick = rand() * total, kind = odds[0][0];
  for (const [f, w] of odds) { if ((pick -= w) <= 0) { kind = f; break; } }
  const F = FISH[kind], what = ITEMS[F.item].name.toLowerCase().replace('raw ', '');

  // hooked: does it stay on?
  if (rand() > clamp(0.62 + (lv - F.level) * 0.02 + rod * 0.5 + (afloat ? 0.08 : 0), 0.35, 0.97)) {
    const gone = bait && rand() < 0.8;
    if (gone) lose();
    return UI.log(`Something heavy takes it, fights, and throws the hook.${gone ? ' Your worm went with it.' : ''}`);
  }
  let n = 1;
  if ((kind === 'bluegill' || kind === 'perch') && rand() < Math.min(0.25, lv * 0.006) && freeSlots() > 1) n = 2;   // a good hand lands them two at a time
  addItem(F.item, n); addXp('Fishing', F.xp * n);
  const gone = bait && rand() < 0.85;
  if (gone) lose();
  UI.log((n === 2 ? `You catch two ${what}, one after the other.` : `You catch ${/^[aeiou]/.test(what) ? 'an' : 'a'} ${what}.`) +
         (gone ? (countItem(tk) ? ' The worm is gone; you thread on another.' : ' That was your last worm.') : ''), 'good');
  questEvent('fish', { kind, n, mark: spotEnt.tag === 'mark', afloat });
}

function updateActivity(dt) {
  const a = player.activity, t = a.target;
  face(player, t.x, t.z);
  if ((a.timer -= dt) > 0) return;
  a.timer = 1.5;
  const stop = (msg, cls) => { player.activity = null; if (msg) UI.log(msg, cls); refresh(); };
  const roll = (skill, need, bonus) => rand() < clamp(0.34 + (level(skill) - need) * 0.014 + bonus, 0.2, 0.92);
  const full = (id) => freeSlots() === 0 && !(ITEMS[id].stack && countItem(id) > 0);

  if (a.type === 'light') {
    if (!countItem(a.log)) return stop();
    const [need, xp, seconds] = ITEMS[a.log].burn;
    if (rand() > clamp(0.55 + (level('Firemaking') - need) * 0.03, 0.3, 0.97)) { UI.log('The match goes out.'); return; }
    removeItem(a.log); addXp('Firemaking', xp);
    addEnt({ type: 'cook', fire: true, name: 'Campfire', x: t.x, z: t.z, r: 1.0, h: 1.2, reach: 3.2, model: M.makeFire(true),
             ttl: seconds * (1 + level('Firemaking') * 0.02), examine: 'A crackling campfire. Good for cooking.' });
    return stop('The fire catches. Click it to cook.', 'good');
  }
  if (a.type === 'cook' && !ents.includes(t)) return stop('The fire has burned out.');
  if (a.type === 'build') {
    a.timer = 1.1;
    const c = cabinState(), S = CABIN[c.stage];
    if (!S || !have(S.need)) return stop(S ? `That is all the ${materialName(S.need)} you brought: ${c.placed} of ${S.n} for ${S.name}.` : '');
    if (S.need === 'anylog') takeAny(ANY_LOG, 1); else removeItem(S.need, 1);
    c.placed++; addXp('Building', S.xp);
    if (c.placed < S.n) { if (c.placed % 4 === 1) UI.log(`${S.each} ${c.placed} of ${S.n}.`); return refresh(); }
    c.stage++; c.placed = 0;
    showCabin(); saveState();
    UI.banner(c.stage >= CABIN.length ? 'The cabin is built!' : 'Cabin: ' + S.name + ' done', c.stage >= CABIN.length ? 'Go and tell Granddad' : 'Next: ' + CABIN[c.stage].name);
    if (c.stage >= CABIN.length) UI.log('You cut back the brush on the east side, and there it is: the whole bend of the river, the way Granddad remembers it.', 'quest');
    return stop(S.done, 'good');
  }
  if (a.type === 'dig') {
    a.timer = 1.7;
    if (!roll('Archaeology', 1, toolBonus('dig'))) return;
    const lv = level('Archaeology');
    if (rand() < 0.42 - Math.min(0.2, lv * 0.006)) { addXp('Archaeology', 4); UI.log(['Roots and pebbles.', 'Nothing in this layer but dirt.', 'A bit of charcoal, and that is all.', 'Just gravel.'][Math.floor(rand() * 4)]); }
    else {
      // rarer things turn up more often for a practised eye, and less often in a cut bank than at the dig
      const table = FINDS.filter(f => f[1] <= lv).map(f => [f[0], f[0] === 'flake' ? f[2] : f[2] * t.rich * (1 + lv * 0.03), f[3]]);
      let pickAt = rand() * table.reduce((n, f) => n + f[1], 0), got = table[0];
      for (const f of table) { if ((pickAt -= f[1]) <= 0) { got = f; break; } }
      give(got[0]); addXp('Archaeology', got[2]);
      const it = ITEMS[got[0]], rare = got[0] !== 'flake';
      UI.log(`${rare ? 'Something shows in the dirt. You brush it clean:' : 'You turn up'} ${/^[aeiou]/i.test(it.name) ? 'an' : 'a'} ${it.name.toLowerCase()}${rare ? '!' : '.'}`, rare ? 'good' : '');
      if (got[0] === 'arrowhead' || got[0] === 'spear_point' || got[0] === 'stone_axe') UI.banner(it.name, 'A rare find');
    }
    if (rand() < 0.22) { t.emptyUntil = time + 75; return stop('That is as deep as this spot should go for now.'); }
    return refresh();
  }
  if (a.type === 'fix') {
    a.timer = 1.6;
    if (!roll('Driving', 1, Math.max(-0.12, toolBonus('wrench')))) { UI.log(['You skin a knuckle.', 'That was not it.', 'It will not budge. You try again.'][Math.floor(rand() * 3)]); return; }
    if (--a.left > 0) { UI.log(['Getting somewhere.', 'That is one thing sorted.', 'Nearly there.'][Math.min(2, 3 - a.left)]); return; }
    state.truckBroken = null; state.truckWear = 0;
    setTruckUse(); addXp('Driving', 60); saveState();
    return stop('You slam the hood. She turns over, catches, and runs.', 'good');
  }
  if (a.type === 'chop') {
    const def = TREES[t.kind];
    if (!t.alive) return stop();
    if (full(def.item)) return stop('Your backpack is full.', 'bad');
    if (!roll('Woodcutting', def.level, toolBonus('axe'))) return;
    addItem(def.item); addXp('Woodcutting', def.xp);
    UI.log(`You get an ${ITEMS[def.item].name.toLowerCase()}.`.replace('an p', 'a p').replace('an c', 'a c'));
    if (rand() < 0.3) { setTreeAlive(t, false); t.respawn = time + 40 + rand() * 30; stop('The tree comes down.'); }
  } else if (a.type === 'forage') {
    const def = TREES[t.kind];
    if (full(def.item)) return stop('Your backpack is full.', 'bad');
    if (!roll('Foraging', def.level, 0.1)) return;
    const n = 1 + Math.floor(rand() * 3);
    addItem(def.item, n); addXp('Foraging', def.xp);
    UI.log(`You gather ${n} ${ITEMS[def.item].name.toLowerCase()}.`);
    if (rand() < 0.22) { t.emptyUntil = time + 45; stop('That one is picked clean for now.'); }
  } else if (a.type === 'fish') {
    reelIn(t);
    return stop();                                           // every cast is its own click
  } else if (a.type === 'mine') {
    if (full(t.ore)) return stop('Your backpack is full.', 'bad');
    if (!roll('Mining', ORES[t.ore][0], toolBonus('pick'))) return;
    addItem(t.ore); addXp('Mining', ORES[t.ore][1]);
    t.emptyUntil = time + 20; t.model.scale.setScalar(0.55);
    stop(`You break off some ${ITEMS[t.ore].name.toLowerCase()}.`);
    if (t.ore === 'stone' && rand() < 0.05) { give('flake'); addXp('Archaeology', 15); UI.log('Among the broken stone is a flake somebody struck off long ago.', 'good'); refresh(); }
  } else if (a.type === 'cook') {
    a.timer = 1.1;
    const raws = state.inv.filter(s => s && ITEMS[s.id].raw);
    if (!raws.length) return stop('That is everything cooked.');
    // cook whatever you are skilled enough for, and leave the rest raw
    const slot = raws.find(s => COOKING[ITEMS[s.id].raw][0] <= level('Cooking'));
    if (!slot) { const k = ITEMS[raws[0].id].raw; return stop(`You need Cooking level ${COOKING[k][0]} to cook ${k}.`, 'bad'); }
    const kind = ITEMS[slot.id].raw, [need, xp] = COOKING[kind];
    removeItem(slot.id);
    if (rand() < clamp(0.3 - (level('Cooking') - need) * 0.03, 0.02, 0.5)) { addItem('burnt_fish'); UI.log(`You burn the ${kind}.`, 'bad'); }
    else { addItem(kind); addXp('Cooking', xp); UI.log(`You cook the ${kind}. It smells wonderful.`); }
  }
  refresh();
}

function takeLoot(l) {
  if (!ents.includes(l)) return;
  const left = addItem(l.item, l.n);
  if (left === l.n) return UI.log('Your backpack is full.', 'bad');
  if (left > 0) { l.n = left; } else removeEnt(l);
  UI.log(`You pick up the ${ITEMS[l.item].name.toLowerCase()}.`);
  refresh();
}

/* ====================================================================== */
/* Fighting                                                               */
/* ====================================================================== */

/* With Dell's bow held ready and arrows in the pack you shoot from a distance;
 * otherwise you fight up close with whatever is in your hand. */
const usingBow = () => state.gear.weapon === 'bow';
const arrowKind = () => (countItem('flint_arrow') ? 'flint_arrow' : countItem('arrow') ? 'arrow' : null);
const BOW_RANGE = 13;
const fightReach = (m) => (usingBow() && arrowKind() ? BOW_RANGE : m.reach);
function attack(mob) {
  if (usingBow() && !arrowKind()) UI.log('You have no arrows left, so it is the bow stave or nothing. Make arrows from a shaft and a feather, or buy some from Adam.', 'bad');
  approach(mob, fightReach(mob), () => { player.fighting = mob; if (!usingBow() || !arrowKind()) mob.target = player; player.attackT = Math.min(player.attackT, 0.5); });
}
function shoot(m) {
  const lv = level('Hunting'), kind = arrowKind(), unaware = !m.target;
  removeItem(kind);
  player.attackT = 2.6 - Math.min(0.9, lv * 0.025); player.swingT = 0.5;
  m.stuck = m.stuck || {};
  if (lands(lv * 1.2 + 6 + (unaware ? 12 : 0), m.def.defence)) {
    const dmg = Math.min(m.hp, Math.ceil((1 + rand() * (2 + lv / 4 + ITEMS[kind].arrow)) * (unaware ? 1.6 : 1)));
    m.hp -= dmg; m.byBow = true;
    m.stuck[kind] = (m.stuck[kind] || 0) + 1;
    floatText(m, dmg, 'hit');
    addXp('Hunting', dmg * 5); addXp('Health', Math.ceil(dmg * 0.8));
    if (m.hp <= 0) killMob(m);
  } else {
    floatText(m, '0', 'miss');
    if (rand() < 0.5) m.stuck[kind] = (m.stuck[kind] || 0) + 1;          // half the misses can be found again afterwards
  }
  if (!m.dead) m.target = player;                                         // now it knows you are there
  if (!arrowKind() && !m.dead) UI.log('That was your last arrow.', 'bad');
}

/* Does a blow land? Both sides roll; higher attack and lower defence help. */
const lands = (attackLevel, defenceLevel) => rand() * (attackLevel + 8) > rand() * (defenceLevel + 8);

function updateFight(dt) {
  const m = player.fighting;
  if (m.dead) { player.fighting = null; return; }
  if (dist(player, m) > fightReach(m) + 0.6) { const keep = m; attack(keep); return; }
  face(player, m.x, m.z);
  if ((player.attackT -= dt) > 0) return;
  if (usingBow() && arrowKind()) { shoot(m); refresh(); return; }
  m.byBow = false;
  player.attackT = 2.0; player.swingT = 0.6;
  const b = bonuses();
  if (lands(level('Attack') + b.attack, m.def.defence)) {
    const dmg = Math.min(m.hp, 1 + Math.floor(rand() * (1 + (level('Strength') + b.strength) / 5)));
    m.hp -= dmg;
    floatText(m, dmg, 'hit');
    addXp(state.style, dmg * 4); addXp('Health', Math.ceil(dmg * 1.3));
    if (m.hp <= 0) killMob(m);
  } else floatText(m, '0', 'miss');
  refresh();
}

function killMob(m) {
  m.dead = true; m.respawnT = m.kind === 'bear' ? 90 : 30; m.target = null; m.model.visible = false;
  if (m.bar) m.bar.style.display = 'none';
  UI.log(m.kind === 'bear' ? `You have beaten ${m.name}!` : `You ${m.def.game ? 'bag' : 'have beaten'} the ${m.name.toLowerCase()}.`, 'good');
  const clean = m.byBow && m.def.game ? level('Hunting') * 0.012 : 0;     // a clean kill with the bow wastes less
  for (const [id, chance, lo, hi] of m.def.loot) {
    if (rand() < chance + clean) dropLoot(id, lo ? lo + Math.floor(rand() * (hi - lo + 1)) : 1, m.x, m.z);
  }
  for (const [kind, n] of Object.entries(m.stuck || {})) {               // most arrows can be pulled out and used again
    const back = Array.from({ length: n }).filter(() => rand() < 0.7).length;
    if (back) dropLoot(kind, back, m.x, m.z);
  }
  m.stuck = null;
  if (m.byBow && stage('hunt') === 1 && (m.kind === 'turkey' || m.kind === 'deer')) {
    const key = m.kind === 'turkey' ? 'bowTurkey' : 'bowDeer';
    if (!count(key)) { state.counts[key] = 1; UI.log(count('bowTurkey') && count('bowDeer') ? 'A turkey and a deer, both with the bow. Dell will want to hear it.' : `Your first ${m.kind} with a bow. Dell would nod at that.`, 'quest'); }
  }
  questEvent('kill', { kind: m.kind, bow: m.byBow });
  m.byBow = false;
  if (m.kind === 'raccoon' && state.quests.varmints === 1) bump('raccoons', 5, 'That is five raccoons. Go and tell Adam.');
  if (m.kind === 'bear' && state.quests.car === 3) { setStage('car', 4); UI.log('Old Blackjack is beaten. Ranger Hale should know.', 'quest'); }
  player.fighting = null;
}

function stepToward(m, x, z, speed, dt) {
  const dx = x - m.x, dz = z - m.z, d = Math.hypot(dx, dz);
  if (d < 0.05) return false;
  const s = Math.min(d, speed * dt), nx = m.x + dx / d * s, nz = m.z + dz / d * s;
  if (landFree(nx, nz)) { m.x = nx; m.z = nz; }
  else if (landFree(nx, m.z)) m.x = nx;
  else if (landFree(m.x, nz)) m.z = nz;
  else return false;
  face(m, x, z);
  return true;
}

function updateMob(m, dt) {
  if (m.dead) {
    if ((m.respawnT -= dt) <= 0) { m.dead = false; m.hp = m.def.hp; m.x = m.sx; m.z = m.sz; m.model.visible = true; }
    return;
  }
  const d = dist(m, player);
  if (m.def.fly) {                                      // birds circle high over their patch
    const [radius, height] = m.def.fly, a = time * m.def.speed / radius + m.phase;
    m.x = m.sx + Math.cos(a) * radius; m.z = m.sz + Math.sin(a) * radius;
    m.y = Math.max(ground(m.x, m.z), 0) + height + Math.sin(time * 0.4 + m.phase) * 3;
    m.model.position.set(m.x, m.y, m.z);
    m.model.rotation.y = -a;                            // nose along the circle
    M.animateAnimal(m.model, time + m.phase, true);
    return;
  }
  if (d > 150) {                                        // too far away to matter: forget the fight
    if (m.bar) m.bar.style.display = 'none';
    m.target = null; m.hp = m.def.hp;
    return;
  }
  m.moving = false;
  if (!m.target && m.hp < m.def.hp && (m.healT = (m.healT || 0) + dt) > 1.5) { m.healT = 0; m.hp++; }   // lick its wounds
  if (!m.target && m.def.aggro && d < m.def.aggro && combatLevel() <= m.def.level * 2 && !afloat && !driving) m.target = player;
  if (m.target) {
    if (Math.hypot(m.x - m.sx, m.z - m.sz) > 45 || d > 40) { m.target = null; m.hp = m.def.hp; m.stuck = null; }     // gave up
    else if (d > m.reach - 0.4) m.moving = stepToward(m, player.x, player.z, m.def.speed, dt);
    else {
      face(m, player.x, player.z);
      if ((m.attackT -= dt) <= 0) {
        m.attackT = 2.4;
        if (lands(m.def.attack, level('Defence') + bonuses().defence)) hurtPlayer(1 + Math.floor(rand() * m.def.maxHit), m);
        else floatText(player, '0', 'miss');
        if (!player.fighting && !player.path && !player.activity) attack(m);      // fight back
      }
    }
  } else {
    // amble about near home
    if ((m.wanderT -= dt) <= 0) {
      m.wanderT = 3 + rand() * 6;
      const a = rand() * 6.283, r = rand() * (m.def.roam || 9);
      m.goal = { x: m.sx + Math.cos(a) * r, z: m.sz + Math.sin(a) * r };
    }
    if (m.goal) { m.moving = stepToward(m, m.goal.x, m.goal.z, m.def.speed * 0.4, dt); if (!m.moving) m.goal = null; }
  }
  m.y = standY(m.x, m.z);
  m.model.position.set(m.x, m.y, m.z);
  M.animateAnimal(m.model, time + m.sx, m.moving);

  // health bar while hurt or fighting
  if (m.hp < m.def.hp || m.target) {
    if (!m.bar) m.bar = UI.label('bar', '<div></div>');
    m.bar.firstChild.style.width = (100 * m.hp / m.def.hp) + '%';
    placeLabel(m.bar, m.x, m.y + m.h + 0.5, m.z);
  } else if (m.bar) m.bar.style.display = 'none';
}

function hurtPlayer(dmg, by) {
  state.hp -= dmg;
  floatText(player, dmg, 'hit');
  if (state.hp <= 0) {
    stopAll();
    if (afloat) { afloat = false; setAfloat(false); state.canoe = { x: canoe.x, z: canoe.z, turn: canoe.model.rotation.y }; document.getElementById('getout').classList.add('hidden'); }
    if (driving) getOut();
    for (const e of ents) if (e.type === 'mob') { e.target = null; if (e.def.hp) e.hp = e.def.hp; if (e.bar) e.bar.style.display = 'none'; }
    state.hp = maxHp();
    if (cave) leaveCave();
    player.x = START.x; player.z = START.z; player.y = standY(player.x, player.z);
    UI.log(`The ${by.name.toLowerCase()} got the better of you. You wake up back at the house, sore but in one piece.`, 'bad');
    UI.banner('Ouch', 'You wake up back at the house.');
  }
  refresh();
}

/* ====================================================================== */
/* The backpack, gear and the shop                                        */
/* ====================================================================== */

function eat(i) {
  const s = state.inv[i], it = ITEMS[s.id];
  if (state.hp >= maxHp()) return UI.log("You're not hurt, so you save it for later.");
  state.hp = Math.min(maxHp(), state.hp + it.heal);
  removeFromSlot(i, 1);
  UI.log(`You eat the ${it.name.toLowerCase()}. It does you good.`, 'good');
}
function removeFromSlot(i, n) { const s = state.inv[i]; s.n -= n; if (s.n <= 0) state.inv[i] = null; }

function equip(i) {
  const id = state.inv[i].id, slot = ITEMS[id].equip[0], old = state.gear[slot];
  state.inv[i] = old ? { id: old, n: 1 } : null;
  state.gear[slot] = id;
  UI.log(`You put on the ${ITEMS[id].name.toLowerCase()}.`.replace("put on the dell's bow", "string Dell's bow. Click game to shoot from a distance").replace('put on the pocket', 'ready your pocket').replace('put on the machete', 'ready the machete').replace('put on the bush', 'ready the bush'));
}
function unequip(slot) {
  if (freeSlots() === 0) return UI.log('Your backpack is full.', 'bad');
  addItem(state.gear[slot]); state.gear[slot] = null; refresh();
}

const sellPrice = (id) => Math.floor(ITEMS[id].value * 0.6);
function sell(i, all) {
  const s = state.inv[i], id = s.id;
  if (id === 'coins') return;
  const price = sellPrice(id), n = all ? countItem(id) : 1;
  if (price <= 0) return UI.log("Adam shakes his head. \"Can't use that.\"", 'say');
  if (all) removeItem(id, n); else removeFromSlot(i, 1);
  addItem('coins', price * n);
  UI.log(`You sell ${n > 1 ? n + ' × ' : 'the '}${ITEMS[id].name.toLowerCase()} for ${price * n} coins.`);
}

function buy(id, price) {
  if (countItem('coins') < price) return UI.log(`You need ${price} coins for that.`, 'bad');
  if (freeSlots() === 0) return UI.log('Your backpack is full.', 'bad');
  removeItem('coins', price); addItem(id, ITEMS[id].lot || 1);
  UI.log(`You buy the ${ITEMS[id].name.toLowerCase()}.`, 'good');
  refresh();
}

/* Build a campfire from a log, just in front of where you stand. */
function lightFire(logId) {
  const [need] = ITEMS[logId].burn;
  if (toolBonus('fire') < 0) return UI.log('You need a box of matches. Adam sells them.', 'bad');
  if (level('Firemaking') < need) return UI.log(`You need Firemaking level ${need} to get ${ITEMS[logId].name.toLowerCase()}s burning.`, 'bad');
  // try in front, then to each side, for a clear patch of dry ground
  const yaw = player.model.rotation.y;
  let place = null;
  for (const turn of [0, 0.8, -0.8, 1.6, -1.6, 3.14]) {
    const x = player.x + Math.sin(yaw + turn) * 1.8, z = player.z + Math.cos(yaw + turn) * 1.8;
    if (tileFree(x, z) && !ents.some(e => e.type !== 'mob' && Math.hypot(e.x - x, e.z - z) < 1.6)) { place = { x, z }; break; }
  }
  if (!place) return UI.log("There's no room for a fire here.", 'bad');
  stopAll();
  face(player, place.x, place.z);
  startActivity('light', { x: place.x, z: place.z, log: logId });
}

/* Making things. Open it by clicking a shaft, feather-work or stone in the
 * backpack. Each line of the list is something you can make right now. */
const ANY_LOG = ['oak_log', 'cedar_log', 'pine_log'];
const materialName = (id) => (id === 'anylog' ? 'logs (any kind)' : ITEMS[id].name.toLowerCase() + 's');
const have = (id) => (id === 'anylog' ? logCount() : countItem(id));
const canMake = (r) => Math.min(...Object.entries(r.needs).map(([id, n]) => Math.floor(have(id) / n)));
function make(r, times) {
  let made = 0;
  for (let i = 0; i < times && canMake(r) > 0; i++) {
    if (freeSlots() === 0 && !countItem(r.makes[0])) { UI.log('Your backpack is full.', 'bad'); break; }
    for (const [id, n] of Object.entries(r.needs)) { if (id === 'anylog') takeAny(ANY_LOG, n); else removeItem(id, n); }
    addItem(r.makes[0], r.makes[1]); made++;
  }
  if (!made) return;
  player.swingT = 0.5;
  addXp(r.skill || 'Crafting', r.xp * made);
  questEvent('made', { item: r.makes[0], n: made });
  const it = ITEMS[r.makes[0]], n = made * r.makes[1];
  UI.log(`You make ${n > 1 ? n + ' ' + it.name.toLowerCase().replace(/s$/, '').replace(/y$/, 'ie') + 's' : (/^[aeiou]/i.test(it.name) ? 'an ' : 'a ') + it.name.toLowerCase()}.`, 'good');
  refresh();
}
function openCrafting() {
  const lv = level('Crafting'), opts = [];
  const needText = (r) => Object.entries(r.needs).map(([id, n]) => `${n > 1 ? n + ' ' : ''}${id === 'anylog' ? 'log' : ITEMS[id].name.toLowerCase()}${n > 1 ? 's' : ''}`).join(' + ');
  const lines = [];
  for (const r of RECIPES) {
    const n = canMake(r);
    if (r.level > lv) { lines.push(`${r.name}: needs Crafting level ${r.level}.`); continue; }
    lines.push(`${r.name}: ${needText(r)}.`);
    if (n > 0) {
      opts.push({ label: `${r.name}`, fn: () => { make(r, 1); openCrafting(); } });
      if (n > 1) opts.push({ label: `${r.name} × ${Math.min(n, 20)}`, fn: () => { make(r, 20); openCrafting(); } });
    }
  }
  opts.push({ label: opts.length ? 'That will do.' : 'Nothing I can make yet.' });
  UI.dialog('Making things', `With a pocket knife and patience (Crafting level ${lv}):\n\n${lines.join('\n')}`, opts);
}

/* Cooking with Nana at her stove: stews, jellies, pudding and pie from what you bring in. */
function openKitchen() {
  const lv = level('Cooking'), opts = [], lines = [];
  const needText = (r) => Object.entries(r.needs).map(([id, n]) => `${n} ${ITEMS[id].name.toLowerCase().replace(/^raw /, '')}`.replace(/^1 (.*?)s?$/, '1 $1')).join(' + ');
  for (const r of KITCHEN) {
    const R = { ...r, skill: 'Cooking' }, n = canMake(R);
    if (r.level > lv) { lines.push(`${r.name}: needs Cooking level ${r.level}.`); continue; }
    lines.push(`${r.name}: ${needText(r)}.`);
    if (n > 0) {
      opts.push({ label: r.name, fn: () => { make(R, 1); openKitchen(); } });
      if (n > 1) opts.push({ label: `${r.name} × ${Math.min(n, 10)}`, fn: () => { make(R, 10); openKitchen(); } });
    }
  }
  opts.push({ label: opts.length ? 'That will do, Nana.' : "I'll go and find some." });
  UI.dialog('Nana', `"Wash your hands and tie on an apron. What have you brought me?" (Cooking level ${lv})\n\n${lines.join('\n')}`, opts);
}

/* Dragging in the backpack: put an item in another slot, swapping if it is taken. */
function moveItem(from, to) {
  const inv = state.inv;
  [inv[from], inv[to]] = [inv[to], inv[from]];
  refresh();
}

function invClick(i) {
  const s = state.inv[i]; if (!s) return;
  const it = ITEMS[s.id];
  if (UI.shopOpen()) sell(i, false);
  else if (it.heal) eat(i);
  else if (it.equip) equip(i);
  else if (it.burn) lightFire(s.id);
  else if (it.craft) openCrafting();
  else if (it.bait || it.lure) { state.tackle = s.id; UI.log(it.bait ? 'You put a worm on your hook.' : 'You tie the spinner on your line.'); }
  else UI.log(it.examine);
  refresh();
}

function invMenu(i, x, y) {
  const s = state.inv[i]; if (!s) return;
  const it = ITEMS[s.id], name = `<b>${it.name}</b>`, opts = [], act = (fn) => () => { fn(); refresh(); };
  if (UI.shopOpen() && s.id !== 'coins') {
    opts.push({ label: `Sell ${name} <span class="small">(${sellPrice(s.id)} coins)</span>`, fn: act(() => sell(i, false)) });
    if (countItem(s.id) > 1) opts.push({ label: `Sell all ${name}`, fn: act(() => sell(i, true)) });
  }
  if (it.heal) opts.push({ label: `Eat ${name}`, fn: act(() => eat(i)) });
  if (it.equip) opts.push({ label: `Wear ${name}`, fn: act(() => equip(i)) });
  if (it.burn) opts.push({ label: `Light a fire with ${name}`, fn: () => lightFire(s.id) });
  if (it.burn || it.craft || s.id === 'feather') opts.push({ label: `Make something with ${name}`, fn: () => openCrafting() });
  opts.push({ label: `Drop ${name}`, fn: act(() => { dropLoot(s.id, s.n, player.x, player.z); state.inv[i] = null; }) });
  opts.push({ label: `Examine ${name}`, fn: () => UI.log(it.examine) });
  UI.menu(x, y, it.name, opts);
}

/* ====================================================================== */
/* People and quests                                                      */
/* ====================================================================== */

const stage = (id) => state.quests[id] || 0;
function setStage(id, s) {
  state.quests[id] = s;
  if (s === 1) { UI.banner('New quest', QUEST_NAMES[id]); UI.log(`New quest: ${QUEST_NAMES[id]}`, 'quest'); if (QUESTS[id].start) QUESTS[id].start(); }
  if (s === DONE) { UI.banner('Quest complete!', QUEST_NAMES[id]); UI.log(`Quest complete: ${QUEST_NAMES[id]}`, 'quest'); }
  refresh();
}

/* Count something for a quest, and say so when the target is reached. */
function bump(key, target, doneText) {
  const n = state.counts[key] = (state.counts[key] || 0) + 1;
  if (n === target) UI.log(doneText, 'quest');
  else if (n < target) UI.log(`${n} of ${target}.`, 'quest');
}
const count = (key) => state.counts[key] || 0;
const cookedFish = () => Object.keys(COOKING).reduce((n, id) => n + countItem(id), 0);      // any cooked fish or game
const logCount = () => countItem('oak_log') + countItem('cedar_log') + countItem('pine_log');
function takeAny(ids, n) {
  for (const id of ids) { const k = Math.min(n, countItem(id)); removeItem(id, k); n -= k; }
}

/* Each quest: who gives it, what they say, when it is finished, the reward.
 * `after` = another quest that must be finished first.                    */
const QUESTS = {
  supper: {
    npc: 'granddad',
    offer: "I've got the smoker going but nothing to put on it. Catch three fish, cook them on the smoker by the deck, and bring them to me. Any of the ponds will do, and there's a spot on the river just below the house. Rabbit or turkey off the smoker is fine too.",
    accept: "I'll catch supper.",
    remind: "Three cooked fish, that's all I ask. Click a fishing spot, then cook what you catch on the smoker.",
    ready: () => cookedFish() >= 3,
    finish() { takeAny(Object.keys(COOKING), 3); give('coins', 60); addXp('Cooking', 150); },
    done: "Now that's supper! Here's a little something, and you've learned your way around a smoker too.",
    journal: (s) => s === DONE ? 'You cooked supper for Granddad.' : s ? `Bring Granddad 3 cooked fish (cooked rabbit or turkey will do). You have ${Math.min(3, cookedFish())}.` : 'Talk to Granddad by the house.',
  },
  wood: {
    npc: 'granddad', after: 'supper',
    offer: "Cold weather's coming and the woodpile is low. Bring me eight logs. Oaks are easiest; they're thick in the woods north and east of here.",
    accept: "I'll cut some firewood.",
    remind: "Eight logs. Any kind will burn.",
    ready: () => logCount() >= 8,
    finish() { takeAny(['oak_log', 'cedar_log', 'pine_log'], 8); give('good_axe'); addXp('Woodcutting', 200); },
    done: "That'll keep us warm. That old hatchet is worn out. Take my good axe, you've earned it.",
    journal: (s) => s === DONE ? 'You filled the woodpile. Granddad gave you his good axe.' : s ? `Bring Granddad 8 logs. You have ${Math.min(8, logCount())}.` : 'Granddad has more chores once supper is done.',
  },
  dogs: {
    npc: 'granddad', after: 'supper',
    offer: "The dogs have wandered off again, all five of them. One's by the barns, one down at the pecan orchard, one out at Mark's pond, and who knows about the rest. Find them and send them home.",
    accept: "I'll round them up.",
    remind: () => `Still missing ${5 - state.dogs.reduce((a, b) => a + b, 0)}. Click a dog and send it home.`,
    ready: () => state.dogs.every(d => d),
    finish() { give('coins', 100); give('gloves'); },
    done: "All five, home and fed. Good work. These gloves will save your hands.",
    journal: (s) => s === DONE ? 'All five dogs are home.' : s ? `Find the dogs and send them home: ${state.dogs.reduce((a, b) => a + b, 0)} of 5.` : 'Granddad has more chores once supper is done.',
  },
  mark: {
    npc: 'mark',
    offer: "You know why they call this Mark's pond? I once caught a hundred fish here in a single day. A hundred! Tell you what: catch ten out of this pond and I'll know you're serious.",
    accept: "Ten fish. Watch me.",
    remind: () => `${count('markFish')} down. Ten out of this pond, mind, not some other one.`,
    ready: () => count('markFish') >= 10,
    finish() { give('spinning_rod'); addXp('Fishing', 300); },
    done: "Ten already? Well, I'll be. Here, take my spinning rod. You'll get to a hundred faster than I did.",
    journal: (s) => s === DONE ? "You proved yourself at Mark's pond." : s ? `Catch 10 fish in Mark's pond: ${Math.min(10, count('markFish'))} of 10.` : "Talk to Mark at his pond, out east.",
  },
  varmints: {
    npc: 'adam',
    offer: "Raccoons are stripping the pecan orchard, out west past the pasture. They've had half the crop already. Run off five of them and I'll make it worth your while. Mind your fingers, they bite.",
    accept: "I'll deal with the raccoons.",
    remind: () => `${count('raccoons')} of five so far. They're thick around the pecan trees.`,
    ready: () => count('raccoons') >= 5,
    finish() { give('machete'); give('coins', 80); },
    done: "The orchard thanks you. Take this machete, and here's eighty for your trouble.",
    journal: (s) => s === DONE ? 'You ran the raccoons out of the orchard.' : s ? `Run off 5 raccoons in the pecan orchard: ${Math.min(5, count('raccoons'))} of 5.` : 'Adam the ranch hand has a job for someone brave. His house is the furthest west.',
  },
  car: {
    npc: 'ranger',
    offer: "Folks say there's an old car rusting away up on the overlook, east of here where the hill drops to the river. No road ever went up there. Would you go and see if it's true?",
    accept: "I'll go look.",
    remind: () => stage('car') === 1 ? "The overlook is the steep wooded hill to the east. Look for the car near the top." : "Old Blackjack dens up near that car. Be ready before you go: good food and a real blade.",
    talk(s) {
      if (s === 2) {
        setStage('car', 3);
        return "So it's real! Nobody knows how it got there. But listen, I found tracks while you were gone. Bear tracks, the biggest I've ever seen. Old Blackjack has moved in up there. Somebody has to deal with him. Eat well first.";
      }
    },
    ready: () => stage('car') === 4,
    finish() { give('ranger_hat'); give('coins', 300); addXp(state.style, 400); },
    done: "You beat Old Blackjack? I'd not have believed it. The forest is safer for it. Wear this hat, you've earned it.",
    journal: (s) => s === DONE ? 'You found the old car and beat Old Blackjack.' : s === 1 ? 'Find the old car on the overlook, on the hill to the east.'
      : s === 2 ? 'Tell Ranger Hale about the car.' : s === 3 ? 'Beat Old Blackjack, the black bear near the old car.' : s === 4 ? 'Tell Ranger Hale that Old Blackjack is beaten.'
      : 'Ranger Hale, by the red gate up north, is curious about something.',
  },
};
const cabinNeeds = () => { const c = cabinState(), S = CABIN[c.stage]; return S ? `${S.name}: ${c.placed} of ${S.n} ${materialName(S.need)} (Building level ${S.level})` : 'finished'; };
Object.assign(QUESTS, {
  cabin: {
    npc: 'granddad', after: 'wood',
    offer: "You know the Prettiest Place in Oklahoma? Up on the bluff east of here, where you could see the whole bend of the river before it grew over. I staked out a cabin up there forty years ago and never laid a stone. I'm too old to build it now. You're not. It wants a stone footing, log walls, a pine roof, and cedar for the door and porch. You'll need to know what you're doing first, so mend some fence until your hands learn it.",
    accept: "I'll build your cabin.",
    remind: () => `Still at it? Next is ${cabinNeeds()}. Carry the stuff up and click the site. River rocks for stone; the overlook is all pine and cedar.`,
    ready: () => cabinState().stage >= CABIN.length,
    finish() { give('coins', 400); addXp('Building', 600); give('pie', 2); },
    done: "You built it. And you cut the view back open. I have looked at that spot in my head for forty years. It's yours, you hear? Sleep up there whenever you like. Nana sent pie.",
    journal: (s) => s === DONE ? 'You built the cabin at the Prettiest Place in Oklahoma. You can rest there.' : s ? (cabinState().stage >= CABIN.length ? 'The cabin is built. Tell Granddad.' : `Build the cabin at the Prettiest Place (on the bluff to the east). Next is ${cabinNeeds()}. Mend sagging fences to raise Building.`) : 'Granddad has more chores once the woodpile is full.',
  },
  fireflies: {
    npc: 'nana',
    offer: "When your daddy was little the power went out every time it stormed, and the children would not sleep without a light. So I would send them out with a jar. A dozen fireflies will light a bedroom all night long. Take the jar. They come up out of the grass after dark, all round the yard. Bring me ten.",
    accept: "I'll fill the jar.",
    start() { give('jar'); },
    remind: () => isNight() ? `${countItem('firefly')} so far? Ten makes a proper night light. They are thick out by the fence.` : "They won't show till dark, sugar. Come sit a while, or come back after sunset.",
    ready: () => countItem('firefly') >= 10,
    finish() { removeItem('firefly', countItem('firefly')); give('pie', 3); give('coins', 40); addXp('Foraging', 150); },
    done: "Oh, look at them go. That is just how I remember it. We will let them out in the morning. Now, you take this pie, and don't tell your granddad there was a second one.",
    journal: (s) => s === DONE ? "You filled Nana's jar with fireflies." : s ? `Catch 10 fireflies after dark and bring them to Nana. You have ${Math.min(10, countItem('firefly'))}.` : 'Nana, in the kitchen of the main house, remembers how the children used to light their rooms.',
  },
  hunt: {
    npc: 'dell',
    offer: "Adam says you have been running rabbits down with a pocket knife. Lord. Here, this is a bow I made, and a dozen arrows. String it, hold it ready, and shoot from back where the animal has not seen you: the first arrow is the one that counts. You can pull most of your arrows back out afterwards. Bring down a turkey and a deer with it and I will call you a hunter.",
    accept: "Show me how it's done.",
    start() { give('bow'); give('arrow', 12); },
    remind: () => `${count('bowTurkey') ? 'You have your turkey.' : 'Turkeys feed in the pasture west of here.'} ${count('bowDeer') ? 'You have your deer.' : 'Deer keep to the edge of the woods.'} When you run low, whittle shafts from a log and fletch them with turkey feathers. Click a feather in your pack.`,
    ready: () => count('bowTurkey') >= 1 && count('bowDeer') >= 1,
    finish() { give('arrow', 20); give('coins', 120); addXp('Hunting', 250); },
    done: "A turkey and a deer, and I will bet neither one heard you. That is hunting. Here are some more arrows. If you ever find an old stone point, tie it on a shaft: nothing I can make flies as true.",
    journal: (s) => s === DONE ? 'Dell taught you to hunt with a bow.' : s ? `With Dell's bow, bring down a turkey (${count('bowTurkey') ? 'done' : 'not yet'}) and a deer (${count('bowDeer') ? 'done' : 'not yet'}).` : 'Dell, the old ranch hand, sits by the equipment shed. He knows more about hunting than anybody.',
  },
  dig: {
    npc: 'wren',
    offer: "You are from the ranch house? Good, I could use the hands. People lived on this bend for a very long time, and what they dropped is still in the ground. Take this trowel. Work one of my squares, slowly, and bring me three pottery sherds and one arrowhead. I write down where each came from, and then they stay with the ranch, where they belong.",
    accept: "I'll dig carefully.",
    start() { give('trowel'); },
    remind: () => `Sherds: ${Math.min(3, countItem('sherd'))} of 3. Arrowhead: ${Math.min(1, countItem('arrowhead'))} of 1. Arrowheads are scarce, so be patient. The cut banks along the river are worth a look too.`,
    ready: () => countItem('sherd') >= 3 && countItem('arrowhead') >= 1,
    finish() { give('fine_trowel'); give('coins', 100); addXp('Archaeology', 250); },
    done: "Look at that. Cord-marked, every one, and the point is as sharp as the day it was made. I have them drawn and written up; they are yours to keep. Take my old trowel, it finds things. And keep looking: there are older things in this ground than arrowheads.",
    journal: (s) => s === DONE ? 'You helped Dr. Wren record what the river left.' : s ? `Dig up 3 pottery sherds (${Math.min(3, countItem('sherd'))}) and an arrowhead (${Math.min(1, countItem('arrowhead'))}) for Dr. Wren.` : 'An archaeologist is camped in the pasture west of the compound, along the two-track.',
  },
});

/* ---------- the story: three kinds of quest, and who sends you to whom ----------
 * tier   1 beginner (teaches a skill, hands over a tool), 2 intermediate (needs
 *        some skill, pays well), 3 advanced (needs a lot, pays enormously)
 * needs  skill levels you must have before the person will ask you
 * next   what they say as they send you on;  then = the quests that points to
 * reward shown in the Quests tab
 * on     things the quest counts while it is under way (fish caught, game killed...) */
function questEvent(type, d) {
  for (const [id, q] of Object.entries(QUESTS)) if (stage(id) > 0 && stage(id) < DONE && q.on && q.on[type]) q.on[type](d);
}
/* Add to a running total, and say so once when it reaches the target. */
function tally(key, add, target, doneText, every = 0) {
  const was = count(key), now = state.counts[key] = was + add;
  if (was < target && now >= target) UI.log(doneText, 'quest');
  else if (every && now < target && Math.floor(now / every) > Math.floor(was / every)) UI.log(`${Math.floor(now / every) * every} of ${target}.`, 'quest');
}
const has = (id, n) => Math.min(n, countItem(id));
const everySkill = (xp) => { for (const sk of SKILLS) addXp(sk, xp); };

Object.assign(QUESTS, {
  /* ----- beginner ----- */
  fence: {
    npc: 'adam', after: 'wood',
    offer: "You're the one who filled the woodpile? Then you can swing an axe, and I've got fence down from here to the river. Look for the posts that lean with the wire hanging slack. Carry a log, click the post, and you cut a new one and pull it tight. Mend three for me.",
    accept: "I'll mend your fence.",
    remind: () => `${Math.min(3, count('fences'))} of three mended. You need a log in your pack for each post. There are sagging stretches all along the pasture fences.`,
    on: { fence() { bump('fences', 3, 'Three stretches mended. Adam will be glad of it.'); } },
    ready: () => count('fences') >= 3,
    finish() { give('toolbox'); give('coins', 50); addXp('Building', 120); },
    done: "Tight as a banjo string. That's Building, and it's worth getting good at: Granddad has plans for somebody who can build. Take this toolbox. You'll want it sooner than you think.",
    journal: (s) => s === DONE ? "You mended Adam's fence and learned to build." : s ? `Mend 3 sagging fences for Adam (a log and an axe each): ${Math.min(3, count('fences'))} of 3.` : 'Adam, at the furthest house west, needs somebody who can swing an axe.',
  },
  truck: {
    npc: 'adam', after: 'fence',
    offer: "That toolbox is for the truck. She's parked by the carport with the keys in her. Click her to climb in, click where you want to go, and press E to get out. Keep to the red dirt roads: rough ground shakes her to pieces, and when she quits you click her to fix her. Take her for a good run, six hundred metres or so, and bring her back in one piece. Or in pieces, I'm not particular.",
    accept: "I'll take her for a run.",
    remind: () => `You've done about ${Math.min(600, Math.round(count('driven')))} of 600 metres. The truck is by the carport. Roads are kinder to her than pasture.`,
    on: { drive(d) { tally('driven', d.metres, 600, 'That is a good run. Adam will want to know she still goes.'); } },
    ready: () => count('driven') >= 600,
    finish() { give('pickaxe'); give('coins', 60); addXp('Driving', 150); },
    done: "Still running? Then you drive better than I do. There's an old pickaxe that rides behind the seat. Keep it. The grey rocks along the river break up into good building stone, and there's iron in the hills.",
    journal: (s) => s === DONE ? 'You learned to drive the ranch truck. Adam gave you a pickaxe.' : s ? `Drive the truck 600 metres: ${Math.min(600, Math.round(count('driven')))} so far. It is parked by the carport.` : 'Adam will show you the truck once his fence is mended.',
  },
  canoe: {
    npc: 'mark',
    offer: "See that red canoe at the landing below the house? Been in the family longer than I have. Nobody knows this ranch until they've seen it from the water. Click the canoe to push off, click the water to paddle, and press E at a bank to step out. Paddle a good five hundred metres of river and come tell me what you saw.",
    accept: "I'll take the canoe out.",
    remind: () => `About ${Math.min(500, Math.round(count('paddled')))} of 500 metres. The canoe is at the landing on the river, just below the main house.`,
    on: { paddle(d) { tally('paddled', d.metres, 500, 'That is five hundred metres of river. Mark will want to hear about it.'); } },
    ready: () => count('paddled') >= 500,
    finish() { give('spinner', 3); give('coins', 40); addXp('Canoeing', 150); },
    done: "Different place from down there, isn't it? Here, some spinners. There are fish out in the deep channel you will never reach from the bank, big flatheads. You can only get a line to them from the canoe.",
    journal: (s) => s === DONE ? 'You learned to paddle the red canoe.' : s ? `Paddle the red canoe 500 metres: ${Math.min(500, Math.round(count('paddled')))} so far. It is at the landing below the house.` : "Mark, at his pond out east, says nobody knows the ranch until they've seen it from the river.",
  },

  stew: {
    npc: 'nana', after: 'fireflies',
    offer: "You have been living on fried fish and it shows. Come cook with me. Bring me a rabbit, dressed but not cooked, and three wild onions. They come up along the path to the Prettiest Place, you will smell them. We will put a stew on, and I will show you how the kitchen works.",
    accept: "I'll bring a rabbit and onions.",
    remind: () => count('stewMade') ? "That stew is ready, sugar. Sit down." : `Rabbit ${has('raw_rabbit', 1)} of 1, wild onions ${has('wild_onion', 3)} of 3. When you have them, ask to cook with me.`,
    on: { made(d) { if (d.item === 'stew') tally('stewMade', d.n, 1, 'The stew is on. Nana is setting the table.'); } },
    ready: () => count('stewMade') >= 1,
    finish() { give('berry_jelly', 2); give('coins', 30); addXp('Cooking', 150); addXp('Foraging', 100); },
    done: "Now that is a meal. Anything that grows on this place, you bring it in and we will make something of it: plums and muscadines for jelly, persimmons for pudding, pecans for pie. Here are two jars of last summer's blackberry.",
    journal: (s) => s === DONE ? 'You made rabbit stew with Nana. She will cook with you any time.' : s ? (count('stewMade') ? 'The stew is made. Talk to Nana.' : `Bring Nana a raw rabbit (${has('raw_rabbit', 1)}) and 3 wild onions (${has('wild_onion', 3)}), then choose "Cook something with Nana". Onions grow along the path to the Prettiest Place.`) : 'Nana thinks you are not eating right.',
  },

  /* ----- intermediate ----- */
  dinner: {
    npc: 'nana', after: 'fireflies',
    tease: "I would dearly love to put on a proper Sunday dinner, sugar, but it wants a cook who will not burn it.",
    offer: "The whole family is coming Sunday and I mean to feed them right. I need three grilled bass, two venison steaks, and twenty pecans for the pies. Cooked, mind you, on the smoker. I'm not cleaning fish at my age.",
    accept: "I'll bring Sunday dinner.",
    remind: () => `Grilled bass ${has('bass', 3)} of 3, venison steaks ${has('venison', 2)} of 2, pecans ${has('pecans', 20)} of 20. Bass like a lure, and they keep to the shady banks.`,
    ready: () => countItem('bass') >= 3 && countItem('venison') >= 2 && countItem('pecans') >= 20,
    finish() { removeItem('bass', 3); removeItem('venison', 2); removeItem('pecans', 20); give('jacket'); give('pie', 4); addXp('Cooking', 900); },
    done: "Now that is a table. Your granddad wore this canvas jacket for thirty years of feeding cattle in the cold, and it has thirty more in it. He wants you to have it. And take some pie.",
    journal: (s) => s === DONE ? "You put Sunday dinner on Nana's table." : s ? `Bring Nana 3 grilled bass (${has('bass', 3)}), 2 venison steaks (${has('venison', 2)}) and 20 pecans (${has('pecans', 20)}).` : 'Nana wants to put on a proper Sunday dinner.',
  },
  winter: {
    npc: 'dell', after: 'hunt',
    tease: "The smokehouse wants filling before the cold, but that is work for a hunter who makes his own arrows.",
    offer: "The smokehouse is empty and winter is not far off. Four deer and four turkeys would see this place through to spring. With the bow, mind: a gun-shy herd is no use to anybody. You will go through arrows, so make your own.",
    accept: "I'll fill the smokehouse.",
    remind: () => `Deer ${Math.min(4, count('winterDeer'))} of 4, turkeys ${Math.min(4, count('winterTurkey'))} of 4, all with the bow. Whittle shafts from a log and fletch them with turkey feathers.`,
    on: { kill(d) {
      if (!d.bow) return;
      if (d.kind === 'deer') bump('winterDeer', 4, 'Four deer for the smokehouse.');
      if (d.kind === 'turkey') bump('winterTurkey', 4, 'Four turkeys for the smokehouse.');
    } },
    ready: () => count('winterDeer') >= 4 && count('winterTurkey') >= 4,
    finish() { give('boots'); give('arrow', 40); give('coins', 150); addXp('Hunting', 1000); },
    done: "That will do it. Nobody on this place goes hungry this winter, and that is your doing. These snake boots were mine. Where you will be hunting next, you will want them.",
    journal: (s) => s === DONE ? 'You filled the smokehouse for winter.' : s ? `With the bow, bring down 4 deer (${Math.min(4, count('winterDeer'))}) and 4 turkeys (${Math.min(4, count('winterTurkey'))}).` : 'Dell is worried about the empty smokehouse.',
  },
  older: {
    npc: 'wren', after: 'dig',
    tease: "There are older things here than arrowheads, but they sit deep, and it takes a practised hand to know one from a rock.",
    offer: "Arrowheads are a thousand years old, give or take. But people were hunting this valley with spears ten thousand years before anyone here drew a bow. Their points are long and heavy and very, very scarce. Find me one. I only want to draw it and write it down; it stays with you.",
    accept: "I'll find a spear point.",
    remind: "A spear point: long, heavy, flaked along both edges. Keep working the squares and the cut banks. It may take a good while.",
    ready: () => countItem('spear_point') >= 1,
    finish() { give('coins', 300); addXp('Archaeology', 1600); },
    done: "Oh. Oh, look at it. Hold it up to the light. Eight thousand years, maybe more, and you are the first person to touch it since it was lost. I have it drawn. Keep it somewhere safe.",
    journal: (s) => s === DONE ? 'You found a spear point far older than the arrowheads.' : s ? `Dig up a spear point for Dr. Wren to record. You have ${has('spear_point', 1)}.` : 'Dr. Wren believes there are much older things in the ground.',
  },

  /* ----- advanced ----- */
  hundred: {
    npc: 'mark', after: 'mark',
    tease: "A hundred in a day. I still say nobody will ever do it again.",
    offer: "All right. You can fish, I'll grant you. So here it is: a hundred, out of my pond, same as I did. I won't hold you to one day, I'm not cruel. But a hundred, counted, and none from anywhere else.",
    accept: "A hundred. Start counting.",
    remind: () => `${Math.min(100, count('hundredFish'))} of a hundred. Keep worms and a lure both on you, and empty your pack before you start.`,
    on: { fish(d) { if (d.mark) tally('hundredFish', d.n, 100, "One hundred fish out of Mark's pond. Go and tell him.", 10); } },
    ready: () => count('hundredFish') >= 100,
    finish() { give('lucky_rod'); give('coins', 500); addXp('Fishing', 6000); },
    done: "A hundred. I counted every one from this chair and I still don't believe it. Forty years I've told that story and now it's yours to tell. Take the rod. The real one, the one I used that day.",
    journal: (s) => s === DONE ? "You caught a hundred fish out of Mark's pond, like Mark before you." : s ? `Catch 100 fish in Mark's pond: ${Math.min(100, count('hundredFish'))} of 100.` : 'Mark has one more bet, for a real fisherman.',
  },
  river: {
    npc: 'mark', after: ['canoe', 'mark'],
    tease: "There are things in that river I would not tell a beginner about.",
    offer: "There are fish in that river older than you. Gar as long as a paddle, lying in the deep holes. Flatheads out in the channel that have broken every line I ever put on them. Bring three of each to the bank and you will have done what I never could. You will need the canoe for the flatheads.",
    accept: "I'll bring them in.",
    remind: () => `Gar ${Math.min(3, count('riverGar'))} of 3, flatheads ${Math.min(3, count('riverFlathead'))} of 3. Gar lie in the deep holes. Flatheads are only in the channel, from the canoe.`,
    on: { fish(d) {
      if (d.kind === 'gar') tally('riverGar', d.n, 3, 'Three gar.', 1);
      if (d.kind === 'flathead') tally('riverFlathead', d.n, 3, 'Three flatheads.', 1);
    } },
    ready: () => count('riverGar') >= 3 && count('riverFlathead') >= 3,
    finish() { give('coins', 800); addXp('Fishing', 5000); addXp('Canoeing', 2500); },
    done: "Three and three. I have fished that river sixty years and never did it. You know that water better than anybody alive now, and I include myself.",
    journal: (s) => s === DONE ? 'You brought the river monsters to the bank.' : s ? `Catch 3 gar (${Math.min(3, count('riverGar'))}) and 3 flathead catfish (${Math.min(3, count('riverFlathead'))}). Flatheads only bite from the canoe.` : 'Mark knows what lies in the deep water.',
  },
  cats: {
    npc: 'dell', after: 'winter',
    tease: "Something up on the overlook has been taking fawns. It is no job for a learner.",
    offer: "Something has been taking fawns up on the overlook, and I have seen the tracks: a bobcat, a big one, and coyotes running behind to clean up. I am too slow for that hill now. Take the bow. One bobcat and three coyotes. They will come at you, so do not miss the first shot.",
    accept: "I'll go up the hill.",
    remind: () => `Bobcat ${Math.min(1, count('catsBobcat'))} of 1, coyotes ${Math.min(3, count('catsCoyote'))} of 3, with the bow. Eat before you go, and wear the boots.`,
    on: { kill(d) {
      if (!d.bow) return;
      if (d.kind === 'bobcat') bump('catsBobcat', 1, 'The bobcat is down.');
      if (d.kind === 'coyote') bump('catsCoyote', 3, 'Three coyotes.');
    } },
    ready: () => count('catsBobcat') >= 1 && count('catsCoyote') >= 3,
    finish() { give('flint_arrow', 30); give('coins', 600); addXp('Hunting', 6000); },
    done: "I heard them singing every night for a month, and last night, nothing. The deer will come back to that hill now. I have been saving these: stone points off this very ranch, on the best shafts I ever made. There is nothing more I can teach you.",
    journal: (s) => s === DONE ? 'You cleared the overlook of what was hunting it.' : s ? `With the bow, bring down a bobcat (${Math.min(1, count('catsBobcat'))}) and 3 coyotes (${Math.min(3, count('catsCoyote'))}).` : 'Dell has seen tracks on the overlook.',
  },
  axe: {
    npc: 'wren', after: 'older',
    tease: "There is one thing in this ground I have looked for through nine summers.",
    offer: "The people who lived on this bend cleared their fields with axes of ground and polished stone. Each one took weeks to make, and they were handed down like heirlooms. One was lost here. I have found the chips from sharpening it and never the axe. You have the hands for this now. Find it.",
    accept: "I'll find the axe.",
    remind: "A stone axe head: smooth, heavy, polished, with a ground edge. It is the rarest thing in this ground. Do not lose heart.",
    ready: () => countItem('stone_axe') >= 1,
    finish() { give('coins', 1500); addXp('Archaeology', 8000); },
    done: "Nine summers. Nine. And there it is in your hand. Feel the edge: somebody ground that on a river rock, a little every evening, for a month. I will write this up and your name goes on it beside mine. It belongs here, with you.",
    journal: (s) => s === DONE ? 'You found the stone axe Dr. Wren searched nine summers for.' : s ? `Dig up the stone axe head. You have ${has('stone_axe', 1)}.` : 'Dr. Wren has one last thing to find.',
  },
  ranch: {
    npc: 'granddad',
    offer: "Sit down a minute. I have watched you this whole time. You fed us, kept us warm, built my cabin, and done things on this place that I only ever heard stories about. Everybody here says the same of you. So I have one more thing to ask, and it is not a chore. Walk up to the Prettiest Place with me in your mind, look at all of it, and tell me you will look after it.",
    accept: "I'll look after it, Granddad.",
    remind: "Go on up to the cabin and look at it all. Then come back and tell me.",
    start() { state.counts.sawRanch = 0; },
    ready: () => count('sawRanch') >= 1,
    finish() { give('coins', 2500); give('pie', 5); everySkill(2000); },
    done: "Then it is settled. The ranch is yours. Not on paper yet, Nana will see to the paper. But it is yours, and it has been since the day you came up the road. Now go on, there's daylight left.",
    journal: (s) => s === DONE ? 'Granddad has given the ranch into your keeping.' : s ? (count('sawRanch') ? 'You have looked over the ranch. Go back to Granddad.' : 'Go up to your cabin at the Prettiest Place and rest there a while.') : 'When you have done right by everyone on the ranch, Granddad will have one last thing to say.',
  },
});
QUESTS.ranch.after = Object.keys(QUESTS).filter(id => id !== 'ranch');
QUESTS.mark.on = { fish(d) { if (d.mark) for (let i = 0; i < d.n; i++) bump('markFish', 10, 'That makes ten. Mark will want to hear about it.'); } };
QUESTS.car.finish = () => { give('ranger_hat'); give('bush_hook'); give('coins', 600); addXp(state.style, 4000); };
QUESTS.car.done = "You beat Old Blackjack? I'd not have believed it. The forest is safer for it. Wear this hat, you've earned it. And take this bush hook: it has cleared more of this forest than any man.";
QUESTS.car.tease = "There is something up on the overlook I want looked at, but that hill is no place for anyone who cannot fight.";
QUESTS.varmints.finish = () => { give('machete'); give('coins', 80); addXp(state.style, 500); };
QUESTS.varmints.tease = "Something is at my pecans, and it bites.";
QUESTS.mark.tease = "Everybody who comes out here says they can fish.";
QUESTS.cabin.finish = () => { give('coins', 400); addXp('Building', 600); give('pie', 2); give('felling_axe'); };
QUESTS.cabin.done += " And this is my felling axe. I cut the first road into this place with it.";
QUESTS.cabin.tease = "I have a job in mind that I have waited forty years on, and I will wait until you can do it right.";
QUESTS.mark.journal = ((old) => (s) => s ? old(s) : 'Mark, at his pond out east, has a bet for you.')(QUESTS.mark.journal);

/* tier, levels needed, the send-off, who it points to, and the reward as the Quests tab shows it */
const STORY = {
  supper:    [1, null, "When you've a minute, ask me about the woodpile. And look in on Nana in the kitchen. She's been asking after you.", ['wood', 'fireflies'], '60 coins, Cooking experience'],
  wood:      [1, null, "Adam has fence down all over and could use a hand that knows an axe. His house is the furthest west. And those fool dogs are out again, so ask me about them.", ['fence', 'dogs'], 'A good axe'],
  fireflies: [1, null, "Now go and see Dell, by the equipment shed. He taught your daddy to hunt and he has been wanting to teach you. And come back hungry: I mean to teach you to cook.", ['hunt', 'stew'], "Nana's pecan pie"],
  stew:      [1, null, "When you can cook a little, I have a Sunday dinner to put on.", ['dinner'], '2 jars of blackberry jelly, Cooking and Foraging experience'],
  fence:     [1, null, "Next I'll show you the truck. Ask me when you're ready.", ['truck'], 'A toolbox'],
  truck:     [1, null, "Mark keeps a red canoe at the landing. Go see him at his pond out east: that's the other way to get around this place.", ['canoe'], 'A pickaxe'],
  dogs:      [1, null, "One of them was out at Mark's pond, wasn't he? Mark is out there most days. Ask him about the canoe.", ['canoe'], 'Work gloves, 100 coins'],
  hunt:      [1, null, "There is a woman digging in the west pasture, a Dr. Wren. She knows all about those stone points. Go and see her.", ['dig', 'winter'], 'A bow and arrows'],
  dig:       [1, null, "The cut banks along the river are best reached by water. Mark, at the east pond, can put you in the red canoe.", ['canoe', 'older'], "Dr. Wren's trowel"],
  canoe:     [1, null, "When your fishing is up to it, come back to me. I have a bet for you.", ['mark'], 'Spinner lures'],
  mark:      [2, { Fishing: 5 }, "Adam is losing his pecans to raccoons, if you can handle yourself. And when you can really fish, come back and we will talk about the hundred.", ['varmints', 'hundred', 'river'], 'A spinning rod'],
  varmints:  [2, { Attack: 5, Strength: 5 }, "If you liked that, Ranger Hale up at the red gate has something worse on his mind. Get strong first.", ['car'], 'A machete, 80 coins'],
  dinner:    [2, { Cooking: 10, Fishing: 10 }, "Dell says the smokehouse is empty for winter. He would be glad of the help.", ['winter'], "Granddad's canvas jacket"],
  winter:    [2, { Hunting: 8, Crafting: 5 }, "There are cats and coyotes up on the overlook. When you are a real hunter, come back to me.", ['cats'], 'Snake boots, 40 arrows'],
  cabin:     [2, { Building: 5, Woodcutting: 10 }, "There is one more thing I mean to ask you, when you have done right by everybody else on this place.", ['ranch'], 'A felling axe, 400 coins, and a cabin of your own'],
  older:     [2, { Archaeology: 15 }, "There is a polished stone axe somewhere in this ground. When you are good enough, come and ask me about it.", ['axe'], '300 coins, a lot of Archaeology experience'],
  car:       [3, { Attack: 15, Strength: 15, Defence: 12 }, "Your granddad will want to hear about this.", ['ranch'], "The ranger's hat, a bush hook, 600 coins"],
  hundred:   [3, { Fishing: 25 }, "Go and tell your granddad. He was there the first time.", ['ranch'], "Mark's own rod, the best there is"],
  river:     [3, { Fishing: 30, Canoeing: 15 }, "Tell your granddad. He will not believe it either.", ['ranch'], '800 coins, a great deal of Fishing and Canoeing experience'],
  cats:      [3, { Hunting: 20 }, "Go and tell your granddad the hill is quiet.", ['ranch'], '30 stone-tipped arrows, 600 coins'],
  axe:       [3, { Archaeology: 25 }, "Show it to your granddad. It was on his land all along.", ['ranch'], '1,500 coins, a great deal of Archaeology experience'],
  ranch:     [3, null, '', [], 'The ranch'],
};
const QUEST_ORDER = Object.keys(STORY);
for (const [id, [tier, needs, next, then, reward]] of Object.entries(STORY)) Object.assign(QUESTS[id], { tier, needs, next, then, reward });
const text = (t) => (typeof t === 'function' ? t() : t);
const questsOf = (npcId) => Object.entries(QUESTS).filter(([, q]) => q.npc === npcId);
const available = ([id, q]) => stage(id) === 0 && [].concat(q.after || []).every(a => stage(a) === DONE);
const lacking = (q) => Object.entries(q.needs || {}).filter(([sk, lv]) => level(sk) < lv);       // skills not yet high enough
const offered = (e) => available(e) && !lacking(e[1]).length;
const needText = (q) => lacking(q).map(([sk, lv]) => `${sk} level ${lv} (you are ${level(sk)})`).join(', ').replace(/, ([^,]*)$/, ' and $1');
const active = ([id]) => stage(id) > 0 && stage(id) < DONE;

function talkTo(npc) {
  face(npc, player.x, player.z);
  // Granddad hands over a starting kit the first time.
  if (npc.id === 'granddad' && !state.kit) {
    state.kit = true;
    give('hatchet'); give('cane_pole'); give('matches'); give('worms', 12); give('spinner', 1); state.tackle = 'worms'; state.gear.weapon = 'knife';
    refresh();
    return UI.dialog(npc.name, `There you are, ${state.look ? state.look.name : 'kid'}! Glad you came out to the ranch. Here: my old hatchet, a cane pole with a can of worms and a spinner, a box of matches, and keep this pocket knife on your belt. That's all anybody needs out here.\n\nClick things to use them. Right-click to see everything you can do.`,
      [{ label: 'Thanks, Granddad. What needs doing?', fn: () => talkTo(npc) }, { label: "I'll have a look around." }]);
  }
  const mine = questsOf(npc.id);
  for (const [id, q] of mine) {                          // anything to hand in?
    if (!active([id])) continue;
    if (q.ready()) { q.finish(); setStage(id, DONE); return UI.dialog(npc.name, q.done + (q.next ? '\n\n' + q.next : ''), [{ label: 'Thank you.' }]); }
    const said = q.talk && q.talk(stage(id));
    if (said) return UI.dialog(npc.name, said, [{ label: "I'll be careful." }]);
  }
  const doing = mine.find(active), next = mine.find(offered), later = mine.find(e => available(e) && lacking(e[1]).length), opts = [];
  let words = npc.chat;
  if (later && !next) words = (later[1].tease || 'I have something in mind for you, but you are not ready for it yet.') + ` Come back with ${needText(later[1])}.`;
  if (doing) words = text(doing[1].remind);
  if (next && !doing) {
    words = next[1].offer;
    opts.push({ label: next[1].accept, fn: () => setStage(next[0], 1) });
  } else if (next) {
    opts.push({ label: 'Anything else need doing?', fn: () => UI.dialog(npc.name, next[1].offer, [{ label: next[1].accept, fn: () => setStage(next[0], 1) }, { label: 'Not right now.' }]) });
  }
  if (npc.id === 'adam') opts.push({ label: "Let's see what you've got.", fn: () => UI.openShop(SHOP) });
  if (npc.id === 'nana') opts.push({ label: 'Cook something with Nana.', fn: openKitchen });
  if (npc.id === 'nana' && !isNight()) opts.push({ label: 'Sit at the kitchen table with Nana until dark.', fn: () => { state.clock = 0.795; litAs = -1; UI.banner('Dusk', 'The fireflies are coming up'); UI.log('You sit and talk while the light goes. The first fireflies rise out of the grass.'); } });
  // lost the thing they gave you? they have another
  if (npc.id === 'dell' && stage('hunt') > 0 && !countItem('bow') && state.gear.weapon !== 'bow') { give('bow'); words = "Lost the bow? I made a spare. Look after this one."; refresh(); }
  if (npc.id === 'wren' && stage('dig') > 0 && toolBonus('dig') < 0) { give('trowel'); words = "No trowel? Here, I always pack extra."; refresh(); }
  if (npc.id === 'nana' && stage('fireflies') === 1 && !countItem('jar')) { give('jar'); words = "Lost my jar? There is another under the sink. Here."; refresh(); }
  opts.push({ label: 'Goodbye.' });
  UI.dialog(npc.name, words, opts);
}

/* The ! or ? over someone's head. */
function npcMark(npc) {
  const mine = questsOf(npc.id);
  if (npc.id === 'granddad' && !state.kit) return '!';
  if (mine.some(([id, q]) => active([id]) && (q.ready() || (q.talk && stage(id) === 2)))) return '?';
  if (mine.some(offered) && !mine.some(active)) return '!';
  return '';
}

function questList() {
  const hinted = new Set(['supper']);                      // quests somebody has pointed you towards
  for (const [id, q] of Object.entries(QUESTS)) if (stage(id) === DONE) for (const t of q.then || []) hinted.add(t);
  return QUEST_ORDER.map((id) => {
    const q = QUESTS[id], s = stage(id), open = available([id, q]);
    return { name: QUEST_NAMES[id], tier: q.tier, status: s === DONE ? 'done' : s ? 'active' : '', text: q.journal(s), reward: q.reward,
             needs: s ? [] : Object.entries(q.needs || {}).map(([sk, lv]) => ({ skill: sk, level: lv, ok: level(sk) >= lv })),
             suggested: !s && hinted.has(id) && open };
  });
}

function sendDogHome(dog) {
  state.dogs[dog.idx] = 1;
  for (const g of gates) gateTiles(g, false);            // a dog goes under any gate
  dog.path = findPath(dog.x, dog.z, dog.home.x, dog.home.z, 0); dog.pi = 1;
  for (const g of gates) gateTiles(g, !g.open);
  const n = state.dogs.reduce((a, b) => a + b, 0);
  UI.log(`"Go on home!" The ${dog.name.toLowerCase()} trots off toward the house. ${n} of 5.`, 'quest');
  if (n === 5) UI.log('That is all five. Granddad will be pleased.', 'quest');
  refresh();
}

/* ====================================================================== */
/* The main loop                                                          */
/* ====================================================================== */

let hoverTick = 0, slowTick = 0, regenT = 0, saveT = 0, last = 0;

function slowUpdate() {
  // trees grow back, rocks refill, dropped things fade away
  for (const t of world.treeList) if (!t.alive && time > t.respawn) setTreeAlive(t, true);      // (cleared ones have no respawn time)
  for (const e of [...ents]) {
    if (e.type === 'rock' && e.emptyUntil && time > e.emptyUntil) { e.emptyUntil = 0; e.model.scale.setScalar(1); }
    if (e.type === 'loot' && (e.ttl -= 0.5) <= 0) removeEnt(e);
    if (e.fire && (e.ttl -= 0.5) <= 0) { removeEnt(e); if (dist(e, player) < 12) UI.log('The campfire burns down to ash.'); }
    else if (e.fire && e.ttl < 12) e.model.scale.setScalar(0.5 + e.ttl / 24);       // dying down
    if (e.type === 'npc') e.mark.textContent = npcMark(e);
    if (e.sag && e.dead && time > e.backAt) { e.dead = false; e.model.visible = true; }
    if (e.plant && e.emptyUntil && time > e.emptyUntil) { e.emptyUntil = 0; e.model.userData.fruit.visible = true; }
  }
  // arriving somewhere new
  PLACES.forEach(([name, x, z, r], i) => {
    if (!cave && !state.places.includes(i) && Math.hypot(player.x - x, player.z - z) < r) {
      state.places.push(i);
      UI.banner(name, `Places found: ${state.places.length} of ${PLACES.length}`);
    }
  });
  // the corner map
  const dots = [];
  for (const e of ents) {
    if (e.type === 'npc') dots.push({ x: e.x, z: e.z, colour: '#ffe14a' });
    else if (e.type === 'mob' && !e.dead && dist(e, player) < 120) dots.push({ x: e.x, z: e.z, colour: '#e2574c' });
    else if (e.type === 'dog') dots.push({ x: e.x, z: e.z, colour: '#ffffff' });
  }
  if (truck) dots.push({ x: truck.x, z: truck.z, colour: '#9ad0ff' });
  if (canoe) dots.push({ x: canoe.x, z: canoe.z, colour: '#ff6a5a' });
  UI.minimap(mapBase, dots, player, 1 / world.cell);
  document.getElementById('clock').textContent = clockLabel();
  findPainted();
  UI.compass(cam.yaw);
}

function updateHover() {
  if (!mouse.over || mouse.rightDown) return;
  const p = pick(mouse.x, mouse.y);
  if (p.target) {
    const opts = optionsFor(p.target);
    UI.hover(opts[0].label + (opts.length > 1 ? ` <span class="small">/ ${opts.length} more</span>` : ''));
    canvas.style.cursor = 'pointer';
  } else { UI.hover(p.ground ? 'Walk here' : ''); canvas.style.cursor = 'default'; }
}

/* ---------- music: which tune fits where the player is ---------- */
function toggleMusic() { Music.toggle(); UI.render(); }
Music.onTune = () => { if (UI.tab === 'music') UI.render(); };
addEventListener('pointerdown', () => Music.wake());
addEventListener('keydown', () => Music.wake());
let musicT = 0;
function updateMusic(dt) {
  if ((musicT -= dt) > 0) return;
  musicT = 0.5;
  const near = (i) => Math.hypot(player.x - PLACES[i][1], player.z - PLACES[i][2]) < PLACES[i][3];
  Music.setScene(player.fighting ? 'fight' : cave ? 'quiet' : driving ? 'drive' : afloat ? 'river' : indoors >= 0 ? 'indoors'
    : near(6) ? 'prettiest' : isNight() ? 'night' : near(0) ? 'compound' : near(2) || near(3) || near(4) || near(5) || near(8) ? 'quiet' : 'roam');
}

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000 || 0);
  last = now; time += dt;

  // camera keys
  const turn = (keys['arrowleft'] || keys['a'] ? 1 : 0) - (keys['arrowright'] || keys['d'] ? 1 : 0);
  const tilt = (keys['arrowup'] || keys['w'] ? 1 : 0) - (keys['arrowdown'] || keys['s'] ? 1 : 0);
  cam.yaw += turn * 1.8 * dt;
  cam.pitch = clamp(cam.pitch + tilt * 1.0 * dt, 0.25, 1.4);

  updateLight(dt);
  const night = isNight();
  updatePlayer(dt);
  updateMusic(dt);
  for (const e of ents) {
    if (e.type === 'mob') updateMob(e, dt);
    else if (e.type === 'dog') {
      const moving = followPath(e, 5, dt);
      e.model.position.set(e.x, e.y, e.z);
      M.animateAnimal(e.model, time, moving);
    } else if (e.type === 'fish') M.animateFishingSpot(e.model, time + e.x);
    else if (e.type === 'firefly') {
      e.dead = !(night && time > e.backAt);
      e.model.visible = !e.dead && !creating;
      if (!e.dead) {                                         // drifting and blinking
        const t = time * 0.35 + e.phase;
        e.x = e.hx + Math.sin(t) * 2.2 + Math.sin(t * 2.3) * 0.8; e.z = e.hz + Math.cos(t * 0.8) * 2.2;
        e.model.position.set(e.x, e.y + 1.0 + Math.sin(t * 1.9) * 0.45, e.z);
        const blink = Math.max(0, Math.sin(time * 1.6 + e.phase * 7));
        e.model.userData.halo.scale.setScalar(0.35 + blink * 0.9);
      }
    }
    else if (e.type === 'cook' && e.model && e.model.userData.flame) e.model.userData.flame.scale.y = 1 + Math.sin(time * 11) * 0.18;
    else if (e.flame) e.flame.scale.y = 1 + Math.sin(time * 9 + e.x) * 0.2;
    else if (e.type === 'npc') {
      if (dist(e, player) < 9) face(e, player.x, player.z);
      if (cave || dist(e, player) > 220) e.mark.style.display = 'none'; else placeLabel(e.mark, e.x, e.y + 2.9, e.z);
    }
  }

  if ((regenT += dt) > 7) { regenT = 0; if (state.hp < maxHp()) { state.hp++; UI.status(state.hp, maxHp(), countItem('coins')); } }
  if ((saveT += dt) > 8) { saveT = 0; saveState(); }
  if ((slowTick += dt) > 0.5) { slowTick = 0; slowUpdate(); }
  if (++hoverTick % 4 === 0 && !creating) updateHover();

  updateCaves(night);
  marker.scale.setScalar(1 + Math.sin(time * 6) * 0.12);
  if (waterMat) { waterMat.opacity = 0.96 + Math.sin(time * 1.3) * 0.04; waterMat.map.offset.set(time * 0.035 + Math.sin(time * 0.4) * 0.02, time * 0.05); }   // the current
  updateCamera();

  for (let i = floats.length - 1; i >= 0; i--) {
    const f = floats[i];
    f.age += dt;
    if (f.age > f.life) { f.el.remove(); floats.splice(i, 1); continue; }
    placeLabel(f.el, f.x, f.y + f.age * 1.2, f.z);
    f.el.style.opacity = Math.min(1, (f.life - f.age) * 3);
  }
  renderer.render(scene, camera);
}

/* (Re)build the player's model from their chosen look. */
function dressPlayer() {
  const turn = player.model ? player.model.rotation.y : 0;
  if (player.model) scene.remove(player.model);
  player.model = M.makePerson(state.look || {});
  player.model.rotation.y = turn;
  player.model.position.set(player.x, player.y, player.z);
  scene.add(player.model);
}

/* The "Who are you?" screen. */
function openCreator() {
  stopAll();
  const first = !state.look, look = { ...M.DEFAULT_LOOK, ...(state.look || {}) }, savedCam = { ...cam };
  state.look = look;
  creating = true;
  const hide = (yes) => { for (const e of ents) if (e.model && e.type !== 'cook') e.model.visible = !yes && !e.dead; };
  hide(true);                                // nobody standing in the way
  cam.yaw = Math.PI;                         // stand north of the player, looking back at them
  dressPlayer();
  player.model.rotation.y = Math.PI;
  UI.hover('');
  UI.creator(look, dressPlayer, () => {
    creating = false;
    hide(false);
    Object.assign(cam, savedCam);
    saveState(); refresh();
    if (first) {
      UI.banner('Ranch Quest', 'Talk to Granddad to get started');
      UI.log(`Welcome to the ranch, ${look.name}. Granddad is waiting just outside the house.`, 'quest');
    }
  });
}

function resetGame() {
  if (!confirm('Start over from the beginning? Your saved game will be erased.')) return;
  try { localStorage.removeItem(SAVE_KEY); } catch (e) { /* ignore */ }
  saveState = () => {};
  location.reload();
}

async function start() {
  await loadWorld();
  ({ waterMat } = buildScene(scene));
  mapBase = minimapImage();
  populate();
  buildScenery(scene);
  for (const t of world.treeList) if (t.cleared) setTreeAlive(t, false);      // the cabin site (trees were not drawn yet when it was staked out)
  makeTruck();
  makeCanoe();
  makeGates();                               // after everything is placed, so shut gates don't strand anything

  const p = nearestFree(state.x, state.z) || START;
  player.x = p.x; player.z = p.z; player.y = standY(p.x, p.z);
  dressPlayer();
  scene.add(marker);
  marker.visible = false;
  marker.material.userData.glow = true;
  findPainted();

  UI.init({ get state() { return state; }, invClick, invMenu, unequip, bonuses, combatLevel, questList, buy, resetGame, openCreator, toggleRun, moveItem });
  refresh();
  // If the page was reloaded while paddling or driving, carry on from the seat.
  if (state.riding === 'canoe' && canoe) launch();
  else if (state.riding === 'truck' && truck && !state.truckBroken) getIn();
  // A canoe left adrift where no bank is in reach (an older save) is brought to the bank nearest you, or back to the landing.
  if (canoe && !afloat && waterLevel(canoe.x, canoe.z) > ground(canoe.x, canoe.z) + 0.1 && !nearestLand(canoe.x, canoe.z, 4)) {
    const w = nearestWater(player.x, player.z, 40), home = world.props.find(q => q.type === 'canoe');
    canoe.x = w ? w.x : home.x; canoe.z = w ? w.z : home.z;
    state.canoe = { x: canoe.x, z: canoe.z, turn: canoe.model.rotation.y };
    floatCanoe();
    UI.log(w ? 'The canoe has drifted in to the bank beside you.' : 'Somebody has pulled the canoe back up at the landing.');
  }
  resize();
  addEventListener('beforeunload', saveState);
  document.getElementById('loading').remove();
  if (state.kit && !state.gotMatches && !countItem('matches')) { give('matches'); UI.log('Granddad left a box of matches in your pack. Click a log to light a fire.', 'quest'); }
  state.gotMatches = true;
  refresh();
  if (!state.look) openCreator();            // first visit: build your character
  else UI.log(`Welcome back to the ranch, ${state.look.name}.`, 'quest');

  // handy for testing from the browser console
  window.game = { get state() { return state; }, player, ents, world, cam, walkTo, give, addXp, refresh, pick, optionsFor, findPath, nav, reelIn, launch, stepOut, getIn, getOut, talkTo, startActivity, attack,
                  tick(n) { for (let i = 0; i < n; i++) { time += 0.05; updatePlayer(0.05); for (const e of ents) if (e.type === 'mob') updateMob(e, 0.05); } },   // run the game forward quickly
                  openCrafting, catchFirefly, get cabin() { return cabin; },
                  get truck() { return truck; }, get canoe() { return canoe; }, get afloat() { return afloat; },
                  tp(x, z) { stopAll(); player.x = x; player.z = z; player.y = standY(x, z); } };
  requestAnimationFrame(frame);
}

start().catch((err) => {
  document.getElementById('loading').textContent = 'Could not load the ranch: ' + err.message;
  console.error(err);
});
