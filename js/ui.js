/*
 * ui.js - the panels around the 3D view: backpack, skills, quests, gear,
 * the message log, right-click menus, conversations and the shop window.
 * It only shows things; the game rules live in game.js.
 */
import { TAB_ICONS, RUN_ICON } from './icons.js';
import { Music } from './music.js';
import { ITEMS, SKILLS, SKILL_ICON, MAX_LEVEL, LOOKS, FISH, TREES, PLANTS, COOKING, KITCHEN, RECIPES, CABIN, FINDS, xpForLevel, levelForXp } from './data.js';

/* What each skill opens up, and at which level: [level, what]. Worked out from the rule book in data.js. */
const cooked = (id) => ITEMS[id].name;
const UNLOCKS = {
  Fishing: Object.entries(FISH).map(([id, f]) => [f.level, ITEMS[f.item].name.replace('Raw ', 'Catch ')]),
  Woodcutting: TREES.filter(t => t.skill === 'Woodcutting').map(t => [t.level, 'Chop ' + t.name.toLowerCase() + 's']),
  Foraging: TREES.filter(t => t.skill === 'Foraging').map(t => [t.level, ITEMS[t.item].name])
    .concat(Object.values(PLANTS).map(p => [p.level, ITEMS[p.item].name])),
  Cooking: Object.entries(COOKING).map(([id, c]) => [c[0], cooked(id)]).concat(KITCHEN.map(r => [r.level, r.name + ' (with Nana)'])),
  Crafting: RECIPES.map(r => [r.level, r.name]),
  Building: [[1, 'Mend sagging fences']].concat(CABIN.map(c => [c.level, 'Cabin: ' + c.name.toLowerCase()])),
  Archaeology: FINDS.map(f => [f[1], 'Find ' + ITEMS[f[0]].name.toLowerCase() + 's']),
  Firemaking: Object.values(ITEMS).filter(i => i.burn).map(i => [i.burn[0], 'Burn ' + i.name.toLowerCase() + 's']),
  Mining: [[1, 'River stone'], [10, 'Iron ore'], [20, 'Quartz crystals, in the caves']],
};
for (const k in UNLOCKS) UNLOCKS[k] = UNLOCKS[k].filter((u, i, a) => a.findIndex(v => v[1] === u[1]) === i).sort((a, b) => a[0] - b[0]);
const SKILL_NOTE = {
  Endurance: 'Running builds it. The higher it is, the longer you can run.', Hunting: 'Shooting game with the bow builds it. Your arrows hit harder and truer.',
  Driving: 'Miles in the truck build it. You drive faster and the truck breaks down less.', Canoeing: 'Paddling builds it. You paddle faster.',
  Attack: 'How often your blows land.', Strength: 'How hard your blows land.', Defence: 'How often you are missed.', Health: 'How much hurt you can take. It grows as you fight.',
};

// True north is about 5 degrees clockwise of straight up the map (the aerial
// photo the map is drawn from is turned slightly).
const NORTH_OFFSET = 5;

const $ = (id) => document.getElementById(id);
const el = (tag, cls, html) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html !== undefined) e.innerHTML = html;
  return e;
};

export const UI = {
  tab: 'inv',
  game: null,            // set by init(): functions the panels call back into
  bannerTimer: 0,

  init(game) {
    this.game = game;
    $('side-show').innerHTML = TAB_ICONS.inv;
    $('run').onclick = () => game.toggleRun();
    for (const b of document.querySelectorAll('#tabs button[data-tab]')) {
      b.innerHTML = TAB_ICONS[b.dataset.tab];
      // Clicking the tab that is already open folds the panel away; clicking any tab opens it.
      b.onclick = () => {
        const fold = this.tab === b.dataset.tab && !$('side').classList.contains('collapsed');
        this.tab = b.dataset.tab;
        $('side').classList.toggle('collapsed', fold);
        this.render();
      };
    }
    // The ✕ button (or the Tab key) hides the whole panel, map and all.
    $('side-hide').onclick = () => this.showSide(false);
    $('side-show').onclick = () => this.showSide(true);
    addEventListener('keydown', (e) => {
      if (e.key !== 'Tab' || e.target.tagName === 'INPUT') return;
      e.preventDefault();
      this.showSide($('side').classList.contains('hidden'));
    });
    // Any click elsewhere closes an open right-click menu.
    window.addEventListener('pointerdown', (e) => { if (!$('menu').contains(e.target)) this.closeMenu(); }, true);
    $('shop-close').onclick = () => this.closeShop();
    $('side').addEventListener('contextmenu', (e) => e.preventDefault());
  },

  showSide(show) {
    $('side').classList.toggle('hidden', !show);
    $('side-show').classList.toggle('hidden', show);
    if (show) $('side').classList.remove('collapsed');
  },

  /* ---------------------------------------------------- small readouts */
  log(text, cls = '') {
    const log = $('log');
    log.appendChild(el('div', cls, text));
    while (log.children.length > 7) log.removeChild(log.firstChild);
  },
  hover(html) { $('hover').innerHTML = html; },
  energy(pct, running) {
    $('enfill').style.width = pct + '%';
    const b = $('run'), text = running ? 'Running' : 'Walking';
    if (b.dataset.text !== text) { b.dataset.text = text; b.innerHTML = RUN_ICON + text; b.classList.toggle('on', running); }
  },
  status(hp, max, coins) {
    $('hpfill').style.width = (100 * hp / max) + '%';
    $('hptext').textContent = `Health ${hp} / ${max}`;
    $('coins').innerHTML = `${ITEMS.coins.icon} ${coins}`;
    $('whoami').textContent = this.game.state.look ? this.game.state.look.name : '';
  },
  banner(title, sub = '') {
    $('banner-title').textContent = title;
    $('banner-sub').textContent = sub;
    $('banner').classList.add('show');
    clearTimeout(this.bannerTimer);
    this.bannerTimer = setTimeout(() => $('banner').classList.remove('show'), 3800);
  },
  label(cls, html = '') {
    const e = el('div', 'label ' + cls, html);
    $('labels').appendChild(e);
    return e;
  },

  /* -------------------------------------------------- right-click menu */
  menu(x, y, title, options) {
    const m = $('menu');
    m.innerHTML = '';
    m.appendChild(el('div', 'title', title));
    for (const o of options) {
      const row = el('div', '', o.label);
      row.onclick = () => { this.closeMenu(); o.fn(); };
      m.appendChild(row);
    }
    const cancel = el('div', '', 'Cancel');
    cancel.onclick = () => this.closeMenu();
    m.appendChild(cancel);
    m.classList.remove('hidden');
    m.style.left = Math.min(x, innerWidth - m.offsetWidth - 6) + 'px';
    m.style.top = Math.min(y, innerHeight - m.offsetHeight - 6) + 'px';
  },
  closeMenu() { $('menu').classList.add('hidden'); },

  /* ----------------------------------------------------- conversations */
  dialog(name, text, options) {
    $('dialog-name').textContent = name;
    $('dialog-text').textContent = text;
    const box = $('dialog-options');
    box.innerHTML = '';
    for (const o of options && options.length ? options : [{ label: 'Goodbye.' }]) {
      const b = el('button', '', o.label);
      b.onclick = () => { this.closeDialog(); if (o.fn) o.fn(); };
      box.appendChild(b);
    }
    $('dialog').classList.remove('hidden');
  },
  closeDialog() { $('dialog').classList.add('hidden'); },
  dialogOpen() { return !$('dialog').classList.contains('hidden'); },

  /* ------------------------------------------------------------- shop */
  openShop(stock) {
    const box = $('shop-stock');
    box.innerHTML = '';
    for (const [id, price] of stock) {
      const it = ITEMS[id];
      const row = el('div', 'stock', `<span class="icon">${it.icon}</span><span>${it.name}<br><span class="price">${ITEMS.coins.icon} ${price}</span></span>`);
      row.title = it.examine;
      row.onclick = () => this.game.buy(id, price);
      box.appendChild(row);
    }
    $('shop').classList.remove('hidden');
    this.showSide(true);                     // you need to see your backpack to sell
    this.tab = 'inv';
    this.render();
  },
  closeShop() { $('shop').classList.add('hidden'); },
  shopOpen() { return !$('shop').classList.contains('hidden'); },

  /* Drag an item to another backpack slot to rearrange. A press that
   * doesn't move far is left alone, so it still counts as a click. */
  startDrag(from, icon, down) {
    let ghost = null;
    const slotUnder = (e) => {
      const over = document.elementFromPoint(e.clientX, e.clientY);
      return over && over.closest('.slot');
    };
    const move = (e) => {
      if (!ghost) {
        if (Math.abs(e.clientX - down.clientX) + Math.abs(e.clientY - down.clientY) < 7) return;
        ghost = el('div', 'drag-ghost', icon);
        document.body.appendChild(ghost);
        const src = document.querySelector('.slot[data-i="' + from + '"]');
        if (src) src.classList.add('lifting');
      }
      ghost.style.left = e.clientX + 'px';
      ghost.style.top = e.clientY + 'px';
      for (const s of document.querySelectorAll('.slot.target')) s.classList.remove('target');
      const slot = slotUnder(e);
      if (slot) slot.classList.add('target');
    };
    const up = (e) => {
      removeEventListener('pointermove', move);
      removeEventListener('pointerup', up);
      removeEventListener('pointercancel', up);
      if (!ghost) return;                                   // it was just a click
      ghost.remove();
      this.justDragged = true;
      setTimeout(() => { this.justDragged = false; }, 0);    // only swallow the click that follows this drag
      const slot = slotUnder(e);
      if (slot && +slot.dataset.i !== from) this.game.moveItem(from, +slot.dataset.i);
      else this.render();
    };
    addEventListener('pointermove', move);
    addEventListener('pointerup', up);
    addEventListener('pointercancel', up);
  },

  /* ------------------------------------------------------ side panels */
  render() {
    const g = this.game, s = g.state, body = $('tab-body');
    for (const b of document.querySelectorAll('#tabs button[data-tab]')) b.classList.toggle('on', b.dataset.tab === this.tab);
    const keep = this.shownTab === this.tab ? body.scrollTop : 0;   // redrawing must not jump the list back to the top
    this.shownTab = this.tab;
    body.innerHTML = '';
    queueMicrotask(() => { body.scrollTop = keep; });

    if (this.tab === 'inv') {
      body.appendChild(el('h3', '', 'Backpack'));
      const grid = el('div', 'slots');
      s.inv.forEach((slot, i) => {
        const d = el('div', 'slot');
        d.dataset.i = i;
        if (slot) {
          const it = ITEMS[slot.id];
          d.innerHTML = it.icon + (slot.n > 1 ? `<span class="n">${slot.n}</span>` : '');
          d.title = it.name;
          d.onclick = () => { if (this.justDragged) { this.justDragged = false; return; } g.invClick(i); };
          d.onpointerdown = (e) => { if (e.button === 0 && !e.ctrlKey) this.startDrag(i, it.icon, e); };
          d.oncontextmenu = (e) => { e.preventDefault(); g.invMenu(i, e.clientX, e.clientY); };
        }
        grid.appendChild(d);
      });
      body.appendChild(grid);
      const rig = s.tackle && ITEMS[s.tackle] && s.inv.some(v => v && v.id === s.tackle) ? ITEMS[s.tackle].name : 'nothing';
      body.appendChild(el('div', 'small', `<br>On your fishing line: <b>${rig}</b>. Click worms or a lure to change it.`));
      body.appendChild(el('div', 'small', '<br>Click to eat, wear or light. Right-click for more. Drag to rearrange.'));
    }

    if (this.tab === 'skills') {
      body.appendChild(el('h3', '', 'Skills'));
      let total = 0;
      const grid = el('div', 'skills');                       // two columns, so every skill fits without scrolling
      body.appendChild(grid);
      const part = (name) => {                                // level, and how far through it
        const xp = s.xp[name], lv = levelForXp(xp), lo = xpForLevel(lv), hi = xpForLevel(lv + 1), top = lv >= MAX_LEVEL;
        return { xp, lv, top, got: xp - lo, of: hi - lo, pct: top ? 100 : 100 * (xp - lo) / (hi - lo) };
      };
      for (const name of SKILLS) {
        const p = part(name);
        total += p.lv;
        const row = el('div', 'skill' + (this.skillOpen === name ? ' open' : ''), `<span>${SKILL_ICON[name]}</span><span>${name}</span><span class="lv">${p.lv}</span><div class="xpbar"><div style="width:${p.pct}%"></div></div>`);
        row.title = p.top ? `${name}: as high as it goes` : `${name}: ${p.got} / ${p.of} to level ${p.lv + 1}. Click for more.`;
        row.onclick = () => { this.skillOpen = this.skillOpen === name ? null : name; this.render(); };
        grid.appendChild(row);
      }
      body.appendChild(el('div', 'small', `Total level ${total} · Combat level ${g.combatLevel()}`));
      if (this.skillOpen) {                                   // the skill that was clicked, in full
        const name = this.skillOpen, p = part(name), list = UNLOCKS[name];
        let html = `<b>${SKILL_ICON[name]} ${name} <span class="lv">level ${p.lv}</span></b>`;
        html += p.top ? '<div class="small">As high as it goes.</div>'
          : `<div class="skillnum">${p.got} / ${p.of}</div><div class="small">experience towards level ${p.lv + 1} (${p.of - p.got} to go)</div>`;
        html += `<div class="xpbar big"><div style="width:${p.pct}%"></div></div><div class="small">${p.xp} experience in all</div>`;
        if (SKILL_NOTE[name]) html += `<div class="small note">${SKILL_NOTE[name]}</div>`;
        if (list) html += '<div class="unlocks">' + list.map(([lv, what]) => `<div class="${lv <= p.lv ? 'have' : ''}"><i>${lv}</i>${what}</div>`).join('') + '</div>';
        body.appendChild(el('div', 'skillcard', html));
      } else body.appendChild(el('div', 'small', 'Click a skill to see how close you are to the next level.'));
    }

    if (this.tab === 'quests') {
      body.appendChild(el('h3', '', 'Quests'));
      const all = g.questList();
      const TIERS = [['Beginner', 'Learning the ranch. These teach you how things work and give you your tools.'],
                     ['Intermediate', 'Earning your keep. You need some skill first, and they pay well.'],
                     ['Advanced', 'The stuff of stories. Hard, and worth it.']];
      TIERS.forEach(([title, blurb], i) => {
        const mine = all.filter(q => q.tier === i + 1);
        body.appendChild(el('div', 'qtier', `${title} <span>${mine.filter(q => q.status === 'done').length} of ${mine.length}</span>`));
        body.appendChild(el('div', 'small qblurb', blurb));
        for (const q of mine) {
          const locked = q.needs.some(n => !n.ok);
          let html = `<b>${q.suggested && !locked ? '\u279c ' : ''}${q.name}</b><span class="small">${q.text}</span>`;
          if (q.needs.length) html += `<span class="small qneeds">Needs ` + q.needs.map(n => `<i class="${n.ok ? 'ok' : 'no'}">${n.skill} ${n.level}</i>`).join(', ') + '</span>';
          if (q.status !== 'done' && q.reward) html += `<span class="small qreward">Reward: ${q.reward}</span>`;
          body.appendChild(el('div', 'qrow ' + q.status + (locked ? ' locked' : ''), html));
        }
      });
    }

    if (this.tab === 'gear') {
      body.appendChild(el('h3', '', 'Wearing'));
      for (const slotName of ['weapon', 'head', 'body', 'hands', 'feet']) {
        const id = s.gear[slotName];
        const row = el('div', 'gear-row', `<span class="small">${slotName}</span><span>${id ? ITEMS[id].icon + ' ' + ITEMS[id].name : '—'}</span>`);
        if (id) { row.title = 'Click to take off'; row.onclick = () => g.unequip(slotName); }
        body.appendChild(row);
      }
      const b = g.bonuses();
      body.appendChild(el('div', 'small', `Attack +${b.attack} · Strength +${b.strength} · Defence +${b.defence}`));
      body.appendChild(el('h3', '', '<br>When fighting, train'));
      const styles = el('div', 'styles');
      for (const name of ['Attack', 'Strength', 'Defence']) {
        const btn = el('button', s.style === name ? 'on' : '', name);
        btn.onclick = () => { s.style = name; this.render(); };
        styles.appendChild(btn);
      }
      body.appendChild(styles);
      body.appendChild(el('div', 'small', 'Attack helps you hit more often, Strength hits harder, Defence makes creatures miss.'));
    }

    if (this.tab === 'music') {
      body.appendChild(el('h3', '', 'Music'));
      const row = el('div', 'music-row');
      const onoff = el('button', Music.on ? 'on' : '', Music.on ? 'On' : 'Off');
      onoff.title = 'Turn the music on or off (M key)';
      onoff.onclick = () => { Music.toggle(); this.render(); };
      const slider = el('input'); slider.type = 'range'; slider.min = 0; slider.max = 100; slider.value = Math.round(Music.volume * 100);
      slider.title = 'Volume'; slider.oninput = () => { Music.volume = slider.value / 100; };
      row.appendChild(onoff); row.appendChild(el('span', '', 'Volume')); row.appendChild(slider);
      body.appendChild(row);
      const auto = el('div', 'music-row');
      const follow = el('button', Music.pinned ? '' : 'on', 'Follow me');
      follow.title = 'Let the tune change with where you are and what you are doing';
      follow.onclick = () => { Music.pick(null); this.render(); };
      auto.appendChild(follow); auto.appendChild(el('span', '', Music.pinned ? 'Playing your pick on repeat.' : 'The tune changes as you go.'));
      body.appendChild(auto);
      const list = el('div', 'tunes');
      for (const t of Music.list) {
        const b = el('button', Music.on && Music.playing === t.id ? 'now' : '', (Music.on && Music.playing === t.id ? '\u266a ' : '') + t.name);
        b.onclick = () => { Music.pick(t.id); this.render(); };
        list.appendChild(b);
      }
      body.appendChild(list);
      body.appendChild(el('div', 'small', 'Click a tune to play it on repeat.'));
    }

    if (this.tab === 'help') {
      body.appendChild(el('h3', '', 'How to play'));
      body.appendChild(el('div', 'small', [
        '<b>Click</b> the ground to walk there.',
        '<b>Click</b> a tree, fishing spot, person or creature to do the obvious thing.',
        '<b>Fishing:</b> click worms or a lure in your backpack to put it on your line, then click a fishing spot for each cast. Worms suit catfish and bluegill; a lure suits bass and perch. Deep holes, shady banks and shallows each hold different fish.',
        '<b>Right-click</b> (two-finger click) anything for all the choices.',
        '<b>Arrow keys</b> or A / D turn the camera, W / S tilt it.',
        '<b>Scroll</b> to zoom. Drag with the right button to turn.',
        '<b>Click the map</b> to walk a long way.',
        'Press <b>R</b> or the boot button to run. Running uses energy; Endurance makes it last.',
        'Press <b>Tab</b> or the ✕ to hide this panel. Click an open tab again to fold it up.',
        '<b>Click a log</b> in your backpack to light a campfire, then click the fire to cook.',
        '<b>The truck</b> by the carport can be driven: click it. Rough ground wears it out, and it can break down; click it to fix it. <b>The red canoe</b> at the landing can be paddled: click it, then click the water. Press <b>E</b> to get out of either.',
        '<b>Hunting:</b> Dell gives you a bow. Wear it, keep arrows in your pack, and click game to shoot from a distance.',
        '<b>Building:</b> mend sagging fences (click one with a log and an axe in your pack) to learn, then carry stone and logs up to the cabin site and click it.',
        '<b>Making things:</b> click a feather, arrow shaft or stone flake in your backpack, or right-click a log.',
        '<b>Caves and bats:</b> bats come out at dusk. Where they are thickest there is a cave mouth in the hillside: click it to go in, and click the daylight to climb back out. Inside are iron, quartz crystals (Mining 20) and the bats themselves, asleep by day. There are three, all up in the hills; one is out by the far bend of the river in the north-west.',
        '<b>Foraging:</b> besides pecans and blackberries there are wild onions, hickory nuts, plums, persimmons, huckleberries, walnuts, muscadines, pawpaws and mushrooms, each growing where it really would. Click one to pick it. The better ones need a higher Foraging level.',
        '<b>Nana\'s kitchen:</b> talk to Nana and choose to cook with her. She turns what you bring in into stew, jelly, pudding and pie, which heal far more than the raw stuff.',
        '<b>Night</b> falls every so often. Sleep in a bed to skip to morning.',
        '<b>Music:</b> the tune changes with where you are and what you are doing. Pick tunes, change the volume or turn it off in the <b>\u266a</b> tab, or press <b>M</b>.',
        'Talk to <b>Granddad</b> by the house to get started.',
        '<b>Quests</b> come in three kinds. Beginner ones teach you the ranch and hand you your tools. Intermediate and advanced ones need skill levels first: the Quests tab shows what each needs and what it pays. When you finish one, the person tells you who to see next (marked \u279c).',
        'The game saves by itself.',
      ].join('<br><br>')));
      const change = el('button', '', 'Change my look');
      change.style.marginTop = '12px'; change.style.marginRight = '6px';
      change.onclick = () => g.openCreator();
      body.appendChild(change);
      const reset = el('button', '', 'Start over');
      reset.style.marginTop = '12px';
      reset.onclick = () => g.resetGame();
      body.appendChild(reset);
    }
  },

  /* ------------------------------------------------ character builder
   * `look` is changed in place; onChange() is called after every change so
   * the game can redraw the character, onDone() when the player is happy. */
  creator(look, onChange, onDone) {
    const box = $('creator');
    const hex = (n) => '#' + n.toString(16).padStart(6, '0');
    const draw = () => {
      box.innerHTML = '';
      box.appendChild(el('h2', '', 'Who are you?'));
      box.appendChild(el('label', '', 'Name'));
      const name = el('input');
      name.type = 'text'; name.maxLength = 16; name.value = look.name;
      name.oninput = () => { look.name = name.value; };
      box.appendChild(name);

      const colours = (title, key) => {
        box.appendChild(el('label', '', title));
        const row = el('div', 'swatches');
        for (const c of LOOKS[key]) {
          const b = el('button', 'swatch' + (look[key] === c ? ' on' : ''));
          b.style.background = hex(c);
          b.onclick = () => { look[key] = c; onChange(); draw(); };
          row.appendChild(b);
        }
        box.appendChild(row);
      };
      const choices = (title, key, list) => {
        box.appendChild(el('label', '', title));
        const row = el('div', 'choices');
        for (const [text, value] of list) {
          const b = el('button', look[key] === value ? 'on' : '', text);
          b.onclick = () => { look[key] = value; onChange(); draw(); };
          row.appendChild(b);
        }
        box.appendChild(row);
      };
      colours('Skin', 'skin');
      choices('Hair', 'hairStyle', LOOKS.hairStyle);
      if (look.hairStyle !== 'bald' || look.beard) colours('Hair colour', 'hair');
      choices('Beard', 'beard', [['No beard', false], ['Beard', true]]);
      choices('Glasses', 'glasses', [['No glasses', false], ['Glasses', true]]);
      choices('Hat', 'hatStyle', LOOKS.hatStyle);
      if (look.hatStyle !== 'none') colours('Hat colour', 'hat');
      colours('Shirt', 'shirt');
      colours('Trousers', 'pants');
      choices('Height', 'height', LOOKS.height);
      choices('Build', 'build', LOOKS.build);

      const done = el('button', 'done', "That's me!");
      done.onclick = () => {
        look.name = (look.name || '').trim() || 'Newcomer';
        box.classList.add('hidden');
        onDone();
      };
      box.appendChild(done);
      box.appendChild(el('div', 'hint', 'Arrow keys turn the camera so you can see all sides. You can change your look later from the ? tab.'));
    };
    draw();
    box.classList.remove('hidden');
  },

  /* -------------------------------------------------------------- map */
  minimap(base, dots, player, scale) {
    const c = $('minimap'), ctx = c.getContext('2d');
    if (c.width !== base.width || c.height !== base.height) {               // always the whole ranch, in its true shape
      c.width = base.width; c.height = base.height;
      c.style.height = Math.round(c.clientWidth * base.height / base.width) + 'px';
    }
    ctx.drawImage(base, 0, 0);
    for (const d of dots) {
      ctx.fillStyle = d.colour;
      ctx.fillRect(d.x * scale - 1.5, d.z * scale - 1.5, 4, 4);
    }
    ctx.fillStyle = '#fff'; ctx.strokeStyle = '#000';
    ctx.beginPath(); ctx.arc(player.x * scale, player.z * scale, 3.5, 0, 7); ctx.fill(); ctx.stroke();
  },

  /* The compass turns with the camera so its red point always shows north.
   * `yaw` is the camera direction in radians (0 = looking up the map). */
  compass(yaw) {
    const deg = Math.round(yaw * 180 / Math.PI + NORTH_OFFSET);
    if (deg === this.compassDeg) return;
    this.compassDeg = deg;
    $('compass-dial').style.transform = `rotate(${deg}deg)`;
  },
};
