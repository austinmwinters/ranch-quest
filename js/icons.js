/*
 * icons.js - the little pictures for items, drawn as SVG (shapes described
 * in text, so there are no image files). Each icon is 32 x 32 units.
 *
 * To change a picture, find its line in ICONS at the bottom. Most items are
 * built from a shared shape (fish, log, axe...) with different colours.
 */
const INK = '#2a1c12';                       // the dark outline round everything
const S = `stroke="${INK}" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round"`;
const svg = (inner) => `<svg class="icon" viewBox="0 0 32 32" xmlns="http://www.w3.org/2000/svg">${inner}</svg>`;
const steam = `<path d="M11 6 q-2 -2 0 -4 M17 6 q-2 -2 0 -4 M23 7 q-2 -2 0 -4" fill="none" stroke="#fff" stroke-width="1.3" stroke-linecap="round" opacity="0.85"/>`;

/* ----------------------------------------------------------------- fish */
function fish({ body, belly, deep = 1, stripe, bars, spot, whiskers, cooked }) {
  const tall = 6.5 * deep, y = cooked ? 18 : 16;
  let s = '';
  s += `<path d="M22 ${y} L30 ${y - 6} L28.5 ${y} L30 ${y + 6} Z" fill="${body}" ${S}/>`;                       // tail
  s += `<path d="M12 ${y - tall + 0.5} L17 ${y - tall - 3.5} L20 ${y - tall + 1.5} Z" fill="${body}" ${S}/>`;  // back fin
  s += `<path d="M3 ${y} C7 ${y - tall - 2}, 19 ${y - tall - 2}, 24 ${y} C19 ${y + tall + 2}, 7 ${y + tall + 2}, 3 ${y} Z" fill="${body}" ${S}/>`;
  s += `<path d="M5 ${y + 1.5} C9 ${y + tall + 0.5}, 18 ${y + tall + 0.5}, 22.5 ${y + 0.8} C17 ${y + tall - 2.5}, 10 ${y + tall - 2.5}, 5 ${y + 1.5} Z" fill="${belly}"/>`;
  if (stripe) s += `<path d="M9 ${y - 0.5} H22" stroke="${stripe}" stroke-width="2" stroke-linecap="round"/>`;
  if (bars) for (const x of [11, 14.5, 18]) s += `<path d="M${x} ${y - tall + 1.5} V${y + 1.5}" stroke="${bars}" stroke-width="1.6" stroke-linecap="round"/>`;
  if (spot) s += `<circle cx="10.5" cy="${y - 0.5}" r="1.7" fill="${spot}"/>`;
  if (whiskers) s += `<path d="M4 ${y + 1} q-2 2 -3 5 M5 ${y + 2} q0 3 -1 6 M4 ${y - 1} q-2 -1 -3 -4" fill="none" stroke="${INK}" stroke-width="1.1" stroke-linecap="round"/>`;
  if (cooked) {
    for (const x of [10, 14, 18]) s += `<path d="M${x} ${y - 4} l3 8" stroke="#5a3418" stroke-width="1.5" stroke-linecap="round"/>`;   // grill marks
    s += `<circle cx="7" cy="${y - 1.5}" r="0.9" fill="${INK}"/>` + steam;
  } else {
    s += `<circle cx="7.2" cy="${y - 1.6}" r="1.7" fill="#fff" stroke="${INK}" stroke-width="0.8"/><circle cx="7" cy="${y - 1.6}" r="0.8" fill="${INK}"/>`;
  }
  return svg(s);
}
const cookedFish = (deep = 1, extra = {}) => fish({ body: '#c8843c', belly: '#e6b062', deep, cooked: true, ...extra });

function gar(cooked) {
  const y = 16, body = cooked ? '#c8843c' : '#7a8450';
  let s = `<path d="M25 ${y} L31 ${y - 5} L30 ${y} L31 ${y + 5} Z" fill="${body}" ${S}/>`;
  s += `<path d="M1 ${y - 0.6} L9 ${y - 2} C14 ${y - 5}, 22 ${y - 4.5}, 26 ${y} C22 ${y + 4.5}, 14 ${y + 5}, 9 ${y + 2} L1 ${y + 0.6} Z" fill="${body}" ${S}/>`;
  s += `<path d="M10 ${y + 1.5} C15 ${y + 4}, 21 ${y + 3.6}, 25 ${y + 0.6} C20 ${y + 2}, 14 ${y + 2}, 10 ${y + 1.5} Z" fill="#d8d2a8"/>`;
  for (const [x, dy] of [[14, -1.5], [18, -2], [22, -1], [20, 1]]) s += `<circle cx="${x}" cy="${y + dy}" r="0.9" fill="#3c4424"/>`;
  s += `<circle cx="10.5" cy="${y - 1}" r="1" fill="#fff" stroke="${INK}" stroke-width="0.6"/>`;
  return svg(s);
}

/* ----------------------------------------------------------------- food */
function plate(inner) {
  return svg(`<ellipse cx="16" cy="22" rx="13" ry="6" fill="#e8e2d2" ${S}/><ellipse cx="16" cy="21.5" rx="9" ry="3.6" fill="#d2ccba"/>${inner}${steam}`);
}
function steak(cooked) {
  const meat = cooked ? '#8a5230' : '#c2443c', fat = cooked ? '#d8b078' : '#f2dcd0';
  let s = `<path d="M5 14 C5 7, 15 5, 21 8 C28 11, 29 20, 23 24 C17 28, 6 24, 5 14 Z" fill="${meat}" ${S}/>`;
  s += `<path d="M8 13 C9 9, 15 8, 19 10" fill="none" stroke="${fat}" stroke-width="2" stroke-linecap="round"/>`;
  s += `<circle cx="19" cy="18" r="2.6" fill="${fat}" stroke="${INK}" stroke-width="1"/>`;
  if (cooked) s += `<path d="M9 17 l5 6 M13 14 l6 8" stroke="#4a2a14" stroke-width="1.4" stroke-linecap="round"/>` + steam;
  return svg(s);
}
function drumstick(cooked, size = 1) {
  const meat = cooked ? '#b8742c' : '#e0a090', r = 7.5 * size;
  let s = `<path d="M17 17 L26 26" stroke="#f0e8d8" stroke-width="3.6" stroke-linecap="round"/><path d="M17 17 L26 26" stroke="${INK}" stroke-width="5.6" stroke-linecap="round" opacity="0.001"/>`;
  s += `<circle cx="26" cy="24.5" r="2.2" fill="#f0e8d8" ${S}/><circle cx="24.5" cy="26.5" r="2.2" fill="#f0e8d8" ${S}/>`;
  s += `<ellipse cx="13" cy="13" rx="${r + 1}" ry="${r}" transform="rotate(40 13 13)" fill="${meat}" ${S}/>`;
  s += `<path d="M9 10 q3 -3 7 -1" fill="none" stroke="${cooked ? '#e6b062' : '#f4d0c4'}" stroke-width="1.8" stroke-linecap="round"/>`;
  if (cooked) s += steam;
  return svg(s);
}

/* ---------------------------------------------------------------- tools */
function axe(head, handle = '#8a6238', big = 1) {
  let s = `<path d="M8 27 L22 7" stroke="${INK}" stroke-width="4.6" stroke-linecap="round"/><path d="M8 27 L22 7" stroke="${handle}" stroke-width="2.6" stroke-linecap="round"/>`;
  s += `<path d="M17 8 L23 4 C${27 + big} ${5 + big}, ${29 + big} ${10 + big}, ${27 + big} ${16 + big} L21 12 Z" fill="${head}" ${S}/>`;
  s += `<path d="M24 6 C27 8, 28 11, 27 14" fill="none" stroke="#fff" stroke-width="1" opacity="0.6"/>`;
  return svg(s);
}
function rod(reel) {
  let s = `<path d="M4 28 L26 4" stroke="${INK}" stroke-width="3.4" stroke-linecap="round"/><path d="M4 28 L26 4" stroke="${reel ? '#3a5a8a' : '#c8a85a'}" stroke-width="1.8" stroke-linecap="round"/>`;
  s += `<path d="M26 4 C29 10, 27 16, 25 20" fill="none" stroke="#e8e8e8" stroke-width="0.9"/>`;
  s += reel ? `<path d="M25 20 q-2 3 1 4" fill="none" stroke="${INK}" stroke-width="1.3" stroke-linecap="round"/><circle cx="10" cy="24" r="3.2" fill="#b8b8bc" ${S}/><circle cx="10" cy="24" r="1" fill="${INK}"/>`
            : `<circle cx="25" cy="21" r="2.2" fill="#d23c2c" ${S}/><path d="M25 23 v3 q0 2 -2 1" fill="none" stroke="${INK}" stroke-width="1.1" stroke-linecap="round"/>`;
  if (!reel) for (const [x, y] of [[9, 22.5], [14, 17], [19, 11.6]]) s += `<path d="M${x - 1} ${y - 1} l2 2" stroke="${INK}" stroke-width="1"/>`;   // cane joints
  return svg(s);
}
const pickaxe = () => svg(
  `<path d="M9 27 L20 9" stroke="${INK}" stroke-width="4.6" stroke-linecap="round"/><path d="M9 27 L20 9" stroke="#8a6238" stroke-width="2.6" stroke-linecap="round"/>` +
  `<path d="M6 9 C13 3, 24 4, 29 13 C24 9, 14 8, 8 12 Z" fill="#9a9aa0" ${S}/>`);
function blade({ len, width, colour = '#c8ccd2', grip = '#6a4a2e', hook = false }) {
  // drawn pointing up-right from a handle at bottom-left
  const x0 = 9, y0 = 23, x1 = x0 + len * 0.72, y1 = y0 - len * 0.72, w = width;
  let s = `<path d="M4 28 L${x0} ${y0}" stroke="${INK}" stroke-width="5.4" stroke-linecap="round"/><path d="M4 28 L${x0} ${y0}" stroke="${grip}" stroke-width="3.4" stroke-linecap="round"/>`;
  s += hook
    ? `<path d="M${x0 - w} ${y0 - w} L${x1 - 2} ${y1} C${x1 + 3} ${y1 - 4}, ${x1 + 7} ${y1 + 2}, ${x1 + 2} ${y1 + 7} L${x1 + 1} ${y1 + 3.5} L${x0 + w} ${y0 + w} Z" fill="${colour}" ${S}/>`
    : `<path d="M${x0 - w} ${y0 - w} L${x1 - w * 0.4} ${y1 - w * 0.9} L${x1 + 2} ${y1 - 2} L${x0 + w} ${y0 + w} Z" fill="${colour}" ${S}/>`;
  s += `<path d="M${x0} ${y0 - 1.5} L${x1 - 1} ${y1}" stroke="#fff" stroke-width="0.9" opacity="0.7"/>`;
  return svg(s);
}
const matches = () => svg(
  `<rect x="4" y="13" width="19" height="13" rx="1.5" fill="#c8402c" ${S}/><rect x="4" y="22" width="19" height="4" fill="#5a4636" ${S}/>` +
  `<rect x="7" y="15.5" width="13" height="4.5" rx="1" fill="#f2e2a8" stroke="${INK}" stroke-width="0.8"/>` +
  `<path d="M17 14 L27 4" stroke="${INK}" stroke-width="3" stroke-linecap="round"/><path d="M17 14 L27 4" stroke="#e8d2a0" stroke-width="1.5" stroke-linecap="round"/>` +
  `<circle cx="27.5" cy="3.8" r="2.2" fill="#b02a20" ${S}/>`);

/* ------------------------------------------------------------- clothing */
function hat(colour, band, wide = 14) {
  return svg(`<ellipse cx="16" cy="21" rx="${wide}" ry="4.6" fill="${colour}" ${S}/>` +
    `<path d="M8.5 20.5 C8 11, 12 8, 16 9.5 C20 8, 24 11, 23.5 20.5 C19 22.5, 13 22.5, 8.5 20.5 Z" fill="${colour}" ${S}/>` +
    `<path d="M8.7 18 C13 20, 19 20, 23.3 18" fill="none" stroke="${band}" stroke-width="2.2"/>`);
}
const gloves = () => svg(
  `<path d="M9 28 V17 L5 12 C4 10, 6.5 9, 8 11 L10 13 V7 C10 5, 13 5, 13 7 V5.5 C13 3.5, 16 3.5, 16 5.5 V7 C16 5, 19 5, 19 7 V9 C19 7, 22 7.5, 22 9.5 V19 C22 22, 21 24, 20 28 Z" fill="#c89a52" ${S}/>` +
  `<path d="M13 8 V14 M16 7.5 V14 M19 9 V14" stroke="${INK}" stroke-width="0.9"/><path d="M9 24.5 H20.6" stroke="#8a6230" stroke-width="2"/>`);
const boots = () => svg(
  `<path d="M10 3 H19 V17 C24 18, 28 20, 28 24 V27 H8 V19 C9 14, 10 9, 10 3 Z" fill="#6e4a2c" ${S}/>` +
  `<path d="M8 27 H28" stroke="${INK}" stroke-width="3" stroke-linecap="round"/><path d="M10.4 7 H19 M12 16 l5 -1.5 M12.6 12 l5 -1" stroke="#3e2a18" stroke-width="1.1"/>`);
const jacket = () => svg(
  `<path d="M11 4 L5 7 L2 18 L7 19.5 L8 14 V28 H24 V14 L25 19.5 L30 18 L27 7 L21 4 L16 8 Z" fill="#a08454" ${S}/>` +
  `<path d="M16 8 V28" stroke="${INK}" stroke-width="1.1"/><path d="M11 4 L16 11 L21 4" fill="#6e5a38" ${S}/>` +
  `<rect x="10" y="19" width="4" height="4" fill="none" stroke="${INK}" stroke-width="0.9"/><rect x="18" y="19" width="4" height="4" fill="none" stroke="${INK}" stroke-width="0.9"/>`);

/* ------------------------------------------------------------ resources */
function log(bark, wood) {
  return svg(`<path d="M7 11 H25 V23 H7 Z" fill="${bark}"/><path d="M7 11 H25 M7 23 H25" ${S}/>` +
    `<ellipse cx="25" cy="17" rx="3.4" ry="6" fill="${bark}" ${S}/>` +
    `<ellipse cx="7" cy="17" rx="3.4" ry="6" fill="${wood}" ${S}/><ellipse cx="7" cy="17" rx="1.5" ry="2.8" fill="none" stroke="${INK}" stroke-width="0.8" opacity="0.6"/>` +
    `<path d="M12 14 h5 M15 19.5 h6 M19 15.5 h3" stroke="${INK}" stroke-width="0.9" opacity="0.55" stroke-linecap="round"/>`);
}
function rock(colour, flecks) {
  let s = `<path d="M5 22 L8 12 L15 7 L23 9 L28 17 L25 25 L10 26 Z" fill="${colour}" ${S}/><path d="M8 12 L14 15 L15 7 M14 15 L22 18 L23 9 M22 18 L25 25 M14 15 L10 26" fill="none" stroke="${INK}" stroke-width="0.8" opacity="0.5"/>`;
  if (flecks) for (const [x, y] of [[12, 19], [18, 12], [20, 22], [11, 13.5]]) s += `<circle cx="${x}" cy="${y}" r="1.7" fill="${flecks}"/>`;
  return svg(s);
}
const pecans = () => svg([[11, 13, -30], [21, 15, 25], [15, 22, 80]].map(([x, y, r]) =>
  `<ellipse cx="${x}" cy="${y}" rx="6.2" ry="4" transform="rotate(${r} ${x} ${y})" fill="#8a5a30" ${S}/>` +
  `<path d="M${x - 4} ${y} h8" transform="rotate(${r} ${x} ${y})" stroke="#4e3018" stroke-width="1" stroke-linecap="round"/>`).join(''));
const berries = () => svg(
  `<path d="M16 9 C14 5, 18 3, 21 4 C20 7, 18 9, 16 9 Z" fill="#4a8a3a" ${S}/>` +
  [[12, 13], [18, 12], [22, 16], [9, 18], [15, 18], [20, 21], [13, 23], [17, 25]].map(([x, y]) =>
    `<circle cx="${x}" cy="${y}" r="3.3" fill="#2e2248" ${S}/><circle cx="${x - 1}" cy="${y - 1}" r="0.9" fill="#8a7ab8"/>`).join(''));
const fruit = (fill, shine, spots, r = 5, leaf = true) => svg(
  (leaf ? `<path d="M16 8 C13 4, 17 2, 21 3 C20 6, 18 8, 16 8 Z" fill="#4a8a3a" ${S}/>` : '') +
  spots.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" ${S}/><circle cx="${x - r * 0.35}" cy="${y - r * 0.35}" r="${r * 0.25}" fill="${shine}"/>`).join(''));
const nuts = (fill, dark, round) => svg([[11, 13, -20], [21, 14, 30], [15, 22, 70]].map(([x, y, r]) =>
  `<ellipse cx="${x}" cy="${y}" rx="${round ? 5.6 : 5.2}" ry="${round ? 5.2 : 4.4}" transform="rotate(${r} ${x} ${y})" fill="${fill}" ${S}/>` +
  `<path d="M${x - 3} ${y - 2} q3 2 6 0" transform="rotate(${r} ${x} ${y})" fill="none" stroke="${dark}" stroke-width="1.1" stroke-linecap="round"/>`).join(''));
const onions = () => svg([[10, -8], [16, 0], [22, 9]].map(([x, lean]) =>
  `<path d="M${x} 24 L${x + lean * 0.6} 5" fill="none" stroke="#5a9a3e" stroke-width="2.6" stroke-linecap="round"/>` +
  `<ellipse cx="${x}" cy="25" rx="3.2" ry="3.8" fill="#f2efe2" ${S}/>`).join(''));
const pawpawIcon = () => svg(`<path d="M16 6 C12 3, 17 1, 21 3 C20 5, 18 6, 16 6 Z" fill="#4a8a3a" ${S}/>` +
  `<ellipse cx="12" cy="17" rx="5.5" ry="8.5" transform="rotate(-18 12 17)" fill="#a8b858" ${S}/><ellipse cx="21" cy="18" rx="5.5" ry="8.5" transform="rotate(16 21 18)" fill="#b8c466" ${S}/>` +
  `<circle cx="11" cy="20" r="1" fill="#6a5a2a"/><circle cx="22" cy="15" r="1" fill="#6a5a2a"/>`);
const chanterelles = () => svg([[11, 15, 1], [21, 18, 0.85]].map(([x, y, k]) =>
  `<path d="M${x - 2 * k} ${y + 11 * k} L${x - 1.5 * k} ${y} L${x + 1.5 * k} ${y} L${x + 2 * k} ${y + 11 * k} Z" fill="#f2c05a" ${S}/>` +
  `<path d="M${x - 8 * k} ${y - 3 * k} Q${x} ${y - 7 * k} ${x + 8 * k} ${y - 3 * k} Q${x + 5 * k} ${y + 3 * k} ${x} ${y + 2 * k} Q${x - 5 * k} ${y + 3 * k} ${x - 8 * k} ${y - 3 * k} Z" fill="#f0a020" ${S}/>`).join(''));
const morels = () => svg([[11, 16, 1], [21, 18, 0.85]].map(([x, y, k]) =>
  `<rect x="${x - 2.2 * k}" y="${y + 3 * k}" width="${4.4 * k}" height="${8 * k}" rx="1.5" fill="#efe2c4" ${S}/>` +
  `<path d="M${x} ${y - 11 * k} C${x + 6 * k} ${y - 7 * k}, ${x + 6 * k} ${y + 4 * k}, ${x} ${y + 5 * k} C${x - 6 * k} ${y + 4 * k}, ${x - 6 * k} ${y - 7 * k}, ${x} ${y - 11 * k} Z" fill="#8a6a40" ${S}/>` +
  [[-2, -5], [2, -3], [-1.5, 0], [2, 2], [0, -8]].map(([a, b]) => `<ellipse cx="${x + a * k}" cy="${y + b * k}" rx="${1.3 * k}" ry="${1.7 * k}" fill="#4e3a20"/>`).join('')).join(''));
const jar = (fill) => svg(`<rect x="9" y="10" width="14" height="18" rx="3" fill="${fill}" ${S}/><rect x="10" y="5" width="12" height="5" rx="1.2" fill="#c8b070" ${S}/>` +
  `<rect x="11.5" y="15" width="9" height="7" rx="1" fill="#f4eeda" stroke="${INK}" stroke-width="0.8"/><path d="M11.5 12.5 v3" stroke="#fff" stroke-width="1.4" stroke-linecap="round" opacity="0.6"/>`);
const bowl = (fill, bits) => svg(steam + `<path d="M4 15 H28 C28 23, 23 28, 16 28 C9 28, 4 23, 4 15 Z" fill="#d8cdb4" ${S}/><ellipse cx="16" cy="15" rx="12" ry="4" fill="${fill}" ${S}/>` +
  [[11, 14.5], [17, 16], [21, 14]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.6" fill="${bits}"/>`).join(''));
const coins = () => svg([[16, 23], [13, 17.5], [18, 12]].map(([x, y]) =>
  `<ellipse cx="${x}" cy="${y + 2}" rx="8.5" ry="3.8" fill="#b88a1c" ${S}/><ellipse cx="${x}" cy="${y}" rx="8.5" ry="3.8" fill="#f0c84a" ${S}/>`).join('') +
  `<ellipse cx="18" cy="12" rx="5" ry="1.9" fill="none" stroke="#b88a1c" stroke-width="1"/>`);
const burnt = () => svg(
  `<path d="M5 22 C5 15, 12 13, 17 14 C24 14, 28 18, 26 23 C24 27, 8 28, 5 22 Z" fill="#26201c" ${S}/><path d="M10 19 q3 -2 6 0 M17 22 q3 -1 5 1" fill="none" stroke="#5a4e46" stroke-width="1.2" stroke-linecap="round"/>` +
  `<path d="M11 10 q-3 -3 0 -6 M18 9 q-3 -3 0 -6" fill="none" stroke="#6a625c" stroke-width="1.6" stroke-linecap="round"/>`);
const garBalls = () => plate([[11, 18], [17, 15.5], [21, 19.5]].map(([x, y]) =>
  `<circle cx="${x}" cy="${y}" r="4.4" fill="#c8843c" ${S}/><circle cx="${x - 1.3}" cy="${y - 1.4}" r="1" fill="#e6b062"/>`).join(''));

/* ---------------------------------------------------------- animal bits */
function hide(colour, marks = '') {
  return svg(`<path d="M9 4 L13 7 H19 L23 4 L25 9 L29 11 L25 15 V19 L29 24 L24 26 L21 23 L19 28 H13 L11 23 L8 26 L3 24 L7 19 V15 L3 11 L7 9 Z" fill="${colour}" ${S}/>${marks}`);
}
const spots = (c) => [[12, 12], [19, 11], [16, 16], [11, 19], [20, 19], [15, 22]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.4" fill="${c}"/>`).join('');
const shell = () => svg(
  `<path d="M3 22 C4 10, 13 6, 20 8 C27 10, 30 16, 29 22 Z" fill="#9a917e" ${S}/>` +
  [9, 13.5, 18, 22.5].map(x => `<path d="M${x} ${x < 12 ? 11 : 8.6} Q${x - 1.6} 16 ${x - 0.5} 22" fill="none" stroke="${INK}" stroke-width="1"/>`).join('') +
  `<path d="M3 22 H29" ${S}/>`);
const feather = () => svg(
  `<path d="M6 28 C8 16, 15 6, 26 3 C27 12, 21 22, 9 25 Z" fill="#7a5a3a" ${S}/>` +
  `<path d="M6 28 C12 19, 18 11, 25 4" fill="none" stroke="#f0e6d0" stroke-width="1.2"/>` +
  `<path d="M13 21 l7 -2 M16 16 l7 -3 M19 11 l5 -2" stroke="#2e2018" stroke-width="1.8" stroke-linecap="round"/>`);
const snakeskin = () => svg(
  `<path d="M3 9 C9 3, 13 15, 17 12 C22 8, 24 20, 29 16 L29 23 C24 27, 22 15, 17 19 C13 22, 9 10, 3 16 Z" fill="#b8905a" ${S}/>` +
  [[8, 10.5], [14, 15.5], [20, 14.5], [25.5, 20]].map(([x, y]) => `<path d="M${x - 2} ${y} l2 -2.6 l2 2.6 l-2 2.6 Z" fill="#5a3a22"/>`).join(''));
const rattle = () => svg(
  [[7, 24, 5.6], [12, 19.5, 5], [16.5, 15.5, 4.3], [20.5, 12, 3.6], [24, 9, 2.9], [26.8, 6.4, 2.2]].map(([x, y, r]) =>
    `<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r * 0.8}" transform="rotate(-42 ${x} ${y})" fill="#d8c898" ${S}/>`).join(''));
const claw = () => svg(
  `<path d="M7 6 C9 3, 15 3, 16 7 L13 11 C10 11, 7 9, 7 6 Z" fill="#3a2c22" ${S}/>` +
  `<path d="M13 10 C22 10, 28 18, 27 28 C22 22, 16 18, 10 17 C9 14, 10 11, 13 10 Z" fill="#e8dcc0" ${S}/><path d="M14 12.5 C20 13.5, 24 18, 25.5 23" fill="none" stroke="#fff" stroke-width="1" opacity="0.7"/>`);

/* --------------------------------------------------------- the pictures */
export const ICONS = {
  coins: coins(),

  hatchet: axe('#9a7a62', '#8a6238', 0),          // rusty head
  good_axe: axe('#c2c8ce', '#a8763c', 1),
  felling_axe: axe('#e8eef4', '#5a3a22', 2.5),
  cane_pole: rod(false),
  spinning_rod: rod(true),
  pickaxe: pickaxe(),
  matches: matches(),
  worms: svg(`<path d="M5 23 C8 14, 12 26, 16 17 S24 20, 27 10" fill="none" stroke="${INK}" stroke-width="6.5" stroke-linecap="round"/>` +
             `<path d="M5 23 C8 14, 12 26, 16 17 S24 20, 27 10" fill="none" stroke="#c0605a" stroke-width="4" stroke-linecap="round"/>` +
             `<path d="M13.2 20.5 l1.6 -2.6" stroke="#e39a8e" stroke-width="3.2" stroke-linecap="round"/><circle cx="26.4" cy="11.2" r="0.8" fill="${INK}"/>`),
  spinner: svg(`<path d="M6 5 L16 15" stroke="${INK}" stroke-width="1.4" stroke-linecap="round"/><circle cx="6" cy="5" r="1.8" fill="none" ${S}/>` +
               `<path d="M11 13 C8 18, 12 25, 18 23 C22 21, 20 14, 15 11 Z" fill="#d9dde2" ${S}/><path d="M12.5 15 C11 18, 13 21.5, 16.5 21" fill="none" stroke="#fff" stroke-width="1.4" stroke-linecap="round"/>` +
               `<circle cx="17.5" cy="16.5" r="2.2" fill="#d8402e" ${S}/>` +
               `<path d="M19 18 L24 23 C28 26, 28 30, 24 29 C22 28.5, 22 26.5, 23.5 26" fill="none" stroke="${INK}" stroke-width="1.6" stroke-linecap="round"/>`),

  knife: blade({ len: 16, width: 1.7, grip: '#7a2c22' }),
  machete: blade({ len: 26, width: 2.4 }),
  bush_hook: blade({ len: 22, width: 2.0, hook: true, grip: '#8a6238' }),

  straw_hat: hat('#e2c878', '#7a5a34', 14.5),
  ranger_hat: hat('#7a6a44', '#3a3020', 13),
  gloves: gloves(),
  boots: boots(),
  jacket: jacket(),

  oak_log: log('#7a5a3c', '#d8b888'),
  cedar_log: log('#8a4a36', '#e8a890'),
  pine_log: log('#6a5440', '#f0d898'),

  raw_bluegill: fish({ body: '#5a84a0', belly: '#e8a03c', deep: 1.25, spot: '#1e2c44' }),
  raw_perch: fish({ body: '#6f8a3e', belly: '#e6d26a', deep: 1.1, spot: '#1e2c44' }),
  raw_bass: fish({ body: '#5e8a4e', belly: '#e8ecd8', stripe: '#2e4426' }),
  raw_catfish: fish({ body: '#6a7480', belly: '#d8dce0', deep: 0.9, whiskers: true }),
  raw_sunfish: fish({ body: '#3f8f9a', belly: '#f08a2c', deep: 1.3, spot: '#14181e' }),
  raw_goggleeye: fish({ body: '#6a5a34', belly: '#c8b070', deep: 1.2, bars: '#33290f', spot: '#b02a1e' }),
  raw_gar: gar(false),
  bluegill: cookedFish(1.25),
  perch: cookedFish(1),
  bass: cookedFish(1),
  catfish: cookedFish(0.9, { whiskers: true }),
  sunfish: cookedFish(1.3),
  goggleeye: cookedFish(1.2),
  gar: garBalls(),
  burnt_fish: burnt(),

  raw_rabbit: drumstick(false, 0.8),
  raw_turkey: drumstick(false, 1.05),
  raw_venison: steak(false),
  rabbit: drumstick(true, 0.8),
  turkey: drumstick(true, 1.05),
  venison: steak(true),

  pecans: pecans(),
  stew: bowl('#a8743c', '#e8e2c8'),
  venison_stew: bowl('#74421e', '#d8a060'),
  hunter_stew: bowl('#8a5a24', '#f0a020'),
  berry_jelly: jar('#3a2450'),
  plum_jelly: jar('#c8363a'),
  grape_jelly: jar('#5a2a6e'),
  pudding: bowl('#c8722a', '#8a5a30'),
  wild_onion: onions(),
  hickory_nut: nuts('#c8ad7a', '#7a6238', false),
  walnut: nuts('#7c9a3c', '#4a6020', true),
  plum: fruit('#c8363a', '#f2a0a0', [[11, 16], [21, 15], [16, 23]], 5.2),
  persimmon: fruit('#ee8a2a', '#fbd08a', [[11, 17], [21, 16], [16, 24]], 5.4),
  huckleberry: fruit('#2a3260', '#8a96d0', [[10, 14], [17, 12], [23, 16], [8, 20], [14, 19], [20, 22], [13, 25]], 3.1),
  muscadine: fruit('#4a2458', '#b08ac8', [[11, 13], [18, 12], [23, 17], [9, 19], [15, 18], [20, 23], [13, 24]], 3.6),
  pawpaw: pawpawIcon(),
  chanterelle: chanterelles(),
  morel: morels(),
  blackberries: berries(),
  stone: rock('#9a968e'),
  iron_ore: rock('#7e746c', '#b8552c'),

  shell: shell(),
  feather: feather(),
  snakeskin: snakeskin(),
  rattle: rattle(),
  deer_hide: hide('#b88a5a'),
  raccoon_pelt: hide('#8a867e', `<path d="M13 23.5 h6 M13.5 26 h5" stroke="#26262a" stroke-width="1.6"/><path d="M11 9.5 h10" stroke="#26262a" stroke-width="2.4" stroke-linecap="round"/>`),
  pelt: hide('#a89a84', `<path d="M16 8 V26" stroke="#7a6e5c" stroke-width="3" opacity="0.6"/>`),
  bobcat_pelt: hide('#c89a5e', spots('#5a3e24')),
  bear_claw: claw(),
};

/* ------------------------------------------------ panel and skill icons */
const flame = () => svg(
  `<path d="M16 3 C18 9, 25 12, 25 20 C25 25.5, 21 29, 16 29 C11 29, 7 25.5, 7 20 C7 16, 10 14, 11 10 C13 12, 14 13, 14 15 C15 11, 15 7, 16 3 Z" fill="#f07a24" ${S}/>` +
  `<path d="M16 15 C17 19, 21 20, 21 24 C21 27, 19 28.5, 16 28.5 C13 28.5, 11 27, 11 24 C11 21, 14 20, 16 15 Z" fill="#ffd24a"/>`);
const pan = () => svg(
  `<path d="M19 20 L30 26" stroke="${INK}" stroke-width="5" stroke-linecap="round"/><path d="M19 20 L30 26" stroke="#6a4a2e" stroke-width="3" stroke-linecap="round"/>` +
  `<ellipse cx="13" cy="16" rx="11" ry="8" fill="#3a3a40" ${S}/><ellipse cx="13" cy="15.5" rx="8.5" ry="5.8" fill="#55555c"/>` +
  `<path d="M7 16 C7 12, 12 11, 15 13 C19 12, 20 17, 17 19 C14 21, 8 20, 7 16 Z" fill="#fff"/><circle cx="13" cy="16" r="2.4" fill="#f0b82a" stroke="${INK}" stroke-width="0.8"/>`);
const basket = () => svg(
  `<path d="M7 15 C7 4, 25 4, 25 15" fill="none" stroke="${INK}" stroke-width="4" stroke-linecap="round"/><path d="M7 15 C7 4, 25 4, 25 15" fill="none" stroke="#a8763c" stroke-width="2" stroke-linecap="round"/>` +
  [[11, 14], [16, 12.5], [21, 14]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3" fill="#2e2248" ${S}/>`).join('') +
  `<path d="M4 15 H28 L25 27 H7 Z" fill="#c89a52" ${S}/><path d="M5 19 H27 M6 23 H26 M11 15 L12 27 M16 15 V27 M21 15 L20 27" stroke="#7a5626" stroke-width="1.1"/>`);
const hook = () => svg(
  `<path d="M18 3 V17 C18 26, 6 26, 7 17 L7 15" fill="none" stroke="${INK}" stroke-width="4.4" stroke-linecap="round" stroke-linejoin="round"/>` +
  `<path d="M18 3 V17 C18 26, 6 26, 7 17 L7 15" fill="none" stroke="#c8ccd2" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>` +
  `<path d="M7 14 L4 19 L10.5 18 Z" fill="#c8ccd2" ${S}/><circle cx="18" cy="4" r="2.2" fill="none" stroke="${INK}" stroke-width="1.4"/>` +
  `<path d="M22 12 q3 3 6 0 M23 18 q3 3 6 0" fill="none" stroke="#7fb8d8" stroke-width="1.6" stroke-linecap="round"/>`);
const crossed = () => svg(
  [1, -1].map(d => `<g transform="translate(16 16) scale(${d} 1)">` +
    `<path d="M-12 12 L-8 8" stroke="${INK}" stroke-width="5" stroke-linecap="round"/><path d="M-12 12 L-8 8" stroke="#6a4a2e" stroke-width="3" stroke-linecap="round"/>` +
    `<path d="M-9.5 6 L-6 9.5" stroke="${INK}" stroke-width="2.6" stroke-linecap="round"/>` +
    `<path d="M-9 6.5 L9 -12 L12 -12.5 L11.5 -9.5 L-6.5 9 Z" fill="#c8ccd2" ${S}/></g>`).join(''));
const fist = () => svg(
  `<path d="M9 30 V22 C5 20, 4 15, 6 11 L7 8 C7.5 6, 10.5 6, 10.5 8 V7 C10.5 4.6, 14 4.6, 14 7 V6.4 C14 4, 17.5 4, 17.5 6.4 V7.4 C17.5 5.2, 21 5.2, 21 7.6 V13 C24 12, 27 14, 25 17 L21 22 V30 Z" fill="#d9a882" ${S}/>` +
  `<path d="M10.5 8 V13 M14 7 V13 M17.5 7.4 V13 M10 15.5 C14 14, 18 14, 21 13" fill="none" stroke="${INK}" stroke-width="1"/>`);
const shield = () => svg(
  `<path d="M16 3 L27 6 V15 C27 22, 22 27, 16 29.5 C10 27, 5 22, 5 15 V6 Z" fill="#8a9aa8" ${S}/>` +
  `<path d="M16 3 V29.5 M5.5 13 H26.5" stroke="#e8d28a" stroke-width="2.6"/><path d="M16 3 L27 6 V15 C27 22, 22 27, 16 29.5 C10 27, 5 22, 5 15 V6 Z" fill="none" ${S}/>`);
const heart = () => svg(
  `<path d="M16 28 C6 21, 3 15, 4.5 10.5 C6 6, 12 5, 16 10 C20 5, 26 6, 27.5 10.5 C29 15, 26 21, 16 28 Z" fill="#d8423a" ${S}/>` +
  `<path d="M8 11 C9 8.6, 11.5 8.4, 13 9.6" fill="none" stroke="#fff" stroke-width="1.6" stroke-linecap="round" opacity="0.8"/>`);
const backpack = () => svg(
  `<path d="M11 8 C11 2, 21 2, 21 8" fill="none" stroke="${INK}" stroke-width="3.6" stroke-linecap="round"/><path d="M11 8 C11 2, 21 2, 21 8" fill="none" stroke="#7a5a34" stroke-width="1.6" stroke-linecap="round"/>` +
  `<path d="M7 12 C7 8, 25 8, 25 12 V25 C25 28, 23 29, 21 29 H11 C9 29, 7 28, 7 25 Z" fill="#a8763c" ${S}/>` +
  `<path d="M7 13 C10 17, 22 17, 25 13" fill="none" ${S}/><rect x="11" y="19" width="10" height="7" rx="1.5" fill="#c89a52" ${S}/>` +
  `<rect x="14.4" y="14.5" width="3.2" height="4.4" rx="0.8" fill="#e8d28a" stroke="${INK}" stroke-width="1"/>`);
const bars = () => svg(
  [[5, 20, '#7ed36b'], [13, 14, '#7ed36b'], [21, 7, '#ffd75e']].map(([x, y, c]) => `<rect x="${x}" y="${y}" width="6" height="${28 - y}" rx="1" fill="${c}" ${S}/>`).join('') +
  `<path d="M3 28.5 H29" ${S}/>`);
const scroll = () => svg(
  `<path d="M8 5 H25 C27 5, 28 7, 26.5 9 H9.5 Z" fill="#c8b07a" ${S}/><path d="M9 8 H25 V25 C25 27, 27 27.5, 27 27.5 H11 C9.5 27.5, 9 26, 9 25 Z" fill="#efe3c8" ${S}/>` +
  `<path d="M12.5 13 H21.5 M12.5 17 H21.5 M12.5 21 H18" stroke="#7a2c22" stroke-width="1.5" stroke-linecap="round"/>`);
const question = () => svg(
  `<circle cx="16" cy="16" r="12.5" fill="#4a78c2" ${S}/>` +
  `<path d="M11.5 12.5 C11.5 7, 20.5 7, 20.5 12.5 C20.5 16, 16 15.5, 16 19.5" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round"/><circle cx="16" cy="24" r="1.9" fill="#fff"/>`);
const note = () => svg(
  `<path d="M12 7 L25 4.5 V9.5 L12 12 Z" fill="#ffd75e" ${S}/><path d="M12 8 V23 M25 6 V20.5" stroke="${INK}" stroke-width="2.2" stroke-linecap="round"/>` +
  `<ellipse cx="9" cy="23.5" rx="4.2" ry="3.2" fill="#ffd75e" ${S}/><ellipse cx="22" cy="21" rx="4.2" ry="3.2" fill="#ffd75e" ${S}/>`);

const running = () => svg(
  `<path d="M3 11 H9 M2 16 H7 M4 21 H9" stroke="#fff" stroke-width="1.8" stroke-linecap="round" opacity="0.85"/>` +
  `<path d="M13 5 H21 V15 C25 16, 30 18, 30 22 V25 H12 V17 C13 13, 13 9, 13 5 Z" fill="#6e4a2c" ${S}/>` +
  `<path d="M12 25 H30" stroke="${INK}" stroke-width="3" stroke-linecap="round"/><path d="M13.4 8.5 H21 M15 14.5 l5 -1.2" stroke="#3e2a18" stroke-width="1.1"/>`);

export const SKILL_ICONS = {
  Endurance: running(),
  Woodcutting: axe('#c2c8ce', '#a8763c', 1), Firemaking: flame(), Fishing: hook(), Cooking: pan(), Foraging: basket(),
  Mining: pickaxe(), Attack: crossed(), Strength: fist(), Defence: shield(), Health: heart(),
};
export const RUN_ICON = running();
export const TAB_ICONS = { inv: backpack(), skills: bars(), quests: scroll(), gear: shield(), help: question(), music: note() };
