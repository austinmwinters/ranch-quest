/*
 * data.js - the game's "rule book": skills, items, creatures, the shop.
 * Change numbers here to rebalance the game; nothing here draws anything.
 */

import { ICONS, SKILL_ICONS } from './icons.js';

/* ------------------------------------------------------------- skills */
export const SKILLS = ['Woodcutting', 'Firemaking', 'Fishing', 'Cooking', 'Foraging', 'Mining', 'Endurance',
                       'Hunting', 'Crafting', 'Building', 'Archaeology', 'Driving', 'Canoeing',
                       'Attack', 'Strength', 'Defence', 'Health'];
export const SKILL_ICON = { Woodcutting: '🪓', Firemaking: '🔥', Fishing: '🎣', Cooking: '🍳', Foraging: '🧺', Mining: '⛏️', Endurance: '🥾',
                            Hunting: '🏹', Crafting: '🔨', Building: '🏠', Archaeology: '🏺', Driving: '🛻', Canoeing: '🛶',
                            Attack: '⚔️', Strength: '💪', Defence: '🛡️', Health: '❤️' };
export const MAX_LEVEL = 60;

/* Total experience needed to reach a level. Each level takes a bit more. */
export function xpForLevel(level) { return Math.floor(40 * (level - 1) * (level - 1) + 35 * (level - 1)); }
export function levelForXp(xp) {
  let level = 1;
  while (level < MAX_LEVEL && xp >= xpForLevel(level + 1)) level++;
  return level;
}

/* -------------------------------------------------------------- items
 * value  = what the shop pays for it is 60% of this; buying costs `price`
 * stack  = many fit in one inventory slot
 * heal   = eating it restores this much health
 * tool   = [kind, bonus]  (a better tool makes the job go faster)
 * burn   = [Firemaking level needed, experience, seconds the fire lasts]
 * equip  = [slot, attack bonus, strength bonus, defence bonus]
 * bow    = it shoots arrows from a distance (see Hunting)
 * arrow  = extra damage this kind of arrow does                           */
export const ITEMS = {
  coins:        { name: 'Coins', icon: '🪙', stack: true, value: 1, examine: 'Folding money, more or less.' },

  hatchet:      { name: 'Rusty hatchet', icon: '🪓', value: 10, tool: ['axe', 0], examine: 'It has cut a lot of kindling.' },
  good_axe:     { name: 'Good axe', icon: '🪓', value: 120, tool: ['axe', 0.15], examine: 'Sharp, with a hickory handle.' },
  felling_axe:  { name: 'Felling axe', icon: '🪓', value: 500, tool: ['axe', 0.3], examine: 'Drops a pine in no time.' },
  cane_pole:    { name: 'Cane pole', icon: '🎣', value: 10, tool: ['rod', 0], examine: 'A cane pole, a hook and a cork.' },
  spinning_rod: { name: 'Spinning rod', icon: '🎣', value: 200, tool: ['rod', 0.2], examine: "Mark's lucky rod." },
  lucky_rod:    { name: "Mark's hundred-fish rod", icon: '🎣', value: 0, tool: ['rod', 0.4], examine: 'The rod that caught a hundred in a day. Twice now.' },
  pickaxe:      { name: 'Old pickaxe', icon: '⛏️', value: 40, tool: ['pick', 0], examine: 'For breaking rock.' },

  knife:        { name: 'Pocket knife', icon: '🔪', value: 10, equip: ['weapon', 2, 2, 0], examine: 'Every ranch kid has one.' },
  machete:      { name: 'Machete', icon: '🗡️', value: 180, equip: ['weapon', 9, 8, 0], examine: 'For clearing brush, and whatever is in it.' },
  bush_hook:    { name: 'Bush hook', icon: '🪝', value: 700, equip: ['weapon', 16, 18, 0], examine: 'A long-handled brush blade.' },

  bow:          { name: "Dell's bow", icon: '🏹', value: 0, equip: ['weapon', 0, 0, 0], bow: true, examine: 'A hickory bow Dell made himself. Hold it ready and click game to shoot from a distance. It needs arrows.' },
  shaft:        { name: 'Arrow shaft', icon: '➖', stack: true, value: 1, craft: true, examine: 'A straight stick, whittled smooth. Add a feather to make an arrow.' },
  arrow:        { name: 'Arrow', icon: '➶', stack: true, value: 3, arrow: 0, craft: true, examine: 'A fletched arrow with a fire-hardened point.' },
  flint_arrow:  { name: 'Stone-tipped arrow', icon: '🔺', stack: true, value: 0, arrow: 4, craft: true, examine: 'An arrow tipped with an old stone point. It hits hard and flies true.' },
  toolbox:      { name: 'Toolbox', icon: '🧰', value: 60, tool: ['wrench', 0.3], examine: 'Wrenches, wire, tape and a jug of water. Makes fixing the truck much quicker.' },
  trowel:       { name: 'Trowel', icon: '🥄', value: 0, tool: ['dig', 0], examine: "A mason's pointing trowel, for scraping the dirt away a little at a time." },
  fine_trowel:  { name: "Dr. Wren's trowel", icon: '🥄', value: 0, tool: ['dig', 0.15], examine: 'Worn thin and sharp from thirty years of digs.' },
  jar:          { name: 'Mason jar', icon: '🫙', value: 0, examine: "Nana's jar, with holes punched in the lid. For catching fireflies after dark." },
  firefly:      { name: 'Firefly', icon: '✨', stack: true, value: 0, examine: 'It blinks green in the jar. Let them go in the morning.' },
  pie:          { name: "Nana's pecan pie", icon: '🥧', stack: true, value: 30, heal: 14, examine: 'Still warm. Nothing better on this earth.' },

  stew:         { name: 'Rabbit stew', icon: '🍲', value: 30, heal: 10, examine: "Rabbit and wild onions, simmered on Nana's stove." },
  venison_stew: { name: 'Venison stew', icon: '🍲', value: 70, heal: 18, examine: 'Thick, dark and peppery. It sticks to your ribs.' },
  hunter_stew:  { name: "Hunter's stew", icon: '🍲', value: 180, heal: 30, examine: 'Venison, wild onions and golden chanterelles. Nana only makes this for company.' },
  berry_jelly:  { name: 'Blackberry jelly', icon: '🫙', value: 40, heal: 8, examine: 'A jar of blackberry jelly, sealed with wax.' },
  plum_jelly:   { name: 'Wild plum jelly', icon: '🫙', value: 50, heal: 9, examine: 'Tart and red as a stop sign.' },
  grape_jelly:  { name: 'Muscadine jelly', icon: '🫙', value: 85, heal: 12, examine: 'Dark purple muscadine jelly. Nana wins ribbons with this.' },
  pudding:      { name: 'Persimmon pudding', icon: '🍮', value: 75, heal: 14, examine: 'Dense, sweet and spiced, with pecans on top.' },

  flake:        { name: 'Stone flake', icon: '◽', stack: true, value: 0, craft: true, examine: 'A sharp chip of chert, struck off by somebody making a tool a very long time ago.' },
  sherd:        { name: 'Pottery sherd', icon: '🏺', stack: true, value: 0, examine: 'A piece of a clay pot, with lines pressed into it before it was fired.' },
  arrowhead:    { name: 'Arrowhead', icon: '🔻', stack: true, value: 0, craft: true, examine: 'A small stone point, chipped to an edge on both sides. Somebody hunted here long before the ranch.' },
  spear_point:  { name: 'Spear point', icon: '🔻', stack: true, value: 0, examine: 'A long stone point, far older than the arrowheads. Thousands of years old.' },
  stone_axe:    { name: 'Stone axe head', icon: '🪨', value: 0, examine: 'A ground and polished stone axe head. Dr. Wren calls it a celt. Very rare.' },

  straw_hat:    { name: 'Straw hat', icon: '👒', value: 30, equip: ['head', 0, 0, 1], examine: 'Keeps the sun off.' },
  ranger_hat:   { name: "Ranger's hat", icon: '🤠', value: 300, equip: ['head', 1, 0, 5], examine: 'A gift from Ranger Hale.' },
  gloves:       { name: 'Work gloves', icon: '🧤', value: 40, equip: ['hands', 0, 1, 2], examine: 'Leather work gloves.' },
  boots:        { name: 'Snake boots', icon: '🥾', value: 150, equip: ['feet', 0, 0, 4], examine: 'Tall boots for tall grass.' },
  jacket:       { name: 'Canvas jacket', icon: '🧥', value: 350, equip: ['body', 0, 0, 7], examine: 'Tough as a feed sack.' },

  worms:        { name: 'Worms', icon: '🪱', stack: true, value: 1, lot: 6, bait: true, examine: "Red wigglers. Catfish and bluegill can't leave them alone, but they come off the hook easily." },
  spinner:      { name: 'Spinner lure', icon: '✨', stack: true, value: 10, lure: true, examine: 'A flashing spinner. Bass and perch chase it. It lasts until you snag it on something.' },
  matches:      { name: 'Box of matches', icon: '🧨', value: 4, tool: ['fire', 0], examine: 'Strike-anywhere kitchen matches.' },
  oak_log:      { name: 'Oak log', icon: '🪵', value: 6, burn: [1, 30, 90], examine: 'Good firewood. Burns slow and steady.' },
  cedar_log:    { name: 'Cedar log', icon: '🪵', value: 12, burn: [5, 50, 120], examine: 'Smells wonderful on a fire.' },
  pine_log:     { name: 'Pine log', icon: '🪵', value: 20, burn: [10, 80, 150], examine: 'Sticky with sap. Burns hot.' },

  raw_bluegill: { name: 'Raw bluegill', icon: '🐠', value: 5, raw: 'bluegill', examine: 'A hand-sized bluegill.' },
  raw_perch:    { name: 'Raw perch', icon: '🐟', value: 6, raw: 'perch', examine: 'What everybody round here calls a perch. A book would call it a green sunfish: olive, big-mouthed, with blue squiggles on its cheek.' },
  raw_bass:     { name: 'Raw bass', icon: '🐟', value: 16, raw: 'bass', examine: 'A fat largemouth bass.' },
  raw_catfish:  { name: 'Raw catfish', icon: '🐡', value: 30, raw: 'catfish', examine: 'A whiskered channel cat.' },
  raw_flathead: { name: 'Raw flathead', icon: '🐡', value: 80, raw: 'flathead', examine: 'A flathead catfish as long as your arm, out of the deep channel.' },
  raw_sunfish:  { name: 'Raw sunfish', icon: '🐠', value: 7, raw: 'sunfish', examine: 'A longear sunfish: orange belly, blue lines on its face, and a long black ear flap. The prettiest fish in the river.' },
  raw_goggleeye:{ name: 'Raw goggle-eye', icon: '🐟', value: 26, raw: 'goggleeye', examine: 'A goggle-eye: thick, dark and mottled, with a big mouth and red eyes. It lives in still water, round logs and weeds.' },
  raw_gar:      { name: 'Raw gar', icon: '🐊', value: 55, raw: 'gar', examine: 'Long, armoured and full of teeth.' },
  bluegill:     { name: 'Fried bluegill', icon: '🍤', value: 9, heal: 3, examine: 'Crispy.' },
  perch:        { name: 'Fried perch', icon: '🍤', value: 11, heal: 4, examine: 'Crispy.' },
  bass:         { name: 'Grilled bass', icon: '🍤', value: 28, heal: 8, examine: 'Supper.' },
  catfish:      { name: 'Fried catfish', icon: '🍤', value: 52, heal: 13, examine: 'With cornmeal. The best.' },
  gar:          { name: 'Fried gar balls', icon: '🍤', value: 90, heal: 17, examine: 'A river-bottom delicacy.' },
  flathead:     { name: 'Fried flathead', icon: '🍤', value: 130, heal: 20, examine: 'Enough to feed the whole table.' },
  sunfish:      { name: 'Fried sunfish', icon: '🍤', value: 12, heal: 4, examine: 'Small, sweet and crispy.' },
  goggleeye:    { name: 'Fried goggle-eye', icon: '🍤', value: 46, heal: 12, examine: 'Firm white meat. Worth the trip to the slough.' },
  burnt_fish:   { name: 'Burnt food', icon: '⚫', value: 0, examine: 'Not even the dogs want it.' },

  pecans:       { name: 'Pecans', icon: '🥜', stack: true, value: 2, heal: 1, examine: 'From the orchard.' },
  blackberries: { name: 'Blackberries', icon: '🫐', stack: true, value: 3, heal: 2, examine: 'Worth the scratches.' },
  wild_onion:   { name: 'Wild onions', icon: '🧅', stack: true, value: 2, heal: 1, examine: 'Slim green onions, pulled in the spring. Good scrambled with eggs.' },
  hickory_nut:  { name: 'Hickory nuts', icon: '🌰', stack: true, value: 3, heal: 2, examine: 'Hard as rocks. The meat inside is sweeter than a pecan.' },
  plum:         { name: 'Wild plums', icon: '🍒', stack: true, value: 4, heal: 2, examine: 'Small, red and tart. They grow in thickets along the fence rows.' },
  persimmon:    { name: 'Persimmons', icon: '🍊', stack: true, value: 6, heal: 3, examine: 'Soft, orange and sweet as honey when ripe. Pick one too soon and your mouth turns inside out.' },
  huckleberry:  { name: 'Huckleberries', icon: '🫐', stack: true, value: 6, heal: 2, examine: 'Small dark berries from the dry, rocky ridges.' },
  walnut:       { name: 'Black walnuts', icon: '🌰', stack: true, value: 8, heal: 3, examine: 'The green husks stain your hands for a week.' },
  muscadine:    { name: 'Muscadines', icon: '🍇', stack: true, value: 9, heal: 3, examine: 'Thick-skinned wild grapes, dark purple. Makes the best jelly there is.' },
  pawpaw:       { name: 'Pawpaws', icon: '🥭', stack: true, value: 16, heal: 6, examine: 'A soft green fruit that tastes like banana custard. They grow in the shade by the river.' },
  chanterelle:  { name: 'Chanterelles', icon: '🍄', stack: true, value: 28, heal: 5, examine: 'Golden mushrooms that smell faintly of apricots. They come up under the oaks after summer rain.' },
  morel:        { name: 'Morels', icon: '🍄', stack: true, value: 60, heal: 7, examine: 'Honeycombed and hollow. People keep their morel spots secret their whole lives.' },
  stone:        { name: 'River stone', icon: '🪨', value: 4, examine: 'A smooth grey stone.' },
  iron_ore:     { name: 'Iron ore', icon: '🟤', value: 22, examine: 'Heavy, rusty-looking rock.' },
  quartz:       { name: 'Quartz crystal', icon: '💎', value: 70, examine: 'A clear six-sided crystal, the kind these hills are known for.' },

  raw_rabbit:   { name: 'Raw rabbit', icon: '🥩', value: 6, raw: 'rabbit', examine: 'A dressed cottontail.' },
  raw_turkey:   { name: 'Raw turkey', icon: '🍗', value: 14, raw: 'turkey', examine: 'A wild turkey, plucked.' },
  raw_venison:  { name: 'Raw venison', icon: '🥩', value: 22, raw: 'venison', examine: 'Backstrap from a whitetail.' },
  rabbit:       { name: 'Roast rabbit', icon: '🍖', value: 10, heal: 4, examine: 'Tastes like chicken.' },
  turkey:       { name: 'Roast turkey', icon: '🍖', value: 24, heal: 7, examine: 'Not just for Thanksgiving.' },
  venison:      { name: 'Venison steak', icon: '🍖', value: 38, heal: 10, examine: 'Seared on the smoker.' },

  shell:        { name: 'Armadillo shell', icon: '🐚', value: 8, examine: 'An armadillo left this behind.' },
  feather:      { name: 'Turkey feather', icon: '🪶', stack: true, value: 3, craft: true, examine: 'Barred brown and black.' },
  snakeskin:    { name: 'Snakeskin', icon: '🐍', value: 18, examine: 'Dry and patterned.' },
  rattle:       { name: 'Rattlesnake rattle', icon: '🪇', value: 40, examine: 'Eleven buttons long.' },
  deer_hide:    { name: 'Deer hide', icon: '🟫', value: 30, examine: 'Soft tan buckskin.' },
  raccoon_pelt: { name: 'Raccoon pelt', icon: '🦝', value: 24, examine: 'Ringed tail and all.' },
  pelt:         { name: 'Coyote pelt', icon: '🐺', value: 60, examine: 'Grey and soft.' },
  bobcat_pelt:  { name: 'Bobcat pelt', icon: '🐆', value: 95, examine: 'Spotted, with tufted ears.' },
  bear_claw:    { name: 'Bear claw', icon: '🦴', value: 120, examine: 'As long as your finger.' },
};

Object.assign(SKILL_ICON, SKILL_ICONS);
// Swap in the drawn pictures from icons.js (the emoji above are only a fallback).
for (const id in ITEMS) if (ICONS[id]) ITEMS[id].icon = ICONS[id];
ITEMS.lucky_rod.icon = ITEMS.spinning_rod.icon;

/* What each raw fish or meat needs to be cooked, and the experience it gives. */
export const COOKING = { bluegill: [1, 25], perch: [1, 28], rabbit: [1, 30], turkey: [3, 40], venison: [6, 55],
                         bass: [8, 60], catfish: [16, 100], gar: [26, 140], flathead: [22, 160],
                         sunfish: [1, 30], goggleeye: [10, 75] };

/* Fish: level needed, experience, item. */
export const FISH = {
  bluegill: { level: 1, xp: 20, item: 'raw_bluegill' },
  perch:    { level: 1, xp: 22, item: 'raw_perch' },
  bass:     { level: 10, xp: 50, item: 'raw_bass' },
  catfish:  { level: 20, xp: 90, item: 'raw_catfish' },
  gar:      { level: 30, xp: 130, item: 'raw_gar' },
  flathead: { level: 15, xp: 160, item: 'raw_flathead' },
  sunfish:  { level: 3, xp: 26, item: 'raw_sunfish' },
  goggleeye:{ level: 12, xp: 75, item: 'raw_goggleeye' },      // only in the still water of the slough
};

/* Where you fish matters. Every fishing spot is one of these kinds of water.
 * `fish` is how common each fish is there (bigger = more of them), `cast` is
 * how far out it is (metres), `snag` is the chance a lure hangs up and is lost. */
export const WATERS = {
  deep:     { name: 'Deep hole', cast: 9.5, snag: 0.07, fish: { catfish: 5, gar: 2, bass: 1, bluegill: 1, perch: 1 },
              examine: 'Dark, slow water with no bottom in sight. Catfish lie in holes like this.' },
  shade:    { name: 'Shady bank', cast: 4.2, snag: 0.05, fish: { bass: 5, bluegill: 3, sunfish: 2.5, perch: 2, catfish: 0.5 },
              examine: 'Shade under the trees, where bugs drop in. Bass like to wait in places like this.' },
  shallows: { name: 'Weedy shallows', cast: 4.2, snag: 0.03, fish: { bluegill: 5, perch: 4, sunfish: 3, bass: 1.5 },
              examine: 'Warm, shallow water over weeds. Thick with panfish.' },
  slough:   { name: 'Still backwater', cast: 6.5, snag: 0.1, fish: { goggleeye: 5, bass: 2.5, sunfish: 2, bluegill: 2, gar: 1.5, catfish: 1 },
              examine: 'Dead-still water under the trees, green with lily pads. This is where the goggle-eye live, and big bass lie up in the shade. Mind the snags.' },
  channel:  { name: 'River channel', cast: 5, snag: 0.04, fish: { flathead: 4, catfish: 4, gar: 3, bass: 2 }, boat: true,
              examine: 'The middle of the river, far from either bank. The biggest fish lie out here. You would need a canoe.' },
};
/* What is on your hook matters too: how keen each fish is on it (1 = normal). */
export const TACKLE = {
  worms:   { catfish: 3, flathead: 2.5, bluegill: 1.5, perch: 0.8, gar: 0.6, bass: 0.35 },
  spinner: { bass: 3, flathead: 0.5, perch: 1.8, gar: 1.2, bluegill: 0.6, catfish: 0.15 },
};

/* Trees, by kind number (see world.js). */
export const TREES = [
  { name: 'Pine tree', skill: 'Woodcutting', verb: 'Chop down', level: 10, xp: 45, item: 'pine_log', examine: 'A tall shortleaf pine.' },
  { name: 'Oak tree', skill: 'Woodcutting', verb: 'Chop down', level: 1, xp: 20, item: 'oak_log', examine: 'A sturdy post oak.' },
  { name: 'Cedar tree', skill: 'Woodcutting', verb: 'Chop down', level: 5, xp: 30, item: 'cedar_log', examine: 'A scrubby red cedar.' },
  { name: 'Pecan tree', skill: 'Foraging', verb: 'Gather pecans from', level: 1, xp: 15, item: 'pecans', examine: "Granddad would skin you if you cut one of these down." },
  { name: 'Blackberry bush', skill: 'Foraging', verb: 'Pick berries from', level: 5, xp: 22, item: 'blackberries', examine: 'Thorny, but full of berries.' },
];

/* Things made at the stove with Nana. Same shape as RECIPES, but they use Cooking. */
export const KITCHEN = [
  { name: 'Rabbit stew', level: 1, xp: 60, needs: { raw_rabbit: 1, wild_onion: 3 }, makes: ['stew', 1] },
  { name: 'Blackberry jelly', level: 5, xp: 70, needs: { blackberries: 8 }, makes: ['berry_jelly', 1] },
  { name: 'Wild plum jelly', level: 7, xp: 85, needs: { plum: 8 }, makes: ['plum_jelly', 1] },
  { name: 'Venison stew', level: 8, xp: 120, needs: { raw_venison: 1, wild_onion: 4 }, makes: ['venison_stew', 1] },
  { name: 'Persimmon pudding', level: 10, xp: 120, needs: { persimmon: 6, pecans: 6 }, makes: ['pudding', 1] },
  { name: 'Muscadine jelly', level: 12, xp: 130, needs: { muscadine: 8 }, makes: ['grape_jelly', 1] },
  { name: 'Pecan pie', level: 15, xp: 160, needs: { pecans: 12 }, makes: ['pie', 1] },
  { name: "Hunter's stew", level: 25, xp: 320, needs: { raw_venison: 1, wild_onion: 3, chanterelle: 2 }, makes: ['hunter_stew', 1] },
];

/* Wild plants to forage, apart from the pecan trees and blackberry bushes above.
 * level = Foraging level needed, n = how many you get (least, most),
 * back = seconds before it can be picked again.                           */
export const PLANTS = {
  onion:       { name: 'Wild onions', verb: 'Pull', level: 1, xp: 14, item: 'wild_onion', n: [2, 4], back: 150,
                 examine: 'A clump of wild onions. You can smell them before you see them.' },
  hickory:     { name: 'Hickory nuts', verb: 'Gather', level: 3, xp: 20, item: 'hickory_nut', n: [2, 5], back: 180,
                 examine: 'Hickory nuts lying in the leaves, a few already chewed by squirrels.' },
  plum:        { name: 'Wild plum thicket', verb: 'Pick', level: 6, xp: 26, item: 'plum', n: [2, 5], back: 200,
                 examine: 'A thorny thicket of wild plum along the fence.' },
  persimmon:   { name: 'Persimmon tree', verb: 'Pick', level: 8, xp: 32, item: 'persimmon', n: [2, 4], back: 220,
                 examine: 'A persimmon tree, its bark cracked into little squares like alligator hide.' },
  huckleberry: { name: 'Huckleberry bush', verb: 'Pick', level: 10, xp: 38, item: 'huckleberry', n: [3, 6], back: 220,
                 examine: 'A low, tough bush that likes thin soil and rock.' },
  walnut:      { name: 'Black walnuts', verb: 'Gather', level: 12, xp: 45, item: 'walnut', n: [2, 4], back: 240,
                 examine: 'Green-husked walnuts dropped from the big tree overhead.' },
  muscadine:   { name: 'Muscadine vine', verb: 'Pick', level: 15, xp: 55, item: 'muscadine', n: [3, 6], back: 260,
                 examine: 'A wild grape vine as thick as your wrist, climbing for the light.' },
  pawpaw:      { name: 'Pawpaw tree', verb: 'Pick', level: 20, xp: 75, item: 'pawpaw', n: [1, 3], back: 300,
                 examine: 'A small tree with long drooping leaves, growing in the shade near water.' },
  chanterelle: { name: 'Chanterelles', verb: 'Pick', level: 25, xp: 100, item: 'chanterelle', n: [1, 3], back: 360,
                 examine: 'Golden mushrooms pushing up through the oak leaves.' },
  morel:       { name: 'Morels', verb: 'Pick', level: 30, xp: 150, item: 'morel', n: [1, 2], back: 480,
                 examine: 'Morels. Hard to see, even when you are looking straight at them.' },
};

/* ----------------------------------------------------------- creatures
 * All of these live in the Ouachita country of south-east Oklahoma.
 * level is shown to the player. attack/defence work like the player's
 * skills, maxHit is the most damage one bite can do. aggro is how close
 * (metres) you can get before it comes at you; 0 = it never starts a fight.
 * game  = hunted for the table      watch = can only be watched, never fought
 * fly   = [circle radius, height]   for birds on the wing                 */
export const MOBS = {
  cottontail: { name: 'Cottontail rabbit', level: 1, hp: 4, attack: 1, defence: 1, maxHit: 1, speed: 3.6, aggro: 0, game: true,
                loot: [['raw_rabbit', 0.9]], examine: 'An eastern cottontail, all ears and nerves.' },
  armadillo:  { name: 'Armadillo', level: 1, hp: 6, attack: 1, defence: 1, maxHit: 1, speed: 2.2, aggro: 0,
                loot: [['shell', 0.6], ['coins', 0.5, 2, 6]], examine: 'A nine-banded armadillo. It minds its own business.' },
  turkey:     { name: 'Wild turkey', level: 2, hp: 7, attack: 2, defence: 1, maxHit: 1, speed: 3.0, aggro: 0, game: true,
                loot: [['raw_turkey', 0.9], ['feather', 0.8, 1, 4]], examine: 'A big bronze gobbler.' },
  copperhead: { name: 'Copperhead', level: 3, hp: 9, attack: 4, defence: 2, maxHit: 3, speed: 2.4, aggro: 5,
                loot: [['snakeskin', 0.7], ['coins', 0.4, 3, 9]], examine: 'Watch where you step.' },
  deer:       { name: 'White-tailed deer', level: 4, hp: 14, attack: 3, defence: 4, maxHit: 2, speed: 4.6, aggro: 0, game: true,
                loot: [['raw_venison', 0.9], ['deer_hide', 0.6]], examine: 'A whitetail buck, ears swivelling.' },
  raccoon:    { name: 'Raccoon', level: 5, hp: 13, attack: 6, defence: 4, maxHit: 3, speed: 3.2, aggro: 4,
                loot: [['raccoon_pelt', 0.6], ['pecans', 0.6, 3, 8], ['coins', 0.4, 4, 12]], examine: 'A masked bandit with a belly full of pecans.' },
  cottonmouth:{ name: 'Cottonmouth', level: 7, hp: 16, attack: 10, defence: 5, maxHit: 5, speed: 2.4, aggro: 5,
                loot: [['snakeskin', 0.7], ['coins', 0.5, 6, 16]], examine: 'A water moccasin. It will not back down.' },
  rattlesnake:{ name: 'Timber rattlesnake', level: 10, hp: 20, attack: 13, defence: 7, maxHit: 7, speed: 2.4, aggro: 4,
                loot: [['rattle', 0.6], ['snakeskin', 0.5], ['coins', 0.5, 8, 22]], examine: 'You hear it before you see it.' },
  coyote:     { name: 'Coyote', level: 12, hp: 34, attack: 14, defence: 10, maxHit: 7, speed: 4.2, aggro: 9,
                loot: [['pelt', 0.6], ['coins', 0.7, 10, 35]], examine: 'You hear them singing at night.' },
  bobcat:     { name: 'Bobcat', level: 16, hp: 44, attack: 18, defence: 14, maxHit: 8, speed: 4.4, aggro: 8,
                loot: [['bobcat_pelt', 0.6], ['coins', 0.7, 15, 50]], examine: 'Tufted ears, stub tail, and no fear at all.' },
  bear:       { name: 'Old Blackjack', level: 24, hp: 90, attack: 23, defence: 17, maxHit: 12, speed: 3.6, aggro: 10,
                loot: [['bear_claw', 1], ['bear_claw', 1], ['coins', 1, 120, 180]], examine: 'The biggest black bear in the Ouachitas.' },
  otter:      { name: 'River otter', speed: 2.6, aggro: 0, watch: 'The otter slides down the bank, rolls over and looks right at you.',
                examine: 'A river otter, sleek and playful.' },
  goat:       { name: 'Goat', speed: 2.4, aggro: 0, roam: 3, watch: 'The goat chews sideways and stares at you like you owe it something.',
                examine: 'A tan nanny goat. She would eat your hat if you let her.' },
  kid:        { name: 'Goat kid', speed: 2.8, aggro: 0, roam: 3, watch: 'The kid springs straight up in the air for no reason at all.',
                examine: 'A little white kid, all legs.' },
  eagle:      { name: 'Bald eagle', speed: 9, aggro: 0, fly: [34, 26], watch: 'The eagle wheels overhead on wide dark wings, watching the water for fish.',
                examine: 'A bald eagle. They winter along the river.' },
};

/* What Adam the ranch hand sells: item and price. */
export const SHOP = [
  ['matches', 8], ['worms', 6], ['toolbox', 90], ['arrow', 8], ['spinner', 30], ['pickaxe', 60], ['good_axe', 180], ['felling_axe', 750], ['spinning_rod', 320],
  ['machete', 260], ['bush_hook', 1000],
  ['straw_hat', 45], ['gloves', 60], ['boots', 220], ['jacket', 520],
];

/* Named places; walking into one for the first time announces it. */
export const PLACES = [
  // x, z in metres, then radius (measured from the map's north-west corner, which has moved out twice as the map grew)
  ['The Compound', 925, 1440, 75], ['The Dam', 964, 1520, 22], ['The Pecan Orchard', 658, 1215, 84],
  ["Mark's Pond", 1350, 1542, 49], ['The 5-Acre Pond', 1114, 1101, 61], ['The Pond With No Name', 940, 1113, 40],
  ['The Prettiest Place in Oklahoma', 1356, 922, 85], ['The River Bend', 1830, 2565, 70],
  ['The Slough', 762, 910, 70],
];

/* The slough: a dead-end backwater beside the river in the north-west, behind a long thin island.
 * This line runs down its middle (x, z in metres). The water there is still, and holds its own fish. */
export const SLOUGH = [[704, 1020], [716, 1000], [726, 980], [740, 960], [750, 940], [758, 920], [768, 900], [774, 880], [780, 860], [784, 840], [788, 820], [785, 802]];
export function inSlough(x, z, half = 16) {
  for (let i = 0; i + 1 < SLOUGH.length; i++) {
    const [ax, az] = SLOUGH[i], [bx, bz] = SLOUGH[i + 1], dx = bx - ax, dz = bz - az;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
    if (Math.hypot(x - ax - dx * t, z - az - dz * t) < half) return true;
  }
  return false;
}

/* Things you can make. needs = what it uses up, makes = [item, how many]. */
export const RECIPES = [
  { name: 'Whittle arrow shafts', level: 1, xp: 12, needs: { anylog: 1 }, makes: ['shaft', 6] },
  { name: 'Fletch an arrow', level: 1, xp: 10, needs: { shaft: 1, feather: 1 }, makes: ['arrow', 1] },
  { name: 'Make a stone-tipped arrow', level: 5, xp: 45, needs: { shaft: 1, feather: 1, arrowhead: 1 }, makes: ['flint_arrow', 1] },
  { name: 'Knap a point from a stone flake', level: 15, xp: 60, needs: { flake: 3 }, makes: ['arrowhead', 1] },
];

/* What careful digging can turn up: [item, Archaeology level needed, how common, experience]. */
export const FINDS = [
  ['flake', 1, 60, 15], ['sherd', 1, 26, 35], ['arrowhead', 1, 5, 80], ['spear_point', 15, 4, 160], ['stone_axe', 25, 1.5, 300],
];

/* The cabin goes up in four stages. Each needs a Building level, one kind of
 * material, and so many of it; every piece set in place earns experience. */
export const CABIN = [
  { name: 'the foundation', level: 5, need: 'stone', n: 12, xp: 25, each: 'You bed a stone in the footing.', done: 'The foundation is level and square.' },
  { name: 'the walls', level: 5, need: 'anylog', n: 40, xp: 30, each: 'You notch a log and roll it up onto the wall.', done: 'The walls are up, nine logs high.' },
  { name: 'the roof', level: 8, need: 'pine_log', n: 16, xp: 50, each: 'You split a pine log into boards and nail them down.', done: 'The roof is on. It would keep the rain off now.' },
  { name: 'the door, porch and chimney', level: 10, need: 'cedar_log', n: 10, xp: 60, each: 'You plane a cedar board and fit it.', done: 'You hang the door. The cabin is finished.' },
];

export const QUEST_NAMES = {
  supper: 'Supper Time', wood: 'Winter Wood', dogs: 'Round Up the Dogs',
  mark: "Ten Out of Mark's Pond", varmints: 'Pecan Thieves', car: 'The Old Car',
  stew: 'Something for the Pot', fence: 'Good Fences', truck: 'Keys Are in It', canoe: 'The Red Canoe',
  dinner: 'Sunday Dinner', winter: 'Meat for Winter', older: 'Older Than Arrowheads',
  hundred: 'A Hundred in a Day', river: 'River Monsters', cats: 'What Hunts the Overlook', axe: 'The Oldest Thing in the Ground',
  ranch: 'The Ranch Is Yours',
  cabin: 'A Cabin at the Prettiest Place', fireflies: 'A Jar of Fireflies', hunt: "Dell's Way", dig: 'What the River Left',
};

/* Choices offered when someone builds their character. */
export const LOOKS = {
  skin:  [0xf5d7c0, 0xe8bf9c, 0xd9a882, 0xc08a62, 0x9a6642, 0x70452c, 0x4e2f1e],
  hair:  [0x1c1714, 0x4a3424, 0x7a5232, 0xb98a4a, 0xe3c878, 0xb5482c, 0x9a9a9a, 0xf0f0ec],
  shirt: [0xf2f2ee, 0x2a2a2e, 0xb23a32, 0x2f5f9a, 0x3f7a4a, 0xd9b23a, 0xe07a2c, 0x7a4a9a, 0x841617, 0x8a7a5a, 0xe89ab0, 0x6ec0d8],
  pants: [0x3f5f92, 0x24344e, 0x2a2a2e, 0x8a7a5a, 0x5a4a3a, 0x4f5a3a, 0x9a9a9a],
  hat:   [0xb23a32, 0x2f5f9a, 0x2a2a2e, 0xf2f2ee, 0xd8cfae, 0x6b4a2e, 0x3f7a4a, 0x841617, 0xe07a2c],
  hairStyle: [['Short', 'short'], ['Long', 'long'], ['Ponytail', 'ponytail'], ['Buzz', 'buzz'], ['Bald', 'bald']],
  hatStyle:  [['Cap', 'cap'], ['Cowboy', 'cowboy'], ['Beanie', 'beanie'], ['None', 'none']],
  height:    [['Short', 0.92], ['Average', 1], ['Tall', 1.07]],
  build:     [['Slim', 0.88], ['Average', 1], ['Broad', 1.14]],
};
