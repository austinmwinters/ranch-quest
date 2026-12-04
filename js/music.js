/*
 * music.js - the ranch radio.
 *
 * There are no sound files. Every tune is written out below as notes, and the
 * browser plays them on a handful of simple made-up instruments (a banjo, a
 * fiddle, a harmonica, a guitar, a bass and a music box), the way old computer
 * games did. The tunes are our own.
 *
 * How a tune is written
 *   key    the home note, as a piano key number (60 = middle C)
 *   beats  beats in a bar (4, or 3 for a waltz)
 *   style  what the guitar and bass do underneath
 *   parts  each has a lead instrument, one chord per bar, and the melody
 *
 * Melody notes are steps of the scale: 1 is the home note, 5 the fifth above.
 *   '  after a number = an octave up      ,  = an octave down     b  before = flat
 *   -  = a rest
 * and a letter for how long:  s quarter-beat, e half, (nothing) one, d one and a half,
 *                             h two, t three, w four.
 * Bars are split with |.
 */

const TUNES = {
  porch: { name: 'Front Porch', key: 67, beats: 4, bpm: 104, style: 'boomchick', swing: 0.1, parts: [
    { lead: 'banjo',
      chords: '1 1 4 1  1 1 5 5  1 1 4 1  1 5 1 1',
      tune: `5,e 6,e 1 3e 2e 1 | 3e 5e 5 3e 2e 1 | 4e 6e 6 4e 6e 1' | 5h 3e 2e 1 |
             5,e 6,e 1 3e 2e 1 | 3e 5e 6 5e 3e 5 | 2e 3e 2 7,e 6,e 5, | 2h -e 5,e 6,e 7,e |
             1e 2e 3 5e 3e 2 | 1e 6,e 5, 1e 2e 3 | 4e 3e 4 6e 5e 4 | 3e 2e 1 5,h |
             5e 6e 5 3e 2e 1 | 2e 3e 2e 1e 7, 2 | 1h 5,e 6,e 1 | 1t -` },
    { lead: 'fiddle',
      chords: '4 4 1 1  5 5 1 1  4 4 1 6m  2m 5 1 1',
      tune: `6h 4 6 | 1'd 6e 4h | 5h 3 5 | 5d 3e 1h |
             2h 7, 2 | 4d 2e 7,h | 3e 2e 1 3e 5e 5 | 5t - |
             6e 1'e 1' 6e 4e 6 | 4e 6e 1' 6h | 5e 3e 5 3e 2e 1 | 3h 1 6, |
             2e 1e 6, 1e 2e 4 | 3e 2e 7, 2h | 1e 6,e 5, 6,e 7,e 1 | 1t -` },
  ] },

  morning: { name: 'Kiamichi Morning', key: 60, beats: 3, bpm: 138, style: 'waltz', parts: [
    { lead: 'whistle',
      chords: '1 1 4 1  1 6m 5 5  1 1 4 1  4 5 1 1',
      tune: `5, 1 3 | 5h 3 | 4 6 4 | 3t | 5, 1 3 | 5h 6 | 5 4 2 | 2t |
             5, 1 3 | 5h 1' | 6 1' 6 | 5t | 6 5 4 | 2 4 7, | 1t | 1h -` },
    { lead: 'fiddle',
      chords: '4 4 1 1  5 5 1 1  4 4 1 6m  2m 5 1 1',
      tune: `1'h 6 | 6 5 4 | 5h 3 | 3 2 1 | 7,h 2 | 4 3 2 | 3h 1 | 1h - |
             1'h 6 | 4 6 1' | 5h 3 | 1 2 3 | 4h 2 | 7, 1 2 | 1t | 1h -` },
  ] },

  pecan: { name: 'Pecan Shade', key: 62, beats: 4, bpm: 78, style: 'ballad', parts: [
    { lead: 'harmonica',
      chords: '1 4 1 5  1 4 5 1',
      tune: `3h 5 3 | 4d 3e 1h | 3h 2e 1e 6, | 2t - |
             3h 5 1' | 6d 5e 4h | 5e 3e 2 7, 2 | 1t -` },
    { lead: 'fiddle',
      chords: '6m 4 1 5  6m 4 5 1',
      tune: `6h 1' 6 | 6d 5e 4h | 5h 3 1 | 2t - |
             6h 1' 6 | 4d 5e 6h | 5e 4e 3 2 7, | 1t -` },
  ] },

  river: { name: 'River Drift', key: 65, beats: 4, bpm: 88, style: 'ballad', swing: 0.08, parts: [
    { lead: 'whistle',
      chords: '1 1 4 1  1 6m 2m 5',
      tune: `1d 2e 3h | 5d 3e 2 1 | 4d 6e 1'h | 5t - |
             3d 5e 5h | 6d 5e 3 1 | 2d 4e 6 4 | 2t -` },
    { lead: 'harmonica',
      chords: '1 1 4 1  4 5 1 1',
      tune: `1d 2e 3h | 5d 6e 1' 5 | 6d 1'e 6 4 | 5h 3h |
             4e 6e 1' 6 4 | 2e 3e 2 7, 5, | 1w | 1h -h` },
  ] },

  twotrack: { name: 'Two-Track', key: 64, beats: 4, bpm: 160, style: 'train', swing: 0.06, parts: [
    { lead: 'banjo',
      chords: '1 1 1 1  4 4 1 1  5 4 1 5',
      tune: `1e 1e b3e 3e 5e 3e 1 | 6e 5e 3e 5e 1'h | 1e 1e b3e 3e 5e 6e 5 | b7e 6e 5e 3e 1h |
             4e 4e 6e 4e 1'e 6e 4 | 6e 1'e 6e 4e 6h | 1e 1e b3e 3e 5e 3e 1 | 5,e 6,e 1e 3e 1h |
             2e 2e 5e 2e 7e 5e 2 | 6e 6e 4e 6e 1'e 6e 4 | 3e 5e 3e 1e 6,e 5,e 1 | 2e 7,e 5,e 7,e 2h` },
    { lead: 'fiddle',
      chords: '1 1 1 1  4 4 1 1  5 4 1 5',
      tune: `5h 3 5 | 6h 5h | 5h b7 5 | 3w | 6h 4 6 | 1'h 6h | 5h 3 5 | 3w |
             7h 5 7 | 6h 4h | 3e 2e 1 3e 2e 1 | 5,w` },
  ] },

  fireflies: { name: 'Fireflies', key: 62, beats: 3, bpm: 88, style: 'lull', parts: [
    { lead: 'box',
      chords: '1 1 4 1  1 6m 5 5  1 1 4 1  4 5 1 1',
      tune: `3h 5 | 1'h 5 | 6h 4 | 5t | 3h 5 | 1'h 6 | 5h 2 | 2t |
             3h 5 | 1'h 3' | 1'h 6 | 5t | 6h 1' | 7h 5 | 1't | 1'h -` },
    { lead: 'box',
      chords: '4 1 5 1  4 1 5 5  4 1 6m 4  1 5 1 1',
      tune: `6h 1' | 5h 3 | 2h 4 | 3t | 6h 1' | 5h 3 | 2h 3 | 2t |
             6h 1' | 5h 1' | 6h 3 | 4t | 3h 5 | 4h 2 | 1t | 1h -` },
  ] },

  prettiest: { name: 'The Prettiest Place', key: 67, beats: 4, bpm: 72, style: 'ballad', parts: [
    { lead: 'fiddle',
      chords: '1 4 1 5  1 4 5 1',
      tune: `5, 1 3 5 | 6h 4h | 5h 3 1 | 2t 5, |
             5, 1 3 5 | 1'h 6h | 7d 6e 5 2 | 1t -` },
    { lead: 'whistle',
      chords: '6m 4 1 5  1 4 5 1',
      tune: `3h 1 6, | 4h 6 1' | 5h 3 5 | 2t - |
             5, 1 3 5 | 1'h 6 4 | 2d 3e 2 7, | 1w` },
  ] },

  dustup: { name: 'Dust-Up', key: 57, up: 12, minor: true, beats: 4, bpm: 152, style: 'gallop', gap: 0, parts: [
    { lead: 'fiddle',
      chords: '1m 1m 7 1m  6 7 1m 1m',
      tune: `1e 1e 5e 5e 4e 3e 1 | 1e 2e 3e 5e 5h | 7,e 7,e 2e 4e 2e 7,e 2 | 3e 2e 1e 7,e 1h |
             6e 6e 1'e 6e 5e 4e 6 | 7e 7e 5e 4e 2h | 1'e 7e 5e 3e 1e 3e 5 | 1'h -h` },
    { lead: 'banjo',
      chords: '4m 4m 1m 1m  6 5 1m 1m',
      tune: `4e 4e 6e 4e 1'e 6e 4 | 4e 6e 1'e 6e 4h | 5e 5e 3e 1e 3e 5e 1' | 5h 3h |
             6e 5e 4e 6e 1'h | 5e 5e 2'e 5e 2'h | 1'e 7e 5e 3e 1e 3e 5 | 1h -h` },
  ] },

  kitchen: { name: "Nana's Kitchen", key: 65, beats: 4, bpm: 96, style: 'boomchick', swing: 0.12, soft: true, parts: [
    { lead: 'harmonica',
      chords: '1 1 4 4  5 5 1 1',
      tune: `3 5 5e 6e 5 | 3 1 1h | 4 6 6e 1'e 6 | 4h -h |
             2 5 5e 4e 2 | 2 7, 5,h | 1 3 5e 3e 1 | 1t -` },
    { lead: 'whistle',
      chords: '1 1 4 4  5 5 1 1',
      tune: `5 1' 1'e 6e 5 | 3 5 3h | 6 1' 1'e 6e 4 | 6h -h |
             5 4 2e 4e 2 | 7,h 2h | 1e 2e 3 2 1 | 1t -` },
  ] },
};

/* Which tunes play where. The first is played on arriving; the rest follow in turn. */
const SCENES = {
  roam: ['morning', 'porch', 'pecan'],
  compound: ['porch', 'morning'],
  quiet: ['pecan', 'morning'],
  prettiest: ['prettiest', 'pecan'],
  night: ['fireflies', 'pecan'],
  indoors: ['kitchen', 'fireflies'],
  river: ['river', 'pecan'],
  drive: ['twotrack', 'porch'],
  fight: ['dustup'],
};

const MAJOR = [0, 2, 4, 5, 7, 9, 11], MINOR = [0, 2, 3, 5, 7, 8, 10];
const LENGTH = { s: 0.25, e: 0.5, q: 1, d: 1.5, h: 2, t: 3, w: 4 };

/* Turn a written tune into a flat list of notes: when, which instrument, pitch, how long. */
export function compile(tune) {
  const scale = tune.minor ? MINOR : MAJOR, B = tune.beats, beat = 60 / tune.bpm;
  const out = [], problems = [];
  const at = (pos) => (pos + ((pos * 2) % 2 === 1 ? (tune.swing || 0) : 0)) * beat;      // late off-beats = swing
  const add = (pos, voice, note, len, vol = 1) => out.push({ t: at(pos), voice, note, d: len * beat, vol });
  let bar0 = 0, lastChord = '', same = 0;
  for (const part of tune.parts) {
    const chords = part.chords.trim().split(/\s+/);
    const bars = part.tune.split('|').map(s => s.trim().split(/\s+/));
    if (chords.length !== bars.length) problems.push(`${tune.name}: ${chords.length} chords but ${bars.length} bars`);
    bars.forEach((tokens, i) => {
      const start = (bar0 + i) * B;
      // the melody
      let pos = 0;
      for (const tok of tokens) {
        const m = /^(?:(-)|(b)?([1-7])([',]*))([seqdhtw])?$/.exec(tok);
        if (!m) { problems.push(`${tune.name}: bad note "${tok}"`); continue; }
        const len = LENGTH[m[5] || 'q'];
        if (!m[1]) {
          let n = tune.key + (tune.up || 0) + scale[m[3] - 1] - (m[2] ? 1 : 0);
          for (const c of m[4]) n += c === "'" ? 12 : -12;
          add(start + pos, part.lead, n, len);
        }
        pos += len;
      }
      if (Math.abs(pos - B) > 1e-6) problems.push(`${tune.name}: bar ${bar0 + i + 1} is ${pos} beats, not ${B}`);
      // the band underneath
      const c = /^(b)?([1-7])(m)?(7)?$/.exec(chords[i] || '1');
      if (!c) { problems.push(`${tune.name}: bad chord "${chords[i]}"`); return; }
      same = chords[i] === lastChord ? same + 1 : 0; lastChord = chords[i];
      const root = tune.key + scale[c[2] - 1] - (c[1] ? 1 : 0);
      const fold = (n, low) => low + (((n - low) % 12) + 12) % 12;
      const bass = fold(root, 40), fifth = bass + 7 <= 50 ? bass + 7 : bass - 5;
      const chord = [0, c[3] ? 3 : 4, 7].concat(c[4] ? [10] : []).map(s => fold(root + s, 55)).sort((a, b) => a - b);
      const strum = (p, vol = 1) => chord.forEach((n, k) => out.push({ t: at(start + p) + k * 0.012, voice: 'guitar', note: n, d: 0.5 * beat, vol }));
      const q = tune.soft ? 0.6 : 1;
      if (tune.style === 'boomchick') {
        add(start, 'bass', bass, 1); strum(1, q); add(start + 2, 'bass', fifth, 1); strum(3, q);
        if (!tune.soft) { add(start + 1, 'brush', 0, 0.5, 0.7); add(start + 3, 'brush', 0, 0.5, 0.7); strum(3.5, 0.5); }
      } else if (tune.style === 'waltz') {
        add(start, 'bass', same % 2 ? fifth : bass, 1); strum(1, 0.8); strum(2, 0.7);
      } else if (tune.style === 'lull') {
        add(start, 'bass', bass, 2, 0.6); add(start + 1, 'pick', chord[1], 1, 0.7); add(start + 2, 'pick', chord[2], 1, 0.6);
      } else if (tune.style === 'ballad') {
        add(start, 'bass', bass, 2, 0.8); add(start + 2, 'bass', same % 2 ? bass : fifth, 1.5, 0.6);
        [0, 1, 2, 1, 0, 1, 2, 1].forEach((k, j) => add(start + j * 0.5, 'pick', chord[k], 1, j % 2 ? 0.6 : 0.85));
      } else if (tune.style === 'train') {
        add(start, 'bass', bass, 1); add(start + 2, 'bass', fifth, 1);
        for (let j = 0; j < 8; j++) add(start + j * 0.5, 'brush', 0, 0.25, j % 4 === 2 ? 1 : 0.45);
        strum(1, 0.9); strum(1.5, 0.45); strum(3, 0.9); strum(3.5, 0.45);
      } else if (tune.style === 'gallop') {
        for (let j = 0; j < 4; j++) for (const [o, v] of [[0, 1], [0.5, 0.6], [0.75, 0.6]]) {
          add(start + j + o, 'bass', j === 2 ? fifth : bass, 0.25, v); add(start + j + o, 'brush', 0, 0.2, v * 0.7);
        }
        strum(1, 0.8); strum(3, 0.8);
      }
    });
    bar0 += bars.length;
  }
  out.sort((a, b) => a.t - b.t);
  return { notes: out, length: bar0 * B * beat, problems };
}

/* ---------- the instruments ---------- */
let ctx = null, master = null, noise = null;
const hz = (n) => 440 * Math.pow(2, (n - 69) / 12);

/* a plucked or struck sound: loud at once, then dies away */
function pluck(out, t, f, vol, wave, bright, ring) {
  const o = ctx.createOscillator(), lp = ctx.createBiquadFilter(), g = ctx.createGain();
  o.type = wave; o.frequency.value = f;
  lp.type = 'lowpass'; lp.frequency.setValueAtTime(bright, t); lp.frequency.exponentialRampToValueAtTime(Math.max(200, bright * 0.3), t + ring);
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t + ring);
  o.connect(lp).connect(g).connect(out); o.start(t); o.stop(t + ring + 0.03);
}
/* a held sound with a little wobble: fiddle, harmonica, whistle */
function held(out, t, f, len, vol, wave, bright, swell) {
  const o = ctx.createOscillator(), lp = ctx.createBiquadFilter(), g = ctx.createGain();
  const lfo = ctx.createOscillator(), depth = ctx.createGain();
  const end = t + Math.max(0.09, len * 0.94);
  o.type = wave; o.frequency.value = f;
  lfo.frequency.value = 5.6; depth.gain.setValueAtTime(0, t); depth.gain.linearRampToValueAtTime(f * 0.007, t + Math.min(0.35, len));
  lfo.connect(depth).connect(o.frequency);
  lp.type = 'lowpass'; lp.frequency.value = bright;
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + swell);
  g.gain.setValueAtTime(vol, Math.max(t + swell, end - 0.06)); g.gain.linearRampToValueAtTime(0.0001, end);
  o.connect(lp).connect(g).connect(out); o.start(t); lfo.start(t); o.stop(end + 0.03); lfo.stop(end + 0.03);
}
function brush(out, t, vol) {
  const s = ctx.createBufferSource(), hp = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = noise; hp.type = 'highpass'; hp.frequency.value = 5500;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.06);
  s.connect(hp).connect(g).connect(out); s.start(t, Math.random() * 0.5, 0.08);
}
function sound(out, e, t) {
  const f = hz(e.note), v = e.vol;
  switch (e.voice) {
    case 'banjo': pluck(out, t, f, 0.085 * v, 'square', 3400, 0.3); break;
    case 'guitar': pluck(out, t, f, 0.03 * v, 'sawtooth', 2000, 0.25); break;
    case 'pick': pluck(out, t, f, 0.05 * v, 'triangle', 2400, 0.6); break;
    case 'bass': pluck(out, t, f, 0.2 * v, 'triangle', 800, Math.min(0.5, 0.15 + e.d * 0.6)); break;
    case 'box': pluck(out, t, f * 2, 0.1 * v, 'sine', 6000, 1.1); pluck(out, t, f * 4, 0.02 * v, 'sine', 8000, 0.4); break;
    case 'fiddle': held(out, t, f, e.d, 0.05 * v, 'sawtooth', 2600, 0.05); break;
    case 'harmonica': held(out, t, f, e.d, 0.04 * v, 'square', 1700, 0.04); break;
    case 'whistle': held(out, t, f * 2, e.d, 0.075 * v, 'sine', 5000, 0.05); break;
    case 'brush': brush(out, t, 0.03 * v); break;
  }
}

/* ---------- the player ---------- */
const AHEAD = 1.5;                         // seconds of notes to line up in advance (hidden tabs tick slowly)
const compiled = {};
let playing = null;                        // { id, notes, length, start, i, loops, gain, ends }
let scene = 'roam', wanted = 'roam', wantedSince = 0, turn = 0, restUntil = 0;
let on = true, timer = null, pinned = null, vol = 0.8;
try { on = localStorage.getItem('ranchquest-music') !== 'off'; const v = parseFloat(localStorage.getItem('ranchquest-volume')); if (v >= 0 && v <= 1) vol = v; } catch (e) { /* ignore */ }

function stopTune(fade = 0.8) {
  if (!playing) return;
  const g = playing.gain, now = ctx.currentTime;
  g.gain.cancelScheduledValues(now); g.gain.setValueAtTime(g.gain.value, now); g.gain.linearRampToValueAtTime(0, now + fade);
  setTimeout(() => g.disconnect(), (fade + 2) * 1000);
  playing = null;
  restUntil = Math.max(restUntil, now + fade + 0.35);      // let it die away completely before anything else starts
}
function startTune(id) {
  const c = compiled[id] || (compiled[id] = compile(TUNES[id]));
  const gain = ctx.createGain(); gain.connect(master);
  playing = { id, notes: c.notes, length: c.length, start: ctx.currentTime + 0.25, i: 0, loops: 2, gain };
  if (Music.onTune) Music.onTune(TUNES[id].name);
}
function pump() {
  if (!ctx || !on) return;
  const now = ctx.currentTime;
  if (!pinned && wanted !== scene && (scene === null || wanted === 'fight' || now - wantedSince > 2.5)) {         // moved somewhere new
    scene = wanted; turn = 0; restUntil = 0; if (playing) stopTune(scene === 'fight' ? 0.25 : 0.7);
  }
  if (!playing) {
    if (now < restUntil) return;
    const list = SCENES[scene]; startTune(pinned || list[turn++ % list.length]);
  }
  const p = playing;
  while (p.loops > 0) {
    if (p.i >= p.notes.length) { p.i = 0; p.start += p.length; p.loops--; continue; }
    const e = p.notes[p.i], t = p.start + e.t;
    if (t > now + AHEAD) break;
    if (t >= now - 0.05) sound(p.gain, e, Math.max(t, now));
    p.i++;
  }
  if (p.loops <= 0 && now > p.start) {                                                 // finished: a breath, then the next one
    const gap = TUNES[p.id].gap ?? 5;
    setTimeout(() => p.gain.disconnect(), 3000); playing = null; restUntil = now + gap;
  }
}

export const Music = {
  onTune: null,
  get on() { return on; },
  get tune() { return playing ? TUNES[playing.id].name : ''; },
  /* Browsers only allow sound after a click or key press, so call this from one. */
  wake() {
    if (!on) return;
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ctx = new AC();
      const squash = ctx.createDynamicsCompressor();
      master = ctx.createGain(); master.gain.value = 1.6 * vol;
      master.connect(squash).connect(ctx.destination);
      noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      timer = setInterval(pump, 200);
    }
    if (ctx.state === 'suspended') ctx.resume();
  },
  /* Tell the radio where the player is: one of the names in SCENES. */
  setScene(name) {
    if (name === wanted) return;
    wanted = name; wantedSince = ctx ? ctx.currentTime : 0;
  },
  toggle() {
    on = !on;
    try { localStorage.setItem('ranchquest-music', on ? 'on' : 'off'); } catch (e) { /* ignore */ }
    if (on) { this.wake(); restUntil = 0; } else if (ctx) stopTune(0.3);
    return on;
  },
  /* For the Music tab: every tune, the one playing, and the one the player has chosen (or none). */
  get list() { return Object.keys(TUNES).map(id => ({ id, name: TUNES[id].name })); },
  get playing() { return playing ? playing.id : null; },
  get pinned() { return pinned; },
  /* Play one tune over and over, or pass nothing to go back to following the player around. */
  pick(id) {
    pinned = id || null; scene = pinned ? scene : null; turn = 0; restUntil = 0;
    if (!on) this.toggle(); else this.wake();
    if (ctx) stopTune(0.25);
  },
  get volume() { return vol; },
  set volume(v) {
    vol = Math.min(1, Math.max(0, v));
    try { localStorage.setItem('ranchquest-volume', String(vol)); } catch (e) { /* ignore */ }
    if (master) master.gain.value = 1.6 * vol;
  },
  get debug() { return { ctx, master, playing, scene, wanted, TUNES, SCENES }; },
};
