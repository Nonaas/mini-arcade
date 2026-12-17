"use strict";
/* Critter Quest */
/* Data lives in data.js (critters, moves, items), the world in world.js (regions, towns, interiors);
   this file is the engine: areas, menus, battles, rendering, input. */
games.push({ id:"critters", name:"Critter Quest", icon:"🐾", cat:"Adventure", isNew:true, desc:"Explore nine lands, catch 127 critters, enter every house, ride a bicycle, earn eight badges and become Grand Champion.",
best: v => `${v.caught || 0} critters caught${v.badges ? ` · 🏅 ${v.badges}/8` : ""}${v.grand ? " · 🌟 Grand Champion" : v.champ ? " · 👑 Champion" : ""}`,
start(root, k){
  const W = 640, H = 416, TS = 32;
  /* .cq is the play area. On touch screens it becomes "play mode": fixed over the whole screen, fullscreen and landscape
     where the browser allows it (rotated by CSS where it doesn't), with a D-pad, A/B and shortcut buttons around the canvas. */
  root.innerHTML = '<div class="cq" id="cq">' +
    '<div class="cq-side cq-l"><div class="cq-small"><button data-k="exit" aria-label="Leave fullscreen">✕</button><button data-k="save" aria-label="Save">💾</button></div>' +
      '<div class="cq-dpad" id="cqPad" aria-label="Direction pad"><i class="c"></i><i class="u"></i><i class="r"></i><i class="d"></i><i class="l"></i></div></div>' +
    `<div class="cq-screen"><canvas width="${W}" height="${H}"></canvas></div>` +
    '<div class="cq-side cq-r"><div class="cq-small"><button data-k="menu" aria-label="Menu">☰</button><button data-k="map" aria-label="Town map">🗺️</button><button data-k="bike" aria-label="Bicycle">🚲</button><button data-k="run" aria-label="Run">🏃</button></div>' +
      '<div class="cq-ab"><button class="cq-b" data-k="back" aria-label="B: back">B<small>back</small></button><button class="cq-a" data-k="ok" aria-label="A: talk, confirm">A<small>ok</small></button></div></div>' +
    '</div>' +
    '<div class="row cq-touchrow"><button class="btn" id="cqPlay">🎮 Play fullscreen</button></div>' +
    '<div class="row"><button class="btn ghost" id="cqMenu">☰ Menu (Esc)</button><button class="btn ghost" id="cqMap">🗺️ Map (M)</button><button class="btn ghost" id="cqBike">🚲 Bike (B)</button><button class="btn ghost" id="cqRun">🚶 Walking (Shift runs)</button><button class="btn ghost" id="cqSave">💾 Save</button></div>' +
    '<div class="hint">Arrows / WASD to walk (Shift to run) · Space / Enter / Z to talk &amp; confirm · Esc / X to go back or open the menu · M town map · B bicycle · walk into a door to go inside · touch: hold a direction around your hero, tap your hero to interact, tap ✕ or outside a menu to go back, use the Run button to run</div>';
  const cv = root.querySelector("canvas"), c = cv.getContext("2d"), cq = root.querySelector("#cq");
  const FONT = "system-ui,Segoe UI,sans-serif";
  const font = (px, b) => c.font = `${b ? "bold " : ""}${px}px ${FONT}`;

  const {TYPES, eff, MOVES, SP, ITEMS, ITEM_ORDER} = CRITTER_DATA;
  const WD = CRITTER_WORLD, {WALK, ENC, IN_WALK, BY_KEY, VOX, VOY} = WD;
  const LVCAP = 60;
  const WORLD = {id:"world", outdoor:true, w:WD.WW, h:WD.WH, tile:WD.tile, npcs:WD.npcs};
  const getArea = id => id === "world" ? WORLD : WD.getInterior(id);
  const GRAN_HOUSE = `i:${VOX + 7},${VOY + 33}`, MOSS_CENTER = `i:${VOX + 16},${VOY + 33}`;
  const pickOne = a => a[Math.floor(Math.random() * a.length)];

  /* ===== save state ===== */
  const SAVE_KEY = "crittersSave";
  let S = null, area = WORLD;
  const newSave = () => {
    const g = getArea(GRAN_HOUSE), gran = g.npcs.find(n => n.gran);
    return {ver:2, party:[], box:[], items:{potion:3, orb:5}, coins:150, map:GRAN_HOUSE, x:gran.x, y:gran.y + 1, dir:0, beaten:{}, seen:{}, caught:{},
      respawn:{map:GRAN_HOUSE, x:g.arrive[0], y:g.arrive[1]}, champ:false, grand:false, steps:0, legend:false, legends:{}, badges:{}, picked:{}, gifts:{},
      visited:{vale:1}, keys:{map:1}, riding:false, calm:0};
  };
  // saves from before the expansion stored Vale coordinates and no map
  function migrate(saved){
    const s = Object.assign(newSave(), saved);
    for(const key of ["legends", "badges", "picked", "gifts", "visited", "keys", "beaten", "seen", "caught", "items"]) if(!s[key] || typeof s[key] !== "object") s[key] = {};
    if(!saved.ver){
      s.ver = 2; s.map = "world"; s.x = (+saved.x || 7) + VOX; s.y = (+saved.y || 34) + VOY;
      const ctr = getArea(MOSS_CENTER); s.respawn = {map:MOSS_CENTER, x:ctr.arrive[0], y:ctr.arrive[1]};
      s.keys.map = 1; s.visited.vale = 1;
    }
    if(!s.respawn || !s.respawn.map) s.respawn = newSave().respawn;
    if(!getArea(s.map)){ s.map = "world"; s.x = VOX + 16; s.y = VOY + 34; }
    if(s.map === "world" && !WALK.has(WD.tile(s.x, s.y))){ s.x = VOX + 16; s.y = VOY + 34; }
    s.riding = !!s.riding && s.map === "world";
    return s;
  }
  const sp = m => SP[m.s];
  const stat = (m, i) => i === 0 ? Math.floor(2 * sp(m).b[0] * m.lv / 100) + m.lv + 10 : Math.floor(2 * sp(m).b[i] * m.lv / 100) + 5;
  const maxhp = m => stat(m, 0);
  const expFor = lv => Math.floor(0.8 * lv * lv * lv);
  function makeMon(s, lv){
    const m = {s, lv, xp: expFor(lv), moves: [], status: null, sleep: 0};
    for(const [l, mv] of SP[s].lm) if(l <= lv && !m.moves.includes(mv)){ m.moves.push(mv); if(m.moves.length > 4) m.moves.shift(); }
    m.hp = maxhp(m); return m;
  }
  const badgeCount = () => Object.keys(S.badges).filter(k => BY_KEY[k]).length;
  function persist(){
    if(!S || !S.party.length) return;
    store.set(SAVE_KEY, S);
    store.set("critters", {caught: Object.keys(S.caught).length, champ: S.champ, grand: S.grand, badges: badgeCount()});
  }

  /* ===== engine state ===== */
  let mode = "title", Q = [], cur = null, typed = 0, menus = [], hits = [], anim = null, fade = null, time = 0;
  let B = null, pl = null, cam = {x:0, y:0}, held = [], ptr = null, runKey = false, runToggle = false, exclaim = null;
  const say = (...items) => Q.push(...items);
  const now = (...items) => Q.unshift(...items);
  const busy = () => !!anim || !!fade || (B && B.bars());
  const idle = () => !cur && !Q.length && !busy();
  function pump(){
    let guard = 0;
    while(!cur && Q.length && !busy() && guard++ < 200){
      const it = Q.shift();
      if(typeof it === "string"){ cur = it; typed = 0; }
      else if(it && it.anim) anim = Object.assign({t: 0}, it.anim);
      else if(typeof it === "function") it();
    }
  }
  function advance(){
    if(!cur) return false;
    if(typed < cur.length){ typed = cur.length; return true; }
    cur = null; sfx.click(); pump(); return true;
  }
  function transition(mid, color){ fade = {t: 0, dur: 0.6, mid, done: false, color: color || "#fff"}; }

  /* ===== menus (shared by world and battle) ===== */
  // a menu: {items:[{label, sub, fn, dis, draw}], cur, x, y, w, rh, cols, vis (visible rows, scrolls), back, title, panel, render (custom full-screen draw)}
  function openMenu(m){ m.cur = m.cur || 0; m.cols = m.cols || 1; m.scroll = 0; menus.push(m); return m; }
  const closeMenu = () => menus.pop();
  const top = () => menus[menus.length - 1];
  function menuKey(key){
    const m = top(); if(!m) return false;
    if(m.render){ if(key === "ok" || key === "back" || key === "map"){ sfx.click(); closeMenu(); } return true; }
    const n = m.items.length, cols = m.cols;
    if(key === "up" && m.cur - cols >= 0) m.cur -= cols;
    else if(key === "down" && m.cur + cols < n) m.cur += cols;
    else if(key === "down" && cols > 1 && Math.floor(m.cur / cols) < Math.floor((n - 1) / cols)) m.cur = n - 1;
    else if(key === "left" && cols > 1 && m.cur % cols) m.cur--;
    else if(key === "right" && cols > 1 && m.cur % cols < cols - 1 && m.cur + 1 < n) m.cur++;
    else if(key === "ok"){ const it = m.items[m.cur]; if(it && !it.dis){ sfx.click(); it.fn(); } else sfx.hit(); return true; }
    else if(key === "back"){ if(m.back !== false){ sfx.click(); if(typeof m.back === "function") m.back(); else closeMenu(); } return true; }
    else return true;
    sound.tone(520, .03, "triangle", .03); return true;
  }
  function panel(x, y, w, h, fill){
    rrect(c, x, y, w, h, 10); c.fillStyle = fill || "rgba(15,18,36,.94)"; c.fill();
    c.strokeStyle = "rgba(255,255,255,.22)"; c.lineWidth = 2; c.stroke();
  }
  const menuRows = m => Math.min(Math.ceil(m.items.length / m.cols), m.vis || 99);
  function drawMenu(m){
    if(m.render){ m.render(); return; }
    const total = Math.ceil(m.items.length / m.cols), vis = m.vis || total, rh = m.rh || 30, w = m.w;
    const cr = Math.floor(m.cur / m.cols);
    if(cr < m.scroll) m.scroll = cr;
    if(cr >= m.scroll + vis) m.scroll = cr - vis + 1;
    m.scroll = clamp(m.scroll, 0, Math.max(0, total - vis));
    const th = m.title ? 28 : 0, ph = Math.min(total, vis) * rh + 16 + th;
    if(m.panel !== false) panel(m.x, m.y, w, m.h || ph);
    if(m.title){ font(14, 1); c.fillStyle = "#c4b5fd"; c.textAlign = "left"; c.fillText(m.title, m.x + 14, m.y + 22); }
    const cw = (w - 16) / m.cols;
    m.items.forEach((it, i) => {
      const row = Math.floor(i / m.cols) - m.scroll; if(row < 0 || row >= vis) return;
      const cx = m.x + 8 + (i % m.cols) * cw, cy = m.y + 8 + th + row * rh, sel = i === m.cur && top() === m;
      if(sel){ rrect(c, cx, cy, cw - 4, rh - 4, 7); c.fillStyle = "rgba(124,92,255,.45)"; c.fill(); }
      if(it.draw) it.draw(cx, cy, cw - 4, rh - 4, sel);
      else {
        font(15, sel); c.textAlign = "left"; c.fillStyle = it.dis ? "#6b7280" : "#fff";
        c.fillText((sel ? "▸ " : "  ") + it.label, cx + 6, cy + rh / 2 + 3);
        if(it.sub){ c.textAlign = "right"; font(13); c.fillStyle = it.dis ? "#6b7280" : "#a5b4fc"; c.fillText(it.sub, cx + cw - 14, cy + rh / 2 + 3); }
      }
      if(top() === m) hits.push({x: cx, y: cy, w: cw - 4, h: rh - 4, fn: () => { if(m.cur === i) menuKey("ok"); else { m.cur = i; menuKey("ok"); } }});
    });
    if(top() === m && m.back !== false){ // a tappable back button for touch screens
      const bx = m.x + w - 30, by = m.y >= 34 ? m.y - 32 : m.y + 4;
      rrect(c, bx, by, 28, 28, 14); c.fillStyle = "rgba(15,18,36,.94)"; c.fill(); c.strokeStyle = "rgba(255,255,255,.35)"; c.lineWidth = 2; c.stroke();
      font(14, 1); c.textAlign = "center"; c.fillStyle = "#fff"; c.fillText("✕", bx + 14, by + 19);
      hits.push({x: bx - 6, y: by - 6, w: 40, h: 40, fn: () => menuKey("back")});
    }
    if(total > vis){
      font(12, 1); c.textAlign = "right"; c.fillStyle = "#a5b4fc";
      if(m.scroll > 0) c.fillText("▲", m.x + w - 10, m.y + th + 14);
      if(m.scroll + vis < total) c.fillText("▼", m.x + w - 10, m.y + ph - 6);
    }
  }

  /* ===== drawing helpers ===== */
  function hpBar(x, y, w, h, frac){
    c.fillStyle = "#1f2937"; c.fillRect(x, y, w, h);
    c.fillStyle = frac > .5 ? "#22c55e" : frac > .2 ? "#f59e0b" : "#ef4444"; c.fillRect(x, y, Math.max(0, w * frac), h);
  }
  function typeTag(t, x, y){
    font(11, 1); const w = c.measureText(t).width + 12;
    rrect(c, x, y, w, 16, 8); c.fillStyle = TYPES[t]; c.fill(); c.fillStyle = "#fff"; c.textAlign = "left"; c.fillText(t, x + 6, y + 12); return w;
  }
  const statusTag = st => st === "burn" ? "BRN" : st === "poison" ? "PSN" : st === "sleep" ? "SLP" : "";
  const NO_HEAD = new Set(["blob", "frog", "crab", "jelly", "ghost", "plant"]);
  // procedural critter sprite. (x, y) = feet center, faces right unless flip.
  function drawMon(s, x, y, scale, flip, o){
    o = o || {};
    const lk = SP[s].look, u = 20 * scale * (lk.size || 1), sil = o.sil, tt = o.t || time;
    const F = col => sil ? "#0b0d1a" : col;
    c.save(); c.translate(x, y); if(flip) c.scale(-1, 1);
    if(o.alpha != null) c.globalAlpha = o.alpha;
    const bob = Math.sin(tt * 3 + s) * u * 0.05;
    c.fillStyle = "rgba(0,0,0,.25)"; c.beginPath(); c.ellipse(0, 0, u * 1.4, u * .3, 0, 0, 7); c.fill();
    c.translate(0, bob);
    if(lk.glow && !sil){ c.shadowColor = lk.c2; c.shadowBlur = 14 * scale; }
    const E = (ex, ey, rx, ry, col, rot) => { c.fillStyle = F(col); c.beginPath(); c.ellipse(ex, ey, rx, ry, rot || 0, 0, 7); c.fill(); };
    const poly = (pts, col) => { c.fillStyle = F(col); c.beginPath(); c.moveTo(pts[0], pts[1]); for(let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]); c.closePath(); c.fill(); };
    let hx, hy, hr, by;
    const tail = (tx, ty) => {
      if(lk.tail === "flame"){ const f = Math.sin(tt * 12) * u * .1; poly([tx, ty, tx - u * .9, ty - u * .9 + f, tx - u * .4, ty - u * .2, tx - u * .7, ty - u * 1.3 - f, tx - u * .1, ty - u * .5], "#fbbf24"); E(tx - u * .25, ty - u * .3, u * .25, u * .25, "#f97316"); }
      else if(lk.tail === "leaf"){ E(tx - u * .55, ty - u * .55, u * .55, u * .25, "#4d7c0f", -0.8); }
      else if(lk.tail === "bolt"){ poly([tx, ty, tx - u * .5, ty - u * .5, tx - u * .25, ty - u * .55, tx - u * .8, ty - u * 1.2, tx - u * .45, ty - u * .5, tx - u * .7, ty - u * .45], lk.c1); }
      else if(lk.tail === "fluff"){ E(tx - u * .5, ty - u * .5, u * .55, u * .45, lk.c2); E(tx - u * .3, ty - u * .3, u * .4, u * .35, lk.c1); }
      else if(lk.tail === "fin"){ poly([tx, ty, tx - u * .8, ty - u * .6, tx - u * .7, ty + u * .5], lk.c2); }
    };
    if(lk.sh === "quad" || lk.sh === "fox"){
      const slim = lk.sh === "fox" ? .8 : 1; by = -u * 1.0;
      if(lk.wings){ const fl = Math.sin(tt * 6) * .25; c.save(); c.translate(-u * .1, by - u * .3); c.rotate(-.3 + fl); poly([0, 0, -u * 1.5, -u * 1.4, -u * 1.15, -u * .45, -u * 1.7, -u * .55, -u * .95, 0], lk.c2); c.restore(); }
      tail(-u * 1.1, by);
      c.fillStyle = F(lk.c1);
      for(const lx of [-.8, -.4, .5, .9]) c.fillRect(lx * u - u * .14, by + u * .3, u * .28, u * .7);
      E(0, by, u * 1.25, u * .7 * slim, lk.c1); E(u * .2, by + u * .25, u * .8, u * .35 * slim, lk.c2);
      hx = u * 1.15; hy = -u * 1.75; hr = u * .7;
    } else if(lk.sh === "blob"){
      by = -u * .9; c.fillStyle = F(lk.c1); c.fillRect(-u * .6, -u * .25, u * .4, u * .25); c.fillRect(u * .2, -u * .25, u * .4, u * .25);
      tail(-u * .9, by + u * .3);
      E(0, by, u * 1.1, u * .95, lk.c1); E(u * .15, by + u * .35, u * .65, u * .45, lk.c2);
      hx = u * .35; hy = -u * 1.25; hr = u * .75;
    } else if(lk.sh === "frog"){
      by = -u * .7; E(-u * .9, -u * .3, u * .5, u * .35, lk.c1); E(0, by, u * 1.4, u * .75, lk.c1); E(u * .2, by + u * .3, u, u * .38, lk.c2);
      E(u * .3, -u * 1.45, u * .38, u * .38, lk.c1); E(u * 1.0, -u * 1.35, u * .38, u * .38, lk.c1);
      hx = u * .7; hy = -u * 1.1; hr = u * .6;
    } else if(lk.sh === "bird"){
      by = -u * 1.3; c.strokeStyle = F("#f59e0b"); c.lineWidth = u * .12; c.beginPath(); c.moveTo(-u * .2, by + u * .5); c.lineTo(-u * .25, 0); c.moveTo(u * .2, by + u * .5); c.lineTo(u * .25, 0); c.stroke();
      poly([-u * .7, by, -u * 1.6, by - u * .3, -u * 1.5, by + u * .3], lk.c1);
      E(0, by, u * .95, u * .75, lk.c1); E(u * .2, by + u * .2, u * .6, u * .45, lk.c2);
      const fl = Math.sin(tt * 8) * .35; E(-u * .3, by - u * .4, u * .9, u * .35, lk.c1, -0.5 + fl);
      hx = u * .8; hy = -u * 2.05; hr = u * .55;
      poly([hx + hr * .7, hy - u * .1, hx + hr * 1.7, hy + u * .1, hx + hr * .7, hy + u * .25], "#f59e0b");
    } else if(lk.sh === "golem"){
      c.fillStyle = F(lk.c1); rrect(c, -u, -u * 2, u * 2, u * 1.9, u * .5); c.fill();
      c.fillStyle = F(lk.c2); rrect(c, -u * 1.5, -u * 1.6, u * .55, u * 1.1, u * .25); c.fill(); rrect(c, u * .95, -u * 1.6, u * .55, u * 1.1, u * .25); c.fill();
      c.strokeStyle = F(lk.c2); c.lineWidth = 2; c.beginPath(); c.moveTo(-u * .5, -u * .6); c.lineTo(-u * .1, -u * .9); c.lineTo(-u * .3, -u * 1.2); c.stroke();
      hx = u * .35; hy = -u * 1.45; hr = u * .55; by = -u * 1.2;
    } else if(lk.sh === "fish"){
      by = -u * 1.2; tail(-u * 1.1, by);
      poly([-u * .3, by - u * .6, u * .3, by - u * 1.3, u * .6, by - u * .55], lk.c2);
      E(0, by, u * 1.3, u * .75, lk.c1); E(u * .25, by + u * .3, u * .8, u * .32, lk.c2);
      hx = u * .75; hy = by - u * .1; hr = u * .5;
    } else if(lk.sh === "snake"){
      by = -u * .5;
      E(-u * .7, -u * .32, u * .75, u * .32, lk.c1); E(u * .1, -u * .36, u * .7, u * .34, lk.c1); E(-u * .2, -u * .66, u * .7, u * .28, lk.c1);
      E(-u * .1, -u * .28, u * .55, u * .14, lk.c2);
      c.strokeStyle = F(lk.c1); c.lineWidth = u * .42; c.lineCap = "round"; c.beginPath(); c.moveTo(u * .3, -u * .6); c.quadraticCurveTo(u * .95, -u * .9, u * .8, -u * 1.45); c.stroke(); c.lineCap = "butt";
      hx = u * .85; hy = -u * 1.6; hr = u * .45;
      if(!sil){ c.strokeStyle = "#e11d48"; c.lineWidth = 1.5; c.beginPath(); c.moveTo(hx + hr * .8, hy + hr * .3); c.lineTo(hx + hr * 1.5, hy + hr * .4); c.lineTo(hx + hr * 1.7, hy + hr * .2); c.stroke(); }
    } else if(lk.sh === "bat"){
      by = -u * 1.5; const fl = Math.sin(tt * 10) * .4;
      for(const sd of [-1, 1]){ c.save(); c.translate(0, by); c.rotate(sd * fl * .5); poly([0, 0, sd * u * 1.8, -u * .9, sd * u * 1.6, -u * .2, sd * u * 1.2, u * .1, sd * u * .9, -u * .1, sd * u * .5, u * .25], lk.c2); c.restore(); }
      E(0, by, u * .6, u * .65, lk.c1); E(u * .1, by + u * .25, u * .35, u * .3, lk.c2);
      hx = u * .15; hy = by - u * .65; hr = u * .5;
    } else if(lk.sh === "crab"){
      by = -u * .75;
      c.strokeStyle = F(lk.c1); c.lineWidth = u * .12;
      for(const lx of [-.9, -.5, .5, .9]){ c.beginPath(); c.moveTo(lx * u * .8, by); c.lineTo(lx * u * 1.3, -u * .02); c.stroke(); }
      if(lk.tail === "bolt"){ c.lineWidth = u * .22; c.beginPath(); c.moveTo(-u * .9, by); c.quadraticCurveTo(-u * 1.5, by - u * 1.2, -u * .4, by - u * 1.5); c.stroke(); poly([-u * .5, by - u * 1.65, -u * .1, by - u * 1.45, -u * .5, by - u * 1.3], lk.c2); }
      for(const sd of [-1, 1]){
        const cx = sd * u * 1.25 + u * .2, cy = by - u * .75 + Math.sin(tt * 4 + sd) * u * .05;
        c.strokeStyle = F(lk.c1); c.lineWidth = u * .12; c.beginPath(); c.moveTo(sd * u * .6, by - u * .1); c.lineTo(cx, cy + u * .3); c.stroke();
        E(cx, cy, u * .42, u * .32, lk.c1); poly([cx + u * .1, cy - u * .15, cx + u * .55, cy - u * .45, cx + u * .4, cy], lk.c2);
      }
      E(0, by, u * 1.15, u * .6, lk.c1); E(0, by + u * .2, u * .8, u * .3, lk.c2);
      c.strokeStyle = F(lk.c1); c.lineWidth = u * .1; c.beginPath(); c.moveTo(u * .15, by - u * .4); c.lineTo(u * .15, by - u * .85); c.moveTo(u * .6, by - u * .4); c.lineTo(u * .6, by - u * .85); c.stroke();
      hx = u * .2; hy = by - u * .95; hr = u * .42;
    } else if(lk.sh === "turtle"){
      by = -u * .8;
      c.fillStyle = F(lk.c1); for(const lx of [-.8, -.3, .4, .85]) c.fillRect(lx * u - u * .15, by + u * .2, u * .3, u * .55);
      poly([-u * 1.2, by + u * .1, -u * 1.65, by + u * .35, -u * 1.2, by + u * .35], lk.c1);
      c.fillStyle = F(lk.c2); c.beginPath(); c.ellipse(0, by + u * .15, u * 1.25, u * .95, 0, Math.PI, 0); c.fill();
      c.fillStyle = F(lk.c1); c.fillRect(-u * 1.3, by + u * .1, u * 2.6, u * .18);
      if(!sil){ c.strokeStyle = "rgba(0,0,0,.25)"; c.lineWidth = 2; for(const [sx, sy] of [[-u * .55, by - u * .3], [u * .35, by - u * .3], [-u * .1, by - u * .62]]){ c.beginPath(); for(let a = 0; a < 6; a++){ const ang = a * Math.PI / 3, px = sx + Math.cos(ang) * u * .25, py = sy + Math.sin(ang) * u * .2; if(a) c.lineTo(px, py); else c.moveTo(px, py); } c.closePath(); c.stroke(); } }
      hx = u * 1.35; hy = by - u * .1; hr = u * .45;
    } else if(lk.sh === "jelly"){
      by = -u * 1.7 + Math.sin(tt * 2 + s) * u * .1;
      c.strokeStyle = F(lk.c2); c.lineWidth = u * .12;
      for(let i = 0; i < 5; i++){ const x0 = -u * .7 + i * u * .35; c.beginPath(); c.moveTo(x0, by + u * .3); for(let j = 1; j <= 4; j++) c.lineTo(x0 + Math.sin(tt * 3 + i + j) * u * .12, by + u * .3 + j * u * .3); c.stroke(); }
      c.fillStyle = F(lk.c1); c.beginPath(); c.ellipse(0, by + u * .3, u * 1.05, u * .95, 0, Math.PI, 0); c.fill();
      E(0, by + u * .3, u * 1.05, u * .2, lk.c2);
      hx = u * .05; hy = by - u * .05; hr = u * .6;
    } else if(lk.sh === "ghost"){
      by = -u * 1.5 + Math.sin(tt * 2.5 + s) * u * .12;
      c.fillStyle = F(lk.c1); c.beginPath(); c.arc(0, by, u * .9, Math.PI, 0); c.lineTo(u * .9, by + u * .8);
      for(let i = 0; i < 4; i++){ const x1 = u * .9 - (i + .5) * u * .45, x2 = u * .9 - (i + 1) * u * .45; c.quadraticCurveTo(x1, by + u * (i % 2 ? 1.25 : .55) + Math.sin(tt * 5 + i) * u * .08, x2, by + u * .8); }
      c.closePath(); c.fill();
      E(-u * .85, by + u * .2, u * .3, u * .18, lk.c1, -.6); E(u * .9, by + u * .15, u * .3, u * .18, lk.c1, .6);
      E(-u * .1, by + u * .45, u * .35, u * .18, lk.c2);
      hx = u * .2; hy = by - u * .1; hr = u * .6;
    } else if(lk.sh === "plant"){
      by = -u * 1.25;
      E(-u * .7, -u * .25, u * .7, u * .22, "#15803d", .3); E(u * .7, -u * .25, u * .7, u * .22, "#16a34a", -.3);
      c.fillStyle = F("#166534"); c.fillRect(-u * .12, by + u * .5, u * .24, u * .8);
      for(let i = 0; i < 6; i++){ const a = i * Math.PI / 3 + tt * .3; E(Math.cos(a) * u * .85, by + Math.sin(a) * u * .75, u * .38, u * .25, lk.c2, a); }
      E(0, by, u * .85, u * .78, lk.c1);
      hx = u * .15; hy = by; hr = u * .7;
    } else { // bug
      by = -u * 1.4; const fl = Math.sin(tt * 14) * .25;
      c.globalAlpha *= sil ? 1 : .85; E(-u * .4, by - u * .9, u * .8, u * 1.1, lk.c1, -0.4 + fl); E(u * .2, by - u * .8, u * .6, u * .9, lk.c2, 0.4 - fl); c.globalAlpha = o.alpha != null ? o.alpha : 1;
      E(-u * .6, by + u * .1, u * .7, u * .45, lk.c2); E(0, by, u * .55, u * .5, lk.c1);
      hx = u * .55; hy = by - u * .45; hr = u * .45;
      c.strokeStyle = F(lk.c2); c.lineWidth = 2; c.beginPath(); c.moveTo(hx, hy - hr); c.quadraticCurveTo(hx + u * .4, hy - u * 1.4, hx + u * .8, hy - u * 1.2); c.stroke();
    }
    c.shadowBlur = 0;
    if(lk.stripes && !sil) for(let i = 0; i < 3; i++) E(-u * .5 + i * u * .45, by - u * .3, u * .09, u * .28, "rgba(0,0,0,.22)");
    if(lk.spots && !sil) for(const [sx, sy] of [[-u * .5, by - u * .15], [0, by - u * .4], [u * .4, by - u * .1]]) E(sx, sy, u * .13, u * .11, lk.c2);
    if(lk.spikes){ const sx = lk.sh === "golem" ? -u * .6 : -u * .9, sy = (lk.sh === "golem" ? -u * 2 : by - u * .6); for(let i = 0; i < 3; i++) poly([sx + i * u * .45, sy + u * .1, sx + i * u * .45 + u * .2, sy - u * .45, sx + i * u * .45 + u * .4, sy + u * .1], lk.c2); }
    if(lk.ears === "point" || lk.sh === "bat"){ poly([hx - hr * .7, hy - hr * .4, hx - hr * .5, hy - hr * 1.5, hx - hr * .05, hy - hr * .7], lk.c1); poly([hx + hr * .05, hy - hr * .7, hx + hr * .45, hy - hr * 1.5, hx + hr * .7, hy - hr * .4], lk.c1); }
    if(lk.ears === "long"){ E(hx - hr * .4, hy - hr * 1.3, hr * .25, hr * .75, lk.c1, -.2); E(hx + hr * .3, hy - hr * 1.3, hr * .25, hr * .75, lk.c1, .2); E(hx + hr * .3, hy - hr * 1.3, hr * .12, hr * .5, lk.c2, .2); }
    if(!NO_HEAD.has(lk.sh)) E(hx, hy, hr, hr, lk.c1);
    if(lk.crest) for(let i = 0; i < 3; i++) poly([hx - hr * .5 + i * hr * .3, hy - hr * .8, hx - hr * .7 + i * hr * .3, hy - hr * 1.6, hx - hr * .2 + i * hr * .3, hy - hr * .85], lk.c2);
    if(lk.horn) poly([hx + hr * .1, hy - hr * .7, hx + hr * .6, hy - hr * 1.7, hx + hr * .7, hy - hr * .5], "#fef3c7");
    if(lk.sprout){ const tx = lk.sh === "blob" ? 0 : hx, ty = lk.sh === "blob" ? -u * 1.8 : hy - hr; c.strokeStyle = F("#166534"); c.lineWidth = 2; c.beginPath(); c.moveTo(tx, ty + 2); c.lineTo(tx, ty - u * .4); c.stroke(); E(tx - u * .25, ty - u * .45, u * .28, u * .12, "#22c55e", .5); E(tx + u * .25, ty - u * .5, u * .28, u * .12, "#16a34a", -.5); }
    if(!sil){
      const ey = lk.sh === "frog" ? -u * 1.45 : hy - hr * .1;
      const exs = lk.sh === "frog" ? [u * .35, u * 1.05] : lk.sh === "crab" ? [u * .15, u * .6] : [hx + hr * .1, hx + hr * .55];
      const blink = (tt + s * .7) % 4 < .12;
      for(const ex of exs){
        if(blink){ c.fillStyle = "#111"; c.fillRect(ex - hr * .18, ey, hr * .36, 2); continue; }
        E(ex, ey, hr * .2, hr * .24, "#fff"); E(ex + hr * .06, ey + hr * .03, hr * .11, hr * .15, "#111"); E(ex + hr * .1, ey - hr * .05, hr * .04, hr * .04, "#fff");
      }
      if(lk.sh !== "bird" && lk.sh !== "crab"){ c.strokeStyle = "rgba(0,0,0,.5)"; c.lineWidth = 1.5; c.beginPath(); c.arc(hx + hr * .45, (lk.sh === "frog" ? -u * 1.0 : hy + hr * .35), hr * .15, 0.2, Math.PI - 0.2); c.stroke(); }
    }
    c.restore();
  }
  function drawPerson(x, y, dir, look, step, bike){
    const sw = Math.sin(step * Math.PI * 2) * 3;
    c.fillStyle = "rgba(0,0,0,.25)"; c.beginPath(); c.ellipse(x, y + 13, bike ? 14 : 10, 4, 0, 0, 7); c.fill();
    if(bike){
      c.strokeStyle = "#111827"; c.lineWidth = 3; c.fillStyle = "#e5e7eb";
      if(dir % 2){ for(const wx of [-10, 10]){ c.beginPath(); c.arc(x + wx, y + 9, 6, 0, 7); c.stroke(); } c.strokeStyle = "#16a34a"; c.lineWidth = 2.5; c.beginPath(); c.moveTo(x - 10, y + 9); c.lineTo(x - 2, y + 2); c.lineTo(x + 10, y + 9); c.moveTo(x + (dir === 1 ? 7 : -7), y + 1); c.lineTo(x + (dir === 1 ? 10 : -10), y + 9); c.stroke(); }
      else { for(const wy of [3, 14]){ c.beginPath(); c.ellipse(x, y + wy, 2.5, 6, 0, 0, 7); c.stroke(); } c.strokeStyle = "#16a34a"; c.lineWidth = 2.5; c.beginPath(); c.moveTo(x - 8, y + (dir === 0 ? -1 : 1)); c.lineTo(x + 8, y + (dir === 0 ? -1 : 1)); c.stroke(); }
      y -= 4;
    } else {
      c.fillStyle = "#1f2937"; c.fillRect(x - 6, y + 4, 5, 9 + (dir % 2 ? sw : 0)); c.fillRect(x + 1, y + 4, 5, 9 - (dir % 2 ? sw : 0));
    }
    c.fillStyle = look.body; rrect(c, x - 8, y - 6, 16, 14, 4); c.fill();
    c.fillStyle = "#fcd9b6"; c.beginPath(); c.arc(x, y - 11, 8, 0, 7); c.fill();
    c.fillStyle = look.hair; c.beginPath(); c.arc(x, y - 13, 8, Math.PI, 0); c.fill();
    if(look.hat){ c.fillStyle = look.hat; c.fillRect(x - 9, y - 20, 18, 5); const bx = dir === 1 ? 4 : dir === 3 ? -12 : -4; if(dir !== 0) c.fillRect(x + bx, y - 16, 8, 3); }
    if(dir !== 0){
      c.fillStyle = "#111"; const ox = dir === 1 ? 3 : dir === 3 ? -3 : 0;
      if(dir === 2){ c.fillRect(x - 4, y - 11, 2, 3); c.fillRect(x + 2, y - 11, 2, 3); } else c.fillRect(x + ox - 1, y - 11, 2, 3);
    } else { c.fillStyle = look.hair; c.beginPath(); c.arc(x, y - 11, 8, 0, 7); c.fill(); }
  }
  function drawOrb(x, y, r){ c.fillStyle = "#ef4444"; c.beginPath(); c.arc(x, y, r, Math.PI, 0); c.fill(); c.fillStyle = "#f8fafc"; c.beginPath(); c.arc(x, y, r, 0, Math.PI); c.fill(); c.fillStyle = "#111"; c.fillRect(x - r, y - 1.5, r * 2, 3); c.fillStyle = "#fff"; c.beginPath(); c.arc(x, y, r * .3, 0, 7); c.fill(); }

  /* ===== world & interiors ===== */
  const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]];
  const hash = (x, y) => { let h = x * 374761393 + y * 668265263; h = (h ^ (h >> 13)) * 1274126177; return ((h ^ (h >> 16)) >>> 0) / 4294967296; };
  const rangersBeaten = () => WD.npcs.filter(n => n.ranger && S.beaten[n.id]).length;
  const gateOpen = n => n.gate === "summit" ? badgeCount() >= 8 && S.champ : rangersBeaten() >= 3;
  function legendReady(n){
    if(n.id === "prism" ? S.legend : S.legends[n.id]) return false;
    if(n.need === "champ") return S.champ;
    if(n.need === "grand") return S.grand;
    if(n.need && n.need.startsWith("badge:")) return !!S.badges[n.need.slice(6)];
    return true;
  }
  const npcVisible = n => n.legend != null ? legendReady(n) : n.item ? !S.picked[n.id] : true;
  function npcPos(n){ return (n.moveTo && (n.trainer ? S.beaten[n.id] : n.gate && gateOpen(n))) ? n.moveTo : [n.x, n.y]; }
  function npcAt(x, y){ return area.npcs.find(n => npcVisible(n) && npcPos(n)[0] === x && npcPos(n)[1] === y); }
  const walkable = t => area.outdoor ? WALK.has(t) : IN_WALK.has(t);
  const blocked = (x, y) => !walkable(area.tile(x, y)) || !!npcAt(x, y);
  let banner = null, lastRegion = null;
  function startWorld(){
    mode = "world"; menus = []; B = null;
    area = getArea(S.map) || WORLD;
    if(!area.outdoor) S.riding = false;
    pl = {x: S.x, y: S.y, dir: S.dir, mv: null, step: 0};
    lastRegion = area.outdoor ? WD.regionOf(pl.x, pl.y) : lastRegion;
    updateWorld(0);
  }
  function goTo(map, x, y, dir){
    S.map = map; S.x = x; S.y = y; S.dir = dir;
    transition(() => { startWorld(); }, "#000");
    sound.tone(map === "world" ? 330 : 440, .08, "triangle", .04, map === "world" ? 220 : 660);
  }
  function enterDoor(x, y){
    const id = `i:${x},${y}`, m = getArea(id); if(!m) return;
    S.bikeWas = S.riding; S.riding = false;
    goTo(id, m.arrive[0], m.arrive[1], 0);
  }
  function exitInterior(){
    const [dx, dy] = area.door;
    if(S.bikeWas && S.keys.bike) S.riding = true;
    goTo("world", dx, dy + 1, 2);
  }
  function tryMove(d){
    pl.dir = d;
    const nx = pl.x + DIRS[d][0], ny = pl.y + DIRS[d][1], t = area.tile(nx, ny);
    if(area.outdoor && t === "D"){ enterDoor(nx, ny); return; }
    if(!area.outdoor && t === "X"){ exitInterior(); return; }
    if(blocked(nx, ny)){ if(!pl.bump || pl.bump < time){ sound.tone(140, .05, "square", .02); pl.bump = time + .25; } return; }
    pl.mv = {fx: pl.x, fy: pl.y, t: 0, dur: S.riding ? .075 : runKey || runToggle ? .11 : .19}; pl.x = nx; pl.y = ny;
  }
  function stepDone(){
    S.x = pl.x; S.y = pl.y; S.dir = pl.dir; S.steps++;
    if(S.steps % 20 === 0) persist();
    if(area.outdoor){
      const rg = WD.regionOf(pl.x, pl.y);
      if(rg && rg !== lastRegion){
        lastRegion = rg;
        const first = !S.visited[rg.key]; S.visited[rg.key] = 1;
        banner = {text: rg.name, sub: rg.town ? `${first ? "New land! " : ""}${rg.town} · wild critters Lv ${rg.lv[0]}–${rg.lv[1]}` : "Home of Mossbrook and Cragtop", t: 3};
        if(first) sound.tone(660, .15, "triangle", .05, 990);
      }
    }
    // trainers who can see the player
    for(const n of area.npcs){
      if(!n.trainer || S.beaten[n.id] || !n.trainer.sight || !npcVisible(n)) continue;
      const [x, y] = npcPos(n), [dx, dy] = DIRS[n.dir];
      for(let i = 1; i <= n.trainer.sight; i++){
        const tx = x + dx * i, ty = y + dy * i;
        if(tx === pl.x && ty === pl.y){ spotted(n); return; }
        if(blocked(tx, ty)) break;
      }
    }
    if(!area.outdoor) return;
    if(S.calm > 0){ if(--S.calm === 0) say("The Calm Bell stopped ringing. Wild critters may appear again."); return; }
    const t = WD.tile(pl.x, pl.y), z = WD.zoneAt(pl.x, pl.y);
    if(ENC.has(t) && z && Math.random() < 0.1){
      const table = t === "h" && z.ew ? z.ew : z.e;
      let r = Math.random() * table.reduce((a, e) => a + e[3], 0), pick = table[0];
      for(const e of table){ r -= e[3]; if(r <= 0){ pick = e; break; } }
      const lv = pick[1] + rnd(pick[2] - pick[1] + 1);
      startBattle({wild: makeMon(pick[0], lv), bg: t === "h" ? "beach" : z.bg});
    }
  }
  function spotted(n){
    sfx.pop(); exclaim = {n, t: .7};
    pl.dir = (n.dir + 2) % 4;
    say(() => {}, n.trainer.intro, () => startBattle({trainer: n}));
  }
  const give = (id, qty) => { S.items[id] = (S.items[id] || 0) + qty; sfx.win(); };
  const FLAVOR = {
    L: ["The shelves are packed with books. “Critters and Where to Find Them, Vol. 3.”", "A book titled “The Joy of Tall Grass”. Many pages are dog-eared.", "A thick book about type matchups. Someone underlined “Metal resists almost everything.”", "A comic book: “Captain Orb and the Runaway Muddle”."],
    V: ["The TV shows a critter battle. A Bubblin just used Bubble on a Sparkit… it's not very effective!", "It's a cooking show. Today: Berry pancakes.", "The weather report: snow in the north, ash in the east, sunshine everywhere else."],
    B: ["A cozy bed. Not your bed, though."], O: ["A sturdy wooden table. There's a half-eaten berry tart on it."], P: ["A potted plant. Its leaves wiggle as if it's waving at you."],
    Q: []
  };
  function interact(){
    const [dx, dy] = DIRS[pl.dir];
    let tx = pl.x + dx, ty = pl.y + dy, t = area.tile(tx, ty);
    if(!area.outdoor && t === "K"){ tx += dx; ty += dy; }
    const n = npcAt(tx, ty);
    if(n){ talkTo(n); return; }
    if(area.outdoor){ const sg = WD.signs[tx + "," + ty]; if(sg) say(...sg); return; }
    if(t === "Q") { say("You booted up the Critter Storage PC.", () => openStorage()); return; }
    if(t === "B" && area.npcs.some(m => m.gran)){ say("You lie down in your own bed for a quick nap…", () => { healAll(); sfx.win(); }, "Your critters snuggle up with you. Everyone feels refreshed!"); return; }
    if(FLAVOR[t] && FLAVOR[t].length) say(pickOne(FLAVOR[t]));
  }
  function talkTo(n){
    if(n.item){ S.picked[n.id] = 1; give(n.item, n.qty); say(`You found ${n.qty > 1 ? n.qty + "× " : ""}${ITEMS[n.item].n}!`); persist(); return; }
    if(n.legend != null){
      const nm = SP[n.legend].n;
      say(n.id === "prism" ? "A shimmering bird watches you calmly…" : `The air trembles. Something ancient stirs…`, `The legendary ${nm} attacks!`, () => startBattle({wild: makeMon(n.legend, n.lv), bg: n.id === "prism" ? "cave" : "legend", legend: n.id}));
      return;
    }
    n.face = (pl.dir + 2) % 4;
    if(n.trainer){
      if(S.beaten[n.id]) say(n.trainer.after);
      else if(n.boss && rangersBeaten() < 3) say("Sylva: Come back once all three Rangers acknowledge you.");
      else if(n.grand && (badgeCount() < 8 || !S.champ)) say("Aurelia: Return when you carry all eight badges and the Grove's crown.");
      else say(n.trainer.intro, () => startBattle({trainer: n}));
    }
    else if(n.heal) say(`${n.name}: Welcome to the Critter Center! Let me tend to your critters…`, () => { healAll(); S.respawn = {map: area.id, x: area.arrive[0], y: area.arrive[1] - 2}; sfx.win(); persist(); }, "Your team is fully healed! Come back any time.");
    else if(n.shop != null){ say(`${n.name}: Welcome! Take a look.`, () => openShop(n)); }
    else if(n.gran) say(...granTalk());
    else if(n.bike){
      if(S.keys.bike) say("Rex: How's the bike treating you? Press B to hop on and off. Ring ring!");
      else say("Rex: Welcome to Wheelie Good Cycles! Our bicycles are almost three times as fast as walking.", () => openMenu({title: "Buy a bicycle for 🪙 2500?", x: 200, y: 140, w: 240, items: [
        {label: "Yes, please!", sub: `you have 🪙${S.coins}`, fn: () => {
          closeMenu();
          if(S.coins < 2500){ sfx.bad(); say("Rex: Hmm, you're a bit short on coins. Battle some tamers and come back!"); return; }
          S.coins -= 2500; S.keys.bike = 1; sfx.win(); persist();
          say("You bought a shiny green bicycle! 🚲", "Rex: Press B (or use the menu) to ride it outdoors. You'll hop off automatically indoors.");
        }}, {label: "Not now", fn: () => { closeMenu(); say("Rex: Come back any time!"); }}]}));
    }
    else if(n.gate){
      if(n.gate === "summit"){
        if(gateOpen(n)) say("Summit Guard: You carry all eight badges and the crown. The Grand Warden awaits above.");
        else say(`Summit Guard: Only Champions holding all eight badges may climb. You have ${badgeCount()}/8 badges${S.champ ? "" : " and no crown yet"}.`);
      } else {
        const r = rangersBeaten();
        if(r >= 3) say("Guard: The Rangers vouch for you. The Warden is waiting.");
        else say(`Guard: Halt! You've earned ${r} of 3 Ranger leaves. Come back with all three.`);
      }
    }
    else {
      say(...(typeof n.talk === "function" ? n.talk() : n.talk));
      if(n.gift && !S.gifts[n.id]) say(() => { S.gifts[n.id] = 1; give(n.gift, 1); persist(); }, `${n.name}: Oh, and take this. I don't need it anymore.`, `You received ${ITEMS[n.gift].n}!`);
    }
  }
  function granTalk(){
    const b = badgeCount();
    if(S.grand) return ["Grandma Fern: The Grand Champion of all the lands, sleeping in my spare room! I told everyone at the market."];
    if(b >= 8) return ["Grandma Fern: Eight badges! Climb to the summit in Skyreach Heights. The Grand Warden is waiting."];
    if(S.champ) return [`Grandma Fern: My little champion! You have ${b} of 8 badges. The leaders live in the towns beyond the Vale — use your Town Map (M).`,
      "Grandma Fern: They say Dunehaven in the south sells bicycles. Very fast. Very dangerous. Wear a helmet."];
    return ["Grandma Fern: Wild critters hide in tall grass. Weaken them first, then throw a Snare Orb!",
      "Grandma Fern: Beat Ranger Tilly in Whisperwood, Sailor Bram on the lake bridge and Hiker Oda at Cragtop. Then the Warden awaits.",
      "Grandma Fern: Feeling tired? You can nap in your bed over there any time."];
  }
  function healAll(){ for(const m of S.party){ m.hp = maxhp(m); m.status = null; m.sleep = 0; } }
  function updateWorld(dt){
    if(exclaim){ exclaim.t -= dt; if(exclaim.t <= 0) exclaim = null; }
    if(banner){ banner.t -= dt; if(banner.t <= 0) banner = null; }
    if(pl.mv){
      pl.mv.t += dt; pl.step += dt / pl.mv.dur / 2;
      if(pl.mv.t >= pl.mv.dur){ pl.mv = null; stepDone(); }
    }
    if(!pl.mv && idle() && !menus.length && mode === "world" && !exclaim){
      let d = held.length ? held[held.length - 1] : -1;
      if(d < 0 && ptr){
        const sx = (pl.x * TS + 16 - cam.x), sy = (pl.y * TS + 16 - cam.y), dx = ptr.x - sx, dy = ptr.y - sy;
        if(Math.abs(dx) > 18 || Math.abs(dy) > 18) d = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : (dy > 0 ? 2 : 0);
      }
      if(d >= 0) tryMove(d);
    }
    let px = pl.x * TS, py = pl.y * TS;
    if(pl.mv){ const f = pl.mv.t / pl.mv.dur; px = (pl.mv.fx + (pl.x - pl.mv.fx) * f) * TS; py = (pl.mv.fy + (pl.y - pl.mv.fy) * f) * TS; }
    pl.px = px; pl.py = py;
    const aw = area.w * TS, ah = area.h * TS;
    cam.x = aw <= W ? (aw - W) / 2 : clamp(px + 16 - W / 2, 0, aw - W);
    cam.y = ah <= H ? (ah - H) / 2 : clamp(py + 16 - H / 2, 0, ah - H);
  }

  /* ----- outdoor tiles ----- */
  const GROUND = {vale: ".", desert: "y", swamp: "m", volcano: "a", caverns: "e", coast: "s", fae: "g", frost: "n", sky: "j"};
  const BLADES = {",": ["#2f7d32", "#3b8f3c"], ";": ["#c9a227", "#b8921f"], Y: ["#b08d2a", "#c9a227"], N: ["#7aa5b8", "#9cc3d4"], G: ["#a16207", "#dc2626"], M: ["#3f6212", "#4d7c0f"],
    u: ["#65a30d", "#84cc16"], E: ["#2dd4bf", "#5eead4"], F: ["#d946ef", "#2dd4bf"], J: ["#fde68a", "#fef3c7"]};
  function ground(ch, x, y, X, Y, h){
    switch(ch){
      case "y": c.fillStyle = h < .5 ? "#e9c46a" : "#e5bd5f"; c.fillRect(X, Y, TS, TS); if(h > .75){ c.fillStyle = "#d4a24c"; c.fillRect(X + h * 24, Y + h * 20, 5, 2); } break;
      case "n": c.fillStyle = h < .5 ? "#f1f5f9" : "#e8eef5"; c.fillRect(X, Y, TS, TS); if(h > .8){ c.fillStyle = "#fff"; c.fillRect(X + h * 24, Y + h * 18, 2, 2); } break;
      case "a": c.fillStyle = h < .5 ? "#57534e" : "#5c5752"; c.fillRect(X, Y, TS, TS); if(h > .8){ c.fillStyle = "#f97316"; c.fillRect(X + h * 24, Y + h * 18, 2, 2); } break;
      case "m": c.fillStyle = h < .5 ? "#5b6b3a" : "#56653a"; c.fillRect(X, Y, TS, TS); if(h > .7){ c.fillStyle = "#475530"; c.beginPath(); c.ellipse(X + h * 22 + 4, Y + h * 18 + 6, 5, 2, 0, 0, 7); c.fill(); } break;
      case "e": c.fillStyle = h < .5 ? "#4b4458" : "#474053"; c.fillRect(X, Y, TS, TS); if(h > .85){ c.fillStyle = "#a78bfa"; c.fillRect(X + h * 24, Y + h * 18, 2, 2); } break;
      case "s": c.fillStyle = h < .5 ? "#f1df9f" : "#ecd894"; c.fillRect(X, Y, TS, TS); if(h > .85){ c.fillStyle = "#f9a8d4"; c.fillRect(X + 10, Y + 14, 5, 3); } break;
      case "g": c.fillStyle = h < .5 ? "#4fa883" : "#4aa07c"; c.fillRect(X, Y, TS, TS); if(h > .75){ c.fillStyle = "#f0abfc"; c.fillRect(X + h * 24, Y + h * 18, 3, 3); } break;
      case "j": c.fillStyle = h < .5 ? "#eef2ff" : "#e6ebfe"; c.fillRect(X, Y, TS, TS); c.fillStyle = "rgba(165,180,252,.35)"; c.beginPath(); c.arc(X + 8 + h * 16, Y + 20, 9, 0, 7); c.fill(); break;
      default: c.fillStyle = h < .5 ? "#4fae4f" : "#4aa64a"; c.fillRect(X, Y, TS, TS); if(h > .7){ c.fillStyle = "#5cbf5a"; c.fillRect(X + h * 20, Y + 8 + h * 10, 3, 3); }
    }
  }
  function water(X, Y, x, y, h, col){
    c.fillStyle = col; c.fillRect(X, Y, TS, TS);
    c.strokeStyle = "rgba(255,255,255,.25)"; c.lineWidth = 2; c.beginPath();
    const o = Math.sin(time * 2 + x + y * .5) * 3; c.moveTo(X + 4 + o, Y + 10 + h * 12); c.lineTo(X + 14 + o, Y + 10 + h * 12); c.stroke();
  }
  const isBld = t => "HDCRQ".includes(t);
  function building(t, x, y, X, Y, rk){
    const up = WD.tile(x, y - 1), roof = !isBld(up);
    let kind = t;
    if(t === "D") kind = isBld(WD.tile(x - 1, y)) && WD.tile(x - 1, y) !== "D" ? WD.tile(x - 1, y) : WD.tile(x + 1, y);
    const rcol = kind === "C" ? "#dc2626" : kind === "R" ? "#2563eb" : kind === "Q" ? "#7c3aed" : rk === "vale" ? (x - VOX > 30 ? "#2563eb" : "#c2410c") : BY_KEY[rk].roof;
    if(roof){
      c.fillStyle = rcol; c.fillRect(X, Y, TS, TS); c.fillStyle = "rgba(0,0,0,.18)"; for(let i = 0; i < 4; i++) c.fillRect(X, Y + i * 8 + 6, TS, 2);
      c.fillStyle = "rgba(255,255,255,.15)"; c.fillRect(X, Y, TS, 3);
      // logo above the door
      const below = WD.tile(x, y + 1), below2 = WD.tile(x, y + 2);
      if(below === "D" || (kind === "Q" && below2 === "D")){
        if(kind === "C"){ c.fillStyle = "#fff"; c.beginPath(); c.arc(X + 16, Y + 16, 11, 0, 7); c.fill(); c.fillStyle = "#dc2626"; c.fillRect(X + 13, Y + 8, 6, 16); c.fillRect(X + 8, Y + 13, 16, 6); }
        else if(kind === "R"){ c.fillStyle = "#fff"; rrect(c, X + 4, Y + 7, 24, 18, 4); c.fill(); font(13, 1); c.fillStyle = "#2563eb"; c.textAlign = "center"; c.fillText("M", X + 16, Y + 21); }
        else if(kind === "Q"){ font(18, 1); c.textAlign = "center"; c.fillStyle = "#facc15"; c.fillText("★", X + 16, Y + 23); }
      }
    } else {
      c.fillStyle = kind === "Q" ? "#e9d5ff" : kind === "C" ? "#fde2e2" : kind === "R" ? "#dbeafe" : "#f5e6c8"; c.fillRect(X, Y, TS, TS);
      c.fillStyle = "rgba(0,0,0,.12)"; c.fillRect(X, Y + TS - 4, TS, 4);
      if(t === "D"){ c.fillStyle = kind === "C" || kind === "R" ? "#93c5fd" : "#7a5230"; c.fillRect(X + 8, Y + 6, 16, 26); c.fillStyle = kind === "C" || kind === "R" ? "#e0f2fe" : "#facc15"; if(kind === "C" || kind === "R") c.fillRect(X + 15, Y + 6, 2, 26); else c.fillRect(X + 19, Y + 20, 2, 2); }
      else { c.fillStyle = "#93c5fd"; c.fillRect(X + 8, Y + 9, 16, 11); c.strokeStyle = "#7a5230"; c.lineWidth = 2; c.strokeRect(X + 8, Y + 9, 16, 11); }
    }
  }
  function drawTile(t, x, y, X, Y){
    const h = hash(x, y), rg = WD.regionOf(x, y), rk = rg ? rg.key : "sky", g0 = GROUND[rk];
    const blades = (cols, tall) => {
      const sw = Math.sin(time * 2 + x * .7 + y) * 2;
      c.fillStyle = cols[0]; for(let i = 0; i < 4; i++){ const bx = X + 3 + i * 7 + (h * 5 | 0) % 3, by = Y + 6 + (i % 2) * 12; c.beginPath(); c.moveTo(bx, by + 12); c.lineTo(bx + 3 + sw, by - (tall ? 4 : 0)); c.lineTo(bx + 6, by + 12); c.fill(); }
      c.fillStyle = cols[1]; for(let i = 0; i < 3; i++){ const bx = X + 6 + i * 9, by = Y + 14; c.beginPath(); c.moveTo(bx, by + 14); c.lineTo(bx + 3 + sw, by - (tall ? 4 : 0)); c.lineTo(bx + 6, by + 14); c.fill(); }
    };
    if(BLADES[t]){
      if(t === ";") ground(":", x, y, X, Y, h), c.fillStyle = "#b49a78", c.fillRect(X, Y, TS, TS);
      else ground(t === "," ? "." : t === "u" ? "s" : g0, x, y, X, Y, h);
      if(t === "E"){ c.save(); c.shadowColor = "#5eead4"; c.shadowBlur = 6; blades(BLADES[t]); c.restore(); }
      else if(t === "J"){ c.fillStyle = "rgba(255,255,255,.9)"; for(let i = 0; i < 3; i++){ c.beginPath(); c.arc(X + 7 + i * 9, Y + 18 + Math.sin(time * 2 + i + x) * 2, 7, 0, 7); c.fill(); } c.fillStyle = BLADES.J[0]; c.fillRect(X + 6 + h * 18, Y + 8, 3, 3); }
      else blades(BLADES[t], t === "M");
      return;
    }
    switch(t){
      case ".": case "y": case "n": case "a": case "m": case "e": case "s": case "g": case "j": ground(t === "." ? "." : t, x, y, X, Y, h); break;
      case "T":
        ground(".", x, y, X, Y, h); c.fillStyle = "#6b4423"; c.fillRect(X + 13, Y + 18, 6, 12);
        c.fillStyle = h < .5 ? "#1f6b33" : "#22743a"; c.beginPath(); c.arc(X + 16, Y + 13, 13, 0, 7); c.fill();
        c.fillStyle = "rgba(255,255,255,.08)"; c.beginPath(); c.arc(X + 12, Y + 9, 6, 0, 7); c.fill(); break;
      case "~": water(X, Y, x, y, h, rk === "coast" ? "#1d6fd6" : rk === "caverns" ? "#1e3a8a" : "#2b6cd6"); break;
      case "h": water(X, Y, x, y, h, "#4fb3dd"); c.fillStyle = "rgba(255,255,255,.18)"; c.fillRect(X + h * 20, Y + 22, 8, 2); break;
      case "q": water(X, Y, x, y, h, "#33554a"); if(h > .7){ c.fillStyle = "#4d7c0f"; c.beginPath(); c.ellipse(X + 16, Y + 16, 6, 4, 0, 0, 7); c.fill(); } break;
      case "l": { c.fillStyle = "#dc2626"; c.fillRect(X, Y, TS, TS); const p = Math.sin(time * 3 + x * .9 + y * .7); c.fillStyle = p > 0 ? "#f97316" : "#ea580c"; c.beginPath(); c.arc(X + 10 + h * 12, Y + 12 + p * 3, 8, 0, 7); c.fill(); c.fillStyle = "#fde047"; c.fillRect(X + 6 + h * 18, Y + 22, 4, 3); break; }
      case "b": water(X, Y, x, y, h, rk === "swamp" ? "#33554a" : "#2b6cd6"); c.fillStyle = "#a0703f"; c.fillRect(X, Y + 2, TS, TS - 4); c.fillStyle = "#7a5230"; for(let i = 0; i < 4; i++) c.fillRect(X + i * 8, Y + 2, 1.5, TS - 4); break;
      case "#": ground(g0, x, y, X, Y, h); c.fillStyle = rk === "desert" ? "#b7793f" : rk === "caverns" ? "#3f3a4a" : rk === "frost" ? "#94a3b8" : "#857565"; c.beginPath(); c.moveTo(X, Y + TS); c.lineTo(X + 4, Y + 6); c.lineTo(X + 14 + h * 8, Y + 1); c.lineTo(X + TS - 2, Y + 8); c.lineTo(X + TS, Y + TS); c.fill(); c.fillStyle = "rgba(0,0,0,.18)"; c.beginPath(); c.moveTo(X + 16, Y + TS); c.lineTo(X + 18 + h * 6, Y + 6); c.lineTo(X + TS, Y + TS); c.fill(); c.fillStyle = "rgba(255,255,255,.14)"; c.fillRect(X + 8 + h * 6, Y + 8, 4, 6); if(rk === "frost"){ c.fillStyle = "#fff"; c.fillRect(X + 4, Y + 5, 22, 4); } break;
      case ":": c.fillStyle = h < .5 ? "#b49a78" : "#ad9372"; c.fillRect(X, Y, TS, TS); if(h > .8){ c.fillStyle = "#8d7558"; c.fillRect(X + h * 22, Y + h * 18, 4, 3); } break;
      case "=": c.fillStyle = rk === "caverns" ? "#7c7189" : rk === "sky" ? "#fef9c3" : rk === "frost" ? "#cbd5e1" : rk === "volcano" ? "#a8a29e" : rk === "fae" ? "#e9d5ff" : "#d9bf8c"; c.fillRect(X, Y, TS, TS); if(h > .6){ c.fillStyle = "rgba(0,0,0,.08)"; c.fillRect(X + h * 24, Y + h * 20, 4, 3); } break;
      case "f": ground(rk === "fae" ? "g" : ".", x, y, X, Y, h); for(let i = 0; i < 3; i++){ c.fillStyle = ["#f472b6", "#facc15", "#fff", "#a78bfa"][(h * 10 + i) % 4 | 0]; c.beginPath(); c.arc(X + 6 + ((h * 97 + i * 11) % 22), Y + 6 + ((h * 53 + i * 9) % 20), 3, 0, 7); c.fill(); } break;
      case "S": ground(g0, x, y, X, Y, h); c.fillStyle = "#6b4423"; c.fillRect(X + 14, Y + 16, 4, 14); c.fillStyle = "#a0703f"; c.fillRect(X + 5, Y + 6, 22, 13); c.fillStyle = "#7a5230"; c.fillRect(X + 8, Y + 10, 16, 2); c.fillRect(X + 8, Y + 14, 12, 2); break;
      case "k": ground("y", x, y, X, Y, h); c.fillStyle = "#3f8f3a"; rrect(c, X + 12, Y + 4, 8, 26, 4); c.fill(); rrect(c, X + 4, Y + 10, 6, 12, 3); c.fill(); rrect(c, X + 22, Y + 8, 6, 10, 3); c.fill(); c.fillRect(X + 8, Y + 18, 6, 4); c.fillRect(X + 18, Y + 15, 6, 4); if(h > .7){ c.fillStyle = "#f472b6"; c.beginPath(); c.arc(X + 16, Y + 4, 3, 0, 7); c.fill(); } break;
      case "A": ground("n", x, y, X, Y, h); c.fillStyle = "#5b3a1e"; c.fillRect(X + 14, Y + 24, 4, 7); c.fillStyle = h < .5 ? "#14532d" : "#166534"; c.beginPath(); c.moveTo(X + 16, Y); c.lineTo(X + 29, Y + 26); c.lineTo(X + 3, Y + 26); c.fill(); c.fillStyle = "#fff"; c.beginPath(); c.moveTo(X + 16, Y); c.lineTo(X + 21, Y + 9); c.lineTo(X + 11, Y + 9); c.fill(); c.fillRect(X + 6, Y + 22, 8, 2); break;
      case "i": c.fillStyle = "#bfe6f5"; c.fillRect(X, Y, TS, TS); c.strokeStyle = "rgba(255,255,255,.7)"; c.lineWidth = 2; c.beginPath(); c.moveTo(X + 4 + h * 8, Y + 24); c.lineTo(X + 14 + h * 8, Y + 14); c.moveTo(X + 16, Y + 26); c.lineTo(X + 22, Y + 20); c.stroke(); break;
      case "v": c.fillStyle = "#292524"; c.fillRect(X, Y, TS, TS); c.fillStyle = "#1c1917"; c.beginPath(); c.moveTo(X, Y + TS); c.lineTo(X + 12 + h * 8, Y + 3); c.lineTo(X + TS, Y + TS); c.fill(); c.strokeStyle = `rgba(249,115,22,${.5 + Math.sin(time * 2 + h * 9) * .3})`; c.lineWidth = 1.5; c.beginPath(); c.moveTo(X + 8, Y + 28); c.lineTo(X + 14, Y + 18); c.lineTo(X + 12, Y + 12); c.stroke(); break;
      case "z": ground("m", x, y, X, Y, h); c.strokeStyle = "#4a3b2a"; c.lineWidth = 5; c.lineCap = "round"; c.beginPath(); c.moveTo(X + 16, Y + 30); c.lineTo(X + 16, Y + 8); c.moveTo(X + 16, Y + 16); c.lineTo(X + 6, Y + 6); c.moveTo(X + 16, Y + 12); c.lineTo(X + 26, Y + 4); c.stroke(); c.lineCap = "butt"; c.fillStyle = "rgba(132,204,22,.5)"; c.fillRect(X + 5, Y + 6, 2, 8); c.fillRect(X + 24, Y + 4, 2, 10); break;
      case "p": ground("s", x, y, X, Y, h); c.strokeStyle = "#92400e"; c.lineWidth = 5; c.beginPath(); c.moveTo(X + 12, Y + 31); c.quadraticCurveTo(X + 20, Y + 18, X + 16, Y + 8); c.stroke(); c.fillStyle = "#15803d"; for(let i = 0; i < 5; i++){ const a = i * 1.25 + .3; c.beginPath(); c.ellipse(X + 16 + Math.cos(a) * 8, Y + 8 + Math.sin(a) * 4, 10, 3, a, 0, 7); c.fill(); } break;
      case "c": water(X, Y, x, y, h, "#1d6fd6"); c.fillStyle = h < .5 ? "#fb7185" : "#f472b6"; for(let i = 0; i < 3; i++){ c.beginPath(); c.arc(X + 8 + i * 8, Y + 18 - (i % 2) * 6, 5, 0, 7); c.fill(); } c.fillRect(X + 14, Y + 18, 4, 12); break;
      case "x": ground("e", x, y, X, Y, h); c.save(); c.shadowColor = "#c084fc"; c.shadowBlur = 10; c.fillStyle = h < .5 ? "#a855f7" : "#22d3ee"; c.beginPath(); c.moveTo(X + 10, Y + 30); c.lineTo(X + 12, Y + 6); c.lineTo(X + 17, Y + 1); c.lineTo(X + 20, Y + 8); c.lineTo(X + 22, Y + 30); c.fill(); c.restore(); c.fillStyle = "rgba(255,255,255,.4)"; c.fillRect(X + 14, Y + 8, 2, 16); break;
      case "Z": ground("g", x, y, X, Y, h); c.fillStyle = "#4c1d95"; c.fillRect(X + 13, Y + 18, 6, 12); c.fillStyle = h < .5 ? "#a855f7" : "#c026d3"; c.beginPath(); c.arc(X + 16, Y + 13, 13, 0, 7); c.fill(); c.fillStyle = "#fde68a"; c.fillRect(X + 8 + h * 12, Y + 8, 2, 2); c.fillRect(X + 20, Y + 14 - h * 6, 2, 2); break;
      case "U": ground("g", x, y, X, Y, h); c.fillStyle = "#fef3c7"; c.fillRect(X + 12, Y + 16, 8, 14); c.fillStyle = "#dc2626"; c.beginPath(); c.arc(X + 16, Y + 17, 13, Math.PI, 0); c.fill(); c.fillStyle = "#fff"; c.beginPath(); c.arc(X + 10, Y + 12, 2.5, 0, 7); c.arc(X + 20, Y + 10, 2.5, 0, 7); c.fill(); break;
      case "I": ground("j", x, y, X, Y, h); c.fillStyle = "#f8fafc"; c.fillRect(X + 9, Y + 4, 14, 26); c.fillStyle = "#cbd5e1"; c.fillRect(X + 12, Y + 4, 2, 26); c.fillRect(X + 18, Y + 4, 2, 26); c.fillStyle = "#e2e8f0"; c.fillRect(X + 6, Y + 1, 20, 4); c.fillRect(X + 6, Y + 28, 20, 4); break;
      case "K": { const g = c.createLinearGradient(0, Y, 0, Y + TS); g.addColorStop(0, "#7dd3fc"); g.addColorStop(1, "#bae6fd"); c.fillStyle = g; c.fillRect(X, Y, TS, TS); if(h > .82){ c.fillStyle = "rgba(255,255,255,.7)"; c.beginPath(); c.arc(X + 16 + Math.sin(time * .3 + h * 9) * 6, Y + 16, 6, 0, 7); c.fill(); } break; }
      case "H": case "D": case "C": case "R": case "Q": building(t, x, y, X, Y, rk); break;
      default: ground(g0, x, y, X, Y, h);
    }
  }
  /* ----- interior tiles ----- */
  function drawInTile(t, x, y, X, Y){
    const accent = area.accent || (area.kind === "center" ? "#f472b6" : area.kind === "mart" ? "#38bdf8" : "#d97706");
    const floor = () => { c.fillStyle = (x + y) % 2 ? "#f3e8d2" : "#ecdfc4"; c.fillRect(X, Y, TS, TS); c.fillStyle = "rgba(0,0,0,.05)"; c.fillRect(X, Y + TS - 1, TS, 1); };
    switch(t){
      case "W":
        if(y === 0){ c.fillStyle = area.kind === "hall" ? "#3b0764" : area.kind === "center" ? "#fecdd3" : area.kind === "mart" ? "#bfdbfe" : "#e7c9a5"; c.fillRect(X, Y, TS, TS); c.fillStyle = "rgba(0,0,0,.08)"; for(let i = 0; i < 4; i++) c.fillRect(X + i * 8 + 3, Y, 2, TS); c.fillStyle = "rgba(0,0,0,.25)"; c.fillRect(X, Y + TS - 4, TS, 4); }
        else { c.fillStyle = "#3f2d22"; c.fillRect(X, Y, TS, TS); c.fillStyle = "#57402f"; c.fillRect(X + 2, Y + 2, TS - 4, TS - 4); }
        break;
      case "_": floor(); break;
      case "R": c.fillStyle = accent; c.fillRect(X, Y, TS, TS); c.fillStyle = "rgba(255,255,255,.18)"; c.fillRect(X + 3, Y, 2, TS); c.fillRect(X + TS - 5, Y, 2, TS); break;
      case "X": floor(); c.fillStyle = "#a16207"; c.fillRect(X + 4, Y + 6, TS - 8, TS - 8); c.fillStyle = "#ca8a04"; c.fillRect(X + 7, Y + 9, TS - 14, TS - 14); font(10, 1); c.fillStyle = "#fff"; c.textAlign = "center"; c.fillText("EXIT", X + 16, Y + 22); break;
      case "K": floor(); c.fillStyle = "#b45309"; c.fillRect(X, Y + 4, TS, TS - 6); c.fillStyle = "#f59e0b"; c.fillRect(X, Y + 2, TS, 6); break;
      case "Q": floor(); c.fillStyle = "#334155"; c.fillRect(X + 3, Y + 6, 26, 24); c.fillStyle = "#38bdf8"; c.fillRect(X + 6, Y + 9, 20, 13); c.fillStyle = `rgba(255,255,255,${.3 + Math.sin(time * 4) * .2})`; c.fillRect(X + 8, Y + 11, 8, 2); c.fillStyle = "#94a3b8"; c.fillRect(X + 6, Y + 25, 20, 3); break;
      case "L": floor(); c.fillStyle = "#78350f"; c.fillRect(X + 1, Y + 1, 30, 30); for(let r = 0; r < 3; r++){ c.fillStyle = "#451a03"; c.fillRect(X + 3, Y + 3 + r * 9 + 7, 26, 2); for(let b = 0; b < 5; b++){ c.fillStyle = ["#ef4444", "#3b82f6", "#22c55e", "#eab308", "#a855f7"][(x + y + r + b) % 5]; c.fillRect(X + 4 + b * 5, Y + 3 + r * 9, 4, 7); } } break;
      case "V": floor(); c.fillStyle = "#111827"; c.fillRect(X + 3, Y + 4, 26, 18); c.fillStyle = Math.sin(time * 6) > 0 ? "#60a5fa" : "#4ade80"; c.fillRect(X + 5, Y + 6, 22, 14); c.fillStyle = "#57534e"; c.fillRect(X + 6, Y + 22, 20, 8); break;
      case "B": floor(); c.fillStyle = "#7c2d12"; c.fillRect(X + 1, Y + 1, 30, 30); c.fillStyle = (x + y) % 2 ? "#60a5fa" : "#f87171"; c.fillRect(X + 3, Y + 10, 26, 20); c.fillStyle = "#fff"; c.fillRect(X + 5, Y + 3, 22, 8); break;
      case "O": floor(); c.fillStyle = "#92400e"; c.fillRect(X + 1, Y + 3, 30, 24); c.fillStyle = "#b45309"; c.fillRect(X + 3, Y + 5, 26, 18); break;
      case "P": floor(); c.fillStyle = "#9a3412"; c.fillRect(X + 10, Y + 20, 12, 10); c.fillStyle = "#16a34a"; c.beginPath(); c.arc(X + 16, Y + 13, 9, 0, 7); c.fill(); c.fillStyle = "#22c55e"; c.beginPath(); c.arc(X + 12, Y + 10, 5, 0, 7); c.fill(); break;
      default: floor();
    }
  }
  const PLAYER_LOOK = {body: "#ef4444", hat: "#1e293b", hair: "#3b2416"};
  function drawWeather(rk){
    if(rk === "frost"){ c.fillStyle = "rgba(255,255,255,.85)"; for(let i = 0; i < 70; i++){ const sx = ((i * 97 + time * (18 + i % 5 * 6) + Math.sin(time + i) * 10) % W + W) % W, sy = (i * 53 + time * (40 + i % 3 * 20)) % H; c.fillRect(sx, sy, 2 + i % 2, 2 + i % 2); } }
    else if(rk === "volcano"){ for(let i = 0; i < 40; i++){ const sx = ((i * 131 + Math.sin(time * .7 + i) * 20) % W + W) % W, sy = H - (i * 71 + time * (20 + i % 4 * 10)) % H; c.fillStyle = i % 3 ? "rgba(120,113,108,.6)" : "rgba(251,146,60,.8)"; c.fillRect(sx, sy, 2, 2); } c.fillStyle = "rgba(127,29,29,.08)"; c.fillRect(0, 0, W, H); }
    else if(rk === "swamp"){ c.fillStyle = "rgba(101,163,13,.08)"; c.fillRect(0, 0, W, H); for(let i = 0; i < 12; i++){ const a = .5 + Math.sin(time * 2 + i * 3) * .5; c.fillStyle = `rgba(190,242,100,${a * .7})`; c.beginPath(); c.arc((i * 173 + Math.sin(time * .5 + i) * 40) % W, (i * 89 + Math.cos(time * .4 + i) * 30) % H, 2, 0, 7); c.fill(); } }
    else if(rk === "fae"){ for(let i = 0; i < 24; i++){ const a = .5 + Math.sin(time * 3 + i * 2) * .5; c.fillStyle = `rgba(250,232,255,${a})`; c.beginPath(); c.arc((i * 151 + time * 8) % W, (i * 67 - time * 10 % H + H) % H, 1.8, 0, 7); c.fill(); } }
    else if(rk === "caverns"){
      const px = pl.px - cam.x + 16, py = pl.py - cam.y + 12, g = c.createRadialGradient(px, py, 60, px, py, 300);
      g.addColorStop(0, "rgba(10,6,25,0)"); g.addColorStop(1, "rgba(10,6,25,.72)"); c.fillStyle = g; c.fillRect(0, 0, W, H);
    }
    else if(rk === "desert"){ c.fillStyle = `rgba(253,224,71,${.05 + Math.sin(time) * .02})`; c.fillRect(0, 0, W, H); }
  }
  function drawWorld(){
    c.fillStyle = "#000"; c.fillRect(0, 0, W, H);
    const x0 = Math.floor(cam.x / TS), y0 = Math.floor(cam.y / TS), out = area.outdoor;
    for(let y = y0; y <= y0 + Math.ceil(H / TS); y++) for(let x = x0; x <= x0 + Math.ceil(W / TS); x++){
      if(!out && (x < 0 || y < 0 || x >= area.w || y >= area.h)) continue;
      (out ? drawTile : drawInTile)(area.tile(x, y), x, y, Math.round(x * TS - cam.x), Math.round(y * TS - cam.y));
    }
    const ents = [];
    for(const n of area.npcs){ if(!npcVisible(n)) continue; const [x, y] = npcPos(n); if(x < x0 - 1 || y < y0 - 1 || x > x0 + W / TS + 1 || y > y0 + H / TS + 1) continue; ents.push({y, f: () => {
      const X = x * TS - cam.x + 16, Y = y * TS - cam.y + 14;
      if(n.item){ drawOrb(X, Y + 8, 7); return; }
      if(n.legend != null){ c.save(); c.shadowColor = TYPES[SP[n.legend].t]; c.shadowBlur = 20; drawMon(n.legend, X, Y + 16, .55, true); c.restore(); return; }
      drawPerson(X, Y, n.face ?? n.dir, n.look, 0);
      font(12); c.textAlign = "center";
      if(n.trainer && !S.beaten[n.id] && n.ranger) c.fillText("🍃", X, Y - 26);
      if((n.boss || n.grand) && !S.beaten[n.id]) c.fillText("👑", X, Y - 26);
      if(n.leader && !S.beaten[n.id]) c.fillText("🏅", X, Y - 26);
      if(exclaim && exclaim.n === n){ font(20, 1); c.fillStyle = "#facc15"; c.fillText("!", X, Y - 26); }
    }}); }
    ents.push({y: pl.py / TS, f: () => {
      const X = pl.px - cam.x + 16, Y = pl.py - cam.y + 14;
      drawPerson(X, Y, pl.dir, PLAYER_LOOK, pl.mv ? pl.step : 0, S.riding);
      const t = area.tile(pl.x, pl.y), bl = out && BLADES[t];
      if(bl && !pl.mv && t !== "J"){ c.fillStyle = bl[0]; for(let i = 0; i < 4; i++){ c.beginPath(); c.moveTo(X - 12 + i * 7, Y + 16); c.lineTo(X - 9 + i * 7, Y + 6); c.lineTo(X - 6 + i * 7, Y + 16); c.fill(); } }
      if(out && t === "h"){ c.fillStyle = "rgba(79,179,221,.75)"; c.fillRect(X - 14, Y + 6, 28, 10); }
    }});
    ents.sort((a, b) => a.y - b.y).forEach(e => e.f());
    const rg = out ? WD.regionOf(pl.x, pl.y) : null;
    if(rg) drawWeather(rg.key);
    // location + hud chip
    let place;
    if(!out) place = area.title;
    else {
      const town = WD.townAt(pl.x, pl.y), lx = pl.x - VOX, ly = pl.y - VOY;
      if(town) place = town.name;
      else if(rg && rg.key === "vale" && ly <= 7 && lx >= 17 && lx <= 34) place = "Warden's Grove";
      else if(rg && rg.key === "vale"){ const z = WD.zoneAt(pl.x, pl.y); place = z ? z.name : rg.name; }
      else if(rg && rg.key === "sky" && pl.y <= 10 + rg.r * 42) place = "Skyreach Summit";
      else place = rg ? rg.name : "";
    }
    const chip = `🪙 ${S.coins}  🍃 ${rangersBeaten()}/3  🏅 ${badgeCount()}/8`;
    font(13, 1); const pw = Math.max(320, c.measureText(place).width + c.measureText(chip).width + 60);
    panel(8, 8, pw, 30, "rgba(15,18,36,.72)"); c.textAlign = "left"; c.fillStyle = "#fff";
    c.fillText(`📍 ${place}`, 18, 28); c.textAlign = "right"; c.fillStyle = "#fde68a"; c.fillText(chip, 8 + pw - 10, 28);
    if(S.calm > 0){ font(12, 1); panel(8, 42, 120, 24, "rgba(15,18,36,.72)"); c.textAlign = "left"; c.fillStyle = "#c4b5fd"; c.fillText(`🔔 Calm ${S.calm}`, 18, 59); }
    if(banner){
      const a = clamp(Math.min(banner.t, 3 - banner.t) * 3, 0, 1); c.globalAlpha = a;
      panel(W / 2 - 170, 60, 340, 58, "rgba(15,18,36,.85)");
      font(20, 1); c.textAlign = "center"; c.fillStyle = "#fff"; c.fillText(banner.text, W / 2, 86);
      font(12); c.fillStyle = "#c4b5fd"; c.fillText(banner.sub, W / 2, 106); c.globalAlpha = 1;
    }
  }

  /* ===== town map ===== */
  const MAPCOL = {".": "#4fae4f", ",": "#2f7d32", T: "#1f6b33", "=": "#e7d3a6", b: "#a0703f", "~": "#2b6cd6", "#": "#857565", ":": "#b49a78", ";": "#c9a227", s: "#f1df9f", f: "#6fcf6a", S: "#a0703f",
    H: "#c2410c", D: "#7a5230", C: "#dc2626", R: "#2563eb", Q: "#7c3aed", y: "#e9c46a", Y: "#c9a227", k: "#3f8f3a", n: "#f1f5f9", N: "#9cc3d4", A: "#166534", i: "#bfe6f5",
    a: "#57534e", G: "#a16207", v: "#292524", l: "#ea580c", m: "#5b6b3a", M: "#3f6212", z: "#4a3b2a", q: "#33554a", u: "#84cc16", p: "#15803d", c: "#fb7185", h: "#4fb3dd",
    e: "#4b4458", E: "#2dd4bf", x: "#a855f7", g: "#4fa883", F: "#c026d3", Z: "#7e22ce", U: "#dc2626", j: "#eef2ff", J: "#fde68a", I: "#cbd5e1", K: "#7dd3fc"};
  let mapCanvas = null;
  function buildMapCanvas(){
    try{
      const cnv = document.createElement("canvas"); cnv.width = WD.WW; cnv.height = WD.WH;
      const g = cnv.getContext("2d"); if(!g) return null;
      for(let y = 0; y < WD.WH; y++){
        const row = WD.ROWS[y]; let x = 0;
        while(x < WD.WW){ const col = MAPCOL[row[x]] || "#4fae4f"; let e = x + 1; while(e < WD.WW && (MAPCOL[row[e]] || "#4fae4f") === col) e++; g.fillStyle = col; g.fillRect(x, y, e - x, 1); x = e; }
      }
      return cnv;
    }catch(err){ return null; }
  }
  function openTownMap(){
    if(!S.keys.map){ say("You don't have a map."); return; }
    if(!mapCanvas) mapCanvas = buildMapCanvas();
    const sc = 3, mw = WD.WW * sc, mh = WD.WH * sc, ox = (W - mw) / 2, oy = 30;
    openMenu({render: () => {
      c.fillStyle = "rgba(8,10,24,.96)"; c.fillRect(0, 0, W, H);
      font(15, 1); c.textAlign = "left"; c.fillStyle = "#c4b5fd"; c.fillText("🗺️ Town Map", 14, 21);
      font(12); c.textAlign = "right"; c.fillStyle = "#94a3b8"; c.fillText("Esc / M / tap to close", W - 14, 21);
      if(mapCanvas){ c.imageSmoothingEnabled = false; c.drawImage(mapCanvas, ox, oy, mw, mh); c.imageSmoothingEnabled = true; }
      else { c.fillStyle = "#1e293b"; c.fillRect(ox, oy, mw, mh); }
      for(const b of WD.BIOMES){
        const rx = ox + b.c * WD.RW * sc, ry = oy + b.r * WD.RH * sc, rw = WD.RW * sc, rh = WD.RH * sc;
        if(!S.visited[b.key]){ c.fillStyle = "rgba(15,18,36,.88)"; c.fillRect(rx, ry, rw, rh); font(30, 1); c.textAlign = "center"; c.fillStyle = "#334155"; c.fillText("?", rx + rw / 2, ry + rh / 2 + 6); font(11, 1); c.fillStyle = "#64748b"; c.fillText("unexplored", rx + rw / 2, ry + rh / 2 + 24); }
        else { font(11, 1); c.textAlign = "left"; c.fillStyle = "rgba(0,0,0,.6)"; c.fillRect(rx + 3, ry + 3, c.measureText(b.name).width + 8, 15); c.fillStyle = "#fff"; c.fillText(b.name, rx + 7, ry + 14); if(b.leader && S.badges[b.key]){ c.fillText("🏅", rx + rw - 18, ry + 14); } }
        c.strokeStyle = "rgba(255,255,255,.18)"; c.lineWidth = 1; c.strokeRect(rx + .5, ry + .5, rw - 1, rh - 1);
      }
      for(const t of WD.towns){
        if(!S.visited[t.region]) continue;
        const tx = ox + t.x * sc, ty = oy + t.y * sc;
        c.fillStyle = "#facc15"; c.fillRect(tx - 4, ty - 4, 8, 8); c.strokeStyle = "#000"; c.strokeRect(tx - 4, ty - 4, 8, 8);
        font(11, 1); c.textAlign = "center"; c.fillStyle = "#000"; c.fillText(t.name, tx + 1, ty - 7); c.fillStyle = "#fff"; c.fillText(t.name, tx, ty - 8);
      }
      const [wx, wy] = area.outdoor ? [pl.x, pl.y] : [area.door[0], area.door[1] + 1];
      if(Math.sin(time * 8) > -.3){ c.fillStyle = "#ef4444"; c.beginPath(); c.arc(ox + wx * sc + 1, oy + wy * sc + 1, 5, 0, 7); c.fill(); c.strokeStyle = "#fff"; c.lineWidth = 2; c.stroke(); }
      const rg = WD.regionOf(wx, wy);
      font(12); c.textAlign = "center"; c.fillStyle = "#e5e7eb";
      c.fillText(`You are in ${area.outdoor ? (rg ? rg.name : "") : area.title}${rg && rg.town ? ` · wild critters Lv ${rg.lv[0]}–${rg.lv[1]}` : ""} · ${Object.keys(S.visited).length}/9 lands explored`, W / 2, H - 8);
    }});
  }
  function toggleBike(){
    if(!S.keys.bike){ say("You don't own a bicycle. Dunehaven's bike shop in the Sunscorch Desert sells them."); return; }
    if(!area.outdoor){ say("No cycling indoors!"); return; }
    S.riding = !S.riding; sound.tone(S.riding ? 1200 : 800, .06, "square", .03, S.riding ? 1600 : 600);
  }

  /* ===== world menus ===== */
  function monRow(m, opts){
    return (x, y, w, h, sel) => {
      drawMon(m.s, x + 26, y + h - 4, .45, false);
      font(14, 1); c.textAlign = "left"; c.fillStyle = m.hp > 0 ? "#fff" : "#9ca3af"; c.fillText(sp(m).n, x + 56, y + 17);
      font(12); c.fillStyle = "#a5b4fc"; c.fillText(`Lv ${m.lv}`, x + 56, y + 33);
      typeTag(sp(m).t, x + 100, y + 22);
      hpBar(x + w - 150, y + 12, 100, 7, m.hp / maxhp(m));
      font(11); c.textAlign = "right"; c.fillStyle = "#e5e7eb"; c.fillText(`${Math.max(0, Math.ceil(m.hp))}/${maxhp(m)}`, x + w - 10, y + 19);
      if(m.status){ c.fillStyle = "#fca5a5"; c.fillText(statusTag(m.status), x + w - 10, y + 35); }
      if(opts && opts.tag){ c.fillStyle = "#facc15"; c.fillText(opts.tag, x + w - 50, y + 35); }
    };
  }
  function summary(m, x, y){
    panel(x, y, 250, 330);
    drawMon(m.s, x + 125, y + 130, 1.1 / Math.max(1, (sp(m).look.size || 1) * .9), false);
    font(17, 1); c.textAlign = "left"; c.fillStyle = "#fff"; c.fillText(`${sp(m).n}  Lv ${m.lv}`, x + 14, y + 26);
    typeTag(sp(m).t, x + 14, y + 140);
    const xpN = m.lv >= LVCAP ? 1 : clamp((m.xp - expFor(m.lv)) / (expFor(m.lv + 1) - expFor(m.lv)), 0, 1);
    font(12); c.fillStyle = "#cbd5e1";
    ["HP", "ATK", "DEF", "SPD"].forEach((l, i) => c.fillText(`${l} ${i ? stat(m, i) : `${Math.ceil(m.hp)}/${maxhp(m)}`}`, x + 14 + (i % 2) * 120, y + 180 + Math.floor(i / 2) * 18));
    c.fillText("XP", x + 14, y + 225); c.fillStyle = "#1f2937"; c.fillRect(x + 40, y + 218, 190, 6); c.fillStyle = "#60a5fa"; c.fillRect(x + 40, y + 218, 190 * xpN, 6);
    m.moves.forEach((mv, i) => { const M = MOVES[mv]; c.fillStyle = TYPES[M.t]; c.fillRect(x + 14, y + 240 + i * 21, 5, 15); font(13); c.fillStyle = "#fff"; c.textAlign = "left"; c.fillText(mv, x + 26, y + 252 + i * 21); c.textAlign = "right"; c.fillStyle = "#94a3b8"; c.fillText(M.p ? `${M.p} pow` : "status", x + 236, y + 252 + i * 21); });
    if(sp(m).ev){ font(11); c.textAlign = "left"; c.fillStyle = "#a78bfa"; c.fillText(`Evolves at Lv ${sp(m).ev[0]}`, x + 130, y + 26 + 18); }
  }
  function openWorldMenu(){
    const items = [
      {label: "Team", fn: () => openTeam()},
      {label: "Bag", fn: () => openBag()},
      {label: "Critter Dex", sub: `${Object.keys(S.caught).length}/${SP.length}`, fn: () => openDex()},
      {label: "Town Map", sub: "M", fn: () => { closeMenu(); openTownMap(); }},
      {label: "Badges", sub: `${badgeCount()}/8`, fn: () => openBadges()}
    ];
    if(S.keys.bike) items.push({label: S.riding ? "Get off bike" : "Ride bike", sub: "B", fn: () => { closeMenu(); toggleBike(); }});
    items.push({label: "Save", fn: () => { persist(); closeMenu(); say("Game saved."); }}, {label: "Close", fn: closeMenu});
    openMenu({title: "Menu", x: W - 210, y: 50, w: 196, items});
  }
  function openBadges(){
    const lands = WD.BIOMES.filter(b => b.leader);
    openMenu({render: () => {
      panel(20, 20, W - 40, H - 40);
      font(17, 1); c.textAlign = "left"; c.fillStyle = "#fff"; c.fillText("🏅 Badge Case", 40, 52);
      font(12); c.fillStyle = "#94a3b8"; c.textAlign = "right"; c.fillText("Esc / tap to close", W - 40, 52);
      lands.forEach((b, i) => {
        const x = 40 + (i % 4) * 142, y = 72 + Math.floor(i / 4) * 128, got = S.badges[b.key], col = TYPES[b.leader.type];
        c.save(); if(got){ c.shadowColor = col; c.shadowBlur = 16; }
        c.fillStyle = got ? col : "#1f2937"; c.beginPath(); for(let a = 0; a < 8; a++){ const r = a % 2 ? 18 : 30, an = a * Math.PI / 4 - Math.PI / 2; const px = x + 60 + Math.cos(an) * r, py = y + 38 + Math.sin(an) * r; a ? c.lineTo(px, py) : c.moveTo(px, py); } c.closePath(); c.fill(); c.restore();
        if(got){ c.fillStyle = "rgba(255,255,255,.5)"; c.beginPath(); c.arc(x + 54, y + 32, 6, 0, 7); c.fill(); }
        font(12, 1); c.textAlign = "center"; c.fillStyle = got ? "#fff" : "#6b7280"; c.fillText(b.leader.badge, x + 60, y + 88);
        font(11); c.fillStyle = got ? "#a5b4fc" : "#4b5563"; c.fillText(`${b.leader.name.replace("Leader ", "")} · ${b.town}`, x + 60, y + 104);
      });
      font(13, 1); c.textAlign = "left"; c.fillStyle = "#e5e7eb";
      c.fillText(`🍃 Ranger leaves: ${rangersBeaten()}/3    ${S.champ ? "👑 Champion of the Warden's Grove" : "👑 Grove champion: not yet"}    ${S.grand ? "🌟 Grand Champion!" : ""}`, 40, H - 70);
      font(12); c.fillStyle = "#94a3b8"; c.fillText(`Steps walked: ${S.steps} · Critters seen ${Object.keys(S.seen).length}, caught ${Object.keys(S.caught).length}${S.keys.bike ? " · 🚲 bicycle owner" : ""}`, 40, H - 46);
    }});
  }
  function openTeam(onPick, title){
    const m = openMenu({title: title || "Team — Enter: make lead", x: 12, y: 50, w: 360, rh: 48, items: [], showSummary: true});
    const build = () => { m.items = S.party.map((mon, i) => ({draw: monRow(mon, {tag: i === 0 ? "LEAD" : ""}), mon, fn: () => {
      if(onPick) return onPick(mon, i);
      if(i > 0){ S.party.splice(i, 1); S.party.unshift(mon); m.cur = 0; build(); sfx.eat(); }
    }})); };
    build(); return m;
  }
  function openBag(){
    const m = openMenu({title: `Bag — 🪙 ${S.coins}`, x: 12, y: 50, w: 330, vis: 8, items: [], desc: true});
    const build = () => {
      m.items = ITEM_ORDER.filter(id => S.items[id] > 0).map(id => ({label: ITEMS[id].n, sub: "×" + S.items[id], id, fn: () => {
        const it = ITEMS[id]; if(it.ball){ say("You can only throw orbs during a wild battle."); return; }
        if(it.calm){ S.items[id]--; S.calm = it.calm; sfx.eat(); build(); if(!m.items.length) closeMenu(); say(`The Calm Bell rings softly. Wild critters will keep away for ${it.calm} steps.`); return; }
        if(it.warp){
          if(!S.respawn || !S.respawn.map){ say("The feather doesn't know where to go."); return; }
          S.items[id]--; menus = []; say("You threw the Warp Feather into the air…", () => { const r = S.respawn; S.riding = false; goTo(r.map, r.x, r.y, 2); }); return;
        }
        openTeam((mon) => { if(useItem(id, mon, msg => say(msg))){ closeMenu(); build(); if(!m.items.length) closeMenu(); } }, `Use ${it.n} on…`);
      }}));
      if(!m.items.length) m.items = [{label: "(empty)", dis: true, fn(){}}];
      m.cur = Math.min(m.cur, m.items.length - 1);
    };
    build();
  }
  function useItem(id, mon, out){
    const it = ITEMS[id], mh = maxhp(mon);
    if(it.revive){ if(mon.hp > 0){ out("It won't have any effect."); return false; } mon.hp = Math.floor(mh / 2); mon.status = null; delete mon.fainted; out(`${sp(mon).n} was revived!`); }
    else if(it.level){
      if(mon.lv >= LVCAP){ out(`${sp(mon).n} is already at the highest level.`); return false; }
      S.items[id]--; sfx.win(); out(`${sp(mon).n} gobbled up the ${it.n}!`);
      say(() => { gainXp(mon, expFor(mon.lv + 1) - mon.xp); }, () => { if(!B && mon.evo) worldEvolve(mon); });
      return true;
    }
    else if(mon.hp <= 0){ out(`${sp(mon).n} has fainted — only a Revive Herb can help.`); return false; }
    else if(it.heal){ if(mon.hp >= mh){ out("It won't have any effect."); return false; } const h = Math.min(it.heal, mh - mon.hp); mon.hp += h; out(`${sp(mon).n} recovered ${Math.ceil(h)} HP.`); }
    else if(it.cure){ if(!mon.status){ out("It won't have any effect."); return false; } mon.status = null; mon.sleep = 0; out(`${sp(mon).n} feels fine again.`); }
    else { out("It won't have any effect."); return false; }
    S.items[id]--; sfx.eat(); return true;
  }
  function worldEvolve(m){
    if(!m.evo || !sp(m).ev) return;
    const from = sp(m).n, frac = m.hp / maxhp(m); m.s = sp(m).ev[1]; m.hp = Math.max(1, Math.round(maxhp(m) * frac)); m.evo = false;
    S.seen[m.s] = 1; S.caught[m.s] = 1; sfx.win(); checkTrophies();
    const lrn = []; for(const [l, mv] of sp(m).lm) if(l <= m.lv && !m.moves.includes(mv) && l > m.lv - 3) lrn.push(...learn(m, mv));
    now(`What? ${from} is evolving!`, `Congratulations! ${from} evolved into ${sp(m).n}!`, ...lrn);
  }
  const SHOP_STOCK = t => ["potion", "superp", "remedy", "revive", "orb", "great", "calm"].concat(t >= 1 ? ["feather"] : [], t >= 4 ? ["hyper", "ultra"] : []).filter(id => ITEMS[id]).sort((a, b) => ITEM_ORDER.indexOf(a) - ITEM_ORDER.indexOf(b));
  function openShop(n){
    openMenu({title: `${n.name} — 🪙 ${S.coins}`, x: 12, y: 50, w: 340, vis: 8, desc: true, items: SHOP_STOCK(n.shop || 0).map(id => ({label: ITEMS[id].n, sub: `🪙${ITEMS[id].price}`, id, fn: () => {
      const it = ITEMS[id];
      if(S.coins < it.price){ sfx.bad(); say("You don't have enough coins."); return; }
      S.coins -= it.price; S.items[id] = (S.items[id] || 0) + 1; sfx.eat();
      top().title = `${n.name} — 🪙 ${S.coins} (you have ${S.items[id]})`;
    }}))});
  }
  function openDex(){
    const seen = Object.keys(S.seen).length, caught = Object.keys(S.caught).length;
    const m = openMenu({title: `Critter Dex — seen ${seen} · caught ${caught} / ${SP.length}`, x: 12, y: 8, w: W - 24, cols: 6, rh: 62, vis: 4, items: SP.map((s, i) => ({dex: i, fn(){}, draw: (x, y, w, h) => {
      const st = S.caught[i] ? 2 : S.seen[i] ? 1 : 0;
      if(st) drawMon(i, x + w / 2, y + h - 16, .42 / Math.max(1, (s.look.size || 1) * .85), false, {sil: st === 1, t: 0});
      else { font(22, 1); c.fillStyle = "#374151"; c.textAlign = "center"; c.fillText("?", x + w / 2, y + 32); }
      font(10, 1); c.textAlign = "center"; c.fillStyle = st ? "#fff" : "#6b7280"; c.fillText(`#${String(i + 1).padStart(3, "0")} ${st ? s.n : "???"}`, x + w / 2, y + h - 3);
      if(st === 2){ c.fillStyle = TYPES[s.t]; c.beginPath(); c.arc(x + 8, y + 8, 4, 0, 7); c.fill(); }
    }}))});
    m.info = () => {
      const i = m.items[m.cur].dex, s = SP[i], st = S.caught[i] ? 2 : S.seen[i] ? 1 : 0, y = 322;
      panel(12, y, W - 24, 86);
      font(15, 1); c.textAlign = "left"; c.fillStyle = "#fff"; c.fillText(`#${String(i + 1).padStart(3, "0")} ${st ? s.n : "???"}`, 28, y + 24);
      if(st) typeTag(s.t, 200, y + 11);
      font(12); c.fillStyle = "#cbd5e1";
      const hab = WD.HABITAT[i], evoFrom = SP.findIndex(o => o.ev && o.ev[1] === i);
      const where = !st ? "Not seen yet." : hab.length ? `Lives in: ${hab.join(", ")}` : evoFrom >= 0 ? `Evolves from ${S.seen[evoFrom] ? SP[evoFrom].n : "???"}.` : s.look.size > 1.5 || SP[i].cr <= .05 ? "A legendary critter. Rarely seen." : "A partner critter from Mossbrook.";
      c.fillText(where.length > 90 ? where.slice(0, 88) + "…" : where, 28, y + 48);
      if(st === 2){ c.fillText(`HP ${s.b[0]} · ATK ${s.b[1]} · DEF ${s.b[2]} · SPD ${s.b[3]}${s.ev ? ` · evolves at Lv ${s.ev[0]} into ${S.seen[s.ev[1]] ? SP[s.ev[1]].n : "???"}` : ""}`, 28, y + 68); }
      else if(st === 1) c.fillText("Catch it to learn more.", 28, y + 68);
    };
  }
  function openStorage(){
    const m = openMenu({title: "Storage — pick a stored critter to add or swap", x: 12, y: 50, w: 360, rh: 48, vis: 6, items: [], showSummary: true});
    const build = () => {
      m.items = S.box.map((mon, bi) => ({draw: monRow(mon), mon, fn: () => {
        if(S.party.length < 6){ S.party.push(S.box.splice(bi, 1)[0]); sfx.eat(); build(); return; }
        openTeam((pm, pi) => { S.party[pi] = mon; S.box[bi] = pm; closeMenu(); sfx.eat(); build(); }, "Swap with which team member?");
      }}));
      m.items.push({label: "Deposit a team member…", fn: () => {
        if(S.party.length <= 1){ say("You need at least one critter with you."); return; }
        openTeam((pm, pi) => { S.box.push(S.party.splice(pi, 1)[0]); closeMenu(); sfx.eat(); build(); }, "Deposit which critter?");
      }});
      m.cur = Math.min(m.cur, m.items.length - 1);
    };
    build();
  }
  function checkTrophies(){
    const n = Object.keys(S.caught).length;
    if(n >= 10) award("critter10");
    if(n >= 50) award("critter50");
    if(badgeCount() >= 8) award("critterBadges");
    if(S.grand) award("critterGrand");
  }

  const fit = s => Math.min(1, 1.3 / (SP[s].look.size || 1));
  function markLegend(){ if(!B.legend) return; S.legends[B.legend] = 1; if(B.legend === "prism") S.legend = true; }
  const BGS = {grass: ["#9be7a5", "#4fae4f"], forest: ["#6fbf73", "#2f6b34"], beach: ["#a5e4ff", "#f1df9f"], cave: ["#d6c3a5", "#8d7558"],
    desert: ["#fde68a", "#e9c46a"], swamp: ["#a3b18a", "#4d5b2c"], volcano: ["#7f1d1d", "#44403c"], snow: ["#e0f2fe", "#f1f5f9"], fae: ["#f5d0fe", "#4fa883"],
    sky: ["#7dd3fc", "#eef2ff"], hall: ["#ddd6fe", "#a78bfa"], legend: ["#1e1b4b", "#7c3aed"]};
  function battleScenery(bg){
    const t = time;
    if(bg === "volcano"){ c.fillStyle = "#292524"; c.beginPath(); c.moveTo(380, 120); c.lineTo(470, 30); c.lineTo(520, 30); c.lineTo(620, 120); c.fill(); c.fillStyle = "#f97316"; c.fillRect(470, 28, 50, 5); for(let i = 0; i < 14; i++){ c.fillStyle = "rgba(251,146,60,.7)"; c.fillRect((i * 97 + t * 15) % W, 300 - (i * 41 + t * 30) % 300, 2, 2); } }
    else if(bg === "snow"){ c.fillStyle = "#fff"; for(let i = 0; i < 40; i++) c.fillRect((i * 83 + t * 12) % W, (i * 37 + t * 30) % 300, 2, 2); }
    else if(bg === "desert"){ c.fillStyle = "#fef3c7"; c.beginPath(); c.arc(560, 60, 30, 0, 7); c.fill(); c.fillStyle = "#d4a24c"; c.beginPath(); c.ellipse(120, 140, 160, 30, 0, Math.PI, 0); c.fill(); }
    else if(bg === "sky" || bg === "legend"){ for(let i = 0; i < 6; i++){ c.fillStyle = bg === "sky" ? "rgba(255,255,255,.8)" : "rgba(250,232,255,.25)"; c.beginPath(); c.arc((i * 140 + t * 10) % (W + 100) - 50, 40 + (i % 3) * 30, 24, 0, 7); c.fill(); } if(bg === "legend") for(let i = 0; i < 30; i++){ c.fillStyle = `rgba(255,255,255,${.4 + Math.sin(t * 2 + i) * .3})`; c.fillRect((i * 131) % W, (i * 59) % 200, 2, 2); } }
    else if(bg === "fae"){ for(let i = 0; i < 20; i++){ c.fillStyle = `rgba(253,224,71,${.4 + Math.sin(t * 3 + i) * .4})`; c.beginPath(); c.arc((i * 113 + Math.sin(t + i) * 20) % W, (i * 47) % 260, 2, 0, 7); c.fill(); } }
    else if(bg === "swamp"){ c.fillStyle = "rgba(255,255,255,.12)"; for(let i = 0; i < 4; i++){ c.beginPath(); c.ellipse((i * 200 + t * 8) % (W + 200) - 100, 200 + i * 20, 150, 18, 0, 0, 7); c.fill(); } }
    else if(bg === "hall"){ c.fillStyle = "rgba(255,255,255,.25)"; for(let i = 0; i < 6; i++) c.fillRect(30 + i * 110, 0, 18, 190); }
  }
  /* ===== battle ===== */
  const stg = s => s >= 0 ? (2 + s) / 2 : 2 / (2 - s);
  function startBattle(o){
    const enemyTeam = o.trainer ? o.trainer.trainer.team.map(([s, lv]) => makeMon(s, lv)) : [o.wild];
    const zone = area.outdoor ? WD.zoneAt(pl.x, pl.y) : null;
    B = {
      trainer: o.trainer, legend: o.legend, team: enemyTeam, ei: 0, pi: S.party.findIndex(m => m.hp > 0),
      bg: o.bg || (area.outdoor ? (zone ? zone.bg : "grass") : "hall"), over: false, runs: 0, shake: null, ballAt: null, hidden: {p: false, e: true}, lunge: null, flash: null, part: new Set(),
      bars(){ return [this.e(), this.p()].some(m => m && Math.abs(m.dhp - m.hp) > .01); },
      e(){ return this.team[this.ei]; }, p(){ return S.party[this.pi]; }
    };
    for(const m of [...enemyTeam, ...S.party]){ m.dhp = m.hp; m.stg = {atk: 0, def: 0, spd: 0}; }
    B.part.add(B.pi);
    S.seen[B.e().s] = 1;
    sfx.boom();
    transition(() => {
      mode = "battle"; menus = [];
      B.hidden.e = false;
      if(o.trainer) say(`${o.trainer.name} wants to battle!`, `${o.trainer.name} sent out ${sp(B.e()).n}!`);
      else say(o.legend ? `The legendary ${sp(B.e()).n} appeared!` : `A wild ${sp(B.e()).n} appeared!`);
      say(`Go, ${sp(B.p()).n}!`);
    }, "#000");
  }
  const nameOf = (m, side) => side === "e" ? (B.trainer ? `Foe ${sp(m).n}` : `Wild ${sp(m).n}`) : sp(m).n;
  const sideOf = m => m === B.p() ? "p" : "e";
  function openBattleMain(){
    openMenu({x: 372, y: 304, w: 260, h: 104, cols: 2, rh: 44, back: false, panel: true, items: [
      {label: "Fight", fn: openMoves},
      {label: "Bag", fn: openBattleBag},
      {label: "Team", fn: () => openBattleTeam(false)},
      {label: "Run", fn: () => { closeMenu(); turn({kind: "run"}); }}
    ]});
  }
  function openMoves(){
    const p = B.p();
    openMenu({x: 8, y: 304, w: W - 16, h: 104, cols: 2, rh: 44, moves: true, items: p.moves.map(mv => ({label: mv, mv, draw: (x, y, w, h, sel) => {
      const M = MOVES[mv]; c.fillStyle = TYPES[M.t]; c.fillRect(x + 4, y + 8, 5, h - 16);
      font(15, sel); c.textAlign = "left"; c.fillStyle = "#fff"; c.fillText(mv, x + 16, y + 18);
      font(11); c.fillStyle = "#cbd5e1"; c.fillText(`${M.t} · ${M.p ? M.p + " pow" : "status"} · ${M.a}%`, x + 16, y + 34);
      const e = M.p ? eff(M.t, sp(B.e()).t) : 1;
      if(e !== 1){ c.textAlign = "right"; c.fillStyle = e > 1 ? "#4ade80" : "#f87171"; c.fillText(e > 1 ? "super!" : "weak", x + w - 8, y + 18); }
    }, fn: () => { menus = []; turn({kind: "move", mv}); }}))});
  }
  function openBattleBag(){
    const items = ITEM_ORDER.filter(id => S.items[id] > 0).map(id => ({label: ITEMS[id].n, sub: "×" + S.items[id], id, fn: () => {
      const it = ITEMS[id];
      if(it.ball){
        if(B.trainer){ say("You can't catch another tamer's critter!"); return; }
        menus = []; turn({kind: "orb", id}); return;
      }
      openTeam((mon) => {
        const msgs = []; if(!useItem(id, mon, t => msgs.push(t))){ say(...msgs); return; }
        menus = []; turn({kind: "item", msgs, mon});
      }, `Use ${it.n} on…`);
    }}));
    if(!items.length){ say("Your bag is empty."); return; }
    openMenu({title: "Bag", x: 372, y: 90, w: 260, items, desc: true});
  }
  function openBattleTeam(forced){
    const m = openTeam((mon, i) => {
      if(mon.hp <= 0){ say(`${sp(mon).n} has no energy left to battle!`); return; }
      if(i === B.pi){ say(`${sp(mon).n} is already battling!`); return; }
      menus = [];
      if(forced){ say(() => switchTo(i)); }
      else turn({kind: "switch", i});
    }, forced ? "Choose your next critter" : "Switch to…");
    if(forced) m.back = false;
  }
  function switchTo(i){
    const old = B.p(), next = S.party[i], out = [() => { old.stg = {atk: 0, def: 0, spd: 0}; }];
    if(old.hp > 0) out.push(`Come back, ${sp(old).n}!`, {anim: {kind: "swapOut", dur: .35}});
    out.push(() => { B.pi = i; B.part.add(i); next.dhp = next.hp; B.hidden.p = false; }, `Go, ${sp(next).n}!`, {anim: {kind: "swapIn", dur: .35}});
    now(...out);
  }
  function aiMove(e, p){
    const opts = e.moves.map(mv => { const M = MOVES[mv]; let sc = M.p ? M.p * eff(M.t, sp(p).t) * (M.t === sp(e).t ? 1.5 : 1) * M.a / 100 : 35; if(M.heal && e.hp > maxhp(e) * .6) sc = 5; return {mv, sc: sc * (0.75 + Math.random() * 0.5)}; });
    if(!B.trainer && Math.random() < .5) return e.moves[rnd(e.moves.length)];
    return opts.sort((a, b) => b.sc - a.sc)[0].mv;
  }
  function turn(act){
    const p = B.p(), e = B.e(), emv = aiMove(e, p);
    const steps = [];
    const enemyAct = () => doMove(e, p, emv);
    if(act.kind === "move"){
      const pp = MOVES[act.mv].pri || 0, ep = MOVES[emv].pri || 0;
      const ps = stat(p, 3) * stg(p.stg.spd), es = stat(e, 3) * stg(e.stg.spd);
      const pFirst = pp !== ep ? pp > ep : ps !== es ? ps > es : Math.random() < .5;
      const playerAct = () => doMove(p, e, act.mv);
      steps.push(pFirst ? playerAct : enemyAct, checkFaint, pFirst ? enemyAct : playerAct, checkFaint);
    } else {
      if(act.kind === "run"){
        if(B.trainer){ say("No running from a tamer battle!"); return; }
        if(B.legend && Math.random() < .5){ /* falls through to enemy move */ steps.push(() => now(`${sp(e).n}'s gaze holds you in place!`)); }
        else {
          B.runs++;
          const ok = stat(p, 3) >= stat(e, 3) || Math.random() < .45 + B.runs * .2;
          if(ok){ say("You got away safely!", () => endBattle("run")); sfx.click(); return; }
          steps.push(() => now("You couldn't get away!"));
        }
      }
      if(act.kind === "switch") steps.push(() => switchTo(act.i));
      if(act.kind === "item") steps.push(() => now(...act.msgs));
      if(act.kind === "orb"){ throwOrb(act.id); return; }
      steps.push(enemyAct, checkFaint);
    }
    steps.push(endOfTurn, checkFaint);
    say(...steps);
  }
  function doMove(u, t, mv){
    if(B.over || u.hp <= 0 || t.hp <= 0 || (u !== B.p() && u !== B.e()) || (t !== B.p() && t !== B.e())) return;
    const M = MOVES[mv], us = sideOf(u), out = [];
    if(u.status === "sleep"){
      if(--u.sleep <= 0){ u.status = null; out.push(`${nameOf(u, us)} woke up!`); }
      else { now(`${nameOf(u, us)} is fast asleep.`); return; }
    }
    out.push(`${nameOf(u, us)} used ${mv}!`);
    if(Math.random() * 100 >= M.a){ out.push("But it missed!"); now(...out); return; }
    if(M.p > 0){
      const A = stat(u, 1) * stg(u.stg.atk) * (u.status === "burn" ? .75 : 1), D = stat(t, 2) * stg(t.stg.def);
      const e = eff(M.t, sp(t).t), crit = Math.random() < (M.crit ? .2 : 1 / 16);
      let dmg = ((2 * u.lv / 5 + 2) * M.p * A / D) / 50 + 2;
      dmg = Math.max(1, Math.floor(dmg * e * (M.t === sp(u).t ? 1.5 : 1) * (crit ? 1.5 : 1) * (.85 + Math.random() * .15)));
      dmg = Math.min(dmg, t.hp);
      out.push({anim: {kind: "lunge", side: us, dur: .3}}, () => { t.hp -= dmg; B.flash = {side: sideOf(t), t: .4}; e > 1 ? sound.tone(180, .2, "square", .06, 90) : sfx.hit(); });
      if(crit) out.push("A critical hit!");
      if(e > 1) out.push("It's super effective!"); else if(e < 1) out.push("It's not very effective…");
      if(M.drain) out.push(() => { const h = Math.min(Math.ceil(dmg / 2), maxhp(u) - u.hp); if(h > 0){ u.hp += h; now(`${nameOf(u, us)} drained some energy.`); } });
      if(M.s && Math.random() < M.c) out.push(() => { if(t.hp > 0 && !t.status) inflict(t, M.s); });
      if(M.st && Math.random() < (M.c || 1)) out.push(() => { if(t.hp > 0) bump(M.self ? u : t, M.st, M.d); });
    } else {
      out.push({anim: {kind: "glow", side: M.self || M.heal ? us : sideOf(t), dur: .4}});
      if(M.heal) out.push(() => { const h = Math.min(Math.floor(maxhp(u) * M.heal), maxhp(u) - u.hp); if(h <= 0) now("But it's already at full health!"); else { u.hp += h; now(`${nameOf(u, us)} restored its health.`); } });
      if(M.s) out.push(() => { if(t.status) now("But it failed!"); else inflict(t, M.s); });
      if(M.st) out.push(() => bump(M.self ? u : t, M.st, M.d));
    }
    now(...out);
  }
  function inflict(t, s){
    t.status = s; if(s === "sleep") t.sleep = 2 + rnd(2);
    now(`${nameOf(t, sideOf(t))} ${s === "burn" ? "was burned!" : s === "poison" ? "was poisoned!" : "fell asleep!"}`);
  }
  function bump(m, st, d){
    const names = {atk: "attack", def: "defense", spd: "speed"}, nv = clamp(m.stg[st] + d, -4, 4);
    if(nv === m.stg[st]){ now(`${nameOf(m, sideOf(m))}'s ${names[st]} won't go any ${d > 0 ? "higher" : "lower"}!`); return; }
    m.stg[st] = nv; sound.tone(d > 0 ? 600 : 300, .15, "triangle", .05, d > 0 ? 900 : 200);
    now(`${nameOf(m, sideOf(m))}'s ${names[st]} ${d > 0 ? "rose" : "fell"}${Math.abs(d) > 1 ? " sharply" : ""}!`);
  }
  function endOfTurn(){
    if(B.over) return;
    const out = [];
    for(const m of [B.p(), B.e()]){
      if(m.hp <= 0 || (m.status !== "burn" && m.status !== "poison")) continue;
      const d = Math.min(m.hp, Math.max(1, Math.floor(maxhp(m) / (m.status === "burn" ? 12 : 10))));
      out.push(() => { m.hp -= d; B.flash = {side: sideOf(m), t: .3}; }, `${nameOf(m, sideOf(m))} is hurt by its ${m.status === "burn" ? "burn" : "poison"}!`);
    }
    now(...out);
  }
  function checkFaint(){
    if(B.over) return;
    const e = B.e(), p = B.p(), out = [];
    if(e.hp <= 0 && !e.fainted){
      e.fainted = true;
      out.push({anim: {kind: "faint", side: "e", dur: .5}}, () => { B.hidden.e = true; }, `${nameOf(e, "e")} fainted!`, () => grantXp(e));
      if(B.trainer && B.ei < B.team.length - 1) out.push(() => { B.ei++; B.e().dhp = B.e().hp; S.seen[B.e().s] = 1; B.part = new Set([B.pi]); B.hidden.e = false; }, () => now(`${B.trainer.name} sent out ${sp(B.e()).n}!`, {anim: {kind: "swapInE", dur: .35}}));
      else out.push(() => winBattle());
    }
    if(p.hp <= 0 && !p.fainted){
      p.fainted = true;
      out.push({anim: {kind: "faint", side: "p", dur: .5}}, () => { B.hidden.p = true; }, `${sp(p).n} fainted!`, () => {
        if(B.over) return;
        if(S.party.some(m => m.hp > 0)){ B.forced = true; }
        else { B.over = true; now("You have no critters left that can battle…", "You hurried back to the healer, dropping some coins on the way.", () => endBattle("lose")); }
      });
    }
    now(...out);
  }
  function grantXp(e){
    const base = SP[e.s].b.reduce((a, b) => a + b, 0) / 4;
    const amt = Math.max(1, Math.floor(base * e.lv / 6 * (B.trainer ? 1.5 : 1)));
    const out = [];
    S.party.forEach((m, i) => {
      if(m.hp <= 0) return;
      const share = B.part.has(i) ? amt : Math.floor(amt * .3);
      if(share <= 0) return;
      out.push(`${sp(m).n} gained ${share} XP!`, () => gainXp(m, share));
    });
    now(...out);
  }
  function gainXp(m, amt){
    m.xp += amt; const out = [];
    while(m.lv < LVCAP && m.xp >= expFor(m.lv + 1)){
      const old = maxhp(m); m.lv++; m.hp += maxhp(m) - old; if(B && m === B.p()) m.dhp = m.hp;
      out.push(() => sound.tone(880, .12, "triangle", .06, 1320), `${sp(m).n} grew to Lv ${m.lv}!`);
      for(const [l, mv] of sp(m).lm) if(l === m.lv) out.push(...learn(m, mv));
      if(sp(m).ev && m.lv >= sp(m).ev[0]) m.evo = true;
    }
    now(...out);
  }
  function learn(m, mv){
    if(m.moves.includes(mv)) return [];
    if(m.moves.length < 4){ m.moves.push(mv); return [`${sp(m).n} learned ${mv}!`]; }
    let wi = 0; m.moves.forEach((x, i) => { if(MOVES[x].p < MOVES[m.moves[wi]].p) wi = i; });
    const old = m.moves[wi];
    if(MOVES[old].p > MOVES[mv].p && MOVES[mv].p > 0) return [];
    m.moves[wi] = mv; return [`${sp(m).n} forgot ${old} and learned ${mv}!`];
  }
  function winBattle(){
    B.over = true;
    const out = [];
    if(B.trainer){
      const n = B.trainer;
      S.beaten[n.id] = 1; S.coins += n.trainer.reward;
      out.push(() => sfx.win(), `You defeated ${n.name}!`, n.trainer.lose, `You received 🪙 ${n.trainer.reward}.`);
      if(n.ranger) out.push(`You earned a Ranger leaf! (${rangersBeaten()}/3)`);
      if(n.boss) out.push(() => { S.champ = true; award("critterChamp"); }, "👑 You are the new Champion of the Warden's Grove!", "Sylva: Eight leaders guard the lands beyond the Vale. Earn their badges, and the Grand Warden will await you at Skyreach Summit.");
      if(n.leader){ const L = BY_KEY[n.leader].leader; out.push(() => { S.badges[n.leader] = 1; sfx.win(); checkTrophies(); }, () => now(`You received the ${L.badge}! (${badgeCount()}/8)`));
        out.push(() => { if(badgeCount() >= 8) now("All eight badges! The Summit Guard in Skyreach Heights will let you pass now."); }); }
      if(n.grand) out.push(() => { S.grand = true; checkTrophies(); }, "🌟 You are the Grand Champion of all the lands!", "Rumor has it a radiant critter now appears near the summit…");
    }
    markLegend();
    out.push(() => evolveAll(), () => endBattle("win"));
    now(...out);
  }
  function evolveAll(){
    const out = [];
    for(const m of S.party) if(m.evo && sp(m).ev){
      const from = sp(m).n, to = SP[sp(m).ev[1]].n;
      out.push(() => { B.evo = {m, t: 0}; B.pi = S.party.indexOf(m); B.hidden.p = false; }, `What? ${from} is evolving!`, {anim: {kind: "evolve", dur: 1.6}}, () => {
        const frac = m.hp / maxhp(m); m.s = sp(m).ev[1]; m.hp = Math.max(1, Math.round(maxhp(m) * frac)); m.evo = false; B.evo = null;
        S.seen[m.s] = 1; S.caught[m.s] = 1; sfx.win();
        const lrn = []; for(const [l, mv] of sp(m).lm) if(l <= m.lv && !m.moves.includes(mv) && l > m.lv - 3) lrn.push(...learn(m, mv));
        now(`Congratulations! ${from} evolved into ${to}!`, ...lrn);
      });
    }
    now(...out);
  }
  function throwOrb(id){
    const e = B.e(), it = ITEMS[id];
    S.items[id]--;
    const frac = e.hp / maxhp(e), chance = clamp(SP[e.s].cr * (1 - frac * 2 / 3) * it.ball * (e.status ? 1.5 : 1) * (e.lv < 10 ? 1.3 : 1), .02, 1);
    const per = Math.pow(chance, 1 / 3); let shakes = 0; while(shakes < 3 && Math.random() < per) shakes++;
    const out = [`You threw a ${it.n}!`, {anim: {kind: "throw", dur: .5}}, () => { B.hidden.e = true; B.ballAt = true; sfx.pop(); }];
    for(let i = 0; i < Math.min(shakes, 3); i++) out.push({anim: {kind: "shake", dur: .55}});
    if(shakes >= 3){
      out.push(() => { B.over = true; sfx.win(); S.seen[e.s] = 1; S.caught[e.s] = 1; delete e.fainted; e.stg = {atk: 0, def: 0, spd: 0}; markLegend(); }, `Gotcha! ${sp(e).n} was caught!`, () => {
        if(S.party.length < 6) S.party.push(e); else { S.box.push(e); now(`Your team is full — ${sp(e).n} was sent to Storage.`); }
        checkTrophies();
      }, () => evolveAll(), () => endBattle("catch"));
    } else {
      out.push(() => { B.ballAt = null; B.hidden.e = false; sfx.bad(); }, ["Oh no! It broke free!", "Argh! Almost had it!", "So close!"][Math.min(shakes, 2)], () => doMove(e, B.p(), aiMove(e, B.p())), checkFaint, endOfTurn, checkFaint);
    }
    say(...out);
  }
  function endBattle(how){
    B.over = true;
    transition(() => {
      Q = []; cur = null;
      for(const m of [...S.party, ...S.box]){ delete m.fainted; delete m.stg; delete m.dhp; if(m.hp <= 0) m.hp = 0; }
      if(how === "lose"){ S.coins = Math.floor(S.coins / 2); healAll(); S.map = S.respawn.map; S.x = S.respawn.x; S.y = S.respawn.y; S.dir = 2; S.riding = false; }
      startWorld(); updateWorld(0); persist();
    }, "#000");
  }
  function drawBattle(dt){
    const [g1, g2] = BGS[B.bg] || BGS.grass, g = c.createLinearGradient(0, 0, 0, 300);
    g.addColorStop(0, g1); g.addColorStop(1, g2); c.fillStyle = g; c.fillRect(0, 0, W, 300);
    battleScenery(B.bg);
    c.fillStyle = "rgba(0,0,0,.12)"; c.beginPath(); c.ellipse(470, 170, 120, 26, 0, 0, 7); c.fill(); c.beginPath(); c.ellipse(170, 288, 140, 30, 0, 0, 7); c.fill();
    const e = B.e(), p = B.p();
    for(const m of [e, p]) if(m){ const d = m.hp - m.dhp; m.dhp += Math.sign(d) * Math.min(Math.abs(d), maxhp(m) * 1.4 * dt + .01); }
    const A = anim, af = A ? A.t / A.dur : 0;
    const off = side => {
      let x = 0, y = 0, a = 1, s = 1;
      if(A && A.kind === "lunge" && A.side === side) x = Math.sin(af * Math.PI) * (side === "p" ? 40 : -40);
      if(A && A.kind === "faint" && A.side === side){ y = af * 60; a = 1 - af; }
      if(A && A.kind === "swapOut" && side === "p"){ s = 1 - af; a = 1 - af; }
      if(A && A.kind === "swapIn" && side === "p"){ s = af; a = af; }
      if(A && A.kind === "swapInE" && side === "e"){ s = af; a = af; }
      if(A && A.kind === "throw" && side === "e"){ s = 1 - af * .8; }
      if(B.flash && B.flash.side === side && Math.floor(B.flash.t * 16) % 2) a *= .25;
      return {x, y, a, s};
    };
    if(B.flash){ B.flash.t -= dt; if(B.flash.t <= 0) B.flash = null; }
    if(e && !B.hidden.e){ const o = off("e"); drawMon(e.s, 470 + o.x, 166 + o.y, 1.5 * o.s * fit(e.s), true, {alpha: o.a}); }
    if(p && !B.hidden.p){
      const o = off("p");
      if(B.evo && B.evo.m === p && A && A.kind === "evolve"){
        const ph = Math.sin(af * af * 40) > 0; c.save(); c.shadowColor = "#fff"; c.shadowBlur = 30;
        drawMon(ph ? sp(p).ev[1] : p.s, 170, 286, 1.8 * fit(ph ? sp(p).ev[1] : p.s), false, {sil: true}); c.restore();
      } else drawMon(p.s, 170 + o.x, 286 + o.y, 1.8 * o.s * fit(p.s), false, {alpha: o.a});
    }
    if(A && A.kind === "glow"){ const x = A.side === "p" ? 170 : 470, y = A.side === "p" ? 230 : 120; c.strokeStyle = `rgba(255,255,255,${1 - af})`; c.lineWidth = 4; c.beginPath(); c.arc(x, y, 20 + af * 60, 0, 7); c.stroke(); }
    const orb = drawOrb;
    if(A && A.kind === "throw"){ orb(170 + (470 - 170) * af, 240 - Math.sin(af * Math.PI) * 160 + (150 - 240) * af, 10); }
    if(B.ballAt){ const sh = A && A.kind === "shake" ? Math.sin(af * Math.PI * 2) * .5 : 0; c.save(); c.translate(470, 156); c.rotate(sh); orb(0, 0, 12); c.restore(); }
    // info boxes
    if(e && !(B.hidden.e && B.over)){
      panel(24, 24, 270, 62);
      font(16, 1); c.textAlign = "left"; c.fillStyle = "#fff"; c.fillText(sp(e).n, 38, 47);
      font(13); c.fillStyle = "#a5b4fc"; c.fillText(`Lv ${e.lv}`, 200, 47); if(S.caught[e.s]){ c.fillText("◓", 250, 47); }
      if(e.status){ c.fillStyle = "#fca5a5"; c.fillText(statusTag(e.status), 240, 72); }
      hpBar(38, 60, 190, 8, e.dhp / maxhp(e));
      if(B.trainer){ for(let i = 0; i < B.team.length; i++){ c.fillStyle = B.team[i].hp > 0 ? "#f8fafc" : "#4b5563"; c.beginPath(); c.arc(40 + i * 14, 98, 5, 0, 7); c.fill(); } }
    }
    if(p){
      panel(350, 196, 270, 92);
      font(16, 1); c.textAlign = "left"; c.fillStyle = "#fff"; c.fillText(sp(p).n, 364, 220);
      font(13); c.fillStyle = "#a5b4fc"; c.fillText(`Lv ${p.lv}`, 540, 220);
      hpBar(364, 232, 230, 8, p.dhp / maxhp(p));
      font(12); c.fillStyle = "#e5e7eb"; c.textAlign = "right"; c.fillText(`${Math.max(0, Math.ceil(p.dhp))} / ${maxhp(p)}`, 594, 258);
      if(p.status){ c.textAlign = "left"; c.fillStyle = "#fca5a5"; c.fillText(statusTag(p.status), 364, 258); }
      const xpN = p.lv >= LVCAP ? 1 : clamp((p.xp - expFor(p.lv)) / (expFor(p.lv + 1) - expFor(p.lv)), 0, 1);
      c.fillStyle = "#1f2937"; c.fillRect(364, 270, 230, 5); c.fillStyle = "#60a5fa"; c.fillRect(364, 270, 230 * xpN, 5);
    }
    // bottom panel
    c.fillStyle = "#0f1224"; c.fillRect(0, 300, W, H - 300);
    if(!cur && idle() && !menus.length && !B.over){
      if(B.forced){ B.forced = false; openBattleTeam(true); }
      else openBattleMain();
    }
    if(!menus.length || !menus.some(m => m.moves) ){
      panel(8, 304, menus.length && top().x > 300 ? 356 : W - 16, 104);
      if(!cur && menus.length && top().x > 300 && p){ font(16); c.fillStyle = "#e5e7eb"; c.textAlign = "left"; c.fillText(`What will ${sp(p).n} do?`, 26, 346); }
    }
  }

  /* ===== title & starter ===== */
  function drawTitle(){
    const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, "#1e3a8a"); g.addColorStop(1, "#4fae4f"); c.fillStyle = g; c.fillRect(0, 0, W, H);
    const legends = ["Glaciaros", "Magmaroth", "Aetherion"].map(n => SP.findIndex(s => s.n === n)).filter(i => i >= 0);
    legends.forEach((s, i) => drawMon(s, 120 + i * 200, 190, .9, i === 2, {sil: true, alpha: .35}));
    for(let i = 0; i < 3; i++) drawMon([0, 2, 4][i], 200 + i * 120, 262 + Math.sin(time * 2 + i) * 6, 1.4, false);
    font(44, 1); c.textAlign = "center"; c.fillStyle = "#fff"; c.fillText("🐾 Critter Quest", W / 2, 92);
    font(15); c.fillStyle = "#dbeafe"; c.fillText(`${SP.length} critters · 9 lands · 8 badges · 1 bicycle`, W / 2, 120);
  }
  function openTitleMenu(){
    const saved = store.get(SAVE_KEY, null);
    const items = [];
    if(saved && saved.party && saved.party.length) items.push({label: "Continue", sub: `${saved.party.length} critters · 🪙${saved.coins}`, fn: () => {
      S = migrate(saved); menus = []; startWorld();
      if(!saved.ver) say("The world has grown! Eight new lands now surround the Verdant Vale.", "Every house, Critter Center and Mart can be entered, and Grandma left you a Town Map (press M).");
    }});
    items.push({label: "New game", fn: () => {
      const go = () => { S = newSave(); menus = []; mode = "starter"; say("Grandma Fern: Oh, you're up! Today's the day you become a critter tamer.", "Grandma Fern: I've raised three young critters. Pick the one that feels right!", openStarter); };
      if(items.length > 1){ openMenu({title: "Erase your saved journey?", x: 210, y: 300, w: 220, items: [{label: "Yes, start over", fn: go}, {label: "No", fn: closeMenu}]}); } else go();
    }});
    openMenu({x: 190, y: 300, w: 260, items, back: false});
  }
  function openStarter(){
    openMenu({title: "Choose your partner", x: 20, y: 268, w: W - 40, cols: 3, rh: 96, back: false, items: [0, 2, 4].map(s => ({fn: () => {
      openMenu({title: `Take ${SP[s].n}?`, x: 220, y: 150, w: 200, items: [{label: "Yes!", fn: () => {
        const m = makeMon(s, 5); S.party = [m]; S.seen[s] = 1; S.caught[s] = 1; menus = [];
        say(`You received ${SP[s].n}!`, "Grandma Fern: Take these 5 Snare Orbs and 3 Potions too. Explore, catch critters, and make me proud!",
          "Grandma Fern: And here's your grandpa's old Town Map. Press M to see where you are. There are nine lands out there!",
          "Grandma Fern: The Critter Center and the Mart are just outside. Walk into any door to go in.", () => { persist(); transition(startWorld); });
        sfx.win();
      }}, {label: "Let me look again", fn: closeMenu}]});
    }, draw: (x, y, w, h, sel) => {
      font(16, 1); c.textAlign = "center"; c.fillStyle = "#fff"; c.fillText(SP[s].n, x + w / 2, y + 22);
      c.fillStyle = TYPES[SP[s].t]; font(13, 1); c.fillText(SP[s].t, x + w / 2, y + 42);
      font(12); c.fillStyle = "#cbd5e1"; c.fillText(["Fiery and loyal", "Calm and sturdy", "Gentle and clever"][s / 2], x + w / 2, y + 62);
    }}))});
  }
  function drawStarter(){
    c.fillStyle = "#f5e6c8"; c.fillRect(0, 0, W, H); c.fillStyle = "#d6c3a0"; for(let y = 0; y < H; y += 32) c.fillRect(0, y, W, 2);
    const m = top(), sel = m && m.title === "Choose your partner" ? m.cur : -1;
    [0, 2, 4].forEach((s, i) => { const x = 140 + i * 180, y = 210; c.fillStyle = "rgba(0,0,0,.08)"; c.beginPath(); c.ellipse(x, y, 70, 18, 0, 0, 7); c.fill(); drawMon(s, x, y - (sel === i ? 10 + Math.abs(Math.sin(time * 6)) * 8 : 0), 1.6, false); });
  }

  /* ===== main loop / render ===== */
  function drawMessage(){
    if(!cur) return;
    const inB = mode === "battle", x = 8, y = inB ? 304 : H - 96, w = inB ? (menus.length ? 356 : W - 16) : W - 16, h = inB ? 104 : 88;
    panel(x, y, w, h);
    typed = Math.min(cur.length, typed + 1.6);
    font(16); c.fillStyle = "#fff"; c.textAlign = "left";
    const words = cur.slice(0, Math.floor(typed)).split(" "); let line = "", ly = y + 30;
    for(const wd of words){ const t = line ? line + " " + wd : wd; if(c.measureText(t).width > w - 40){ c.fillText(line, x + 18, ly); line = wd; ly += 22; } else line = t; }
    c.fillText(line, x + 18, ly);
    if(typed >= cur.length && Math.sin(time * 8) > 0){ c.fillStyle = "#a78bfa"; c.fillText("▼", x + w - 26, y + h - 12); }
  }
  function frame(dt){
    time += dt; hits = [];
    if(anim){ anim.t += dt; if(anim.t >= anim.dur) anim = null; }
    if(fade){ fade.t += dt; if(!fade.done && fade.t >= fade.dur / 2){ fade.done = true; fade.mid && fade.mid(); } if(fade.t >= fade.dur) fade = null; }
    pump();
    if(mode === "title"){ drawTitle(); if(!menus.length) openTitleMenu(); }
    else if(mode === "starter") drawStarter();
    else if(mode === "world"){ updateWorld(dt); drawWorld(); }
    else if(mode === "battle") drawBattle(dt);
    for(const m of menus){
      drawMenu(m);
      if(m.render) continue;
      const it = m.items[m.cur];
      if(m.showSummary && it && it.mon) summary(it.mon, 382, 50);
      if(m.info) m.info();
      if(m.desc && it && it.id){
        const py = m.y + menuRows(m) * (m.rh || 30) + 52;
        panel(m.x, py, m.w, 40); font(13); c.textAlign = "left"; c.fillStyle = "#cbd5e1"; c.fillText(ITEMS[it.id].d, m.x + 14, py + 25);
      }
    }
    drawMessage();
    if(fade){ const a = 1 - Math.abs(fade.t / fade.dur * 2 - 1); c.globalAlpha = clamp(a * 1.2, 0, 1); c.fillStyle = fade.color; c.fillRect(0, 0, W, H); c.globalAlpha = 1; }
  }

  /* ===== input ===== */
  const KEYDIR = {ArrowUp:0, w:0, W:0, ArrowRight:1, d:1, D:1, ArrowDown:2, s:2, S:2, ArrowLeft:3, a:3, A:3};
  function onKey(key){
    if(fade) return;
    if(cur){ if(key === "ok" || key === "back") advance(); return; }
    if(busy() || Q.length) return;
    if(menus.length){ menuKey(key); return; }
    if(mode === "world" && !pl.mv){
      if(key === "ok") interact();
      else if(key === "back" || key === "menu") openWorldMenu();
      else if(key === "map") openTownMap();
      else if(key === "bike") toggleBike();
    }
  }
  k.on(window, "keydown", e => {
    if(e.target && e.target.tagName === "INPUT") return;
    const d = KEYDIR[e.key];
    if(e.key === "Shift") runKey = true;
    if(d != null){
      e.preventDefault();
      if(mode === "world" && !menus.length && !cur){ if(!held.includes(d)) held.push(d); }
      else if(!e.repeat || menus.length) onKey(["up", "right", "down", "left"][d]);
      return;
    }
    if([" ", "Enter", "z", "Z"].includes(e.key)){ e.preventDefault(); if(!e.repeat) onKey("ok"); }
    else if(["Escape", "x", "X", "Backspace"].includes(e.key)){ e.preventDefault(); if(!e.repeat) onKey("back"); }
    else if((e.key === "m" || e.key === "M") && !e.repeat) onKey("map");
    else if((e.key === "b" || e.key === "B") && !e.repeat) onKey("bike");
  });
  k.on(window, "keyup", e => { const d = KEYDIR[e.key]; if(d != null) held = held.filter(x => x !== d); if(e.key === "Shift") runKey = false; });
  k.on(window, "blur", () => { held = []; runKey = false; ptr = null; });
  k.on(cv, "wheel", e => { const m = top(); if(m && !m.render && m.vis){ e.preventDefault(); menuKey(e.deltaY > 0 ? "down" : "up"); } }, {passive: false});
  k.on(cv, "pointerdown", e => {
    e.preventDefault(); const p = cvPos(e);
    if(fade) return;
    if(cur){ advance(); return; }
    const h = hits.slice().reverse().find(r => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h);
    if(h){ h.fn(); return; }
    if(menus.length){ if(top().render) menuKey("back"); else if(top().back !== false) menuKey("back"); return; }
    if(mode === "world" && idle()){
      const sx = pl.x * TS + 16 - cam.x, sy = pl.y * TS + 16 - cam.y;
      if(Math.abs(p.x - sx) < 20 && Math.abs(p.y - sy) < 20){ interact(); return; }
      ptr = p; try{ cv.setPointerCapture(e.pointerId); }catch(err){}
    }
  });
  k.on(cv, "pointermove", e => { if(ptr) ptr = cvPos(e); });
  k.on(cv, "pointerup", () => { ptr = null; });
  k.on(cv, "pointercancel", () => { ptr = null; });
  const worldIdle = () => mode === "world" && idle() && !menus.length && !cur && !Q.length && !(pl && pl.mv);
  const runBtn = root.querySelector("#cqRun"), runSmall = root.querySelector('[data-k="run"]');
  const ACTS = {
    menu(){ if(worldIdle()) openWorldMenu(); },
    map(){ if(worldIdle()) openTownMap(); },
    bike(){ if(worldIdle()) toggleBike(); },
    run(){
      runToggle = !runToggle;
      runBtn.textContent = runToggle ? "🏃 Running (tap to walk)" : "🚶 Walking (Shift runs)"; runBtn.classList.toggle("ghost", !runToggle);
      runSmall.classList.toggle("on", runToggle); sfx.click();
    },
    save(){ if(S && mode === "world"){ persist(); toast("💾 Critter Quest saved", "Your journey is stored in this browser."); } else toast("Can't save right now", "Saving works while exploring the world."); },
    exit(){ exitPlay(); }
  };
  [["#cqMenu", "menu"], ["#cqMap", "map"], ["#cqRun", "run"], ["#cqBike", "bike"], ["#cqSave", "save"]]
    .forEach(([sel, a]) => root.querySelector(sel).onclick = e => { e.currentTarget.blur(); ACTS[a](); });

  /* ----- touch play mode ----- */
  const touchDev = matchMedia("(hover: none) and (pointer: coarse)").matches || (navigator.maxTouchPoints > 0 && matchMedia("(pointer: coarse)").matches);
  let play = false, rot = false, ownFs = false, toastsEl = null;
  // canvas coordinates of a pointer event; with the CSS rotation the canvas's x axis runs down the screen and its y axis to the left
  function cvPos(e){
    if(!rot) return canvasPos(cv, e);
    const r = cv.getBoundingClientRect();
    return {x: (e.clientY - r.top) * W / r.height, y: (r.right - e.clientX) * H / r.width};
  }
  function layoutPlay(){
    if(!play) return;
    const vv = window.visualViewport, vw = Math.round(vv ? vv.width : window.innerWidth), vh = Math.round(vv ? vv.height : window.innerHeight);
    rot = vh > vw * 1.05;               // still portrait: the browser could not lock landscape, so turn the game itself
    const w = rot ? vh : vw, h = rot ? vw : vh;
    cq.classList.toggle("rot", rot);
    cq.style.width = w + "px"; cq.style.height = h + "px"; cq.style.left = rot ? vw + "px" : "0px";
    const side = clamp(Math.round(w * 0.16), 108, 190);
    let cw = w - side * 2 - 8, ch = cw * H / W;
    if(ch > h - 8){ ch = h - 8; cw = ch * W / H; }
    cq.style.setProperty("--cw", Math.floor(cw) + "px"); cq.style.setProperty("--ch", Math.floor(ch) + "px");
    cq.style.setProperty("--side", Math.floor((w - cw - 8) / 2) + "px");
    cq.style.setProperty("--pad", Math.floor(Math.min(side - 10, h * 0.44, 170)) + "px");
  }
  function enterPlay(){
    if(play) return;
    play = true; held = []; ptr = null;
    cq.classList.add("play"); document.documentElement.classList.add("cq-playing");
    toastsEl = document.getElementById("toasts"); if(toastsEl) cq.appendChild(toastsEl);   // so toasts show in fullscreen too
    layoutPlay();
    const req = cq.requestFullscreen || cq.webkitRequestFullscreen;
    if(req && !document.fullscreenElement){
      try{
        const pr = req.call(cq, {navigationUI: "hide"});
        if(pr && pr.then) pr.then(() => {
          ownFs = true;
          try{ const o = screen.orientation; if(o && o.lock) o.lock("landscape").catch(() => {}); }catch(err){}
        }).catch(() => {});
      }catch(err){}
    }
  }
  function exitPlay(){
    if(!play) return;
    play = false; rot = false; held = []; ptr = null; padSet(-1);
    cq.classList.remove("play", "rot"); cq.removeAttribute("style"); document.documentElement.classList.remove("cq-playing");
    if(toastsEl){ document.body.appendChild(toastsEl); toastsEl = null; }
    try{ if(screen.orientation && screen.orientation.unlock) screen.orientation.unlock(); }catch(err){}
    if(ownFs && document.fullscreenElement === cq) document.exitFullscreen().catch(() => {});
    ownFs = false;
    window.dispatchEvent(new Event("resize"));   // let the shell size the canvas again
  }
  k.on(document, "fullscreenchange", () => {
    if(play && ownFs && document.fullscreenElement !== cq){ ownFs = false; exitPlay(); }   // the system back gesture left fullscreen
    else layoutPlay();
  });
  k.on(window, "resize", layoutPlay);
  k.on(window, "orientationchange", () => setTimeout(layoutPlay, 250));
  if(window.visualViewport) k.on(window.visualViewport, "resize", layoutPlay);
  k.on(cq, "touchmove", e => { if(play) e.preventDefault(); }, {passive: false});
  k.on(cq, "contextmenu", e => { if(play) e.preventDefault(); });
  root.querySelector("#cqPlay").onclick = enterPlay;
  if(touchDev) cq.parentNode.classList.add("cq-touch");

  // D-pad: one pointer, slide between directions; it acts like holding an arrow key (with key repeat in menus)
  const pad = root.querySelector("#cqPad"), PAD_KEYS = ["up", "right", "down", "left"];
  let padId = null, padDir = -1, padRep = 0;
  function dirPress(d){
    if(mode === "world" && !menus.length && !cur){ if(!held.includes(d)) held.push(d); }
    else onKey(PAD_KEYS[d]);
  }
  function padSet(d){
    if(d === padDir) return;
    if(padDir >= 0) held = held.filter(x => x !== padDir);
    clearTimeout(padRep); padDir = d; pad.dataset.on = d;
    if(d < 0) return;
    dirPress(d); if(navigator.vibrate) try{ navigator.vibrate(8); }catch(err){}
    const rep = () => { if(padDir !== d) return; dirPress(d); padRep = setTimeout(rep, 110); };
    padRep = setTimeout(rep, 380);
  }
  function padDirOf(e){
    const r = pad.getBoundingClientRect();
    let dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
    if(rot) [dx, dy] = [dy, -dx];
    if(Math.hypot(dx, dy) < r.width * 0.1) return padDir;   // dead zone in the middle keeps the current direction
    return Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : (dy > 0 ? 2 : 0);
  }
  k.on(pad, "pointerdown", e => {
    e.preventDefault(); padId = e.pointerId;
    try{ pad.setPointerCapture(e.pointerId); }catch(err){}
    padSet(padDirOf(e));
  });
  k.on(pad, "pointermove", e => { if(e.pointerId === padId) padSet(padDirOf(e)); });
  const padEnd = e => { if(e.pointerId !== padId) return; padId = null; padSet(-1); };
  k.on(pad, "pointerup", padEnd);
  k.on(pad, "pointercancel", padEnd);
  k.cleanup(() => clearTimeout(padRep));
  // A / B react on touch-down; the small buttons on click
  cq.querySelectorAll(".cq-ab button").forEach(b => {
    k.on(b, "pointerdown", e => {
      e.preventDefault(); b.classList.add("dn");
      if(navigator.vibrate) try{ navigator.vibrate(10); }catch(err){}
      onKey(b.dataset.k);
    });
    const up = () => b.classList.remove("dn");
    k.on(b, "pointerup", up); k.on(b, "pointercancel", up); k.on(b, "pointerleave", up);
  });
  cq.querySelectorAll(".cq-small button").forEach(b => b.onclick = e => { e.preventDefault(); ACTS[b.dataset.k](); });
  k.cleanup(exitPlay);
  if(touchDev) enterPlay();
  k.on(window, "beforeunload", () => { if(mode === "world") persist(); });
  const offSave = () => { if(S && mode === "world") persist(); };
  k.on(document, "visibilitychange", offSave);
  k.cleanup(offSave);
  k.loop(frame);
}});
