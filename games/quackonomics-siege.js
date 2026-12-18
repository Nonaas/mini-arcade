"use strict";
/* Goose Siege: the tower defense half of Quackonomics.
 * The geese got organized. They march down a path towards your pond in endless waves; you build duck towers
 * with bread (🍞, earned by stopping geese) and earn goose eggs (🥚) for every wave you clear.
 * How it ties into the clicker:
 *  - every tower belongs to a building: owning that building unlocks it and makes it stronger,
 *    and the size of the whole empire (ducks per second) strengthens every tower;
 *  - abilities and the bakery cost ducks; tapping a goose squeezes it (damage plus a few ducks);
 *    Quacktastic speeds towers up, Squeeze Storm makes taps brutal, golden geese trigger golden-duck luck;
 *  - eggs buy research, some of it for the clicker (production, squeezes, cheaper buildings, luck), and the best
 *    wave reached on each map adds production forever. Siege progress survives migrating south.
 * quackSiege(api) is called once from Quackonomics' start(); api gives lazy access to its state and helpers
 * (see the api object there). It returns the hooks that file calls (init, mount, frame, ui, act, tip, …).
 * Save: everything lives in S.td of the "quack" save; old saves without it start the siege fresh (norm()).
 * Coordinates: the map is a 20×12 grid in tile units; on narrow screens it is drawn transposed (12 wide, 20 tall). */
function quackSiege(api){
  const {k, fmt, esc, pick, rand} = api;
  const TAU = Math.PI * 2, COLS = 20, ROWS = 12, EMO = "'Segoe UI Emoji','Apple Color Emoji','Noto Color Emoji',sans-serif";
  const hash = n => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
  const UNLOCK_AT = 25000;                 // all-time ducks before the geese organize

  /* ================= data ================= */
  /* towers. b: the building that unlocks (need owned) and strengthens it. kind picks the behaviour in tickTower().
     dmg per hit, rate per second, rng in tiles, ps projectile speed (tiles/s), splash radius, slow fraction for slowT s */
  const TW = [
    {k:"bread", n:"Bread Thrower", i:"🍞", b:0, need:0, cost:50, kind:"shot", dmg:5, rate:1.3, rng:2.6, air:1, ps:9, col:"#d97706",
      f:"An intern with a bag of stale bread and something to prove.", d:"Cheap and reliable. Hits flying geese too.", m:"Baguette Barrage: throws at two geese at once."},
    {k:"bubble", n:"Bubble Duck", i:"🧼", b:1, need:10, cost:85, kind:"shot", dmg:2, rate:1, rng:2.3, air:1, ps:6, splash:.9, slow:.4, slowT:1.6, col:"#7dd3fc",
      f:"Bath foam in the eyes. Geese hate it.", d:"Bubbles slow every goose they splash.", m:"Foam Party: slows by 65% in a much bigger splash."},
    {k:"corn", n:"Corn Mortar", i:"🌽", b:3, need:10, cost:140, kind:"lob", dmg:16, rate:.45, rng:4.2, splash:1.2, boom:1, col:"#facc15",
      f:"Farm-to-goose artillery.", d:"Lobs explosive corn at the ground. Big splash, can't hit flyers.", m:"Popcorn: every shell bursts into four extra blasts."},
    {k:"dyna", n:"Dynamite Duck", i:"🧨", b:4, need:10, cost:170, kind:"mine", dmg:36, rate:.4, rng:2.2, splash:1, boom:1, max:5, col:"#ef4444",
      f:"Mining is mostly about knowing where to put the dynamite.", d:"Buries rubber mines on the path in range. They blow up under walking geese.", m:"Big Bang: mines hit twice as hard and it keeps 10 ready."},
    {k:"factory", n:"Bread Factory", i:"🏭", b:5, need:5, cost:220, kind:"eco", rng:0, col:"#a8a29e",
      f:"Bakes bread. Doesn't fight. Has a very good union.", d:"Bakes bread after every wave you clear. More with higher waves.", m:"Artisan Sourdough: also pays 5% interest on your bread (up to 400) every wave."},
    {k:"bell", n:"Temple Bell", i:"🔔", b:7, need:3, cost:240, kind:"aura", rng:2.2, col:"#fbbf24", det:1,
      f:"The Great Squeaker blesses all towers in earshot.", d:"Towers in range deal +25% damage. Reveals phantom geese.", m:"Grand Carillon: +45% damage and +15% speed for towers in range."},
    {k:"wizard", n:"Wizard Duck", i:"🧙", b:8, need:3, cost:320, kind:"chain", dmg:11, rate:.8, rng:3, air:1, det:1, magic:1, chain:3, col:"#a78bfa",
      f:"Abracaduckra.", d:"Chain lightning jumps between 3 geese. Magic ignores armor, sees phantoms.", m:"Archmage: lightning jumps to 6 geese and slows them."},
    {k:"rocket", n:"Rocket Duck", i:"🚀", b:10, need:1, cost:400, kind:"homing", dmg:30, rate:.55, rng:5.5, air:1, airX:2, ps:7, splash:.8, boom:1, col:"#fb923c",
      f:"Imported from the Moon. Return to sender.", d:"Long-range homing rockets. Double damage to flying geese.", m:"Cluster Rockets: fires three rockets per salvo."},
    {k:"chrono", n:"Chrono Duck", i:"⏳", b:11, need:1, cost:360, kind:"pulse", dmg:4, rate:.25, rng:2.6, air:1, magic:1, slow:.6, slowT:2.2, col:"#38bdf8",
      f:"It is always tomorrow somewhere. Geese prefer yesterday.", d:"Time pulses slow every goose in range by 60%.", m:"Time Stop: each pulse freezes geese solid for a moment."},
    {k:"laser", n:"Quantum Laser", i:"⚛️", b:12, need:1, cost:650, kind:"beam", dmg:14, rng:3.3, air:1, magic:1, ramp:5, col:"#c084fc",
      f:"Both firing and not firing. Mostly firing.", d:"A beam that heats up on one goose, up to ×5 damage.", m:"Overcharge: ramps up to ×10 and pierces a second goose."},
    {k:"ai", n:"Ducklike Sentry", i:"🤖", b:14, need:1, cost:950, kind:"shot", dmg:7, rate:6, rng:3.6, air:1, det:1, ps:16, crit:.1, critX:5, col:"#22d3ee",
      f:"It promised it would only target geese.", d:"Very fast shots, 10% crits for ×5. Sees phantoms.", m:"Singularity: 25% of shots crit for ×8."}
  ];
  const TW_BY = {}; TW.forEach((t, i) => { t.idx = i; TW_BY[t.k] = t; });
  const LV_DMG = [1, 1.6, 2.5, 3.8, 5.8], LV_RATE = [1, 1.07, 1.15, 1.24, 1.35], LV_RNG = [1, 1.05, 1.1, 1.16, 1.24], LV_COST = [1, .7, 1.2, 2, 3.4];
  const TARGETS = ["First", "Last", "Strong", "Close"];

  /* geese. hp is a multiple of the wave's base hp; spd of the base speed; br of the wave's bread per kill;
     lives: how many lives it takes if it reaches the pond */
  const GEESE = {
    goose:   {n:"Goose", hp:1, spd:1, br:1, lives:1, col:"#f1f5f9", sz:1, d:"Your standard bread-motivated goose."},
    gosling: {n:"Gosling", hp:.35, spd:1.55, br:.4, lives:1, col:"#fde68a", sz:.65, d:"Small, fast and in a hurry."},
    canada:  {n:"Canada Goose", hp:.75, spd:1.45, br:1, lives:1, col:"#a16207", neck:"#1c1917", sz:.95, d:"Fast and very polite about stealing your ducks."},
    armor:   {n:"Armored Goose", hp:1.5, spd:.85, br:1.6, lives:1, armor:1, col:"#94a3b8", sz:1.05, d:"Takes 60% less from normal hits. Explosions and magic go right through."},
    swan:    {n:"Swan Knight", hp:3, spd:.75, br:2.2, lives:2, regen:.02, col:"#ffffff", sz:1.2, d:"Tough, heals 2% a second and costs 2 lives."},
    sky:     {n:"Sky Goose", hp:.7, spd:1.25, br:1.2, lives:1, fly:1, col:"#e0f2fe", sz:.9, d:"Flies straight for the pond. Mortars and mines can't reach it."},
    ghost:   {n:"Phantom Goose", hp:.9, spd:1.1, br:1.5, lives:1, ghost:1, col:"#c4b5fd", sz:1, d:"Invisible until a Temple Bell, Wizard, Sentry or any level 4 tower spots it."},
    honker:  {n:"Honker", hp:1.3, spd:.95, br:1.5, lives:1, aura:1, col:"#fca5a5", sz:1.05, d:"Its honking makes nearby geese 30% faster."},
    mother:  {n:"Mother Goose", hp:2.6, spd:.7, br:2.5, lives:2, kids:3, col:"#f5f5f4", sz:1.25, d:"Releases three goslings when stopped."},
    golden:  {n:"Golden Goose", hp:1.2, spd:1.8, br:6, lives:0, gold:1, col:"#facc15", sz:.95, d:"Rare and fast. Stop it for eggs and a golden duck bonus!"},
    lord:    {n:"Honk Lord", hp:28, spd:.5, br:30, lives:10, boss:1, col:"#f8fafc", sz:1.9, d:"Boss. Wears a crown. Honks with authority."},
    khan:    {n:"Gander Khan", hp:40, spd:.5, br:40, lives:12, boss:1, summon:1, col:"#d6d3d1", sz:2, d:"Boss. Keeps calling goslings to its side."},
    mecha:   {n:"Mecha-Goose", hp:55, spd:.45, br:50, lives:15, boss:1, armor:1, col:"#64748b", sz:2, d:"Boss. Armored. Bring explosions."},
    tyrant:  {n:"Sky Tyrant", hp:38, spd:.55, br:45, lives:15, boss:1, fly:1, col:"#bae6fd", sz:2, d:"Boss. Flies over everything."},
    goosening:{n:"The Goosening", hp:90, spd:.4, br:80, lives:25, boss:1, armor:1, regen:.01, summon:1, col:"#a855f7", sz:2.3, d:"Final boss. Armored, heals and summons. Then it comes back stronger."}
  };
  const BOSSES = ["lord", "khan", "mecha", "tyrant", "goosening"];
  const GEESE_ORDER = Object.keys(GEESE);

  /* maps: waypoints in grid cells (off-grid ones are where geese come from or leave to). need: [map index, best wave] */
  const MAPS = [
    {id:"yard", n:"Backyard Pond", i:"🏡", hp:1, eggs:1, f:1, need:null, g:["#5fae4f", "#58a548"], p:"#d9bf8a", pe:"#c4a46e", deco:["🌳", "🌷", "🌻", "🍄", "🌳"],
      paths:[[[-1, 2], [4, 2], [4, 8], [9, 8], [9, 3], [14, 3], [14, 9], [20, 9]]], d:"A quiet garden. The geese are just warming up."},
    {id:"bath", n:"Bathroom Floor", i:"🛁", hp:1.6, eggs:1.5, f:1.5, need:[0, 15], g:["#cbd5e1", "#b9c6d6"], p:"#7dd3fc", pe:"#38bdf8", deco:["🧴", "🧽", "🧻", "🪒", "🧼"],
      paths:[[[-1, 9], [3, 9], [3, 2], [8, 2], [8, 7], [12, 7], [12, 1], [17, 1], [17, 10], [20, 10]]], d:"Slippery tiles and a long, winding route."},
    {id:"mine", n:"Rubber Mines", i:"⛏️", hp:2.4, eggs:2.2, f:2.2, need:[1, 20], g:["#57534e", "#4f4a46"], p:"#a8a29e", pe:"#78716c", deco:["💎", "🕯️", "⛏️", "🔦", "💎"],
      paths:[[[-1, 2], [5, 2], [5, 5], [11, 5], [11, 8], [16, 8], [16, 4], [20, 4]], [[-1, 10], [8, 10], [8, 5], [11, 5], [11, 8], [16, 8], [16, 4], [20, 4]]],
      d:"Two tunnels that meet in the middle."},
    {id:"moon", n:"Moon Base", i:"🌙", hp:3.6, eggs:3, f:3, need:[2, 25], sky:2.5, g:["#334155", "#2e3a4d"], p:"#94a3b8", pe:"#64748b", deco:["🛰️", "🪐", "⭐", "🌑", "⭐"],
      paths:[[[-1, 1], [18, 1], [18, 10], [1, 10], [1, 4], [15, 4], [15, 7], [5, 7]]], d:"A spiral to a pond under a dome. Lots of Sky Geese."},
    {id:"verse", n:"The Duckiverse", i:"🌀", hp:5.5, eggs:4.5, f:4, need:[3, 30], g:["#3b0764", "#330657"], p:"#c084fc", pe:"#9333ea", deco:["✨", "🔮", "🌌", "💫", "✨"],
      paths:[[[-1, 3], [7, 3], [7, 9], [13, 9], [13, 5], [20, 5]], [[10, -1], [10, 1], [17, 1], [17, 5], [20, 5]]], d:"Two portals, one pond, endless geese."}
  ];

  /* egg research: cost c·g^level. cl: helps the clicker side */
  const RES = [
    {id:"dmg", i:"🗡️", n:"Sharper Crusts", d:"Towers deal <b>+10%</b> damage.", max:25, c:3, g:1.32},
    {id:"rate", i:"☕", n:"Caffeinated Ducks", d:"Towers attack <b>+5%</b> faster.", max:10, c:5, g:1.45},
    {id:"rng", i:"🔭", n:"Binoculars", d:"Towers reach <b>+4%</b> further.", max:10, c:5, g:1.45},
    {id:"start", i:"🧺", n:"Bread Basket", d:"<b>+50</b> bread at the start of a battle.", max:10, c:3, g:1.4},
    {id:"lives", i:"🧱", n:"Pond Walls", d:"<b>+3</b> lives per battle.", max:10, c:4, g:1.4},
    {id:"bounty", i:"💰", n:"Goose Bounties", d:"<b>+10%</b> bread from geese.", max:10, c:4, g:1.4},
    {id:"eggs", i:"🪺", n:"Egg Incubator", d:"<b>+10%</b> eggs from waves.", max:10, c:8, g:1.5},
    {id:"tap", i:"👊", n:"Squeeze Strike", d:"Tapping geese deals <b>+50%</b> damage.", max:10, c:4, g:1.4},
    {id:"gold", i:"🌟", n:"Golden Geese", d:"Golden geese show up <b>more often</b>.", max:5, c:10, g:1.6},
    {id:"ff", i:"⏩", n:"Fast Forward", d:"Unlocks <b>×3</b> battle speed.", max:1, c:15, g:1},
    {id:"watch", i:"🌙", n:"Night Watch", d:"Your towers collect <b>eggs while you're away</b> (more per level and with better best waves).", max:5, c:12, g:1.8},
    {id:"prod", i:"🏭", n:"Egg-cellent Economy", d:"<b>+5%</b> duck production.", max:20, c:5, g:1.35, cl:1},
    {id:"click", i:"👆", n:"Drill Sergeant", d:"<b>+10%</b> squeeze value.", max:10, c:5, g:1.4, cl:1},
    {id:"cheap", i:"🏷️", n:"Egg Discount", d:"Buildings <b>2%</b> cheaper.", max:5, c:20, g:1.7, cl:1},
    {id:"luck", i:"🍀", n:"Lucky Eggs", d:"Golden ducks appear <b>5%</b> more often.", max:5, c:15, g:1.6, cl:1}
  ];
  const RES_BY = {}; RES.forEach(r => RES_BY[r.id] = r);
  const resCost = r => Math.ceil(r.c * r.g ** lvl(r.id));

  /* abilities cost ducks: c seconds of production (at least 10·c ducks); the bakery 30 s, 35% more per trade */
  const AB = [
    {id:"storm", i:"🍞", n:"Bread Storm", cd:40, c:20, d:"Rains bread on every goose on the map (bosses take a quarter)."},
    {id:"freeze", i:"🧊", n:"Cold Bath", cd:55, c:12, d:"Freezes every goose for 3 seconds."},
    {id:"magnet", i:"🧲", n:"Bread Magnet", cd:90, c:30, d:"Double bread from geese for 20 seconds."},
    {id:"bakery", i:"🥖", n:"Bakery", cd:0, c:30, d:"Trade ducks for bread. Gets 35% pricier with every trade in a battle."}
  ];

  /* ================= persistent state ================= */
  const T = () => api.S.td;
  const lvl = id => T().res[id] || 0;
  function norm(){
    const S = api.S;
    let d = S.td;
    if(!d || typeof d !== "object" || Array.isArray(d)) d = S.td = {};
    const num = (key, v0) => { if(!(typeof d[key] === "number" && isFinite(d[key]) && d[key] >= 0)) d[key] = v0; };
    ["eggs", "eggsTotal", "kills", "bosses", "golds", "taps", "resBought", "losses", "battles", "map", "flawless", "waves"].forEach(x => num(x, 0));
    num("speed", 1);
    for(const key of ["res", "best", "built", "seen", "tu"]) if(!d[key] || typeof d[key] !== "object" || Array.isArray(d[key])) d[key] = {};
    for(const key of ["auto", "hide", "intro", "on"]) d[key] = !!d[key];
    d.map = Math.floor(d.map); if(d.map >= MAPS.length || !mapOpen(d.map)) d.map = 0;
    if(![1, 2, 3].includes(d.speed) || (d.speed === 3 && !d.res.ff)) d.speed = 1;
    for(const r of RES){ const v = d.res[r.id]; d.res[r.id] = typeof v === "number" && v > 0 ? Math.min(r.max, Math.floor(v)) : 0; }
    if(d.b && typeof d.b !== "object") d.b = null;
  }
  const best = m => T().best[MAPS[m].id] || 0;
  const maxBest = () => Math.max(0, ...MAPS.map((m, i) => best(i)));
  const mapOpen = m => !MAPS[m].need || (T().best[MAPS[MAPS[m].need[0]].id] || 0) >= MAPS[m].need[1];
  const unlocked = () => T().on || api.S.allTime >= UNLOCK_AT;
  function towerOpen(ty){
    if(!ty.need || T().tu[ty.k]) return true;
    if(api.S.owned[ty.b] >= ty.need){ T().tu[ty.k] = 1; return true; }
    return false;
  }
  const siegeBonus = () => MAPS.reduce((a, m, i) => a + best(i) * 0.005 * m.f, 0);

  /* ================= map geometry ================= */
  function line(pts){
    const cum = [0];
    for(let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    return {pts, cum, len: cum[cum.length - 1]};
  }
  function posAt(p, d, seg){
    let s = seg || 0;
    while(s < p.pts.length - 2 && p.cum[s + 1] <= d) s++;
    const a = p.pts[s], b = p.pts[s + 1], l = p.cum[s + 1] - p.cum[s] || 1, q = clamp((d - p.cum[s]) / l, 0, 1);
    return [a[0] + (b[0] - a[0]) * q, a[1] + (b[1] - a[1]) * q, s];
  }
  const inGrid = (x, y) => x >= 0 && y >= 0 && x < COLS && y < ROWS;
  const geoCache = {};
  function geom(m){
    if(geoCache[m]) return geoCache[m];
    const map = MAPS[m], cells = new Set();
    const paths = map.paths.map(wps => {
      for(let i = 1; i < wps.length; i++){
        const [x0, y0] = wps[i - 1], [x1, y1] = wps[i], n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
        for(let s = 0; s <= n; s++){ const x = x0 + Math.sign(x1 - x0) * s, y = y0 + Math.sign(y1 - y0) * s; if(inGrid(x, y)) cells.add(x + "," + y); }
      }
      return line(wps.map(([x, y]) => [x + .5, y + .5]));
    });
    const flyPaths = map.paths.map(wps => line([[wps[0][0] + .5, wps[0][1] + .5], [wps[wps.length - 1][0] + .5, wps[wps.length - 1][1] + .5]]));
    const samples = [];
    paths.forEach(p => { for(let d = 0; d < p.len; d += 0.3){ const [x, y] = posAt(p, d); if(inGrid(x, y)) samples.push([x, y]); } });
    const ends = map.paths.map(w => w[w.length - 1]);
    const goal = [clamp(ends[0][0], 0, COLS - 1), clamp(ends[0][1], 0, ROWS - 1)];
    const starts = map.paths.map(w => { for(const [x, y] of w) if(inGrid(x, y)) return [x, y]; return w[0]; });
    const deco = new Map();
    for(let i = 0, n = 0; i < 500 && n < 11; i++){
      const x = Math.floor(hash(i * 3 + m * 101) * COLS), y = Math.floor(hash(i * 7 + m * 53 + 1) * ROWS), key = x + "," + y;
      if(cells.has(key) || deco.has(key)) continue;
      let near = false; for(const c of cells){ const [cx, cy] = c.split(",").map(Number); if(Math.abs(cx - x) + Math.abs(cy - y) <= 1){ near = true; break; } }
      if(near && hash(i + 9) < 0.7) continue;
      deco.set(key, map.deco[n % map.deco.length]); n++;
    }
    return geoCache[m] = {cells, paths, flyPaths, samples, deco, goal, starts};
  }

  /* ================= battle ================= */
  let B = null;          // the running battle (runtime only; S.td.b keeps a saved copy, see sync())
  let sel = null;        // tower kind being placed
  let selT = null;       // selected built tower
  let hover = null;      // mouse cell for the build preview
  let uid = 1;
  const hpScale = w => 13 * 1.15 ** (w - 1) * (1 + 0.03 * (w - 1)) * MAPS[B.m].hp;
  const killBread = w => 4 + w * 0.5;

  function newBattle(m){
    const S = api.S, d = T();
    B = {m, geo: geom(m), wave: 0, cleared: 0, lives: 0, maxLives: 0, bread: 0, towers: [], en: [], shots: [], fx: [], mines: [], q: [],
      t: 0, next: null, bak: 0, cds: {}, magnet: 0, kills: 0, lostLives: 0, lost: false, paused: false, banner: null, eggs: 0, leakFlash: 0};
    const vet = S.perks && S.perks.veteran;   // Siege Veteran, a feather perk of the clicker
    B.maxLives = B.lives = 20 + 3 * lvl("lives") + Math.min(10, Math.floor(S.owned[2] / 10)) + (vet ? 5 : 0);
    B.bread = 150 + 50 * lvl("start") + Math.min(300, S.owned[6] * 10) + (vet ? 200 : 0);
    d.map = m; d.battles++; sel = null; selT = null;
    return B;
  }
  function sync(){                          // copy the battle into the save (enemies in flight are not kept; the wave restarts)
    const d = T();
    if(!B || B.lost){ d.b = null; return; }
    d.b = {m: B.m, w: B.cleared, lives: B.lives, bread: Math.floor(B.bread), bak: B.bak, kills: B.kills, lost: B.lostLives,
      towers: B.towers.map(t => [t.ty.idx, t.x, t.y, t.lv, t.tg, Math.floor(t.inv), Math.floor(t.dd)])};
  }
  function restore(){
    const s = T().b; T().b = null;
    if(!s || typeof s !== "object") return false;
    const m = Math.floor(+s.m);
    if(!(m >= 0 && m < MAPS.length) || !mapOpen(m)) return false;
    const n = x => Number.isFinite(+x) && +x >= 0 ? +x : 0;
    newBattle(m); T().battles--;
    B.wave = B.cleared = Math.floor(n(s.w)); B.bak = Math.floor(n(s.bak)); B.kills = n(s.kills); B.lostLives = n(s.lost);
    if(n(s.lives) >= 1) B.lives = Math.min(B.maxLives, Math.floor(n(s.lives)));
    B.bread = n(s.bread);
    if(Array.isArray(s.towers)) for(const a of s.towers){
      if(!Array.isArray(a)) continue;
      const ty = TW[Math.floor(n(a[0]))], x = Math.floor(n(a[1])), y = Math.floor(n(a[2]));
      if(!ty || !free(x, y)) continue;
      const t = addTower(ty, x, y);
      t.lv = clamp(Math.floor(n(a[3])) || 1, 1, 5); t.tg = Math.floor(n(a[4])) % 4; t.inv = n(a[5]) || ty.cost; t.dd = n(a[6]);
      spotsFor(t);
    }
    auras();
    return true;
  }
  function free(x, y){
    if(!B || !inGrid(x, y)) return false;
    const key = x + "," + y;
    if(B.geo.cells.has(key) || B.geo.deco.has(key)) return false;
    return !B.towers.some(t => t.x === x && t.y === y);
  }
  function addTower(ty, x, y){
    const t = {id: uid++, ty, x, y, cx: x + .5, cy: y + .5, lv: 1, tg: 0, inv: ty.cost, dd: 0, cd: 0.3, aura: 0, auraR: 0, ramp: 0, tgt: null, spots: [], born: B.t};
    B.towers.push(t); spotsFor(t);
    return t;
  }
  function spotsFor(t){
    if(t.ty.kind !== "mine") return;
    const r = stats(t).rng;
    t.spots = B.geo.samples.filter(([x, y]) => (x - t.cx) ** 2 + (y - t.cy) ** 2 <= r * r);
  }
  /* bells buff the towers around them */
  function auras(){
    for(const t of B.towers){ t.aura = 0; t.auraR = 0; }
    for(const b of B.towers){
      if(b.ty.kind !== "aura") continue;
      const r = stats(b).rng, m = b.lv >= 5, a = m ? .45 : .25 + .03 * (b.lv - 1);
      for(const t of B.towers){
        if(t === b || t.ty.kind === "aura" || t.ty.kind === "eco") continue;
        if((t.cx - b.cx) ** 2 + (t.cy - b.cy) ** 2 > r * r) continue;
        t.aura = Math.max(t.aura, a); if(m) t.auraR = .15;
      }
    }
  }
  function stats(t){
    const ty = t.ty, lv = t.lv - 1, S = api.S;
    const syn = 1 + 0.12 * Math.log2(1 + S.owned[ty.b]);
    const emp = 1 + 0.1 * Math.log10(1 + api.C.base);
    return {
      dmg: (ty.dmg || 0) * LV_DMG[lv] * (1 + .1 * lvl("dmg")) * syn * emp * (1 + t.aura) * (1 + .05 * ((S.plum && S.plum.towers) || 0)),
      rate: (ty.rate || 0) * LV_RATE[lv] * (1 + .05 * lvl("rate")) * (api.buffOn("frenzy") ? 1.5 : 1) * (1 + t.auraR),
      rng: ty.rng * LV_RNG[lv] * (1 + .04 * lvl("rng")),
      m: t.lv >= 5, syn, emp
    };
  }
  const factoryIncome = (t, w) => Math.round((15 + 2 * w) * LV_DMG[t.lv - 1]);
  const upCost = t => t.lv >= 5 ? Infinity : Math.ceil(t.ty.cost * LV_COST[t.lv]);
  const sellValue = t => Math.floor(t.inv * (B.t - t.born < 4 && B.wave === B.cleared ? 1 : 0.7));
  const detects = t => t.ty.det || t.lv >= 4;

  /* ----- waves ----- */
  function wpick(pool){
    let s = 0; for(const [, w] of pool) s += w;
    let r = Math.random() * s;
    for(const [k2, w] of pool){ r -= w; if(r <= 0) return k2; }
    return pool[0][0];
  }
  function waveInfo(w){
    const map = MAPS[B.m], pool = [["goose", 10]];
    if(w >= 3) pool.push(["gosling", 6]);
    if(w >= 5) pool.push(["canada", 5]);
    if(w >= 8) pool.push(["armor", 4]);
    if(w >= 11 || (map.sky && w >= 6)) pool.push(["sky", 4 * (map.sky || 1)]);
    if(w >= 14) pool.push(["swan", 3]);
    if(w >= 17) pool.push(["ghost", 3]);
    if(w >= 20) pool.push(["honker", 2]);
    if(w >= 24) pool.push(["mother", 2]);
    const boss = w % 10 === 0 ? BOSSES[(w / 10 - 1) % BOSSES.length] : null;
    const theme = !boss && w % 7 === 0 && pool.length > 2 ? pick(pool.slice(1))[0] : null;
    return {pool, boss, theme, n: Math.min(70, 6 + Math.floor(w * 1.1))};
  }
  function startWave(){
    if(!B || B.lost || B.q.length) return;
    const early = B.en.length > 0, w = ++B.wave, info = waveInfo(w);
    const cnt = info.boss ? Math.ceil(info.n * .5) : info.n, list = [];
    for(let i = 0; i < cnt; i++) list.push(info.theme && i % 3 ? info.theme : wpick(info.pool));
    if(info.boss) list.splice(Math.floor(cnt / 2), 0, info.boss);
    if(Math.random() < 0.04 + 0.025 * lvl("gold")) list.splice(Math.floor(Math.random() * list.length), 0, "golden");
    const gap = Math.max(.3, .95 - w * .012);
    let at = B.t + .4;
    list.forEach((type, i) => { B.q.push({at, type, w, pi: i % MAPS[B.m].paths.length}); at += type === "gosling" ? gap * .5 : GEESE[type].boss ? gap * 3 : gap; });
    B.q.sort((a, b) => a.at - b.at);
    B.next = null;
    if(early){ const bonus = Math.round(10 + w * 3); B.bread += bonus; text(COLS / 2, 1.2, `+${bonus} 🍞 early call`, "#fde68a"); }
    banner(`Wave ${w}`, info.boss ? `👑 BOSS: ${GEESE[info.boss].n}!` : info.theme ? `A flock of ${GEESE[info.theme].n}s!` : `${cnt} geese incoming`);
    api.honk();
  }
  function reward(w){
    const d = T(), map = MAPS[B.m];
    let bread = 15 + 4 * w;
    for(const t of B.towers) if(t.ty.kind === "eco"){
      let inc = factoryIncome(t, w);   // see factoryIncome()
      if(t.lv >= 5) inc += Math.min(400, Math.floor(B.bread * .05));
      bread += inc; t.dd += inc;
      text(t.cx, t.cy - .5, `+${inc} 🍞`, "#fde68a");
    }
    B.bread += bread;
    const eggs = Math.max(1, Math.floor((1 + w / 4) * map.eggs * (1 + .1 * lvl("eggs")))) * (w % 10 === 0 ? 3 : 1);
    d.eggs += eggs; d.eggsTotal += eggs; B.eggs += eggs; d.waves++;
    if(w > best(B.m)){
      d.best[map.id] = w;
      if(w % 5 === 0) api.toast(`🏰 New best on ${map.n}: wave ${w}`, `Siege bonus now +${Math.round(siegeBonus() * 1000) / 10}% production`);
      api.recalc();
    }
    if(w >= 20 && !B.lostLives) d.flawless = Math.max(d.flawless, w);
    text(COLS / 2, ROWS / 2, `Wave ${w} cleared! +${bread} 🍞 +${eggs} 🥚`, "#86efac", 1.4);
  }
  function lose(){
    B.lost = true; B.q = []; T().losses++; sel = null; selT = null;
    api.unlockAch("tdlost"); api.sfx.bad();
    T().b = null; api.save(); renderOver(true);
  }

  /* ----- enemies ----- */
  function spawn(type, w, pi, d0, from){
    const g = GEESE[type], geo = B.geo, scale = hpScale(w);
    const hp = g.hp * scale * (g.boss ? 1 + Math.floor(w / 50) : 1);
    const path = g.fly ? geo.flyPaths[pi] : geo.paths[pi];
    const e = {id: uid++, type, g, w, hp, max: hp, spd: 1.1 * g.spd * (1 + Math.min(.5, w * .004)), fly: !!g.fly, ghost: !!g.ghost, armor: !!g.armor,
      path, d: d0 || 0, seg: 0, x: 0, y: 0, slowUntil: 0, slowF: 0, face: 1, ph: rand(0, 6), rev: 0, seen: !g.ghost, haste: false, nextSummon: B.t + 5, hit: 0};
    if(from){ e.path = from.path; e.seg = 0; e.d = Math.max(0, d0); }
    const [x, y, s] = posAt(e.path, e.d, 0); e.x = x; e.y = y; e.seg = s;
    B.en.push(e);
    if(!T().seen[type]){
      T().seen[type] = 1;
      if(type !== "goose") B.tip = {text: `New: ${g.n}`, sub: g.d, until: B.t + 6};
    }
    return e;
  }
  function slow(e, f, dur){
    if(e.g.boss){ f *= f >= 1 ? 1 : .5; dur *= .5; }
    if(B.t >= e.slowUntil || f >= e.slowF){ e.slowF = f; e.slowUntil = Math.max(e.slowUntil, B.t + dur); }
  }
  function hurt(e, dmg, f, src){
    if(e.dead || !(dmg > 0)) return;
    if(e.armor && !(f && (f.boom || f.magic))) dmg *= .4;
    e.hp -= dmg; e.hit = B.t;
    if(src) src.dd += Math.min(dmg, e.hp + dmg);
    if(e.ghost) e.rev = B.t + 1.2;
    if(e.hp <= 0) kill(e);
  }
  function kill(e){
    e.dead = true;
    const d = T(), g = e.g;
    const br = Math.max(1, Math.round(g.br * killBread(e.w) * (1 + .1 * lvl("bounty")) * (B.t < B.magnet ? 2 : 1)));
    B.bread += br; B.kills++; d.kills++;
    text(e.x, e.y - .3, "+" + br, "#fde68a", .8);
    ring(e.x, e.y, .1, .6, "255,255,255", .35);
    if(g.kids) for(let i = 0; i < g.kids; i++) spawn("gosling", e.w, 0, e.d - i * .35, e);
    if(g.boss){ d.bosses++; api.sfx.win(); banner(`${g.n} defeated!`, "The flock wavers…"); }
    if(g.gold){
      d.golds++; const eggs = 3 + Math.floor(e.w / 5); d.eggs += eggs; d.eggsTotal += eggs; B.eggs += eggs;
      text(e.x, e.y - .8, `✨ +${eggs} 🥚 Golden goose!`, "#facc15", 1.5);
      api.goldenHit();
    } else if(Math.random() < .25) api.honkSoft();
  }
  function leak(e){
    e.dead = true;
    const n = e.g.lives;
    if(!n) return;
    B.lives -= n; B.lostLives += n; B.leakFlash = B.t;
    api.sfx.bad();
    if(B.lives <= 0){ B.lives = 0; lose(); }
  }

  /* ----- towers ----- */
  function canHit(t, e){ return !e.dead && (!e.fly || t.ty.air) && e.seen; }
  function findTarget(t, r, skip){
    let best0 = null, bv = 0; const r2 = r * r;
    for(const e of B.en){
      if(!canHit(t, e) || e === skip) continue;
      const d2 = (e.x - t.cx) ** 2 + (e.y - t.cy) ** 2; if(d2 > r2) continue;
      const v = t.tg === 0 ? e.d / e.path.len : t.tg === 1 ? -e.d / e.path.len : t.tg === 2 ? e.hp : -d2;
      if(!best0 || v > bv){ best0 = e; bv = v; }
    }
    return best0;
  }
  function tickTower(t, dt){
    const ty = t.ty, kind = ty.kind;
    if(kind === "eco" || kind === "aura") return;
    const st = stats(t);
    t.cd -= dt;
    if(kind === "beam"){
      const e = t.tgt;
      if(!e || e.dead || !canHit(t, e) || (e.x - t.cx) ** 2 + (e.y - t.cy) ** 2 > st.rng * st.rng){ t.tgt = findTarget(t, st.rng); t.ramp = 0; return; }
      t.ramp = Math.min((st.m ? 10 : ty.ramp) - 1, t.ramp + dt * (st.m ? 1.6 : 1));
      hurt(e, st.dmg * (1 + t.ramp) * dt, ty, t);
      if(st.m){
        let e2 = null, bd = 2.25;
        for(const o of B.en){ if(o === e || !canHit(t, o)) continue; const d2 = (o.x - e.x) ** 2 + (o.y - e.y) ** 2; if(d2 < bd){ bd = d2; e2 = o; } }
        t.tgt2 = e2; if(e2) hurt(e2, st.dmg * (1 + t.ramp) * dt * .5, ty, t);
      } else t.tgt2 = null;
      return;
    }
    if(kind === "mine"){
      if(t.cd > 0) return;
      const max = st.m ? 10 : ty.max, mine = B.mines.filter(m => m.t === t).length;
      if(mine >= max || !t.spots.length){ t.cd = .5; return; }
      const [x, y] = t.spots[Math.floor(Math.random() * t.spots.length)];
      B.mines.push({t, x: x + rand(-.15, .15), y: y + rand(-.15, .15), sx: t.cx, sy: t.cy, born: B.t});
      t.cd = 1 / st.rate; return;
    }
    if(t.cd > 0) return;
    if(kind === "pulse"){
      const r2 = st.rng * st.rng, hit = B.en.filter(e => canHit(t, e) && (e.x - t.cx) ** 2 + (e.y - t.cy) ** 2 <= r2);
      if(!hit.length){ t.cd = .2; return; }
      for(const e of hit){ hurt(e, st.dmg, ty, t); if(st.m) slow(e, 1, .9); else slow(e, ty.slow, ty.slowT); }
      ring(t.cx, t.cy, .3, st.rng, "56,189,248", .5);
      t.cd = 1 / st.rate; return;
    }
    const e = findTarget(t, st.rng);
    if(!e){ t.cd = .1; return; }
    t.cd = 1 / st.rate; t.aim = Math.atan2(e.y - t.cy, e.x - t.cx);
    if(kind === "shot"){
      let dmg = st.dmg, crit = false;
      if(ty.crit && Math.random() < (st.m ? .25 : ty.crit)){ dmg *= st.m ? 8 : ty.critX; crit = true; }
      B.shots.push({k: "shot", t, x: t.cx, y: t.cy, e, ex: e.x, ey: e.y, spd: ty.ps, dmg, crit,
        splash: ty.splash ? ty.splash * (st.m && ty.k === "bubble" ? 1.6 : 1) : 0, slow: ty.slow ? (st.m && ty.k === "bubble" ? .65 : ty.slow) : 0});
      if(ty.k === "bread" && st.m){
        const e2 = findTarget(t, st.rng, e);
        if(e2) B.shots.push({k: "shot", t, x: t.cx, y: t.cy, e: e2, ex: e2.x, ey: e2.y, spd: ty.ps, dmg, splash: 0, slow: 0});
      }
    } else if(kind === "lob"){
      B.shots.push({k: "lob", t, x0: t.cx, y0: t.cy, x1: e.x, y1: e.y, life: 0, T: .9, dmg: st.dmg, splash: ty.splash, pop: st.m});
    } else if(kind === "homing"){
      const n = st.m ? 3 : 1;
      for(let i = 0; i < n; i++){
        const a = t.aim + (i - (n - 1) / 2) * .9 + rand(-.3, .3);
        B.shots.push({k: "rocket", t, x: t.cx, y: t.cy, vx: Math.cos(a) * 2, vy: Math.sin(a) * 2, e, ex: e.x, ey: e.y, dmg: st.dmg, splash: ty.splash, life: 0});
      }
    } else if(kind === "chain"){
      const hit = [e], n = st.m ? 6 : ty.chain;
      let cur = e;
      while(hit.length < n){
        let nx = null, bd = 3.3;
        for(const o of B.en){ if(hit.includes(o) || !canHit(t, o)) continue; const d2 = (o.x - cur.x) ** 2 + (o.y - cur.y) ** 2; if(d2 < bd){ bd = d2; nx = o; } }
        if(!nx) break; hit.push(nx); cur = nx;
      }
      const pts = [[t.cx, t.cy - .2]];
      hit.forEach((o, i) => { pts.push([o.x, o.y]); hurt(o, st.dmg * .85 ** i, ty, t); if(st.m) slow(o, .3, 1); });
      B.fx.push({k: "bolt", pts, life: 0, T: .18});
    }
  }
  function explode(x, y, r, dmg, f, src, air){
    for(const e of B.en){
      if(e.dead || (e.fly && !air) || (!e.seen && !f.boom)) continue;
      if((e.x - x) ** 2 + (e.y - y) ** 2 <= r * r) hurt(e, dmg, f, src);
    }
    B.fx.push({k: "boom", x, y, r, life: 0, T: .35});
  }
  function tickShots(dt){
    for(const p of B.shots){
      if(p.k === "lob"){
        p.life += dt;
        if(p.life >= p.T){
          p.done = true;
          explode(p.x1, p.y1, p.splash, p.dmg, {boom: 1}, p.t, false);
          if(p.pop) for(let i = 0; i < 4; i++){ const a = i * TAU / 4 + rand(0, 1); explode(p.x1 + Math.cos(a) * .8, p.y1 + Math.sin(a) * .8, .6, p.dmg * .4, {boom: 1}, p.t, false); }
        }
        continue;
      }
      if(p.e && !p.e.dead){ p.ex = p.e.x; p.ey = p.e.y; }
      const dx = p.ex - p.x, dy = p.ey - p.y, dist = Math.hypot(dx, dy) || 1e-6;
      if(p.k === "rocket"){
        p.life += dt;
        const sp = Math.min(9, 3 + p.life * 10), turn = Math.min(1, dt * 7);
        p.vx += (dx / dist * sp - p.vx) * turn; p.vy += (dy / dist * sp - p.vy) * turn;
        p.x += p.vx * dt; p.y += p.vy * dt;
        if(Math.random() < .5) B.fx.push({k: "smoke", x: p.x, y: p.y, life: 0, T: .4});
        if(dist < .25 || p.life > 4){
          p.done = true;
          const air = p.e && p.e.fly;
          explode(p.x, p.y, p.splash, p.dmg * (air ? 2 : 1), {boom: 1}, p.t, true);
        }
        continue;
      }
      const step = p.spd * dt;
      if(dist <= step + .05){
        p.done = true;
        if(p.splash){
          for(const e of B.en){
            if(e.dead || !e.seen || (e.x - p.ex) ** 2 + (e.y - p.ey) ** 2 > p.splash * p.splash) continue;
            hurt(e, p.dmg, p.t.ty, p.t); if(p.slow) slow(e, p.slow, p.t.ty.slowT);
          }
          B.fx.push({k: "pop", x: p.ex, y: p.ey, r: p.splash, life: 0, T: .3});
        } else if(p.e && !p.e.dead){
          hurt(p.e, p.dmg, p.t.ty, p.t);
          if(p.crit) text(p.ex, p.ey - .4, "CRIT!", "#22d3ee", .6);
        }
      } else { p.x += dx / dist * step; p.y += dy / dist * step; }
    }
    B.shots = B.shots.filter(p => !p.done);
    for(const m of B.mines){
      if(B.t - m.born < .5) continue;
      for(const e of B.en){
        if(e.dead || e.fly) continue;
        if((e.x - m.x) ** 2 + (e.y - m.y) ** 2 < .2){
          const st = stats(m.t);
          m.done = true; explode(m.x, m.y, m.t.ty.splash, st.dmg * (st.m ? 2 : 1), {boom: 1}, m.t, false); break;
        }
      }
    }
    B.mines = B.mines.filter(m => !m.done && B.towers.includes(m.t));
  }

  /* ----- one simulation step ----- */
  function step(dt){
    B.t += dt;
    while(B.q.length && B.q[0].at <= B.t){ const s = B.q.shift(); spawn(s.type, s.w, s.pi); }
    // honkers hurry their neighbours; detectors reveal phantoms
    const honkers = B.en.filter(e => e.g.aura && !e.dead), dets = B.towers.filter(detects);
    for(const e of B.en){
      e.haste = honkers.some(h => h !== e && (h.x - e.x) ** 2 + (h.y - e.y) ** 2 < 2.25);
      if(e.ghost) e.seen = B.t < e.rev || dets.some(t => { const r = stats(t).rng; return (t.cx - e.x) ** 2 + (t.cy - e.y) ** 2 <= r * r; });
    }
    for(const e of B.en){
      if(e.dead) continue;
      if(e.g.regen) e.hp = Math.min(e.max, e.hp + e.max * e.g.regen * dt);
      if(e.g.summon && B.t >= e.nextSummon){ e.nextSummon = B.t + 6; for(let i = 0; i < 2; i++) spawn("gosling", e.w, 0, e.d - .3 - i * .4, e); }
      const sp = e.spd * (B.t < e.slowUntil ? 1 - e.slowF : 1) * (e.haste ? 1.3 : 1);
      e.d += sp * dt; e.ph += dt * (4 + sp * 6);
      if(e.d >= e.path.len){ leak(e); continue; }
      const ox = e.x, oy = e.y, [x, y, s] = posAt(e.path, e.d, e.seg);
      e.x = x; e.y = y; e.seg = s;
      const sdx = vert ? y - oy : x - ox;
      if(Math.abs(sdx) > 1e-4) e.face = sdx > 0 ? 1 : -1;
    }
    if(B.lost) return;
    for(const t of B.towers) tickTower(t, dt);
    tickShots(dt);
    B.en = B.en.filter(e => !e.dead);
    for(const f of B.fx) f.life += dt;
    B.fx = B.fx.filter(f => f.life < f.T);
    // wave cleared?
    if(B.wave > B.cleared && !B.q.length && !B.en.length){
      for(let w = B.cleared + 1; w <= B.wave; w++) reward(w);
      B.cleared = B.wave;
      if(T().auto) B.next = B.t + 4;
      api.chime(); api.checkAch(); sync();
    }
    if(B.next != null && B.t >= B.next) startWave();
  }

  /* ----- abilities ----- */
  const abCost = a => a.id === "bakery" ? Math.ceil(Math.max(300, api.C.base * a.c) * 1.35 ** B.bak) : Math.ceil(Math.max(a.c * 10, api.C.base * a.c));
  const bakeAmount = () => 100 + 25 * Math.max(1, B.wave);
  function ability(id){
    const a = AB.find(x => x.id === id); if(!a || !B || B.lost) return;
    const cost = abCost(a);
    if((B.cds[id] || 0) > B.t){ api.nope(); return; }
    if(id !== "bakery" && id !== "magnet" && !B.en.length){ api.nope(); text(COLS / 2, 1, "No geese to hit!", "#fca5a5"); return; }
    if(api.S.ducks < cost){ api.nope(); text(COLS / 2, 1, `Needs ${fmt(cost)} ducks`, "#fca5a5"); return; }
    api.S.ducks -= cost;
    if(id === "storm"){
      const dmg = hpScale(Math.max(1, B.wave)) * .7;
      for(const e of B.en.slice()) hurt(e, dmg * (e.g.boss ? .25 : 1), {magic: 1});
      for(let i = 0; i < 40; i++) B.fx.push({k: "fall", x: rand(0, COLS), y: rand(-2, ROWS), life: -rand(0, .5), T: .9});
      api.upgSnd();
    } else if(id === "freeze"){
      for(const e of B.en) slow(e, 1, 3);
      B.fx.push({k: "flash", col: "125,211,252", life: 0, T: .6}); api.sfx.click();
    } else if(id === "magnet"){
      B.magnet = B.t + 20; api.upgSnd();
    } else {
      const n = bakeAmount(); B.bread += n; B.bak++;
      text(COLS / 2, ROWS / 2, `+${n} 🍞 fresh from the bakery`, "#fde68a"); api.upgSnd();
    }
    if(a.cd) B.cds[id] = B.t + a.cd;
    uiNow();
  }

  /* ----- player actions on the map ----- */
  function place(x, y){
    const ty = sel; if(!ty || !B || B.lost) return;
    if(!free(x, y)){ api.nope(); return; }
    if(B.bread < ty.cost){ api.nope(); text(x + .5, y, "Not enough bread", "#fca5a5", .9); return; }
    B.bread -= ty.cost;
    const t = addTower(ty, x, y);
    T().built[ty.k] = 1; auras();
    if(ty.kind === "mine" && !t.spots.length) text(t.cx, t.cy - .6, "No path in reach!", "#fca5a5", 1.2);
    ring(t.cx, t.cy, .2, .9, "253,224,71", .4); api.buySnd();
    if(B.bread < ty.cost) sel = null;
    api.checkAch(); uiNow();
  }
  function upgrade(t){
    const c = upCost(t);
    if(t.lv >= 5 || B.bread < c){ api.nope(); return; }
    B.bread -= c; t.inv += c; t.lv++; spotsFor(t); auras();
    ring(t.cx, t.cy, .2, 1, "167,139,250", .5); api.upgSnd();
    if(t.lv === 5){ text(t.cx, t.cy - .7, "⭐ Mastery!", "#facc15", 1.2); api.unlockAch("tdmast"); }
    uiNow();
  }
  function sell(t){
    B.bread += sellValue(t);
    B.towers = B.towers.filter(o => o !== t); B.mines = B.mines.filter(m => m.t !== t);
    selT = null; auras(); api.sfx.click(); uiNow();
  }
  function tapGoose(e){
    const dmg = hpScale(Math.max(1, e.w)) * .07 * (1 + .5 * lvl("tap")) * (api.buffOn("storm") ? 8 : 1);
    e.rev = B.t + 1.2; e.seen = true;
    hurt(e, dmg, {magic: 1});
    const v = api.clickValue() * .5; api.earn(v);
    T().taps++;
    text(e.x, e.y - .5, "+" + fmt(v, true) + " 🦆", "#fff", .7);
    api.squeak();
  }

  /* ================= drawing ================= */
  let cv, c, wrap, vert = false, ts = 30, dpr = 1, cW = 0, cH = 0, bg = null, bgKey = "";
  const P = (x, y) => vert ? [y * ts, x * ts] : [x * ts, y * ts];
  function layout(){
    const w = wrap.clientWidth; if(!w) return false;
    // landscape map unless the space is narrow and tall (phones): then it is drawn transposed, 12 wide and 20 tall
    const th = Math.min(w / COLS, Math.max(28, (window.innerHeight - 150) / ROWS)), tv = Math.min(w / ROWS, Math.max(22, (window.innerHeight - 190) / COLS));
    const nv = w < 520 || (window.innerHeight > window.innerWidth && tv > th * 1.15);
    const t = nv ? tv : th;
    const nts = Math.max(14, Math.floor(t * 2) / 2), nd = Math.min(2, window.devicePixelRatio || 1);
    if(nv !== vert || nts !== ts || nd !== dpr || !cW){
      vert = nv; ts = nts; dpr = nd;
      cW = (vert ? ROWS : COLS) * ts; cH = (vert ? COLS : ROWS) * ts;
      cv.width = Math.round(cW * dpr); cv.height = Math.round(cH * dpr);
      cv.style.setProperty("--tw", cW + "px"); cv.style.setProperty("--th", cH + "px");
      bgKey = "";
    }
    return true;
  }
  function drawBg(){
    const key = `${B.m}|${ts}|${vert}|${dpr}`;
    if(key === bgKey && bg) return;
    bgKey = key;
    bg = bg || document.createElement("canvas");
    bg.width = cv.width; bg.height = cv.height;
    const g = bg.getContext("2d"), map = MAPS[B.m], geo = B.geo;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    for(let x = 0; x < COLS; x++) for(let y = 0; y < ROWS; y++){
      const [sx, sy] = P(x, y);
      g.fillStyle = map.g[(x + y) & 1]; g.fillRect(sx, sy, ts + .5, ts + .5);
    }
    // path with a soft edge
    for(const cell of geo.cells){
      const [x, y] = cell.split(",").map(Number), [sx, sy] = P(x, y);
      g.fillStyle = map.pe; g.fillRect(sx - 1.5, sy - 1.5, ts + 3, ts + 3);
    }
    for(const cell of geo.cells){
      const [x, y] = cell.split(",").map(Number), [sx, sy] = P(x, y);
      g.fillStyle = map.p; g.fillRect(sx, sy, ts + .5, ts + .5);
      if(hash(x * 31 + y * 7) > .6){ g.fillStyle = "rgba(0,0,0,.08)"; g.beginPath(); g.arc(sx + hash(x + y) * ts, sy + hash(x * y + 3) * ts, ts * .06, 0, TAU); g.fill(); }
    }
    g.textAlign = "center"; g.textBaseline = "middle"; g.font = `${Math.round(ts * .62)}px ${EMO}`;
    for(const [key2, em] of geo.deco){ const [x, y] = key2.split(",").map(Number), [sx, sy] = P(x + .5, y + .52); g.fillText(em, sx, sy); }
    // entrances and the pond
    g.font = `bold ${Math.round(ts * .5)}px system-ui,sans-serif`;
    for(const [x, y] of geo.starts){ const [sx, sy] = P(x + .5, y + .5); g.fillStyle = "rgba(239,68,68,.75)"; g.beginPath(); g.arc(sx, sy, ts * .34, 0, TAU); g.fill(); g.fillStyle = "#fff"; g.fillText("!", sx, sy + 1); }
    const [gx, gy] = P(geo.goal[0] + .5, geo.goal[1] + .5);
    g.fillStyle = "#0ea5e9"; g.beginPath(); g.ellipse(gx, gy, ts * .62, ts * .46, 0, 0, TAU); g.fill();
    g.fillStyle = "#7dd3fc"; g.beginPath(); g.ellipse(gx - ts * .1, gy - ts * .08, ts * .4, ts * .24, 0, 0, TAU); g.fill();
    g.font = `${Math.round(ts * .5)}px ${EMO}`; g.fillText("🦆", gx, gy - ts * .05);
  }
  function drawGoose(e){
    const [sx, sy0] = P(e.x, e.y), g = e.g, r = ts * .3 * g.sz, fly = e.fly, sy = sy0 - (fly ? ts * .35 : 0);
    const alpha = e.ghost ? (e.seen ? .7 : .22) : 1;
    if(fly){ c.fillStyle = "rgba(0,0,0,.2)"; c.beginPath(); c.ellipse(sx, sy0 + r * .5, r * .7, r * .25, 0, 0, TAU); c.fill(); }
    c.save(); c.globalAlpha = alpha; c.translate(sx, sy); c.scale(e.face, 1);
    if(g.boss || g.gold){ const gr = c.createRadialGradient(0, 0, 0, 0, 0, r * 1.8); gr.addColorStop(0, g.gold ? "rgba(250,204,21,.55)" : g.armor ? "rgba(239,68,68,.35)" : "rgba(168,85,247,.35)"); gr.addColorStop(1, "rgba(0,0,0,0)"); c.fillStyle = gr; c.fillRect(-r * 2, -r * 2, r * 4, r * 4); }
    const wob = Math.sin(e.ph);
    if(!fly){
      c.strokeStyle = "#f97316"; c.lineWidth = Math.max(1.2, r * .13); c.lineCap = "round";
      c.beginPath(); c.moveTo(-r * .12, r * .35); c.lineTo(-r * .12 + wob * r * .2, r * .8); c.moveTo(r * .12, r * .35); c.lineTo(r * .12 - wob * r * .2, r * .8); c.stroke();
    }
    c.rotate(wob * .06);
    c.fillStyle = g.col;
    c.beginPath(); c.moveTo(-r * .7, -r * .05); c.lineTo(-r * 1.05, -r * .3); c.lineTo(-r * .8, r * .2); c.fill();
    c.beginPath(); c.ellipse(0, r * .05, r * .78, r * .5, 0, 0, TAU); c.fill();
    c.fillStyle = "rgba(0,0,0,.12)";
    if(fly){
      const fl = Math.sin(e.ph * 1.6);
      c.fillStyle = g.col; c.strokeStyle = "rgba(0,0,0,.15)"; c.lineWidth = 1;
      c.beginPath(); c.moveTo(-r * .3, -r * .1); c.quadraticCurveTo(-r * .1, -r * (1 + fl * .7), r * .35, -r * .1); c.fill(); c.stroke();
    } else { c.beginPath(); c.ellipse(-r * .1, r * .02, r * .45, r * .25, -.15, 0, TAU); c.fill(); }
    c.strokeStyle = g.neck || g.col; c.lineWidth = r * .3; c.lineCap = "round";
    c.beginPath(); c.moveTo(r * .45, -r * .05); c.quadraticCurveTo(r * .62, -r * .45, r * .55, -r * .8); c.stroke();
    c.fillStyle = g.neck || g.col; c.beginPath(); c.arc(r * .6, -r * .88, r * .24, 0, TAU); c.fill();
    c.fillStyle = "#f97316"; c.beginPath(); c.moveTo(r * .78, -r * .96); c.lineTo(r * 1.15, -r * .86); c.lineTo(r * .78, -r * .76); c.fill();
    c.fillStyle = "#111"; c.beginPath(); c.arc(r * .66, -r * .94, Math.max(1, r * .06), 0, TAU); c.fill();
    if(e.type === "canada"){ c.fillStyle = "#fff"; c.beginPath(); c.ellipse(r * .58, -r * .82, r * .1, r * .07, 0, 0, TAU); c.fill(); }
    if(g.armor){ c.fillStyle = "#475569"; c.beginPath(); c.arc(r * .6, -r * .92, r * .27, Math.PI, TAU); c.fill(); c.strokeStyle = "#cbd5e1"; c.lineWidth = Math.max(1, r * .07); c.beginPath(); c.moveTo(-r * .4, -r * .25); c.lineTo(-r * .4, r * .4); c.moveTo(0, -r * .38); c.lineTo(0, r * .5); c.stroke(); }
    if(e.type === "swan"){ c.fillStyle = "#3b82f6"; c.beginPath(); c.arc(-r * .05, r * .1, r * .26, 0, TAU); c.fill(); c.fillStyle = "#facc15"; c.fillRect(-r * .08, -r * .08, r * .06, r * .36); }
    if(e.type === "honker" && Math.sin(e.ph * .5) > .3){ c.fillStyle = "#ef4444"; c.font = `bold ${Math.round(r * .55)}px system-ui,sans-serif`; c.textAlign = "center"; c.fillText("HONK", r * .5, -r * 1.35); }
    if(e.type === "mother"){ c.fillStyle = "#f472b6"; c.beginPath(); c.arc(r * .5, -r * 1.08, r * .12, 0, TAU); c.fill(); }
    if(g.boss){
      c.font = `${Math.round(r * .6)}px ${EMO}`; c.textAlign = "center"; c.textBaseline = "middle";
      c.fillText(e.type === "lord" ? "👑" : e.type === "khan" ? "🪖" : e.type === "mecha" ? "⚙️" : e.type === "tyrant" ? "⚡" : "🌀", r * .6, -r * 1.3);
    }
    c.restore();
    if(B.t < e.slowUntil){ c.fillStyle = e.slowF >= 1 ? "rgba(186,230,253,.55)" : "rgba(125,211,252,.28)"; c.beginPath(); c.ellipse(sx, sy, r * .95, r * .75, 0, 0, TAU); c.fill(); }
    if(e.hp < e.max){
      const bw = Math.max(ts * .55, r * 1.7), by = sy - r * 1.45;
      c.fillStyle = "rgba(0,0,0,.55)"; c.fillRect(sx - bw / 2, by, bw, 3.5);
      c.fillStyle = e.g.boss ? "#a855f7" : e.hp / e.max > .5 ? "#4ade80" : e.hp / e.max > .25 ? "#facc15" : "#ef4444";
      c.fillRect(sx - bw / 2, by, bw * Math.max(0, e.hp / e.max), 3.5);
    }
  }
  function drawTower(t, ghost){
    const [sx, sy] = P(t.cx, t.cy), ty = t.ty, s = ts * .4;
    c.save(); if(ghost) c.globalAlpha = .6;
    c.fillStyle = "rgba(0,0,0,.25)"; rrect(c, sx - s + 1, sy - s + 3, s * 2, s * 2, s * .45); c.fill();
    c.fillStyle = "#1e2236"; rrect(c, sx - s, sy - s, s * 2, s * 2, s * .45); c.fill();
    c.strokeStyle = ty.col; c.lineWidth = t.lv >= 5 ? 2.5 : 1.5; c.stroke();
    if(t.aura && !ghost){ c.strokeStyle = "rgba(251,191,36,.6)"; c.lineWidth = 1; rrect(c, sx - s - 2.5, sy - s - 2.5, s * 2 + 5, s * 2 + 5, s * .5); c.stroke(); }
    const kick = t.cd !== undefined && t.ty.rate && t.cd > 1 / (stats(t).rate || 1) - .08 ? .9 : 1;
    c.font = `${Math.round(ts * .5 * kick)}px ${EMO}`; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(ty.i, sx, sy + 1);
    if(!ghost){
      for(let i = 0; i < t.lv; i++){ c.fillStyle = t.lv >= 5 ? "#facc15" : "#e2e8f0"; c.beginPath(); c.arc(sx - (t.lv - 1) * 2.6 + i * 5.2, sy + s - 2.5, 1.7, 0, TAU); c.fill(); }
    }
    c.restore();
  }
  function rangeRing(t, r, ok){
    const [sx, sy] = P(t.cx, t.cy);
    c.fillStyle = ok ? "rgba(255,255,255,.08)" : "rgba(239,68,68,.12)"; c.strokeStyle = ok ? "rgba(255,255,255,.55)" : "rgba(239,68,68,.7)";
    c.lineWidth = 1.5; c.setLineDash([5, 4]);
    c.beginPath(); c.arc(sx, sy, r * ts, 0, TAU); c.fill(); c.stroke(); c.setLineDash([]);
  }
  function text(x, y, s, col, T2){ B && B.fx.push({k: "txt", x, y, s, col, life: 0, T: T2 || 1}); }
  function ring(x, y, r0, r1, col, T2){ B && B.fx.push({k: "ring", x, y, r0, r1, col, life: 0, T: T2 || .4}); }
  function banner(text2, sub){ if(B) B.banner = {text: text2, sub, at: B.t}; }

  function draw(){
    if(!layout()) return;
    drawBg();
    c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(bg, 0, 0);
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    // mines
    for(const m of B.mines){
      const q = clamp((B.t - m.born) / .5, 0, 1), x = m.sx + (m.x - m.sx) * q, y = m.sy + (m.y - m.sy) * q - Math.sin(q * Math.PI) * 1, [sx, sy] = P(x, y);
      c.fillStyle = "#7f1d1d"; c.beginPath(); c.arc(sx, sy, ts * .12, 0, TAU); c.fill();
      c.fillStyle = Math.sin(B.t * 8 + m.x * 5) > 0 ? "#f87171" : "#fecaca"; c.beginPath(); c.arc(sx, sy - ts * .05, ts * .045, 0, TAU); c.fill();
    }
    // selected range under everything else
    if(selT){ const st = stats(selT); if(st.rng) rangeRing(selT, st.rng, true); }
    for(const t of B.towers) drawTower(t);
    for(const e of B.en) if(!e.fly) drawGoose(e);
    // beams
    for(const t of B.towers){
      if(t.ty.kind !== "beam" || !t.tgt || t.tgt.dead) continue;
      for(const e of [t.tgt, t.tgt2]){
        if(!e || e.dead) continue;
        const [ax, ay] = P(t.cx, t.cy), [bx, by] = P(e.x, e.y), w = 1.5 + t.ramp * .5;
        c.strokeStyle = "rgba(192,132,252,.35)"; c.lineWidth = w + 4; c.beginPath(); c.moveTo(ax, ay); c.lineTo(bx, by); c.stroke();
        c.strokeStyle = "#f5d0fe"; c.lineWidth = w; c.stroke();
      }
    }
    // projectiles
    for(const p of B.shots){
      if(p.k === "lob"){
        const q = p.life / p.T, x = p.x0 + (p.x1 - p.x0) * q, y = p.y0 + (p.y1 - p.y0) * q, h = Math.sin(q * Math.PI) * 1.6;
        const [sx, sy] = P(x, y);
        c.fillStyle = "rgba(0,0,0,.2)"; c.beginPath(); c.arc(sx, sy, ts * .09, 0, TAU); c.fill();
        c.fillStyle = "#facc15"; c.beginPath(); c.arc(sx, sy - h * ts, ts * .12, 0, TAU); c.fill();
        continue;
      }
      const [sx, sy] = P(p.x, p.y);
      if(p.k === "rocket"){ c.fillStyle = "#fb923c"; c.beginPath(); c.arc(sx, sy, ts * .09, 0, TAU); c.fill(); c.fillStyle = "#fef3c7"; c.beginPath(); c.arc(sx, sy, ts * .04, 0, TAU); c.fill(); continue; }
      const ty = p.t.ty;
      if(ty.k === "bubble"){ c.strokeStyle = "#e0f2fe"; c.lineWidth = 1.5; c.fillStyle = "rgba(125,211,252,.35)"; c.beginPath(); c.arc(sx, sy, ts * .13, 0, TAU); c.fill(); c.stroke(); }
      else if(ty.k === "bread"){ c.fillStyle = "#b45309"; c.beginPath(); c.ellipse(sx, sy, ts * .11, ts * .07, B.t * 12, 0, TAU); c.fill(); }
      else { c.fillStyle = p.crit ? "#fff" : ty.col; c.beginPath(); c.arc(sx, sy, ts * (p.crit ? .08 : .05), 0, TAU); c.fill(); }
    }
    for(const e of B.en) if(e.fly) drawGoose(e);
    // effects
    for(const f of B.fx){
      const q = f.life / f.T; if(q < 0) continue;
      if(f.k === "ring" || f.k === "boom" || f.k === "pop"){
        const [sx, sy] = P(f.x, f.y), r = f.k === "ring" ? (f.r0 + (f.r1 - f.r0) * q) : f.r * (.4 + .6 * q);
        if(f.k === "boom"){ c.fillStyle = `rgba(251,146,60,${(.5 * (1 - q)).toFixed(3)})`; c.beginPath(); c.arc(sx, sy, r * ts, 0, TAU); c.fill(); }
        c.strokeStyle = f.k === "ring" ? `rgba(${f.col},${(1 - q).toFixed(3)})` : f.k === "pop" ? `rgba(224,242,254,${(1 - q).toFixed(3)})` : `rgba(254,215,170,${(1 - q).toFixed(3)})`;
        c.lineWidth = 2; c.beginPath(); c.arc(sx, sy, r * ts, 0, TAU); c.stroke();
      } else if(f.k === "bolt"){
        c.strokeStyle = `rgba(221,214,254,${(1 - q).toFixed(3)})`; c.lineWidth = 2.2; c.beginPath();
        f.pts.forEach(([x, y], i) => {
          const [sx, sy] = P(x, y);
          if(!i){ c.moveTo(sx, sy); return; }
          const [px, py] = P(f.pts[i - 1][0], f.pts[i - 1][1]);
          for(let j = 1; j < 4; j++) c.lineTo(px + (sx - px) * j / 4 + rand(-4, 4), py + (sy - py) * j / 4 + rand(-4, 4));
          c.lineTo(sx, sy);
        });
        c.stroke();
      } else if(f.k === "smoke"){
        const [sx, sy] = P(f.x, f.y); c.fillStyle = `rgba(203,213,225,${(.4 * (1 - q)).toFixed(3)})`; c.beginPath(); c.arc(sx, sy, ts * (.05 + q * .12), 0, TAU); c.fill();
      } else if(f.k === "fall"){
        const [sx, sy] = P(f.x, f.y - 1.5 + q * 1.5); c.globalAlpha = 1 - q * q; c.font = `${Math.round(ts * .45)}px ${EMO}`; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("🍞", sx, sy); c.globalAlpha = 1;
      } else if(f.k === "flash"){
        c.fillStyle = `rgba(${f.col},${(.35 * (1 - q)).toFixed(3)})`; c.fillRect(0, 0, cW, cH);
      } else if(f.k === "txt"){
        let [sx, sy] = P(f.x, f.y); sy -= q * ts * .8;
        c.globalAlpha = Math.min(1, (1 - q) * 2.5); c.font = `bold ${Math.max(11, Math.round(ts * .36))}px system-ui,sans-serif`; c.textAlign = "center"; c.textBaseline = "middle";
        const w = c.measureText(f.s).width; sx = clamp(sx, w / 2 + 4, cW - w / 2 - 4);
        c.lineWidth = 3; c.strokeStyle = "rgba(0,0,0,.6)"; c.strokeText(f.s, sx, sy); c.fillStyle = f.col; c.fillText(f.s, sx, sy); c.globalAlpha = 1;
      }
    }
    // build preview
    if(sel && hover && !B.lost){
      const ok = free(hover[0], hover[1]) && B.bread >= sel.cost, fake = {cx: hover[0] + .5, cy: hover[1] + .5, ty: sel, lv: 1, aura: 0, auraR: 0};
      if(inGrid(hover[0], hover[1])){
        const r = sel.rng * (1 + .04 * lvl("rng"));
        if(r) rangeRing(fake, r, ok); else { const [sx, sy] = P(hover[0], hover[1]); c.strokeStyle = ok ? "#fff" : "#ef4444"; c.lineWidth = 2; c.strokeRect(sx + 1, sy + 1, ts - 2, ts - 2); }
        if(ok) drawTower(fake, true);
      }
    }
    if(B.t - B.leakFlash < .35){ c.fillStyle = `rgba(239,68,68,${(.3 * (1 - (B.t - B.leakFlash) / .35)).toFixed(3)})`; c.fillRect(0, 0, cW, cH); }
    // banner and hints
    c.textAlign = "center"; c.textBaseline = "middle";
    if(B.banner && B.t - B.banner.at < 2.6){
      const q = (B.t - B.banner.at) / 2.6, a = q < .1 ? q * 10 : q > .8 ? (1 - q) * 5 : 1, y = cH * .2;
      c.globalAlpha = a; c.fillStyle = "rgba(10,14,30,.78)"; rrect(c, cW / 2 - Math.min(cW * .45, 190), y - 30, Math.min(cW * .9, 380), 60, 14); c.fill();
      c.fillStyle = "#fff"; c.font = `900 ${Math.round(Math.min(26, cW / 14))}px system-ui,sans-serif`; c.fillText(B.banner.text, cW / 2, y - 8);
      c.fillStyle = "#fde68a"; c.font = `bold ${Math.round(Math.min(14, cW / 26))}px system-ui,sans-serif`; c.fillText(B.banner.sub || "", cW / 2, y + 15);
      c.globalAlpha = 1;
    }
    if(B.tip && B.t < B.tip.until){
      c.font = `bold 12px system-ui,sans-serif`;
      const w = Math.min(cW - 16, Math.max(c.measureText(B.tip.text).width, c.measureText(B.tip.sub).width) + 24), y = cH - 46;
      c.fillStyle = "rgba(10,14,30,.85)"; rrect(c, cW / 2 - w / 2, y - 18, w, 44, 10); c.fill(); c.strokeStyle = "#f59e0b"; c.lineWidth = 1; c.stroke();
      c.fillStyle = "#fbbf24"; c.fillText(B.tip.text, cW / 2, y - 5, w - 12);
      c.fillStyle = "#e2e8f0"; c.font = "11px system-ui,sans-serif"; c.fillText(B.tip.sub, cW / 2, y + 12, w - 12);
    }
    if(!B.towers.length && !B.wave){
      c.font = `bold ${Math.round(Math.min(15, cW / 24))}px system-ui,sans-serif`;
      c.fillStyle = "rgba(10,14,30,.75)"; rrect(c, 10, cH - 40, cW - 20, 30, 10); c.fill();
      c.fillStyle = "#fff"; c.fillText(sel ? "Now tap the grass to build it. Keep it near the path!" : "Pick a tower below, then tap the grass to build it.", cW / 2, cH - 25, cW - 30);
    }
    if(B.paused && !B.lost){ c.fillStyle = "rgba(5,8,18,.45)"; c.fillRect(0, 0, cW, cH); c.fillStyle = "#fff"; c.font = "900 28px system-ui,sans-serif"; c.fillText("⏸ Paused", cW / 2, cH / 2); }
  }

  /* ================= DOM ================= */
  let el = {}, tab = "build", panelH = "", abilEls = [], lastUi = 0;
  const $ = id => el.root.querySelector("#" + id);
  function markup(){
    return `<section class="qk-td" id="qTD">
      <div class="qt-head"><b>🏰 Goose Siege</b><span id="qtSub"></span>
        <button class="btn ghost qk-sm" data-act="td:help">❓ How to play</button>
        <button class="btn ghost qk-sm qt-hidebtn" id="qtHide" data-act="td:hide">Hide</button></div>
      <div class="qt-lock" id="qtLock"></div>
      <div class="qt-body" id="qtBody">
        <div class="qt-main">
          <div class="qt-bar">
            <span class="qt-st" data-tip="t:st:wave"><small>Wave</small><b id="qtW">0</b></span>
            <span class="qt-st" data-tip="t:st:lives"><small>Lives</small><b id="qtL">❤️ 0</b></span>
            <span class="qt-st" data-tip="t:st:bread"><small>Bread</small><b id="qtB">🍞 0</b></span>
            <span class="qt-st" data-tip="t:st:eggs"><small>Eggs</small><b id="qtE">🥚 0</b></span>
            <div class="qt-ctl">
              <button class="btn qk-sm qt-go" id="qtGo" data-act="td:go">▶ Start wave 1</button>
              <div class="seg qt-spd" id="qtSpd"><button data-act="td:speed:1">×1</button><button data-act="td:speed:2">×2</button><button data-act="td:speed:3">×3</button></div>
              <button class="btn ghost qk-sm" id="qtAuto" data-act="td:auto" data-tip="t:st:auto">Auto</button>
              <button class="btn ghost qk-sm" id="qtPause" data-act="td:pause" aria-label="Pause">⏸</button>
            </div>
          </div>
          <div class="qt-wrap" id="qtWrap"><canvas class="qt-cv" id="qtCv" aria-label="Goose Siege map"></canvas><div class="qt-over" id="qtOver"></div></div>
          <div class="qt-abil" id="qtAbil">${AB.map(a => `<button class="qt-ab" data-act="td:ab:${a.id}" data-tip="t:ab:${a.id}"><span class="ic">${a.i}</span><span class="tx"><b>${a.n}</b><small></small></span><i></i></button>`).join("")}</div>
        </div>
        <aside class="qt-side">
          <div class="qt-tabs">${[["build", "🛠️ Build"], ["res", "🥚 Research"], ["maps", "🗺️ Maps"], ["geese", "📖 Geese"]].map(([id, l]) => `<button data-act="td:tab:${id}" data-qt="${id}">${l}</button>`).join("")}</div>
          <div class="qt-panel" id="qtPanel"></div>
        </aside>
      </div>
    </section>`;
  }
  function mount(root){
    el.root = root;
    cv = $("qtCv"); c = cv.getContext("2d"); wrap = $("qtWrap");
    abilEls = AB.map((a, i) => { const b = $("qtAbil").children[i]; return {a, b, sm: b.querySelector("small"), cd: b.querySelector("i")}; });
    k.on(cv, "pointerdown", onDown);
    k.on(cv, "pointermove", e => { if(e.pointerType === "mouse") hover = cell(e); });
    k.on(cv, "pointerleave", () => { hover = null; });
    k.on(cv, "contextmenu", e => { e.preventDefault(); sel = null; selT = null; uiNow(); });
    k.on(window, "keydown", e => {
      if(e.key !== "Escape" || !(sel || selT)) return;
      sel = null; selT = null; uiNow();
    });
    if(unlocked()) T().on = true;
    if(T().on && !restore()) newBattle(T().map);
    applyHide(); setTab("build"); uiNow();
  }
  function cell(e){
    const r = cv.getBoundingClientRect(), x = (e.clientX - r.left) * cW / r.width, y = (e.clientY - r.top) * cH / r.height;
    const gx = (vert ? y : x) / ts, gy = (vert ? x : y) / ts;
    return [Math.floor(gx), Math.floor(gy), gx, gy];
  }
  function onDown(e){
    if(!B || B.lost) return;
    e.preventDefault();
    const [x, y, fx, fy] = cell(e);
    hover = e.pointerType === "mouse" ? [x, y] : hover;
    // geese first: a tap on a goose squeezes it
    let hit = null, bd = 1e9;
    for(const en of B.en){
      const r = .45 * en.g.sz + .15, d2 = (en.x - fx) ** 2 + (en.y - (en.fly ? -.35 : 0) - fy) ** 2;
      if(d2 < r * r && d2 < bd){ bd = d2; hit = en; }
    }
    const t = B.towers.find(o => o.x === x && o.y === y);
    if(sel){
      if(t){ sel = null; selT = t; uiNow(); return; }
      if(hit && !free(x, y)){ tapGoose(hit); return; }
      place(x, y); return;
    }
    if(hit){ tapGoose(hit); return; }
    if(t){ selT = selT === t ? null : t; if(selT) setTab("build"); api.sfx.click(); uiNow(); return; }
    selT = null; uiNow();
  }
  function applyHide(){
    const d = T();
    $("qtBody").hidden = d.hide || !d.on; $("qtLock").hidden = d.on;
    $("qtHide").textContent = d.hide ? "Show" : "Hide"; $("qtHide").hidden = !d.on;
    el.root.querySelector("#qTD").classList.toggle("off", d.hide);
    if(!d.on) $("qtLock").innerHTML = `<div class="qt-lockc"><div class="qk-big">🪿</div><h3>The geese are gathering…</h3>
      <p>Something is honking in the distance. Make <b>${fmt(UNLOCK_AT)}</b> ducks (all-time) to find out what. You have ${fmt(api.S.allTime)}.</p></div>`;
  }
  function setTab(id){
    tab = id;
    el.root.querySelectorAll(".qt-tabs button").forEach(b => b.classList.toggle("on", b.dataset.qt === id));
    panelH = ""; renderPanel();
  }
  function renderOver(){
    const o = $("qtOver");
    if(B && B.lost){
      o.innerHTML = `<div class="qt-overc"><div class="qk-big">🪿💥</div><h3>The geese overran the pond!</h3>
        <p>You held <b>${MAPS[B.m].n}</b> for <b>${B.cleared}</b> wave${B.cleared === 1 ? "" : "s"} (best ${best(B.m)}) and earned <b>${fmt(B.eggs)} 🥚</b>.
        Spend eggs on research, grow your empire, and try again.</p>
        <button class="btn" data-act="td:rebuild">🔁 Rebuild the defenses</button></div>`;
      o.classList.add("on");
    } else { o.classList.remove("on"); o.innerHTML = ""; }
  }

  function towerBtn(ty){
    const open = towerOpen(ty), can = open && B && B.bread >= ty.cost;
    return `<button class="qt-tw${sel === ty ? " on" : ""}${open ? can ? " ok" : " no" : " lock"}" data-act="td:pick:${ty.k}" data-tip="t:tw:${ty.k}" aria-label="${esc(ty.n)}">` +
      `<span class="ic">${open ? ty.i : "🔒"}</span><span class="nm">${open ? ty.n : "Locked"}</span>` +
      `<span class="cs">${open ? "🍞 " + fmt(ty.cost) : ty.need + "× " + api.bld[ty.b].i}</span></button>`;
  }
  function selPanel(){
    const t = selT; if(!t || !B || !B.towers.includes(t)){ selT = null; return ""; }
    const ty = t.ty, st = stats(t), up = upCost(t);
    let line2;
    if(ty.kind === "eco") line2 = `Bakes <b>${fmt(factoryIncome(t, B.cleared + 1))} 🍞</b> per wave${t.lv >= 5 ? " + 5% interest" : ""}`;
    else if(ty.kind === "aura") line2 = `Towers in range: <b>+${Math.round((t.lv >= 5 ? .45 : .25 + .03 * (t.lv - 1)) * 100)}%</b> damage${t.lv >= 5 ? ", +15% speed" : ""} · range ${st.rng.toFixed(1)}`;
    else line2 = `Damage <b>${fmt(st.dmg, true)}</b>${ty.kind === "beam" ? "/s" : ""} · ${ty.kind === "beam" ? "ramps up" : `${st.rate.toFixed(2)}/s`} · range ${st.rng.toFixed(1)}`;
    const tg = ty.kind === "eco" || ty.kind === "aura" || ty.kind === "mine" || ty.kind === "pulse" ? "" :
      `<div class="seg qt-tg">${TARGETS.map((n, i) => `<button class="${t.tg === i ? "on" : ""}" data-act="td:tg:${i}">${n}</button>`).join("")}</div>`;
    return `<div class="qt-selp"><div class="qt-selh"><span class="ic">${ty.i}</span><b>${ty.n}</b><small>Level ${t.lv}${t.lv >= 5 ? " ⭐" : ""}</small>
      <button class="qt-x" data-act="td:desel" aria-label="Close">✕</button></div>
      <p>${line2}${t.aura ? ` <span class="qt-blessed">🔔 +${Math.round(t.aura * 100)}%</span>` : ""}</p>
      <p class="qt-dd">${ty.kind === "eco" ? "Bread baked" : "Damage dealt"}: <b id="qtDD">${fmt(t.dd)}</b></p>
      ${tg}
      <div class="qt-selb">
        <button class="btn qk-sm${t.lv >= 5 || B.bread < up ? " dis" : ""}" data-act="td:upg" ${t.lv >= 5 ? "disabled" : ""}>${t.lv >= 5 ? "⭐ Mastered" : `⬆️ Level ${t.lv + 1} · 🍞 ${fmt(up)}`}</button>
        <button class="btn ghost qk-sm" data-act="td:sell">💰 Sell +${fmt(sellValue(t))}</button>
      </div>
      <p class="qk-note">${t.lv >= 5 ? "⭐ " + ty.m : `Level 5 mastery: ${ty.m}`}</p></div>`;
  }
  function renderPanel(){
    if(!el.root || !T().on) return;
    let h = "";
    const d = T();
    if(tab === "build"){
      h = selPanel() + `<div class="qt-tws">${TW.map(towerBtn).join("")}</div>` +
        `<p class="qk-note">${sel ? `Placing <b>${sel.n}</b>: tap free ground. Tap it again in the list (or press Esc) to stop.` : "Pick a tower, then tap free ground on the map. Tap a built tower to upgrade or sell it."}
        Towers get stronger with every building of their kind you own, and with your ducks per second. Tap geese to squeeze them!</p>`;
    } else if(tab === "res"){
      h = `<div class="qt-eggs">🥚 <b>${fmt(d.eggs)}</b> eggs <small>· ${fmt(d.eggsTotal)} earned all-time</small></div>` +
        `<div class="qt-res">${RES.map(r => {
          const lv = lvl(r.id), max = lv >= r.max, cost = resCost(r), can = !max && d.eggs >= cost;
          return `<button class="qk-perk${max ? " own" : can ? " ok" : ""}" data-act="td:res:${r.id}" ${max || !can ? "disabled" : ""}><span class="ic">${r.i}</span>` +
            `<span class="tx"><b>${r.n} <small class="qt-lv">${lv}/${r.max}</small>${r.cl ? ' <small class="qt-cl">🦆 clicker</small>' : ""}</b><small>${r.d}</small></span>` +
            `<span class="qk-pc">${max ? "✔ Max" : `🥚 ${fmt(cost)}`}</span></button>`;
        }).join("")}</div>`;
    } else if(tab === "maps"){
      h = `<p class="qk-note">Every wave you clear sets a best for that map. Best waves add duck production forever: <b>+${Math.round(siegeBonus() * 1000) / 10}%</b> right now.</p>` +
        `<div class="qt-maps">${MAPS.map((m, i) => {
          const open = mapOpen(i), cur = B && B.m === i;
          return `<div class="qt-map${cur ? " on" : ""}${open ? "" : " lock"}"><span class="ic">${open ? m.i : "🔒"}</span><span class="tx"><b>${m.n}</b>` +
            `<small>${open ? m.d : `Reach wave ${m.need[1]} on ${MAPS[m.need[0]].n} to open.`}</small>` +
            `<small>Geese ×${m.hp} tougher · eggs ×${m.eggs} · each best wave +${(m.f * .5).toFixed(2).replace(/0$/, "")}% production</small></span>` +
            `<span class="qk-pc">${open ? `Best <b>${best(i)}</b>` : ""}${open && !cur ? `<button class="btn qk-sm" data-act="td:map:${i}">Defend</button>` : cur ? "<em>Defending</em>" : ""}</span></div>`;
        }).join("")}</div>`;
    } else {
      h = `<div class="qt-geese">${GEESE_ORDER.map(id => {
        const g = GEESE[id], seen = d.seen[id];
        return `<div class="qt-goose${seen ? "" : " lock"}"><span class="ic" style="--gc:${g.col}">${seen ? (g.boss ? "👑" : g.fly ? "🕊️" : g.gold ? "🌟" : "🪿") : "❔"}</span>` +
          `<span class="tx"><b>${seen ? g.n : "???"}</b><small>${seen ? g.d : "Not met yet."}</small>` +
          (seen ? `<small>Health ×${g.hp} · speed ×${g.spd}${g.lives > 1 ? ` · costs ${g.lives} lives` : ""}</small>` : "") + "</span></div>";
      }).join("")}</div><p class="qk-note">Bosses arrive every 10 waves. Every 7th wave is a themed flock. Geese get tougher every wave.</p>`;
    }
    if(h !== panelH){ panelH = h; $("qtPanel").innerHTML = h; }
    const dd = $("qtDD"); if(dd && selT) dd.textContent = fmt(selT.dd);
  }
  function uiNow(){ lastUi = 0; ui(); }
  function ui(){
    if(!el.root) return;
    const d = T();
    if(!d.on){
      if(unlocked()){ d.on = true; newBattle(0); applyHide(); setTab("build"); }
      else { if(performance.now() - lastUi > 2000){ lastUi = performance.now(); applyHide(); } return; }
    }
    if(!d.intro && !api.modalOpen() && shown()){ d.intro = true; help(true); }
    if(!B) return;
    $("qtSub").textContent = `${MAPS[B.m].i} ${MAPS[B.m].n} · best wave ${best(B.m)}`;
    $("qtW").textContent = B.wave + (B.q.length || B.en.length ? "" : B.wave ? " ✔" : "");
    $("qtL").textContent = `❤️ ${B.lives}`; $("qtL").parentNode.classList.toggle("bad", B.t - B.leakFlash < 1.5);
    $("qtB").textContent = `🍞 ${fmt(B.bread)}`; $("qtE").textContent = `🥚 ${fmt(d.eggs)}`;
    const go = $("qtGo");
    if(B.lost){ go.textContent = "🔁 Rebuild"; go.disabled = false; }
    else if(B.q.length){ go.textContent = `🪿 Wave ${B.wave} arriving…`; go.disabled = true; }
    else if(B.en.length){ go.textContent = `⏩ Call wave ${B.wave + 1} early`; go.disabled = false; }
    else if(B.next != null){ go.textContent = `▶ Wave ${B.wave + 1} in ${Math.ceil(B.next - B.t)}s`; go.disabled = false; }
    else { go.textContent = `▶ Start wave ${B.wave + 1}`; go.disabled = false; }
    el.root.querySelectorAll("#qtSpd button").forEach((b, i) => { b.classList.toggle("on", d.speed === i + 1); b.disabled = i === 2 && !lvl("ff"); });
    $("qtAuto").textContent = d.auto ? "🔁 Auto: on" : "🔁 Auto: off"; $("qtAuto").classList.toggle("on", d.auto);
    $("qtPause").textContent = B.paused ? "▶" : "⏸";
    for(const x of abilEls){
      const cd = Math.max(0, (B.cds[x.a.id] || 0) - B.t), cost = abCost(x.a);
      x.sm.textContent = x.a.id === "bakery" ? `+${fmt(bakeAmount())} 🍞 for ${fmt(cost)} 🦆` : `🦆 ${fmt(cost)}`;
      x.cd.textContent = cd > 0 ? Math.ceil(cd) + "s" : x.a.id === "magnet" && B.t < B.magnet ? Math.ceil(B.magnet - B.t) + "s ✨" : "";
      x.b.classList.toggle("no", cd > 0 || api.S.ducks < cost || B.lost);
    }
    renderPanel();
  }

  /* ================= hooks for quackonomics.js ================= */
  function act(a, b){
    const d = T();
    if(a === "help"){ help(false); return; }
    if(a === "hide"){ d.hide = !d.hide; applyHide(); return; }
    if(!B) return;
    if(a === "go"){ if(B.lost) act("rebuild"); else { B.paused = false; startWave(); } }
    else if(a === "rebuild"){ newBattle(B.m); renderOver(); bgKey = ""; api.sfx.click(); }
    else if(a === "speed"){ const s = +b; if(s === 3 && !lvl("ff")){ api.nope(); return; } d.speed = s; }
    else if(a === "auto"){ d.auto = !d.auto; if(d.auto && B.wave === B.cleared && B.wave > 0 && B.next == null && !B.lost) B.next = B.t + 3; if(!d.auto) B.next = null; }
    else if(a === "pause") B.paused = !B.paused;
    else if(a === "ab") ability(b);
    else if(a === "tab") setTab(b);
    else if(a === "pick"){
      const ty = TW_BY[b]; if(!ty) return;
      if(!towerOpen(ty)){ api.nope(); return; }
      sel = sel === ty ? null : ty; selT = null; api.sfx.click();
    }
    else if(a === "desel"){ selT = null; }
    else if(a === "tg" && selT){ selT.tg = +b; }
    else if(a === "upg" && selT) upgrade(selT);
    else if(a === "sell" && selT) sell(selT);
    else if(a === "res"){
      const r = RES_BY[b]; if(!r) return;
      const cost = resCost(r);
      if(lvl(r.id) >= r.max || d.eggs < cost){ api.nope(); return; }
      d.eggs -= cost; d.res[r.id] = lvl(r.id) + 1; d.resBought++;
      api.upgSnd(); api.recalc(); api.refreshShop(); auras(); api.checkAch(); api.save();
    }
    else if(a === "map"){
      const m = +b; if(!(m >= 0 && m < MAPS.length) || !mapOpen(m) || m === B.m) return;
      if(B.wave > 0 && !B.lost && !confirm(`Leave ${MAPS[B.m].n}? Your towers there are packed away and the battle starts over.`)) return;
      newBattle(m); renderOver(); bgKey = ""; setTab("build"); api.sfx.click(); api.save();
    }
    uiNow();
  }
  function help(first){
    api.modal(`<div class="qk-big">🏰</div><h3>${first ? "The geese have organized!" : "Goose Siege"}</h3>
      <p>Geese march down the path towards your pond. Each one that gets through costs <b>❤️ lives</b>; lose them all and the defenses fall.</p>
      <p><b>Build towers</b> with bread 🍞, earned by stopping geese and clearing waves. Each tower belongs to a building: owning it unlocks the tower
      and makes it stronger. Your ducks per second strengthen every tower.</p>
      <p><b>Tap geese</b> to squeeze them. <b>Abilities</b> and the <b>bakery</b> cost ducks. Waves pay <b>🥚 eggs</b> for research, and your best waves boost duck production forever.
      Siege progress is kept when you migrate south.</p>
      <button class="btn" data-act="close">${first ? "To the ramparts!" : "Got it"}</button>`);
  }
  function shown(){
    if(!wrap || !wrap.clientWidth) return false;
    const r = wrap.getBoundingClientRect();
    return r.bottom > 0 && r.top < window.innerHeight;
  }
  function frame(dt){
    if(!B || !T().on) return;
    if(!B.lost && !B.paused){
      let left = dt * T().speed;
      while(left > 1e-6 && !B.lost){ const s = Math.min(left, 1 / 30); step(s); left -= s; }
    }
    if(!document.hidden && !T().hide && shown()) draw();
    if(B.lost && !$("qtOver").classList.contains("on")) renderOver();
  }
  function tip(a, b){
    if(a === "tw"){
      const ty = TW_BY[b]; if(!ty) return "";
      const open = towerOpen(ty), bl = api.bld[ty.b], own = api.S.owned[ty.b];
      const fake = {ty, lv: 1, aura: 0, auraR: 0}, st = stats(fake);
      const line2 = ty.kind === "eco" ? "Bakes bread after each cleared wave." : ty.kind === "aura" ? "Buffs towers in range." :
        `Damage ${fmt(st.dmg, true)}${ty.kind === "beam" ? "/s" : ""} · ${ty.rate ? st.rate.toFixed(2) + "/s · " : ""}range ${st.rng.toFixed(1)}${ty.air ? " · hits flyers" : " · ground only"}`;
      return `<b>${ty.i} ${ty.n}</b> <small>· 🍞 ${fmt(ty.cost)}</small><p>${ty.d}</p><p>${line2}</p><p class="f">“${ty.f}”</p>` +
        (open ? `<small>${bl.i} ${own} ${own === 1 ? bl.n : bl.p} owned: ×${(1 + .12 * Math.log2(1 + own)).toFixed(2)} damage</small>` : `<small>🔒 Own ${ty.need} ${ty.need === 1 ? bl.n : bl.p} to unlock (you have ${own}).</small>`);
    }
    if(a === "res"){ const r = RES_BY[b]; return r ? `<b>${r.i} ${r.n}</b><p>${r.d}</p><small>Level ${lvl(r.id)} of ${r.max}</small>` : ""; }
    if(a === "ab"){
      const ab = AB.find(x => x.id === b); if(!ab || !B) return "";
      return `<b>${ab.i} ${ab.n}</b><p>${ab.d}</p><small>${ab.cd ? `Cooldown ${ab.cd}s · ` : ""}costs ${fmt(abCost(ab))} ducks (scales with your ducks per second)</small>`;
    }
    if(a === "st"){
      if(b === "wave") return `<b>🌊 Wave</b><p>Geese get tougher every wave. Bosses every 10 waves.</p>`;
      if(b === "lives") return `<b>❤️ Lives</b><p>Geese that reach the pond cost lives. Bosses cost a lot. At 0 the battle is lost (you keep your eggs).</p>`;
      if(b === "bread") return `<b>🍞 Bread</b><p>Build and upgrade towers. Earned from geese, cleared waves, Bread Factories and the bakery.</p>`;
      if(b === "eggs") return `<b>🥚 Goose eggs</b><p>Earned for every cleared wave and golden goose. Spend them on research. Kept forever, even when you migrate.</p>`;
      if(b === "auto") return `<b>🔁 Auto waves</b><p>Starts the next wave a few seconds after the last one is cleared, so the siege runs on its own while you squeeze.</p>`;
    }
    return "";
  }
  function offline(away){
    const lv = lvl("watch"); if(!lv || away < 60) return 0;
    const sum = MAPS.reduce((a, m, i) => a + best(i), 0);
    const eggs = Math.floor(Math.min(away, 12 * 3600) / 3600 * lv * Math.max(1, sum / 8));
    if(eggs > 0){ T().eggs += eggs; T().eggsTotal += eggs; }
    return eggs;
  }
  function badge(){
    if(!B || !T().on) return "";
    if(B.lost) return "💀";
    if(B.t - B.leakFlash < 3) return "❤️";
    if(!B.wave && !B.towers.length) return "🆕";
    if(!B.q.length && !B.en.length && B.next == null) return "▶";
    return "";
  }
  function chip(){
    if(!B || !T().on) return "";
    if(B.lost) return "🏰 Siege lost · rebuild!";
    return `🏰 Wave ${B.wave} · ❤️ ${B.lives}${B.en.length ? ` · 🪿 ${B.en.length}` : ""}`;
  }
  function statsRows(){
    const d = T();
    if(!d.on) return [];
    return [
      ["🏰 Siege: best waves", MAPS.map((m, i) => mapOpen(i) ? `${m.i} ${best(i)}` : "").filter(Boolean).join(" · ")],
      ["🏰 Siege production bonus", `+${Math.round(siegeBonus() * 1000) / 10}%` + (lvl("prod") ? ` · research +${lvl("prod") * 5}%` : "")],
      ["🏰 Geese stopped / bosses / golden", `${fmt(d.kills)} / ${d.bosses} / ${d.golds}`],
      ["🏰 Waves cleared / battles", `${fmt(d.waves)} / ${d.battles}`],
      ["🏰 Eggs (unspent / all-time)", `${fmt(d.eggs)} / ${fmt(d.eggsTotal)}`]
    ];
  }
  /* achievements: ach(id, icon, name, desc, check, secret) from quackonomics.js */
  function achs(ach){
    const d = () => T();
    [[1, "Hold the Line"], [10, "Goose Season"], [25, "Siege Breaker"], [50, "Fortress Pond"], [75, "The Great Wall of Duck"], [100, "Eternal Vigil"]]
      .forEach(([n, name], j) => ach("tdw" + j, "🏰", name, `Clear wave ${n} in the Goose Siege`, () => maxBest() >= n));
    [[100, "Feather Duster"], [1000, "Goose Grinder"], [10000, "Gooseageddon"], [100000, "Flock Off, Forever"]]
      .forEach(([n, name], j) => ach("tdk" + j, "🪿", name, `Stop ${fmt(n)} geese in the siege`, () => d().kills >= n));
    [[1, "Lord of the Honks"], [10, "Boss Rush"], [50, "Boss of Bosses"]]
      .forEach(([n, name], j) => ach("tdb" + j, "👑", name, `Defeat ${n === 1 ? "a siege boss" : n + " siege bosses"}`, () => d().bosses >= n));
    ["Backyard Defender", "Bath Mat Bastion", "Deep Defense", "Lunar Lockdown", "Multiversal Guardian"]
      .forEach((name, i) => ach("tdm" + i, MAPS[i].i, name, `Clear wave 10 on ${MAPS[i].n}`, () => best(i) >= 10));
    [[100, "Nest Egg"], [1000, "Egg Hoarder"], [10000, "Egg Empire"]]
      .forEach(([n, name], j) => ach("tde" + j, "🥚", name, `Earn ${fmt(n)} goose eggs`, () => d().eggsTotal >= n));
    ach("tdall", "🧰", "Full Arsenal", "Build every kind of tower", () => TW.every(t => d().built[t.k]));
    ach("tdmast", "⭐", "Tower Mastery", "Upgrade a tower to level 5", null);
    ach("tdflaw", "🛡️", "Flawless", "Clear wave 20 without losing a single life", () => d().flawless >= 20);
    ach("tdgold", "🌟", "The Goose That Lays", "Stop a golden goose", () => d().golds >= 1);
    ach("tdgold10", "💛", "Golden Harvest", "Stop 10 golden geese", () => d().golds >= 10);
    ach("tdtap", "👊", "Hands-On Defense", "Squeeze geese 500 times in the siege", () => d().taps >= 500);
    ach("tdres", "🧪", "Egghead", "Buy 50 levels of egg research", () => d().resBought >= 50);
    ach("tdbig", "🏙️", "Urban Planner", "Have 30 towers in one battle", () => !!B && B.towers.length >= 30);
    ach("tdfact", "🥖", "Bread Baron", "Run 5 Bread Factories in one battle", () => !!B && B.towers.filter(t => t.ty.kind === "eco").length >= 5, true);
    ach("tdlost", "🪦", "Overrun", "Lose a siege battle. The geese will remember this.", null, true);
    ach("tdpeace", "☮️", "Peace Talks", "Clear a wave with no towers at all, just your bare wings", () => !!B && B.cleared >= 1 && !B.towers.length && B.lostLives === 0 && B.kills > 0, true);
  }

  return {
    init: norm,
    markup, mount, frame, ui, act, tip, offline, badge, chip, statsRows, achs, sync,
    prodMult: () => (1 + .05 * lvl("prod")) * (1 + siegeBonus()),
    clickMult: () => 1 + .1 * lvl("click"),
    costMult: () => 1 - .02 * lvl("cheap"),
    goldMult: () => 1 + .05 * lvl("luck"),
    maxBest, kills: () => T().kills, on: () => T().on,
    stat: key => +T()[key] || 0,                             // a counter of the siege save (waves, bosses, golds, …)
    addEggs: n => { T().eggs += n; T().eggsTotal += n; },    // contract rewards
    resetSel: () => { sel = null; hover = null; }
  };
}
