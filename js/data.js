/*
 * data.js - the game's "rule book": skills, items, creatures, the shop.
 * Change numbers here to rebalance the game; nothing here draws anything.
 */

/* ------------------------------------------------------------- skills */
export const SKILLS = ['Woodcutting', 'Fishing', 'Cooking', 'Foraging', 'Mining',
                       'Attack', 'Strength', 'Defence', 'Health'];
export const SKILL_ICON = { Woodcutting: '🪓', Fishing: '🎣', Cooking: '🍳', Foraging: '🧺', Mining: '⛏️',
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
 * equip  = [slot, attack bonus, strength bonus, defence bonus]            */
export const ITEMS = {
  coins:        { name: 'Coins', icon: '🪙', stack: true, value: 1, examine: 'Folding money, more or less.' },

  hatchet:      { name: 'Rusty hatchet', icon: '🪓', value: 10, tool: ['axe', 0], examine: 'It has cut a lot of kindling.' },
  good_axe:     { name: 'Good axe', icon: '🪓', value: 120, tool: ['axe', 0.15], examine: 'Sharp, with a hickory handle.' },
  felling_axe:  { name: 'Felling axe', icon: '🪓', value: 500, tool: ['axe', 0.3], examine: 'Drops a pine in no time.' },
  cane_pole:    { name: 'Cane pole', icon: '🎣', value: 10, tool: ['rod', 0], examine: 'A cane pole, a hook and a cork.' },
  spinning_rod: { name: 'Spinning rod', icon: '🎣', value: 200, tool: ['rod', 0.2], examine: "Mark's lucky rod." },
  pickaxe:      { name: 'Old pickaxe', icon: '⛏️', value: 40, tool: ['pick', 0], examine: 'For breaking rock.' },

  knife:        { name: 'Pocket knife', icon: '🔪', value: 10, equip: ['weapon', 2, 2, 0], examine: 'Every ranch kid has one.' },
  machete:      { name: 'Machete', icon: '🗡️', value: 180, equip: ['weapon', 9, 8, 0], examine: 'For clearing brush. And hogs.' },
  bush_hook:    { name: 'Bush hook', icon: '🪝', value: 700, equip: ['weapon', 16, 18, 0], examine: 'A long-handled brush blade.' },

  straw_hat:    { name: 'Straw hat', icon: '👒', value: 30, equip: ['head', 0, 0, 1], examine: 'Keeps the sun off.' },
  ranger_hat:   { name: "Ranger's hat", icon: '🤠', value: 300, equip: ['head', 1, 0, 5], examine: 'A gift from Ranger Hale.' },
  gloves:       { name: 'Work gloves', icon: '🧤', value: 40, equip: ['hands', 0, 1, 2], examine: 'Leather work gloves.' },
  boots:        { name: 'Snake boots', icon: '🥾', value: 150, equip: ['feet', 0, 0, 4], examine: 'Tall boots for tall grass.' },
  jacket:       { name: 'Canvas jacket', icon: '🧥', value: 350, equip: ['body', 0, 0, 7], examine: 'Tough as a feed sack.' },

  oak_log:      { name: 'Oak log', icon: '🪵', value: 6, examine: 'Good firewood.' },
  cedar_log:    { name: 'Cedar log', icon: '🪵', value: 12, examine: 'Smells wonderful.' },
  pine_log:     { name: 'Pine log', icon: '🪵', value: 20, examine: 'Sticky with sap.' },

  raw_bluegill: { name: 'Raw bluegill', icon: '🐠', value: 5, raw: 'bluegill', examine: 'A hand-sized bluegill.' },
  raw_perch:    { name: 'Raw perch', icon: '🐟', value: 6, raw: 'perch', examine: 'A river perch.' },
  raw_bass:     { name: 'Raw bass', icon: '🐟', value: 16, raw: 'bass', examine: 'A fat largemouth bass.' },
  raw_catfish:  { name: 'Raw catfish', icon: '🐡', value: 30, raw: 'catfish', examine: 'A whiskered channel cat.' },
  bluegill:     { name: 'Fried bluegill', icon: '🍤', value: 9, heal: 3, examine: 'Crispy.' },
  perch:        { name: 'Fried perch', icon: '🍤', value: 11, heal: 4, examine: 'Crispy.' },
  bass:         { name: 'Grilled bass', icon: '🍤', value: 28, heal: 8, examine: 'Supper.' },
  catfish:      { name: 'Fried catfish', icon: '🍤', value: 52, heal: 13, examine: 'With cornmeal. The best.' },
  burnt_fish:   { name: 'Burnt fish', icon: '⚫', value: 0, examine: 'Not even the dogs want it.' },

  pecans:       { name: 'Pecans', icon: '🥜', stack: true, value: 2, heal: 1, examine: 'From the orchard.' },
  blackberries: { name: 'Blackberries', icon: '🫐', stack: true, value: 3, heal: 2, examine: 'Worth the scratches.' },
  stone:        { name: 'River stone', icon: '🪨', value: 4, examine: 'A smooth grey stone.' },
  iron_ore:     { name: 'Iron ore', icon: '🟤', value: 22, examine: 'Heavy, rusty-looking rock.' },

  shell:        { name: 'Armadillo shell', icon: '🐚', value: 8, examine: 'An armadillo left this behind.' },
  snakeskin:    { name: 'Snakeskin', icon: '🐍', value: 18, examine: 'Copper-coloured bands.' },
  hog_hide:     { name: 'Hog hide', icon: '🟫', value: 26, examine: 'Bristly.' },
  tusk:         { name: 'Hog tusk', icon: '🦷', value: 45, examine: 'Curved and sharp.' },
  pelt:         { name: 'Coyote pelt', icon: '🐺', value: 60, examine: 'Grey and soft.' },
};

/* What each raw fish needs to be cooked, and the experience it gives. */
export const COOKING = { bluegill: [1, 25], perch: [1, 28], bass: [8, 60], catfish: [16, 100] };

/* Fish: level needed, experience, item. */
export const FISH = {
  bluegill: { level: 1, xp: 20, item: 'raw_bluegill' },
  perch:    { level: 1, xp: 22, item: 'raw_perch' },
  bass:     { level: 10, xp: 50, item: 'raw_bass' },
  catfish:  { level: 20, xp: 90, item: 'raw_catfish' },
};

/* Trees, by kind number (see world.js). */
export const TREES = [
  { name: 'Pine tree', skill: 'Woodcutting', verb: 'Chop down', level: 10, xp: 45, item: 'pine_log', examine: 'A tall shortleaf pine.' },
  { name: 'Oak tree', skill: 'Woodcutting', verb: 'Chop down', level: 1, xp: 20, item: 'oak_log', examine: 'A sturdy post oak.' },
  { name: 'Cedar tree', skill: 'Woodcutting', verb: 'Chop down', level: 5, xp: 30, item: 'cedar_log', examine: 'A scrubby red cedar.' },
  { name: 'Pecan tree', skill: 'Foraging', verb: 'Gather pecans from', level: 1, xp: 15, item: 'pecans', examine: "Granddad would skin you if you cut one of these down." },
  { name: 'Blackberry bush', skill: 'Foraging', verb: 'Pick berries from', level: 5, xp: 22, item: 'blackberries', examine: 'Thorny, but full of berries.' },
];

/* ----------------------------------------------------------- creatures
 * level is shown to the player. attack/defence work like the player's
 * skills, maxHit is the most damage one bite can do.                      */
export const MOBS = {
  armadillo:  { name: 'Armadillo', level: 1, hp: 6, attack: 1, defence: 1, maxHit: 1, speed: 2.2, aggro: 0,
                loot: [['shell', 0.6], ['coins', 0.5, 2, 6]], examine: 'It minds its own business.' },
  copperhead: { name: 'Copperhead', level: 3, hp: 9, attack: 4, defence: 2, maxHit: 3, speed: 2.4, aggro: 5,
                loot: [['snakeskin', 0.7], ['coins', 0.4, 3, 9]], examine: 'Watch where you step.' },
  hog:        { name: 'Wild hog', level: 7, hp: 22, attack: 8, defence: 6, maxHit: 5, speed: 3.4, aggro: 7,
                loot: [['hog_hide', 0.7], ['tusk', 0.25], ['coins', 0.7, 5, 20]], examine: 'They root up the whole orchard.' },
  coyote:     { name: 'Coyote', level: 12, hp: 34, attack: 14, defence: 10, maxHit: 7, speed: 4.2, aggro: 9,
                loot: [['pelt', 0.6], ['coins', 0.7, 10, 35]], examine: 'You hear them singing at night.' },
  tusker:     { name: 'Old Tusker', level: 22, hp: 80, attack: 22, defence: 16, maxHit: 11, speed: 3.6, aggro: 10,
                loot: [['tusk', 1], ['tusk', 1], ['hog_hide', 1], ['coins', 1, 120, 180]], examine: 'The biggest boar anyone has ever seen.' },
};

/* What Dusty sells at the shop: item and price. */
export const SHOP = [
  ['pickaxe', 60], ['good_axe', 180], ['felling_axe', 750], ['spinning_rod', 320],
  ['machete', 260], ['bush_hook', 1000],
  ['straw_hat', 45], ['gloves', 60], ['boots', 220], ['jacket', 520],
];

/* Named places; walking into one for the first time announces it. */
export const PLACES = [
  ['The Compound', 350, 268, 45], ['The Dam', 371, 316, 14], ['The Pecan Orchard', 170, 115, 55],
  ["Mark's Pond", 625, 330, 32], ['The 5-Acre Pond', 470, 40, 40], ['The Pond With No Name', 355, 48, 26],
  ['The Prettiest Place in Oklahoma', 655, 62, 22],
];

export const QUEST_NAMES = {
  supper: 'Supper Time', wood: 'Winter Wood', dogs: 'Round Up the Dogs',
  mark: 'A Hundred in a Day', hogs: 'Hog Trouble', car: 'The Old Car',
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
