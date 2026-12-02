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
import { world, TILE, openTile, blockTile, ground } from './world.js';
import { box } from './models.js';

const WOOD = 0x8a6238, DARKWOOD = 0x5a3e26, WHITE = 0xeeeeea, STEEL = 0x9a9aa0, STONE = 0x827c74;

const BUILDINGS = {
  // The main house, from the floor plan the family drew over the aerial.
  // Rooms are [centre x, centre z, half-x, half-z, name]. Every room has a
  // wall all round it; `doors` are the gaps: [x, z, which way the wall runs,
  // half-width, 'out' if it leads outdoors].
  house: {
    enclosed: true, floor: 0xb08a5c, plan: true,
    rooms: [
      [-10.75, -3.96, 1.65, 1.34, 'bathroom'], [-10.75, -1.585, 1.65, 1.035, 'bathroom'], [-9.9, 0.65, 2.5, 1.2, 'west bedroom', 0x27408e],
      [-7.38, -3.575, 1.72, 1.725, 'bedroom', 0xa08a66], [-7.38, -1.2, 1.72, 0.65, 'hall'],
      [-1.935, -2.925, 3.725, 2.375, 'kitchen'], [3.295, -2.925, 1.505, 2.375, 'mudroom'], [8.6, -2.925, 3.8, 2.375, 'screened porch'],
      [0.42, 2.375, 7.82, 2.925, 'living room'], [-8.18, 3.575, 0.78, 1.725, 'living room'],
      [10.32, 2.375, 2.08, 2.925, 'east bedroom', 0xb07a3c], [10.32, 7.5, 2.08, 2.2, 'south bedroom', 0xa8884e],
      [13.335, 6.48, 0.935, 3.22, 'breezeway'], [15.535, 6.48, 1.265, 3.22, 'fishing office'],
    ],
    doors: [
      [3.45, -5.3, 'x', 0.75, 'out'],                                // mudroom's glass door, north side
      [10.5, -5.3, 'x', 0.6, 'out'],                                 // porch screen door (where it is on the wall is a guess)
      [1.79, -3.4, 'z', 0.6], [4.8, -3.4, 'z', 0.6],                 // mudroom: kitchen one way, porch the other
      [-2.0, -0.55, 'x', 0.7],                                       // kitchen to living room
      [-9.1, -3.9, 'z', 0.55], [-8.6, -1.85, 'x', 0.5],              // north-west bedroom: its bathroom, and the hall
      [-9.1, -1.2, 'z', 0.45], [-8.45, -0.55, 'x', 0.5],            // hall: second bathroom, west bedroom
      [-6.5, -0.55, 'x', 0.8], [-7.4, 3.575, 'z', 1.6],            // hall and the west end open into the living room
      [8.24, 2.9, 'z', 0.75],                                        // living room to east bedroom
      [12.4, 3.0, 'z', 0.55, 'out'],                                 // east bedroom's outside door
      [9.75, 5.3, 'x', 0.6],                                         // east bedroom to south bedroom
      [13.5, 3.26, 'x', 0.45, 'out'], [13.5, 9.7, 'x', 0.45, 'out'],   // breezeway: screen doors north and south (south is the deck)
      [15.5, 3.26, 'x', 0.45, 'out'],                                 // fishing office
    ],
    furniture: [
      // 5: living room - piano, sofa, recliners, television, fireplace
      ['fireplace', -2.0, 4.9, 180], ['couch', -2.0, 1.6, 0, 0x4f6a8a], ['armchair', -4.6, 2.6, 60, 0x7a5a3a], ['armchair', 0.6, 2.6, -60, 0x7a5a3a],
      ['rug', -2.0, 3.2, 0, 0x8a3a32], ['tv', 4.6, 4.75, 180], ['piano', 6.9, 0.05, 0], ['shelf', -6.6, 4.9, 180],
      // 8: kitchen
      ['counter', -3.3, -4.9, 0, 3.6], ['stove', -0.9, -4.9, 0], ['fridge', 0.9, -4.85, 0], ['table', -2.4, -2.3, 0],
      // 7: mudroom, 6: screened porch with the ping-pong table
      ['bench', 2.2, -4.6, 90], ['rug', 3.45, -4.0, 90, 0x6a7a4a], ['pingpong', 8.3, -2.9, 0], ['chair', 11.6, -1.4, -90], ['chair', 11.6, -4.4, -90],
      // bedrooms: 9 (one bed), the west bedroom (two), 4 (two), 3 (two)
      // 9, from the photo looking south: a double bed with its headboard on the south wall, a plaid blanket and
      // the black granny-square afghan, a nightstand and lamp each side, tan carpet
      ['quiltbed', -7.2, -3.0, 180], ['nightstand', -8.45, -2.25, 180, 'tall'], ['nightstand', -6.1, -2.25, 180],
      // the south-west bedroom, from the photo looking west: two twin beds with bookcase headboards on the west
      // wall and crimson comforters, a cedar chest with two grey cushions between them under the window, blue carpet
      ['bookbed', -11.3, -0.07, 90], ['bookbed', -11.3, 1.37, 90], ['cushionchest', -12.05, 0.65, 90],
      // 4, from the photo looking north: two twin beds with their heads on the north wall, red spreads, a folded
      // patchwork quilt across the foot of each, a white wicker table and lamp between, a white bookshelf on the
      // west wall, a wood floor
      ['redbed', 9.45, 0.62, 0], ['redbed', 11.55, 0.62, 0, 'muted'], ['nightstand', 10.5, -0.15, 0, 'wicker'], ['shelf', 8.5, 0.9, 90, 0xeeeeea],
      // 3, from the photo looking east: a double bed (north) and a twin with a red headboard (south), heads on the
      // east wall, matching grey plaid comforters, a wooden nightstand with a lamp between, a portable air
      // conditioner by the south window, tan carpet
      ['plaidbed', 11.25, 6.35, -90, 'double'], ['plaidbed', 11.25, 8.7, -90], ['nightstand', 12.0, 7.6, -90, 'wood'], ['aircon', 9.6, 9.3, 180],
      // bathrooms
      ['tub', -11.7, -4.0, 0], ['toilet', -9.7, -4.8, 0], ['sink', -10.7, -3.0, 180],
      ['toilet', -11.8, -1.6, 90], ['sink', -10.4, -2.3, 0],
      // 2: breezeway - chairs you can carry out onto the deck
      ['chair', 12.85, 5.0, 90], ['chair', 12.85, 6.4, 90], ['chair', 13.85, 7.8, -90],
      // 1: Granddad's fishing office
      ['desk', 16.2, 4.6, -90], ['chair', 15.4, 4.6, 90], ['rodrack', 16.45, 7.2, -90], ['tacklebox', 15.0, 8.9, 0], ['shelf', 14.75, 6.6, 90],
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
    rooms: [[0, 0, 4.7, 6.1]],
    doors: [[-0.8, 6.1, 'x', 1.8]],                                  // the two sliding doors
    furniture: [
      ['boat', -1.9, -1.5, 0], ['workbench', 3.8, -3.1, -90], ['shelf', 0.8, -5.5, 0], ['shelf', -2.3, -5.5, 0],
      ['barrel', 3.9, 0.4, 0], ['barrel', 3.9, 1.5, 0], ['canoe', 3.5, 3.6, 0], ['toolwall', 4.0, -1.1, -90],
    ],
  },
  adamhouse: {
    enclosed: true, floor: 0xa89878,
    rooms: [[0, 0, 10.2, 3.6]],
    doors: [[-2.0, 3.6, 'x', 0.8]],
    furniture: [
      ['couch', -5.9, -2.4, 0, 0x7a4a3a], ['tv', -5.9, 2.6, 180], ['rug', -5.9, 0.1, 0, 0x4a5a7a],
      ['counter', 2.8, -2.75, 0, 2.6], ['stove', 0.4, -2.75, 0], ['fridge', 5.4, -2.6, 0], ['table', 2.3, 1.1, 0],
      ['bed', 8.0, -0.5, 90, 0x8a3a32], ['dresser', 8.7, 2.6, 180],
    ],
  },
  carport: { enclosed: false, rooms: [[0, 0, 3.25, 3.8]] },
  eqshed: { enclosed: false, rooms: [[0, 0, 9.3, 3.55]] },
  barn: { enclosed: false, rooms: [[0, 0, 4.9, 12.5]] },
};

/* Things indoors you can use: what the click does and what it says. */
const USES = {
  stove: { name: 'Kitchen stove', cook: true, examine: 'A gas range. Always something on it.' },
  bed: { name: 'Bed', verb: 'Sleep in', rest: true, examine: 'Quilt-covered and inviting.' },
  quiltbed: { name: 'Bed', verb: 'Sleep in', rest: true, examine: 'A wooden bed with turned posts, a plaid blanket, and a granny-square afghan somebody crocheted a long time ago.' },
  redbed: { name: 'Twin bed', verb: 'Sleep in', rest: true, examine: 'A twin bed with a red spread and a hand-pieced star quilt folded across the foot.' },
  bookbed: { name: 'Twin bed', verb: 'Sleep in', rest: true, examine: 'A twin bed with a crimson comforter and a bookcase headboard.' },
  cushionchest: { name: 'Cedar chest', examine: 'Knotty red cedar, with two gingham chair cushions stacked on the lid.' },
  plaidbed: { name: 'Bed', verb: 'Sleep in', rest: true, examine: 'A bed with a grey plaid comforter.' },
  aircon: { name: 'Air conditioner', examine: 'A portable air conditioner. Oklahoma summers earn it.' },
  bunk: { name: 'Bunk bed', verb: 'Rest on', rest: true, examine: 'Every kid on the ranch has fallen out of the top bunk.' },
  fireplace: { name: 'Fireplace', examine: 'River stone, laid by hand.' },
  boat: { name: 'Flat-bottom boat', examine: 'An aluminium jon boat on its trailer.' },
  workbench: { name: 'Workbench', examine: 'Covered in tools, jars of screws and half-fixed things.' },
  tv: { name: 'Television', examine: "Tuned to the game. It's always tuned to the game." },
  chest: { name: 'Cedar chest', examine: 'Full of quilts.' },
  piano: { name: 'Piano', examine: 'An upright piano, a little out of tune. Everybody has had a go at it.' },
  pingpong: { name: 'Ping-pong table', examine: 'The net sags and one paddle has no rubber left. Games still get loud.' },
  tacklebox: { name: "Granddad's tackle box", verb: 'Look through', tackle: true, examine: 'Three trays of hooks, sinkers, corks and lures, and a coffee can of worms beside it.' },
  rodrack: { name: 'Rod rack', examine: 'A dozen rods and cane poles, every one with a story.' },
  desk: { name: "Granddad's desk", examine: 'Fishing records, old photographs, and a map of the river with the good holes marked.' },
};

/* -------------------------------------------------------------- furniture
 * Each is built facing +z, sitting on the floor at the origin. */
function furniture(kind, extra) {
  const g = new THREE.Group();
  const add = (...parts) => g.add(...parts);
  if (kind === 'bed') {
    add(box(1.1, 0.3, 2.1, DARKWOOD, 0, 0.15, 0), box(1.0, 0.2, 2.0, WHITE, 0, 0.4, 0), box(1.02, 0.08, 1.35, extra || 0x3f5f92, 0, 0.53, 0.3),
        box(0.7, 0.12, 0.35, WHITE, 0, 0.56, -0.75), box(1.1, 0.9, 0.08, DARKWOOD, 0, 0.45, -1.05));
  } else if (kind === 'quiltbed') {        // double bed: plaid blanket, black pillows, granny-square afghan over the foot
    add(box(1.6, 0.3, 2.1, 0x9a6a3a, 0, 0.15, 0), box(1.5, 0.22, 2.0, WHITE, 0, 0.41, 0),
        box(1.52, 0.06, 0.75, 0xd8c8a8, 0, 0.55, -0.2),                                   // the plaid blanket showing at the top
        box(1.52, 0.02, 0.07, 0xb03a3a, 0, 0.585, -0.35), box(1.52, 0.02, 0.05, 0xe0703a, 0, 0.585, -0.22), box(1.52, 0.02, 0.04, 0x2a2a2e, 0, 0.585, -0.05),
        box(0.66, 0.14, 0.4, 0x1c1c20, -0.38, 0.6, -0.72), box(0.66, 0.14, 0.4, 0x1c1c20, 0.38, 0.6, -0.72),      // black pillows
        box(1.62, 0.07, 1.15, 0x18181c, 0, 0.56, 0.45), box(1.62, 0.3, 0.05, 0x18181c, 0, 0.42, 1.03));           // the afghan
    const wool = [0xe85a8a, 0xf2a03a, 0x8a5ac8, 0x4ac8a0, 0xf2e8d8, 0xd85a3a];
    for (let r = 0; r < 4; r++) for (let c = 0; c < 6; c++)
      add(box(0.17, 0.02, 0.17, wool[(r * 2 + c) % wool.length], -0.66 + c * 0.265, 0.6, 0.02 + r * 0.265), box(0.07, 0.025, 0.07, 0xf2e8d8, -0.66 + c * 0.265, 0.602, 0.02 + r * 0.265));
    add(box(1.5, 0.75, 0.07, 0x9a6a3a, 0, 0.62, -1.04), box(0.09, 1.25, 0.09, 0x8a5a30, -0.78, 0.62, -1.04), box(0.09, 1.25, 0.09, 0x8a5a30, 0.78, 0.62, -1.04),
        box(0.13, 0.13, 0.13, 0x8a5a30, -0.78, 1.3, -1.04), box(0.13, 0.13, 0.13, 0x8a5a30, 0.78, 1.3, -1.04));    // headboard with turned posts
  } else if (kind === 'redbed') {          // twin bed: red spread and pillow, a folded patchwork quilt across the foot
    add(box(1.1, 0.3, 2.1, 0x6a4a34, 0, 0.15, 0), box(1.06, 0.26, 2.04, 0xa01a1e, 0, 0.42, 0), box(1.12, 0.3, 0.05, 0xa01a1e, 0, 0.36, 1.03),
        box(0.62, 0.13, 0.38, 0xb81e24, 0, 0.6, -0.72), box(1.0, 0.5, 0.07, 0xe0d8c4, 0, 0.75, -1.04),
        box(1.0, 0.05, 0.6, 0xf2ece0, 0, 0.575, 0.45));
    const patch = extra === 'muted' ? [0xc86a5a, 0x6aa8c0, 0xb8a890, 0x9a7a6a] : [0xe8482e, 0xf29a2a, 0x3aa87a, 0x4a9ad0, 0xe870a0, 0xe8c83a];
    for (let r = 0; r < 2; r++) for (let c = 0; c < 4; c++)
      add(box(0.15, 0.02, 0.15, patch[(r * 3 + c) % patch.length], -0.36 + c * 0.24, 0.6, 0.31 + r * 0.27));
  } else if (kind === 'bookbed') {         // twin bed: crimson comforter and pillow, bookcase headboard
    add(box(0.9, 0.28, 2.0, 0x6a4a34, 0, 0.14, 0), box(0.94, 0.3, 1.9, 0xa8203c, 0, 0.42, 0.05), box(0.94, 0.3, 0.05, 0xa8203c, 0, 0.36, 1.0),
        box(0.56, 0.13, 0.36, 0xb42844, 0, 0.62, -0.62),
        box(0.94, 0.95, 0.22, 0x8a5a34, 0, 0.475, -1.0), box(0.8, 0.22, 0.05, 0x3a2a1e, 0, 0.74, -0.88), box(0.98, 0.04, 0.26, 0x7a4e2c, 0, 0.97, -1.0));
  } else if (kind === 'cushionchest') {    // small cedar chest with two grey cushions on top
    add(box(0.5, 0.42, 0.5, 0xb26a3a, 0, 0.21, 0), box(0.54, 0.05, 0.54, 0x9a5a30, 0, 0.445, 0),
        box(0.4, 0.09, 0.4, 0x9aa0a8, 0, 0.52, 0), box(0.38, 0.09, 0.38, 0xa8aeb6, 0.02, 0.61, 0.02));
  } else if (kind === 'plaidbed') {        // grey plaid comforter; the twin has a red headboard
    const w = extra === 'double' ? 1.45 : 0.95;
    add(box(w, 0.28, 2.05, 0x5a5a5e, 0, 0.14, 0), box(w + 0.04, 0.3, 2.0, 0x4a4650, 0, 0.42, 0.02), box(w + 0.04, 0.3, 0.05, 0x4a4650, 0, 0.36, 1.02));
    for (const z of [-0.7, -0.2, 0.3, 0.8]) add(box(w + 0.05, 0.02, 0.16, 0xb8b4bc, 0, 0.575, z), box(w + 0.05, 0.022, 0.03, 0xc84a5a, 0, 0.577, z + 0.14));
    for (let x = -w / 2 + 0.2; x < w / 2; x += 0.4) add(box(0.12, 0.021, 2.0, 0x8a8690, x, 0.574, 0.02));
    if (extra !== 'double') add(box(w, 0.5, 0.06, 0xc02a2a, 0, 0.7, -1.04));
  } else if (kind === 'aircon') {
    add(box(0.5, 0.75, 0.4, 0xeeeeea, 0, 0.375, 0), box(0.5, 0.06, 0.4, 0x4a4a52, 0, 0.78, 0), box(0.04, 0.4, 0.02, 0x3a4a6a, 0.1, 0.4, 0.21));
  } else if (kind === 'nightstand') {      // a little table with a lamp: painted, or white wicker
    const paint = extra === 'wicker' ? 0xf0ece0 : extra === 'wood' ? 0x8a5634 : 0xb8ae98, legs = extra === 'wicker' ? 0xe4dfd0 : extra === 'wood' ? 0x6a4026 : 0xa89e88, tall = extra === 'tall';
    add(box(0.55, 0.06, 0.45, paint, 0, 0.62, 0), box(0.5, 0.04, 0.4, paint, 0, 0.2, 0));
    for (const sx of [1, -1]) for (const sz of [1, -1]) add(box(0.05, 0.62, 0.05, legs, sx * 0.22, 0.31, sz * 0.17));
    add(box(0.12, tall ? 0.42 : 0.24, 0.12, tall || extra === 'wicker' ? 0x4a3626 : 0xe8dcc0, 0, 0.65 + (tall ? 0.21 : 0.12), 0),
        box(0.34, tall ? 0.42 : 0.26, 0.34, 0xe8d8a8, 0, tall ? 1.28 : 1.02, 0));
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
    add(box(1.8, 1.9, 0.4, extra || DARKWOOD, 0, 0.95, 0));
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
  } else if (kind === 'piano') {
    add(box(1.5, 1.2, 0.6, 0x3a2418, 0, 0.6, 0), box(1.4, 0.08, 0.3, 0x2a1a10, 0, 0.75, 0.42), box(1.3, 0.03, 0.2, 0xf2ede0, 0, 0.8, 0.44),
        box(0.9, 0.42, 0.4, 0x4a3020, 0, 0.21, 1.0));                                      // the stool
  } else if (kind === 'pingpong') {
    add(box(2.74, 0.06, 1.52, 0x2f6a4a, 0, 0.76, 0), box(2.74, 0.065, 0.03, 0xf2ede0, 0, 0.762, 0), box(0.03, 0.16, 1.6, 0xe8e4d8, 0, 0.86, 0));
    for (const sx of [1, -1]) for (const sz of [1, -1]) add(box(0.07, 0.74, 0.07, 0x55555a, sx * 1.15, 0.37, sz * 0.6));
    add(box(0.16, 0.02, 0.24, 0xb02a20, 0.9, 0.8, 0.4), box(0.16, 0.02, 0.24, 0x2a4a8a, -0.9, 0.8, -0.4));
  } else if (kind === 'chair') {
    add(box(0.5, 0.06, 0.5, 0x8a6238, 0, 0.44, 0), box(0.5, 0.5, 0.06, 0x8a6238, 0, 0.7, -0.22));
    for (const sx of [1, -1]) for (const sz of [1, -1]) add(box(0.05, 0.44, 0.05, DARKWOOD, sx * 0.21, 0.22, sz * 0.21));
  } else if (kind === 'bench') {
    add(box(1.3, 0.08, 0.4, WOOD, 0, 0.45, 0), box(0.08, 0.45, 0.36, DARKWOOD, 0.55, 0.22, 0), box(0.08, 0.45, 0.36, DARKWOOD, -0.55, 0.22, 0),
        box(0.28, 0.3, 0.12, 0x4a3a2a, -0.3, 0.15, 0.3), box(0.28, 0.3, 0.12, 0x2a2a2e, 0.25, 0.15, 0.3));       // boots underneath
  } else if (kind === 'desk') {
    add(box(1.4, 0.07, 0.7, WOOD, 0, 0.75, 0), box(0.4, 0.7, 0.62, DARKWOOD, 0.48, 0.36, 0), box(0.06, 0.74, 0.62, DARKWOOD, -0.66, 0.37, 0),
        box(0.4, 0.02, 0.3, 0xf2ede0, -0.2, 0.8, 0), box(0.12, 0.2, 0.12, 0x5a7a4a, 0.45, 0.89, -0.15));
  } else if (kind === 'rodrack') {
    add(box(1.6, 0.08, 0.14, DARKWOOD, 0, 0.3, 0), box(1.6, 0.08, 0.14, DARKWOOD, 0, 1.5, 0));
    for (let k = 0; k < 6; k++) add(box(0.03, 1.9, 0.03, k % 2 ? 0xb9a26a : 0x3a3a3e, -0.65 + k * 0.26, 0.97, 0.06));
  } else if (kind === 'tacklebox') {
    add(box(0.9, 0.5, 0.5, 0x8a6238, 0, 0.25, 0), box(0.6, 0.26, 0.32, 0x3f6a4a, 0, 0.63, 0), box(0.62, 0.03, 0.34, 0x2f4f3a, 0, 0.77, 0),
        box(0.2, 0.04, 0.03, 0x9a9aa0, 0, 0.8, 0), box(0.16, 0.2, 0.16, 0xb02a20, 0.62, 0.1, 0.1));              // the coffee can of worms
  } else if (kind === 'toilet') {
    add(box(0.4, 0.4, 0.5, WHITE, 0, 0.2, 0.05), box(0.42, 0.5, 0.18, WHITE, 0, 0.45, -0.25));
  } else if (kind === 'tub') {
    add(box(0.8, 0.55, 1.6, WHITE, 0, 0.275, 0), box(0.64, 0.06, 1.44, 0x9ec4d8, 0, 0.5, 0));
  } else if (kind === 'sink') {
    add(box(0.7, 0.8, 0.45, 0xd8d2c0, 0, 0.4, 0), box(0.4, 0.05, 0.3, WHITE, 0, 0.83, 0), box(0.6, 0.6, 0.04, 0xa8c4d0, 0, 1.4, -0.2));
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

    if (def.plan) planRooms(p, def);
    else {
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
    }

    // floor and furniture
    const g = new THREE.Group();
    // the floor sits just above the highest ground under any room, so grass never pokes through
    let top = p.y;
    for (const [rx, rz, hx, hz] of def.rooms) for (const [ax, az] of [[0, 0], [-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      const w = place(p, rx + ax * hx, rz + az * hz);
      top = Math.max(top, ground(w.x, w.z));
    }
    g.position.set(p.x, top + 0.06, p.z);
    g.rotation.y = p.yaw;
    for (const [rx, rz, hx, hz, , carpet] of def.rooms) g.add(box(hx * 2 - 0.1, 0.04, hz * 2 - 0.1, carpet || def.floor, rx, 0, rz));
    if (def.plan) for (const wall of planWalls(def)) {             // the walls between rooms, knee-high like the outside ones
      const along = wall.x1 - wall.x0 > wall.z1 - wall.z0;
      g.add(box(along ? wall.x1 - wall.x0 : 0.12, 1.1, along ? 0.12 : wall.z1 - wall.z0, 0xe6e2d8, (wall.x0 + wall.x1) / 2, 0.55, (wall.z0 + wall.z1) / 2));
    }
    for (const [kind, x, z, turn, extra] of def.furniture) {
      const f = furniture(kind, extra);
      f.position.set(x, 0.03, z);
      f.rotation.y = turn * Math.PI / 180;
      g.add(f);
      const use = USES[kind];
      if (!use) continue;
      const w = place(p, x, z);
      game.addEnt({
        type: use.cook ? 'cook' : 'thing', prop: 'indoor', name: use.name, x: w.x, z: w.z, fixY: top + 0.1, indoor: index,
        r: 0.9, h: 1.2, reach: 2.6, examine: use.examine, flame: f.userData.flame,
        use: use.rest ? { label: use.verb, fn: game.rest } : use.tackle ? { label: use.verb, fn: game.tackle } : null,
      });
    }
    scene.add(g);
    b.group = g;
  });
}

/* The pieces of wall round every room of a plan-style building, with the
 * doorways cut out. Each piece is { x0, z0, x1, z1 } and runs along x or z. */
function planWalls(def) {
  const out = [];
  for (const [rx, rz, hx, hz] of def.rooms) {
    const edges = [[rx - hx, rz - hz, rx + hx, rz - hz], [rx - hx, rz + hz, rx + hx, rz + hz],
                   [rx - hx, rz - hz, rx - hx, rz + hz], [rx + hx, rz - hz, rx + hx, rz + hz]];
    for (const [x0, z0, x1, z1] of edges) {
      const alongX = z0 === z1, a0 = alongX ? x0 : z0, a1 = alongX ? x1 : z1, fixed = alongX ? z0 : x0;
      // doorways in this stretch of wall, as [from, to] along it
      const gaps = def.doors.filter(([dx, dz, dir]) => (dir === 'x') === alongX && Math.abs((alongX ? dz : dx) - fixed) < 0.08)
        .map(([dx, dz, dir, half]) => [(alongX ? dx : dz) - half, (alongX ? dx : dz) + half]).sort((p, q) => p[0] - q[0]);
      let from = a0;
      for (const [g0, g1] of gaps) {
        if (g1 <= a0 || g0 >= a1) continue;
        if (g0 > from + 0.05) out.push(alongX ? { x0: from, z0: fixed, x1: g0, z1: fixed } : { x0: fixed, z0: from, x1: fixed, z1: g0 });
        from = Math.max(from, g1);
      }
      if (a1 > from + 0.05) out.push(alongX ? { x0: from, z0: fixed, x1: a1, z1: fixed } : { x0: fixed, z0: from, x1: fixed, z1: a1 });
    }
  }
  return out;
}

/* Lay a plan-style building out on the walking grid: open every room, then
 * close every square a wall passes through, then open the doorways. */
function planRooms(p, def) {
  for (const [rx, rz, hx, hz] of def.rooms)
    for (let x = rx - hx + 0.05; x <= rx + hx; x += 0.25) for (let z = rz - hz + 0.05; z <= rz + hz; z += 0.25) { const w = place(p, x, z); openTile(w.x, w.z); }
  for (const [rx, rz, hx, hz] of def.rooms) {
    // (a wall lying right on the line between two squares closes both, so it can't leak)
    for (let x = rx - hx; x <= rx + hx + 0.01; x += 0.2) for (const z of [rz - hz, rz + hz]) for (const k of [-0.06, 0.06]) { const w = place(p, x, z + k); blockTile(w.x, w.z); }
    for (let z = rz - hz; z <= rz + hz + 0.01; z += 0.2) for (const x of [rx - hx, rx + hx]) for (const k of [-0.06, 0.06]) { const w = place(p, x + k, z); blockTile(w.x, w.z); }
  }
  for (const [dx, dz, dir, half, out] of def.doors) {
    const reach = out ? 1.9 : 0.6;                                // outside doors also cut through the margin round the house
    for (let along = -half + 0.15; along <= half - 0.15 + 0.001; along += 0.15)
      for (let through = -reach; through <= reach + 0.001; through += 0.2) {
        const w = dir === 'x' ? place(p, dx + along, dz + through) : place(p, dx + through, dz + along);
        openTile(w.x, w.z);
      }
  }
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
