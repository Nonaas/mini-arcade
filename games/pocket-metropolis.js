"use strict";
/* Pocket Metropolis: an isometric city builder.
 * - The map is a grid of N×N tiles with typed arrays per layer (terrain, trees, roads, zones, building ids).
 *   Buildings live in `blds` (id → object); zone buildings are 1×1, service buildings have a footprint.
 * - Power, water and traffic travel along roads: road tiles form components, a building is fed by the component of
 *   its access road (zone lots reach a road up to 3 tiles away, service buildings need a road touching them).
 * - The simulation runs in days (sim()), with a monthly budget. Growth follows R/C/I/O demand; buildings level up
 *   with land value, services and happiness, and are abandoned without power or water.
 * - Traffic: every few days residents' commutes are routed to the nearest jobs (or out of town over the highway)
 *   with a multi-source BFS over the road graph; the flow per road tile gives congestion and the cars you see.
 * - Drawing: isometric canvas with a camera (pan, zoom steps); building sprites are cached per zoom level.
 * Saved under the store key "metroSave"; the best population under "metropolis". */
games.push({ id:"metropolis", name:"Pocket Metropolis", icon:"🏙️", cat:"Brain", isNew:true,
desc:"Build a city from a highway exit: lay roads, zone homes, shops and industry, keep the power and water flowing and beat the traffic.",
best: v => `Biggest city: ${Number(v).toLocaleString("en-US")} citizens`,
start(root, k){
  const N = 64, NN = N * N, W = 960, H = 600, TW = 64, TH = 32;
  /* ---------- data ---------- */
  // zones: 1 R, 2 dense R, 3 C, 4 dense C, 5 I, 6 offices
  const ZN = [null,
    {key:"R",  name:"Residential", short:"Homes", col:"#4ade80", res:true,  cap:[0, 5, 10, 16]},
    {key:"RH", name:"Dense residential", short:"Apartments", col:"#16a34a", res:true, dense:true, cap:[0, 24, 48, 80]},
    {key:"C",  name:"Commercial", short:"Shops", col:"#60a5fa", cap:[0, 6, 12, 18]},
    {key:"CH", name:"Dense commercial", short:"Malls", col:"#2563eb", dense:true, cap:[0, 24, 40, 60]},
    {key:"I",  name:"Industrial", short:"Industry", col:"#facc15", cap:[0, 10, 16, 24]},
    {key:"O",  name:"Offices", short:"Offices", col:"#22d3ee", dense:true, cap:[0, 20, 40, 64]}];
  // service and utility buildings. r: coverage radius, cov: which coverage field, pw/wt: output, use: power use
  const SV = {
    wind:   {name:"Wind turbine", icon:"🌬️", w:1, h:1, cost:1200, up:40, pw:6, use:0, desc:"6 MW of clean power for the roads it touches."},
    coal:   {name:"Coal plant", icon:"🏭", w:3, h:3, cost:10000, up:400, pw:120, use:0, pol:70, polR:9, desc:"120 MW, but it pollutes the area around it."},
    solar:  {name:"Solar farm", icon:"☀️", w:3, h:3, cost:14000, up:260, pw:70, use:0, desc:"70 MW of clean power."},
    tower:  {name:"Water tower", icon:"🗼", w:1, h:1, cost:900, up:30, wt:6, use:1, desc:"6 units of water for the roads it touches."},
    pump:   {name:"Water pump", icon:"💧", w:2, h:2, cost:4000, up:120, wt:60, use:3, nearWater:true, desc:"60 units of water. Must touch a lake or river."},
    police: {name:"Police station", icon:"🚓", w:2, h:2, cost:3500, up:150, r:11, cov:"police", use:3, desc:"Less crime nearby: happier citizens."},
    fire:   {name:"Fire station", icon:"🚒", w:2, h:2, cost:3500, up:150, r:11, cov:"fire", use:3, desc:"Fires nearby are put out fast."},
    clinic: {name:"Clinic", icon:"🩺", w:2, h:2, cost:4000, up:180, r:10, cov:"health", use:4, desc:"Health care for the neighbourhood."},
    hospital:{name:"Hospital", icon:"🏥", w:3, h:3, cost:15000, up:600, r:20, cov:"health", use:10, desc:"Health care for a large area."},
    school: {name:"School", icon:"🏫", w:2, h:2, cost:5000, up:220, r:11, cov:"edu", use:5, desc:"Educated citizens: homes and industry can level up."},
    univ:   {name:"University", icon:"🎓", w:3, h:3, cost:20000, up:800, r:22, cov:"edu", use:12, eduBoost:1, desc:"Higher education over a large area. Offices love it."},
    landfill:{name:"Landfill", icon:"🗑️", w:3, h:3, cost:4500, up:120, r:18, cov:"garbage", use:2, pol:25, polR:4, desc:"Collects garbage. Smells a bit."},
    recycle:{name:"Recycling center", icon:"♻️", w:2, h:2, cost:12000, up:380, r:22, cov:"garbage", use:4, desc:"Collects garbage without the smell."},
    bus:    {name:"Bus depot", icon:"🚌", w:2, h:2, cost:6000, up:300, r:9, cov:"transit", eff:0.35, use:3, desc:"35% of commuters nearby take the bus."},
    metro:  {name:"Metro station", icon:"🚇", w:2, h:2, cost:18000, up:700, r:14, cov:"transit", eff:0.6, use:8, desc:"60% of commuters nearby take the metro."},
    park:   {name:"Small park", icon:"🌳", w:1, h:1, cost:250, up:8, r:4, cov:"park", use:0, desc:"Raises land value and happiness nearby."},
    plaza:  {name:"Plaza", icon:"⛲", w:2, h:2, cost:1500, up:40, r:6, cov:"park", use:1, desc:"A fountain square. Raises land value nearby."},
    bigpark:{name:"Big park", icon:"🏞️", w:3, h:3, cost:5000, up:120, r:10, cov:"park", use:1, desc:"Lawns and a pond. Big boost to land value."},
    stadium:{name:"Stadium", icon:"🏟️", w:3, h:3, cost:40000, up:1200, use:15, city:6, income:2500, desc:"Everyone is happier (+6) and match days bring in money."},
    spire:  {name:"Sky Spire", icon:"🗽", w:2, h:2, cost:90000, up:1500, use:12, city:8, income:4000, lvCity:10, desc:"A landmark: +8 happiness and +10 land value city-wide, tourists pay."}
  };
  const ROADS = [null, {name:"Street", cost:10, up:0.6, cap:90}, {name:"Avenue", cost:25, up:1.5, cap:240}, {name:"Highway", cost:0, up:0, cap:600}];
  const MILES = [
    {pop:0, name:"Hamlet", unlock:["street", "z1", "z3", "z5", "wind", "tower", "park", "tree", "doze", "dezone"]},
    {pop:120, name:"Village", cash:5000, unlock:["police", "fire", "clinic", "landfill", "pump"]},
    {pop:500, name:"Town", cash:10000, unlock:["school", "coal", "avenue", "plaza", "bus"]},
    {pop:1200, name:"Busy Town", cash:20000, unlock:["z2", "z4", "hospital", "bigpark"]},
    {pop:3000, name:"City", cash:40000, unlock:["z6", "solar", "univ", "recycle"]},
    {pop:6500, name:"Big City", cash:75000, unlock:["metro", "stadium"]},
    {pop:12000, name:"Metropolis", cash:120000, unlock:["spire"]},
    {pop:25000, name:"Megacity", cash:200000, unlock:[]}
  ];
  const CATS = [
    {id:"roads", name:"Roads", icon:"🛣️", tools:["street", "avenue"]},
    {id:"zones", name:"Zones", icon:"🏘️", tools:["z1", "z2", "z3", "z4", "z5", "z6", "dezone"]},
    {id:"util", name:"Power & water", icon:"⚡", tools:["wind", "coal", "solar", "tower", "pump"]},
    {id:"serv", name:"Services", icon:"🚒", tools:["police", "fire", "clinic", "hospital", "school", "univ", "landfill", "recycle"]},
    {id:"trans", name:"Transit", icon:"🚌", tools:["bus", "metro"]},
    {id:"parks", name:"Parks & landmarks", icon:"🌳", tools:["park", "plaza", "bigpark", "tree", "stadium", "spire"]},
    {id:"doze", name:"Bulldoze", icon:"🚜", tools:["doze"]}
  ];
  const TOOLS = {
    street:{name:"Street", icon:"➖", kind:"road", road:1, desc:"$10 a tile (bridges ×4). Power and water travel along roads."},
    avenue:{name:"Avenue", icon:"🟰", kind:"road", road:2, desc:"$25 a tile. Carries almost three times the traffic of a street."},
    dezone:{name:"Dezone", icon:"✖️", kind:"rect", desc:"Removes zoning (and what grew on it)."},
    tree:{name:"Plant trees", icon:"🌲", kind:"rect", desc:"$15 a tree. Trees soak up pollution and raise land value."},
    doze:{name:"Bulldoze", icon:"🚜", kind:"rect", desc:"Drag over anything to demolish it. The highway stays."}
  };
  for(let z = 1; z <= 6; z++) TOOLS["z" + z] = {name:ZN[z].name, icon:["", "🏠", "🏢", "🏪", "🏬", "🏭", "💼"][z], kind:"zone", zone:z,
    desc:["", "Houses. Zoning is free; homes grow when people want to move in.", "Apartment towers for many more people.",
      "Shops: jobs, and somewhere to spend money.", "Malls and department stores.", "Factories: lots of jobs, some pollution.",
      "Clean office jobs. They need well-educated citizens."][z]};
  for(const key in SV) TOOLS[key] = {name:SV[key].name, icon:SV[key].icon, kind:"bld", desc:SV[key].desc};
  const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const SPEEDS = [0, 0.55, 0.26, 0.1];   // seconds per day
  const COVS = ["police", "fire", "health", "edu", "garbage", "park", "transit"];
  const ZL = [0.35, 0.5, 0.7, 1, 1.4, 2];

  /* ---------- state ---------- */
  let ter, tree, road, zone, bid, blds, nextId, S;
  // derived (recomputed, never saved)
  let comp, outComp, access, cov = {}, pol, lv, flow, commuteOf, dirtyRoads = true, dirtyCov = true, candidates = null;
  let carPaths = [], cars = [], parts = [], msgs = [];
  for(const c of COVS) cov[c] = new Float32Array(NN);
  pol = new Float32Array(NN); lv = new Float32Array(NN); flow = new Float32Array(NN);

  const idx = (x, y) => y * N + x, inb = (x, y) => x >= 0 && y >= 0 && x < N && y < N;
  const fmt = n => Math.round(n).toLocaleString("en-US"), money = n => (n < 0 ? "-$" : "$") + fmt(Math.abs(n));
  function mulberry(a){ return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

  function newState(seed){
    return {v:1, seed, money:40000, day:0, tax:{R:9, C:9, I:9}, mile:0, goals:0, unlocked:[...MILES[0].unlock],
      cam:{x:0, y:0, z:3}, demand:{R:60, C:0, I:0, O:0}, hist:[], last:{inc:{}, exp:{}, net:0}, msgs:[], best:0, speed:1, overlay:"none"};
  }
  /* terrain: value noise lakes, a meandering river, forests; a highway comes in from the west edge */
  function generate(seed){
    const rand = mulberry(seed);
    const grid = n => { const g = []; for(let i = 0; i <= n; i++){ g.push([]); for(let j = 0; j <= n; j++) g[i].push(rand()); } return g; };
    const g1 = grid(8), g2 = grid(16), g3 = grid(10);
    const sm = t => t * t * (3 - 2 * t);
    const noise = (g, n, x, y) => { const fx = x / N * n, fy = y / N * n, ix = Math.floor(fx), iy = Math.floor(fy), tx = sm(fx - ix), ty = sm(fy - iy);
      const a = g[iy][ix], b = g[iy][ix + 1], c = g[iy + 1][ix], d = g[iy + 1][ix + 1]; return a + (b - a) * tx + (c - a) * ty + (a - b - c + d) * tx * ty; };
    ter = new Uint8Array(NN); tree = new Uint8Array(NN); road = new Uint8Array(NN); zone = new Uint8Array(NN); bid = new Int32Array(NN);
    blds = new Map(); nextId = 1;
    for(let y = 0; y < N; y++) for(let x = 0; x < N; x++){
      const n = noise(g1, 8, x, y) * 0.7 + noise(g2, 16, x, y) * 0.3, edge = Math.min(x, y, N - 1 - x, N - 1 - y);
      if(n > 0.66 && edge > 2) ter[idx(x, y)] = 1;
    }
    // river from the north edge to the south edge
    let rx = 18 + Math.floor(rand() * (N - 36)), dir = 0;
    for(let y = 0; y < N; y++){
      dir = clamp(dir + (rand() - 0.5) * 0.9, -1, 1); rx = clamp(Math.round(rx + dir), 14, N - 10);
      for(let dx = 0; dx < 2 + (y % 7 < 3 ? 1 : 0); dx++) ter[idx(rx + dx, y)] = 1;
    }
    for(let y = 0; y < N; y++) for(let x = 0; x < N; x++){
      const i = idx(x, y); if(ter[i]) continue;
      for(const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if(inb(x + dx, y + dy) && ter[idx(x + dx, y + dy)] === 1){ ter[i] = 2; break; }
      if(!ter[i] && noise(g3, 10, x, y) > 0.6 && rand() < 0.85) tree[i] = 1 + Math.floor(rand() * 3);
    }
    // highway: row HY from the west edge, with clear land around its end
    const HY = N >> 1;
    for(let x = 0; x < 12; x++){ const i = idx(x, HY); road[i] = 3; tree[i] = 0; }
    for(let y = HY - 6; y <= HY + 6; y++) for(let x = 4; x < 22; x++){ const i = idx(x, y); tree[i] = 0; if(ter[i] === 1 && x < 20) ter[i] = 0; }
    for(let y = HY - 6; y <= HY + 6; y++) for(let x = 4; x < 22; x++){ const i = idx(x, y); if(ter[i] === 2){ let w = false; for(const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if(inb(x + dx, y + dy) && ter[idx(x + dx, y + dy)] === 1) w = true; if(!w) ter[i] = 0; } }
    S.cam = {x:(11 - HY) * 32, y:(11 + HY) * 16, z:3};
    dirtyRoads = dirtyCov = true; candidates = null;
  }
  const HWY = () => idx(0, N >> 1);

  /* ---------- save / load ---------- */
  const enc = a => Array.from(a, v => String.fromCharCode(48 + v)).join(""), dec = (s, T) => { const a = new T(NN); for(let i = 0; i < NN; i++) a[i] = s.charCodeAt(i) - 48; return a; };
  const BKEYS = ["id", "k", "z", "t", "x", "y", "w", "h", "lvl", "v", "age", "happy", "ab", "fire", "noPow", "noWat", "bad", "built"];
  function save(){
    try{
      S.msgs = msgs.slice(-6).map(m => ({t:m.t, day:m.day}));
      const b = [...blds.values()].map(o => BKEYS.map(key => o[key] === undefined ? null : o[key]));
      store.set("metroSave", {S, ter:enc(ter), tree:enc(tree), road:enc(road), zone:enc(zone), b, nextId});
    }catch(e){}
  }
  function load(){
    const d = store.get("metroSave", null);
    if(!d || !d.S || d.S.v !== 1 || !d.ter || d.ter.length !== NN) return false;
    try{
      S = Object.assign(newState(d.S.seed), d.S);
      ter = dec(d.ter, Uint8Array); tree = dec(d.tree, Uint8Array); road = dec(d.road, Uint8Array); zone = dec(d.zone, Uint8Array);
      bid = new Int32Array(NN); blds = new Map(); nextId = d.nextId || 1;
      for(const arr of d.b){ const o = {}; BKEYS.forEach((key, i) => { if(arr[i] !== null) o[key] = arr[i]; }); addBld(o); }
      msgs = (S.msgs || []).map(m => ({t:m.t, day:m.day, age:99}));
      dirtyRoads = dirtyCov = true; candidates = null;
      return true;
    }catch(e){ return false; }
  }
  function addBld(o){
    blds.set(o.id, o);
    for(let y = o.y; y < o.y + o.h; y++) for(let x = o.x; x < o.x + o.w; x++) bid[idx(x, y)] = o.id;
    return o;
  }
  function removeBld(o){
    blds.delete(o.id);
    for(let y = o.y; y < o.y + o.h; y++) for(let x = o.x; x < o.x + o.w; x++) if(bid[idx(x, y)] === o.id) bid[idx(x, y)] = 0;
    dirtyCov = true; candidates = null;
  }

  /* ---------- networks ---------- */
  let nearWater = new Uint8Array(NN);
  function terrainDerived(){
    nearWater = new Uint8Array(NN);
    for(let y = 0; y < N; y++) for(let x = 0; x < N; x++) if(ter[idx(x, y)] === 1)
      for(let dy = -3; dy <= 3; dy++) for(let dx = -3; dx <= 3; dx++) if(inb(x + dx, y + dy)) nearWater[idx(x + dx, y + dy)] = 1;
  }
  const isSvc = o => o.k === "s";
  function svcRoad(o){
    for(let y = o.y - 1; y <= o.y + o.h; y++) for(let x = o.x - 1; x <= o.x + o.w; x++){
      if(!inb(x, y) || (x >= o.x && x < o.x + o.w && y >= o.y && y < o.y + o.h)) continue;
      if((x === o.x - 1 || x === o.x + o.w) && (y === o.y - 1 || y === o.y + o.h)) continue;   // corners don't touch
      if(road[idx(x, y)]) return idx(x, y);
    }
    return -1;
  }
  function rebuildRoads(){
    comp = new Int32Array(NN).fill(-1); let c = 0;
    for(let i = 0; i < NN; i++){
      if(!road[i] || comp[i] >= 0) continue;
      const q = [i]; comp[i] = c;
      while(q.length){ const j = q.pop(), x = j % N, y = (j / N) | 0;
        for(const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]){ if(!inb(x + dx, y + dy)) continue; const n = idx(x + dx, y + dy); if(road[n] && comp[n] < 0){ comp[n] = c; q.push(n); } } }
      c++;
    }
    outComp = road[HWY()] ? comp[HWY()] : -2;
    // zone lots reach the nearest road up to 3 tiles away (over land)
    access = new Int32Array(NN).fill(-1); const dist = new Int8Array(NN).fill(-1), q = [];
    for(let i = 0; i < NN; i++) if(road[i]){ access[i] = i; dist[i] = 0; q.push(i); }
    for(let h = 0; h < q.length; h++){ const j = q[h], x = j % N, y = (j / N) | 0; if(dist[j] >= 3) continue;
      for(const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]){ if(!inb(x + dx, y + dy)) continue; const n = idx(x + dx, y + dy);
        if(dist[n] < 0 && ter[n] !== 1){ dist[n] = dist[j] + 1; access[n] = access[j]; q.push(n); } } }
    for(const o of blds.values()) if(isSvc(o)) o.road = svcRoad(o);
    dirtyRoads = false; candidates = null; trafficDue = 0;
  }
  const roadOf = o => isSvc(o) ? o.road : access[idx(o.x, o.y)];
  const capOf = o => o.ab ? 0 : ZN[o.z].cap[o.lvl];
  const useOf = o => isSvc(o) ? SV[o.t].use : o.ab ? 0 : Math.ceil(ZN[o.z].cap[o.lvl] / (o.z === 5 ? 3.5 : 5));
  const watUseOf = o => isSvc(o) ? Math.ceil(SV[o.t].use / 2) : o.ab ? 0 : Math.ceil(ZN[o.z].cap[o.lvl] / 5);

  let util = {pw:0, pwUse:0, wt:0, wtUse:0};
  function utilities(){
    const ps = new Map(), ws = new Map(), add = (m, c, v) => m.set(c, (m.get(c) || 0) + v);
    util = {pw:0, pwUse:0, wt:0, wtUse:0};
    for(const o of blds.values()){
      if(!isSvc(o)) continue; const d = SV[o.t]; if(o.road < 0) continue;
      if(d.pw){ add(ps, comp[o.road], d.pw); util.pw += d.pw; }
      if(d.wt){ add(ws, comp[o.road], d.wt); util.wt += d.wt; }
    }
    for(const o of [...blds.values()].sort((a, b) => a.id - b.id)){
      const r = roadOf(o), c = r >= 0 ? comp[r] : -9, u = useOf(o), wu = watUseOf(o);
      util.pwUse += u; util.wtUse += wu;
      if(u === 0) o.pow = r >= 0 || isSvc(o); else if(r >= 0 && (ps.get(c) || 0) >= u){ ps.set(c, ps.get(c) - u); o.pow = true; } else o.pow = false;
      if(wu === 0) o.wat = true; else if(r >= 0 && (ws.get(c) || 0) >= wu){ ws.set(c, ws.get(c) - wu); o.wat = true; } else o.wat = false;
    }
  }
  const working = o => isSvc(o) ? o.road >= 0 && o.pow : !o.ab && o.pow && o.wat;
  let cityBonus = 0, cityLv = 0, cityIncome = 0;
  function coverage(){
    for(const c of COVS) cov[c].fill(0);
    pol.fill(0); cityBonus = 0; cityLv = 0; cityIncome = 0;
    const stamp = (cx, cy, r, f) => {
      for(let y = Math.max(0, Math.floor(cy - r)); y <= Math.min(N - 1, Math.ceil(cy + r)); y++)
        for(let x = Math.max(0, Math.floor(cx - r)); x <= Math.min(N - 1, Math.ceil(cx + r)); x++){
          const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy); if(d <= r) f(idx(x, y), d / r);
        }
    };
    for(const o of blds.values()){
      const cx = o.x + o.w / 2, cy = o.y + o.h / 2;
      if(isSvc(o)){
        const d = SV[o.t], on = working(o);
        if(d.pol && on) stamp(cx, cy, d.polR, (i, f) => pol[i] += d.pol * (1 - f));
        if(!on) continue;
        if(d.cov){ const eff = d.eff || 1, field = cov[d.cov]; stamp(cx, cy, d.r, (i, f) => { const v = Math.min(1, 1.25 - f) * eff; if(v > field[i]) field[i] = v; }); }
        if(d.city){ cityBonus += d.city; cityIncome += d.income || 0; cityLv += d.lvCity || 0; }
      } else if(o.z === 5 && !o.ab) stamp(cx, cy, 5, (i, f) => pol[i] += (10 + 6 * o.lvl) * (1 - f));
    }
    for(let y = 0; y < N; y++) for(let x = 0; x < N; x++) if(tree[idx(x, y)])
      for(let dy = -1; dy <= 1; dy++) for(let dx = -1; dx <= 1; dx++) if(inb(x + dx, y + dy)) pol[idx(x + dx, y + dy)] -= 3;
    for(let i = 0; i < NN; i++){
      pol[i] = clamp(pol[i], 0, 100);
      let v = 18 + cov.park[i] * 28 + (cov.police[i] + cov.fire[i] + cov.health[i] + cov.edu[i]) * 6 + nearWater[i] * 12 + cov.transit[i] * 8 + cityLv - pol[i] * 0.7;
      const a = access ? access[i] : -1; if(a >= 0 && flow[a] > ROADS[road[a]].cap * 1.2) v -= 8;
      lv[i] = clamp(v, 0, 100);
    }
    dirtyCov = false;
  }

  /* ---------- traffic ---------- */
  let trafficDue = 0, traffic = {total:0, jam:0, transit:0};
  function bfsFrom(sources){
    const dist = new Int32Array(NN).fill(-1), par = new Int32Array(NN).fill(-1), q = [];
    for(const s of sources) if(dist[s] < 0){ dist[s] = 0; q.push(s); }
    for(let h = 0; h < q.length; h++){ const j = q[h], x = j % N, y = (j / N) | 0;
      for(const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]){ if(!inb(x + dx, y + dy)) continue; const n = idx(x + dx, y + dy);
        if(road[n] && dist[n] < 0){ dist[n] = dist[j] + 1; par[n] = j; q.push(n); } } }
    return {dist, par};
  }
  function walk(B, from){ const p = [from]; let j = from, g = 0; while(B.dist[j] > 0 && g++ < 400){ j = B.par[j]; p.push(j); } return p; }
  function trafficSim(){
    flow.fill(0); commuteOf = new Map(); const paths = [];
    const jobSrc = [], st = stats();
    for(const o of blds.values()) if(!isSvc(o) && !ZN[o.z].res && working(o)){ const r = roadOf(o); if(r >= 0) jobSrc.push(r); }
    const J = bfsFrom(jobSrc), O = road[HWY()] ? bfsFrom([HWY()]) : null;
    const share = st.workers ? Math.min(1, st.jobs / st.workers) : 1;
    let total = 0, transit = 0;
    const addPath = (p, amt, truck) => { for(const j of p) flow[j] += amt; total += amt * p.length; if(p.length > 2) paths.push({p, w:amt * p.length, truck}); };
    const resPaths = [];
    for(const o of blds.values()){
      if(isSvc(o) || o.ab) continue; const r = roadOf(o); if(r < 0) continue;
      const i = idx(o.x, o.y), cap = capOf(o);
      if(ZN[o.z].res){
        const workers = cap * 0.6, t = cov.transit[i], cars = workers * 0.7 * (1 - t);   // 30% walk, cycle or work from home transit += workers * t;
        if(J.dist[r] >= 0){ const p = walk(J, r); addPath(p, cars * share, false); resPaths.push([o, p]); }
        if(O && O.dist[r] >= 0 && share < 1) addPath(walk(O, r), cars * (1 - share), false);
      } else if(O && O.dist[r] >= 0 && working(o)) addPath(walk(O, r), cap * (o.z === 5 ? 0.18 : 0.07), true);
    }
    let jam = 0, roadsN = 0;
    for(let i = 0; i < NN; i++) if(road[i]){ roadsN++; if(flow[i] > ROADS[road[i]].cap) jam++; }
    for(const [o, p] of resPaths){
      let s = 0; for(const j of p) s += clamp((flow[j] / ROADS[road[j]].cap - 0.8) / 1.2, 0, 1);
      commuteOf.set(o.id, p.length ? s / p.length : 0);
    }
    paths.sort((a, b) => b.w - a.w); carPaths = paths.slice(0, 160);
    traffic = {total, jam: roadsN ? jam / roadsN : 0, transit, cars: Math.min(150, Math.round(total / 24))};
    cars = cars.filter(c => c.p.every(j => road[j]));
  }

  /* ---------- statistics ---------- */
  function stats(){
    let pop = 0, cJobs = 0, iJobs = 0, oJobs = 0, hap = 0, hw = 0, edu = 0, ab = 0, n = 0;
    for(const o of blds.values()){
      if(isSvc(o)) continue; n++; if(o.ab){ ab++; continue; }
      const cap = ZN[o.z].cap[o.lvl], i = idx(o.x, o.y);
      if(ZN[o.z].res){ pop += cap; edu += cap * cov.edu[i]; } else if(o.z <= 4) cJobs += cap; else if(o.z === 5) iJobs += cap; else oJobs += cap;
      hap += (o.happy || 50) * cap; hw += cap;
    }
    const jobs = cJobs + iJobs + oJobs, workers = pop * 0.6;
    return {pop, workers, jobs, cJobs, iJobs, oJobs, happy: hw ? hap / hw : 50, edu: pop ? edu / pop : 0, ab, n,
      unemp: workers ? Math.max(0, workers - jobs) / workers : 0};
  }
  let ST = {pop:0, workers:0, jobs:0, cJobs:0, iJobs:0, oJobs:0, happy:50, edu:0, ab:0, n:0, unemp:0};

  /* ---------- simulation ---------- */
  const unlocked = t => S.unlocked.includes(t);
  function happiness(o){
    const i = idx(o.x, o.y), z = ZN[o.z], res = z.res, ind = o.z === 5;
    const f = {};
    f.power = o.pow ? 0 : -30; f.water = o.wat ? 0 : -30;
    f.police = cov.police[i] * 8; f.fire = cov.fire[i] * 6; f.health = cov.health[i] * (res ? 8 : 3);
    f.school = cov.edu[i] * (res ? 8 : 2);
    f.garbage = S.mile >= 1 ? (cov.garbage[i] - 1) * 12 : 0;
    f.parks = cov.park[i] * (ind ? 4 : 12);
    f.pollution = -pol[i] * (res ? 0.5 : ind ? 0.08 : 0.3);
    f.traffic = res ? -(commuteOf && commuteOf.get(o.id) || 0) * 22 : 0;
    f.taxes = -(S.tax[res ? "R" : o.z <= 4 ? "C" : "I"] - 9) * 2.5;
    f.city = cityBonus;
    let v = 55; for(const key in f) v += f[key];
    return {v: clamp(v, 0, 100), f};
  }
  const NEED = {res:{happy:[0, 55, 68], lv:[0, 28, 52], edu:[0, 0.25, 0.55]}, com:{happy:[0, 55, 68], lv:[0, 30, 55]},
    ind:{happy:[0, 50, 60], cityEdu:[0, 0.25, 0.5]}, off:{happy:[0, 55, 70], lv:[0, 35, 60], edu:[0, 0.4, 0.7]}};
  const needOf = o => ZN[o.z].res ? NEED.res : o.z <= 4 ? NEED.com : o.z === 5 ? NEED.ind : NEED.off;
  function canLevel(o){
    if(o.lvl >= 3) return false;
    const n = needOf(o), i = idx(o.x, o.y), L = o.lvl;
    if((o.happy || 0) < n.happy[L]) return false;
    if(n.lv && lv[i] < n.lv[L]) return false;
    if(n.edu && cov.edu[i] < n.edu[L]) return false;
    if(n.cityEdu && ST.edu < n.cityEdu[L]) return false;
    return true;
  }
  function demandClass(z){ return z <= 2 ? "R" : z <= 4 ? "C" : z === 5 ? "I" : "O"; }
  function demand(){
    const s = ST, D = S.demand;
    const R = 30 + (s.jobs + 40 - s.workers) / Math.max(20, s.workers) * 100 - (S.tax.R - 9) * 5 + (s.happy - 50) * 0.6;
    const cWant = s.pop * 0.22 + 8, C = (cWant - s.cJobs) / Math.max(20, s.pop * 0.22) * 100 - (S.tax.C - 9) * 5;
    const ioWant = s.workers - Math.min(s.cJobs, cWant) + 10, IO = (ioWant - s.iJobs - s.oJobs) / Math.max(20, ioWant) * 100 - (S.tax.I - 9) * 5;
    const share = unlocked("z6") ? clamp(s.edu * 0.8, 0, 0.6) : 0;
    const T = {R, C, I: IO * (1 - share * 0.8), O: unlocked("z6") ? IO * (0.2 + share) : 0};
    for(const key in T) D[key] = clamp(D[key] * 0.85 + clamp(T[key], -100, 100) * 0.15, -100, 100);
  }
  function lots(){
    if(candidates) return candidates;
    candidates = [[], [], [], [], [], [], []];
    for(let i = 0; i < NN; i++) if(zone[i] && !bid[i] && !road[i] && ter[i] !== 1) candidates[zone[i]].push(i);
    return candidates;
  }
  function grow(){
    const L = lots();
    for(let z = 1; z <= 6; z++){
      const d = S.demand[demandClass(z)]; if(d <= 0 || !L[z].length) continue;
      const tries = 1 + Math.floor(d / 18);
      for(let t = 0; t < tries; t++){
        const list = L[z], k2 = rnd(list.length), i = list[k2];
        if(bid[i] || zone[i] !== z){ list.splice(k2, 1); if(!list.length) break; continue; }
        const a = access[i]; if(a < 0 || comp[a] !== outComp) continue;
        if(Math.random() > d / 100 * 0.6) continue;
        tree[i] = 0; list.splice(k2, 1);
        addBld({id: nextId++, k:"z", z, x: i % N, y: (i / N) | 0, w:1, h:1, lvl:1, v: rnd(4), age:0, happy:60, ab:0, fire:0, noPow:0, noWat:0, bad:0, built:S.day});
        dirtyCov = true;
        if(!S.firstHome && ZN[z].res){ S.firstHome = 1; say("🏠 The first family moved in! Keep an eye on the ⚡ and 💧 icons."); }
        if(!list.length) break;
      }
    }
  }
  let lastWarn = {};
  const warn = (key, text, every = 30) => { if(S.day - (lastWarn[key] ?? -999) >= every){ lastWarn[key] = S.day; say(text); } };
  function burn(o, text){
    removeBld(o); burst(o.x + 0.5, o.y + 0.5, 0, ["#555", "#777", "#f97316"], 30, 1.5);
    if(text) say(text);
  }
  function dayTick(){
    S.day++;
    if(dirtyRoads) rebuildRoads();
    utilities();
    if(dirtyCov || S.day % 10 === 0) coverage();
    if(--trafficDue <= 0){ trafficSim(); trafficDue = 4; }
    ST = stats();
    let noPow = 0, noWat = 0, fires = 0;
    for(const o of [...blds.values()]){
      if(isSvc(o)) continue;
      o.age++;
      if(o.ab){ if(++o.bad > 60){ removeBld(o); } continue; }
      o.noPow = o.pow ? 0 : o.noPow + 1; o.noWat = o.wat ? 0 : o.noWat + 1;
      if(!o.pow) noPow++; if(!o.wat) noWat++;
      const h = happiness(o); o.happy = (o.happy ?? 55) * 0.8 + h.v * 0.2;
      o.bad = o.happy < 18 ? o.bad + 1 : Math.max(0, o.bad - 1);
      if(o.noPow > 40 || o.noWat > 40 || o.bad > 70){
        o.ab = 1; o.bad = 0; o.fire = 0; dirtyCov = true;
        warn("ab", o.noPow > 40 ? "🏚️ People are leaving buildings that have no power." : o.noWat > 40 ? "🏚️ People are leaving buildings that have no water." : "🏚️ Unhappy citizens are moving away.", 20);
        continue;
      }
      const i = idx(o.x, o.y), fc = cov.fire[i];
      if(o.fire > 0){
        fires++; o.fire -= fc >= 0.25 ? 3 : 1;
        if(o.fire <= 0){
          if(fc >= 0.25){ o.fire = 0; warn("saved", "🚒 Firefighters put out a fire.", 10); }
          else { burn(o, "🔥 A building burned down. Fire stations stop that."); continue; }
        } else if(fc < 0.25 && Math.random() < 0.06){
          const [dx, dy] = [[1, 0], [-1, 0], [0, 1], [0, -1]][rnd(4)], n = inb(o.x + dx, o.y + dy) ? blds.get(bid[idx(o.x + dx, o.y + dy)]) : null;
          if(n && !isSvc(n) && !n.ab && !n.fire) n.fire = 10;
        }
      } else if(S.mile >= 1 && Math.random() < (fc < 0.25 ? 0.0008 : 0.00008) * (o.z === 5 ? 2 : 1)){
        o.fire = 10; warn("fire", "🔥 Fire! Buildings without a fire station nearby burn down.", 8);
      }
      if(o.age > 25 && Math.random() < 0.035 && canLevel(o)){ o.lvl++; dirtyCov = true; if(o.lvl === 3) burst(o.x + 0.5, o.y + 0.5, 30, ["#fde047", "#fff"], 10, 0.8); }
    }
    if(noPow) warn("pow", `⚡ ${noPow} building${noPow > 1 ? "s have" : " has"} no power. Build power next to their roads.`, 25);
    if(noWat) warn("wat", `💧 ${noWat} building${noWat > 1 ? "s have" : " has"} no water. Build water towers or a pump next to their roads.`, 25);
    if(traffic.jam > 0.12 && ST.pop > 300) warn("jam", "🚗 Traffic jams! Add avenues, more routes, or a bus depot.", 60);
    if(S.mile >= 1 && ST.pop > 200){ let un = 0; for(const o of blds.values()) if(!isSvc(o) && cov.garbage[idx(o.x, o.y)] < 0.2) un++; if(un > 10) warn("trash", "🗑️ Garbage is piling up. Build a landfill.", 60); }
    demand(); grow();
    if(S.day % 30 === 0) month();
    milestones(); goals();
    if(ST.pop > S.best){ S.best = ST.pop; if(ST.pop > store.get("metropolis", 0)) store.set("metropolis", ST.pop); }
  }
  function budget(){
    const inc = {}, exp = {};
    const tx = S.tax;
    inc["Residential tax"] = ST.pop * tx.R / 100 * 18;
    inc["Commercial tax"] = ST.cJobs * tx.C / 100 * 20;
    inc["Industrial tax"] = ST.iJobs * tx.I / 100 * 16 + ST.oJobs * tx.I / 100 * 24;
    if(cityIncome) inc["Tourism"] = cityIncome;
    let roads = 0; for(let i = 0; i < NN; i++) if(road[i]) roads += ROADS[road[i]].up * (ter[i] === 1 ? 2 : 1);
    exp["Roads"] = roads;
    const groups = {Power:["wind", "coal", "solar"], Water:["tower", "pump"], Safety:["police", "fire"], Health:["clinic", "hospital"],
      Education:["school", "univ"], Garbage:["landfill", "recycle"], Transit:["bus", "metro"], "Parks & landmarks":["park", "plaza", "bigpark", "stadium", "spire"]};
    for(const o of blds.values()) if(isSvc(o)){ const g = Object.keys(groups).find(key => groups[key].includes(o.t)); exp[g] = (exp[g] || 0) + SV[o.t].up; }
    const tIn = Object.values(inc).reduce((a, b) => a + b, 0), tOut = Object.values(exp).reduce((a, b) => a + b, 0);
    return {inc, exp, net: tIn - tOut, tIn, tOut};
  }
  function month(){
    const b = budget(); S.money += b.net; S.last = b;
    S.hist.push([Math.round(ST.pop), Math.round(S.money)]); if(S.hist.length > 120) S.hist.shift();
    if(S.money < 0) warn("broke", "💸 The city is in debt! Raise taxes or cut services until the balance is positive.", 30);
    if(budgetOpen) renderBudget();
  }
  function milestones(){
    while(S.mile + 1 < MILES.length && ST.pop >= MILES[S.mile + 1].pop){
      const m = MILES[++S.mile];
      S.unlocked.push(...m.unlock); S.money += m.cash || 0;
      say(`🎉 ${m.name}! ${fmt(m.pop)} citizens. +${money(m.cash)}` + (m.unlock.length ? ` · new: ${m.unlock.map(t => TOOLS[t].name).join(", ")}` : ""));
      sfx.win();
      if(m.name === "City") award("metroCity");
      if(m.name === "Metropolis") award("metroMega");
      renderTools(); renderGoals();
    }
  }
  const GOALS = [
    {t:"Build a street that connects to the highway (Roads).", done: () => { let n = 0; for(let i = 0; i < NN; i++) if(road[i] && road[i] < 3 && comp && comp[i] === outComp) n++; return n >= 3; }},
    {t:"Zone homes (green) along your street. Zoning is free.", done: () => count(z => z <= 2) >= 6},
    {t:"Build a wind turbine touching a road (Power & water).", done: () => [...blds.values()].some(o => o.t === "wind" && o.road >= 0)},
    {t:"Build a water tower touching a road.", done: () => [...blds.values()].some(o => o.t === "tower" && o.road >= 0)},
    {t:"Zone shops (blue) and industry (yellow) for jobs.", done: () => count(z => z === 3 || z === 4) >= 4 && count(z => z === 5) >= 4},
    {t:"Grow to 120 citizens. Watch the R / C / I demand bars.", done: () => ST.pop >= 120}
  ];
  const count = f => { let n = 0; for(let i = 0; i < NN; i++) if(zone[i] && f(zone[i])) n++; return n; };
  function goals(){
    let changed = false;
    while(S.goals < GOALS.length && GOALS[S.goals].done()){ S.goals++; changed = true; sound.tone(660, .12, "triangle", .04, 990); }
    if(changed){ if(S.goals === GOALS.length){ say("✅ Tutorial done! Grow your town to unlock more buildings."); S.money += 3000; } renderGoals(); }
  }

  /* ---------- drawing ---------- */
  const zoomOf = () => ZL[S.cam.z];
  function toScreen(wx, wy){ const z = zoomOf(); return [(wx - S.cam.x) * z + W / 2, (wy - S.cam.y) * z + H / 2]; }
  const tileTop = (x, y) => toScreen((x - y) * 32, (x + y) * 16);
  const tilePt = (x, y, h = 0) => { const [sx, sy] = toScreen((x - y) * 32, (x + y) * 16); return [sx, sy - h * zoomOf()]; };
  function pick(sx, sy){
    const z = zoomOf(), wx = (sx - W / 2) / z + S.cam.x, wy = (sy - H / 2) / z + S.cam.y;
    return [Math.floor((wy / 16 + wx / 32) / 2), Math.floor((wy / 16 - wx / 32) / 2)];
  }
  function shade(hex, f){
    const n = parseInt(hex.slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255, m = v => clamp(Math.round(f > 1 ? v + (255 - v) * (f - 1) : v * f), 0, 255);
    return `rgb(${m(r)},${m(g)},${m(b)})`;
  }
  function poly(c, pts, fill){ c.beginPath(); c.moveTo(pts[0][0], pts[0][1]); for(let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]); c.closePath(); c.fillStyle = fill; c.fill(); }
  function diamond(c, x, y, fill, inset = 0){
    const a = tilePt(x + inset, y + inset), b = tilePt(x + 1 - inset, y + inset), d = tilePt(x + 1 - inset, y + 1 - inset), e = tilePt(x + inset, y + 1 - inset);
    poly(c, [a, b, d, e], fill);
  }

  /* sprites: drawn once per zoom level into an offscreen canvas; anchor = the footprint's top corner.
     Light comes from the left: the +y face is lit, the +x face is in shade, shadows fall towards +x. */
  let sprites = new Map(), spriteZoom = -1;
  const hashStr = s => { let h = 2166136261; for(let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };
  function sprite(key, fw, fh, maxH, draw){
    if(spriteZoom !== S.cam.z){ sprites.clear(); spriteZoom = S.cam.z; }
    let s = sprites.get(key); if(s) return s;
    const z = zoomOf(), pad = Math.ceil(30 * z) + 2;
    const w = Math.ceil((fw + fh) * 32 * z) + pad * 2, h = Math.ceil((fw + fh) * 16 * z + maxH * z) + 10 + pad;
    const cv2 = document.createElement("canvas"); cv2.width = w; cv2.height = h;
    const ax = fh * 32 * z + pad, ay = maxH * z + 8, c2 = cv2.getContext("2d");
    const P = (x, y, hh = 0) => [ax + (x - y) * 32 * z, ay + (x + y) * 16 * z - hh * z];
    c2.lineJoin = "round";
    draw(c2, P, z, mulberry(hashStr(key)));
    s = {cv: cv2, ax, ay}; sprites.set(key, s); return s;
  }
  const grayOf = hex => { const n = parseInt(hex.slice(1), 16), l = Math.round(((n >> 16) * .3 + ((n >> 8) & 255) * .59 + (n & 255) * .11) * .78), h = l.toString(16).padStart(2, "0"); return "#" + h + h + h; };
  const fy = (c, P, y, a, b, h0, h1, col) => poly(c, [P(a, y, h0), P(b, y, h0), P(b, y, h1), P(a, y, h1)], col);   // quad on a +y face
  const fx = (c, P, x, a, b, h0, h1, col) => poly(c, [P(x, a, h0), P(x, b, h0), P(x, b, h1), P(x, a, h1)], col);   // quad on a +x face
  const flat = (c, P, x0, y0, x1, y1, h, col) => poly(c, [P(x0, y0, h), P(x1, y0, h), P(x1, y1, h), P(x0, y1, h)], col);
  function line(c, pts, col, w){ c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(...pts[0]); for(let i = 1; i < pts.length; i++) c.lineTo(...pts[i]); c.stroke(); }
  function box(c, P, x0, y0, x1, y1, h0, h1, col, topCol, edge = true){
    poly(c, [P(x0, y1, h0), P(x1, y1, h0), P(x1, y1, h1), P(x0, y1, h1)], shade(col, 0.86));
    poly(c, [P(x1, y0, h0), P(x1, y1, h0), P(x1, y1, h1), P(x1, y0, h1)], shade(col, 0.66));
    poly(c, [P(x0, y0, h1), P(x1, y0, h1), P(x1, y1, h1), P(x0, y1, h1)], topCol || shade(col, 1.1));
    if(edge && h1 - h0 > 3){
      const ao = Math.min(4, (h1 - h0) * .3);
      fy(c, P, y1, x0, x1, h0, h0 + ao, "rgba(0,0,0,.13)"); fx(c, P, x1, y0, y1, h0, h0 + ao, "rgba(0,0,0,.13)");
      c.strokeStyle = "rgba(255,255,255,.3)"; c.lineWidth = 1; c.beginPath(); c.moveTo(...P(x0, y1, h1)); c.lineTo(...P(x1, y1, h1)); c.lineTo(...P(x1, y0, h1)); c.stroke();
      c.strokeStyle = "rgba(255,255,255,.14)"; c.beginPath(); c.moveTo(...P(x1, y1, h0)); c.lineTo(...P(x1, y1, h1)); c.stroke();
    }
  }
  function shadow(c, P, x0, y0, x1, y1, h, max = .85){ const s = Math.min(max, h / 45); poly(c, [P(x0, y0), P(x1 + s, y0), P(x1 + s, y1), P(x0, y1)], "rgba(16,32,20,.2)"); }
  function parapet(c, P, x0, y0, x1, y1, h, col){ flat(c, P, x0 + .04, y0 + .04, x1 - .04, y1 - .04, h, shade(col, .88)); }
  function cyl(c, P, z, cx, cy, r, h0, h1, col, topCol){
    const [bx, by] = P(cx, cy, h0), [tx, ty] = P(cx, cy, h1), rx = r * 45.25 * z, ry = r * 22.63 * z;
    const g = c.createLinearGradient(bx - rx, 0, bx + rx, 0); g.addColorStop(0, shade(col, .92)); g.addColorStop(.35, shade(col, 1.14)); g.addColorStop(1, shade(col, .6));
    c.fillStyle = g; c.beginPath(); c.ellipse(bx, by, rx, ry, 0, 0, Math.PI); c.lineTo(tx - rx, ty); c.ellipse(tx, ty, rx, ry, 0, Math.PI, Math.PI * 2); c.closePath(); c.fill();
    if(topCol !== null){ c.fillStyle = topCol || shade(col, 1.18); c.beginPath(); c.ellipse(tx, ty, rx, ry, 0, 0, Math.PI * 2); c.fill(); }
  }
  function cone(c, P, z, cx, cy, r, h0, h1, col){
    const [bx, by] = P(cx, cy, h0), [tx, ty] = P(cx, cy, h1), rx = r * 45.25 * z, ry = r * 22.63 * z;
    const g = c.createLinearGradient(bx - rx, 0, bx + rx, 0); g.addColorStop(0, shade(col, 1.05)); g.addColorStop(.4, shade(col, 1.2)); g.addColorStop(1, shade(col, .6));
    c.fillStyle = g; c.beginPath(); c.ellipse(bx, by, rx, ry, 0, 0, Math.PI); c.lineTo(tx, ty); c.closePath(); c.fill();
  }
  function cooling(c, P, z, cx, cy, rb, rm, rt, h){
    const k = 45.25 * z, [bx, by] = P(cx, cy, 0), [mx, my] = P(cx, cy, h * .7), [tx, ty] = P(cx, cy, h);
    const g = c.createLinearGradient(bx - rb * k, 0, bx + rb * k, 0); g.addColorStop(0, "#c9cbce"); g.addColorStop(.35, "#eef0f2"); g.addColorStop(1, "#8c9198");
    c.fillStyle = g; c.beginPath(); c.ellipse(bx, by, rb * k, rb * k * .5, 0, 0, Math.PI);
    c.quadraticCurveTo(mx - rm * k * .85, my, tx - rt * k, ty); c.ellipse(tx, ty, rt * k, rt * k * .5, 0, Math.PI, Math.PI * 2);
    c.quadraticCurveTo(mx + rm * k * .85, my, bx + rb * k, by); c.fill();
    c.fillStyle = "#596069"; c.beginPath(); c.ellipse(tx, ty, rt * k * .88, rt * k * .44, 0, 0, 7); c.fill();
  }
  function gable(c, P, x0, y0, x1, y1, h, rh, col, wall){
    const ym = (y0 + y1) / 2, o = .04;
    poly(c, [P(x0 - o, y0 - o, h - 1), P(x1 + o, y0 - o, h - 1), P(x1 + o, ym, h + rh), P(x0 - o, ym, h + rh)], shade(col, 0.72));
    poly(c, [P(x1, y0, h), P(x1, y1, h), P(x1, ym, h + rh)], wall ? shade(wall, 0.66) : shade(col, .55));
    poly(c, [P(x0 - o, ym, h + rh), P(x1 + o, ym, h + rh), P(x1 + o, y1 + o, h - 1), P(x0 - o, y1 + o, h - 1)], col);
    c.strokeStyle = shade(col, .78); c.lineWidth = 1; c.beginPath();
    for(let f = .3; f < 1; f += .3){ const yy = ym + (y1 + o - ym) * f, hh = h + rh - (rh + 1) * f; c.moveTo(...P(x0 - o, yy, hh)); c.lineTo(...P(x1 + o, yy, hh)); }
    c.stroke(); line(c, [P(x0 - o, ym, h + rh), P(x1 + o, ym, h + rh)], shade(col, 1.3), 1);
  }
  function windows(c, P, z, x0, y0, x1, y1, h0, h1, col, step = 9, wide = 0.1, rng, alt){
    if(z < 0.5) return;
    const hg = Math.min(5, step * .55), q = (a, b, d, e) => { c.beginPath(); c.moveTo(...a); c.lineTo(...b); c.lineTo(...d); c.lineTo(...e); c.fill(); };
    for(let h = h0 + 4; h + hg <= h1 - 2; h += step){
      for(let x = x0 + 0.08; x + wide <= x1 - 0.06; x += wide * 2.1){ c.fillStyle = rng && alt && rng() < .35 ? alt : col; q(P(x, y1, h), P(x + wide, y1, h), P(x + wide, y1, h + hg), P(x, y1, h + hg)); }
      for(let y = y0 + 0.08; y + wide <= y1 - 0.06; y += wide * 2.1){ c.fillStyle = shade(rng && alt && rng() < .35 ? alt : col, .8); q(P(x1, y, h), P(x1, y + wide, h), P(x1, y + wide, h + hg), P(x1, y, h + hg)); }
    }
  }
  function label(c, P, x, y, h, txt, z, size = 14){
    if(z < 0.5) return;
    const [sx, sy] = P(x, y, h); c.font = `${Math.round(size * z)}px "Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif`;
    c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(txt, sx, sy);
  }
  const TREECOL = [["#2f8f3e", "#226e2f", "#5cbf5a"], ["#43a64b", "#2e7f36", "#7dd06a"], ["#5a9e36", "#447a28", "#94d35e"], ["#d08b2c", "#a5661c", "#efbe55"]];
  function treeAt(c, P, z, x, y, kind, s = 1, ci = 0){
    const [bx, by] = P(x, y, 0), u = z * s;
    c.fillStyle = "rgba(10,30,10,.22)"; c.beginPath(); c.ellipse(bx + 5 * u, by + 1 * u, 8 * u, 3.5 * u, 0, 0, 7); c.fill();
    c.fillStyle = "#6b4423"; c.fillRect(bx - 1.3 * u, by - 9 * u, 2.6 * u, 9 * u);
    if(kind === 2){
      for(let t = 0; t < 3; t++){
        const yb = by - 5 * u - t * 6.5 * u, w = (9 - t * 2.3) * u, top = yb - 12 * u;
        poly(c, [[bx, top], [bx, yb + 2 * u], [bx - w, yb]], t ? "#2c8a46" : "#237a3c");
        poly(c, [[bx, top], [bx + w, yb], [bx, yb + 2 * u]], "#17582b");
      }
      return;
    }
    const [base, dark, light] = TREECOL[ci], R = 7.5 * u, cy = by - 15 * u;
    const blob = (x2, y2, r, col) => { c.fillStyle = col; c.beginPath(); c.arc(x2, y2, r, 0, 7); c.fill(); };
    blob(bx + 3 * u, cy + 3 * u, R * .8, dark); blob(bx - 3.5 * u, cy + 2 * u, R * .75, base); blob(bx, cy - 1 * u, R * .85, base);
    blob(bx + 2 * u, cy + 1 * u, R * .6, shade(base, .9)); blob(bx - 2.5 * u, cy - 3.5 * u, R * .45, light);
  }
  function miniCar(c, P, x, y, col, along = "x"){
    const [a, b] = along === "x" ? [.13, .065] : [.065, .13];
    box(c, P, x - a, y - b, x + a, y + b, .5, 4, col, null, false);
    const [a2, b2] = along === "x" ? [.07, .055] : [.055, .07];
    box(c, P, x - a2, y - b2, x + a2, y + b2, 4, 6.5, "#2b3445", shade(col, 1.15), false);
  }
  function fence(c, P, z, col){
    c.strokeStyle = col; c.lineWidth = Math.max(1, z * .9); c.beginPath();
    for(const [[ax2, ay2], [bx2, by2]] of [[[.03, .97], [.42, .97]], [[.58, .97], [.97, .97]], [[.97, .97], [.97, .03]]]){
      c.moveTo(...P(ax2, ay2, 4)); c.lineTo(...P(bx2, by2, 4));
      const n = Math.round(Math.hypot(bx2 - ax2, by2 - ay2) / .08);
      for(let k2 = 0; k2 <= n; k2++){ const x = ax2 + (bx2 - ax2) * k2 / n, y = ay2 + (by2 - ay2) * k2 / n; c.moveTo(...P(x, y, 0)); c.lineTo(...P(x, y, 5)); }
    }
    c.stroke();
  }
  function flagAt(c, P, z, x, y, h, col){
    line(c, [P(x, y, 0), P(x, y, h)], "#e5e7eb", Math.max(1, z));
    poly(c, [P(x, y, h), P(x + .2, y, h - .5), P(x + .2, y, h - 5), P(x, y, h - 4.5)], col);
  }
  const PAL = {
    rWall:["#f4e4c1", "#e9d3b4", "#dfe7ef", "#f2d0c4"], rRoof:["#c0392b", "#8a5a2b", "#2e5e8c", "#5b6b3a"],
    rhWall:["#d9cfc1", "#c8d3dc", "#e6dccb", "#b9c4b0"], cWall:["#9ec5ef", "#b5e0d4", "#f6d7a7", "#e2c6f0"],
    aw:["#ef4444", "#22c55e", "#f59e0b", "#8b5cf6"], iWall:["#c9c2b4", "#b8b0a0", "#a9b3bb", "#c2b8a3"], glass:["#6fa8dc", "#78c2c9", "#8fa4d8", "#7fb3c9"]
  };
  // world height (px) of each building, for icons above it
  function heightOf(o){
    if(isSvc(o)) return {wind:52, coal:60, solar:10, tower:46, pump:20, police:28, fire:42, clinic:22, hospital:60, school:30, univ:44, stadium:40, spire:205, park:22, plaza:18, bigpark:22, landfill:14, recycle:20, bus:16, metro:24}[o.t] || 34;
    const L = o.lvl, v = o.v;
    return [0, [0, 27, 30, 28][L], [0, 52, 80, 112][L] + v * 3, [0, 22, 30, 40][L], [0, 48, 76, 104][L] + v * 3, [0, 34, 38, 46][L], [0, 62, 98, 166][L] + v * 4][o.z];
  }
  function zoneSprite(o){
    const L = o.lvl, v = o.v, ab = o.ab ? 1 : 0, key = `z${o.z}-${L}-${v}-${ab}`;
    return sprite(key, 1, 1, heightOf(o) + 30, (c, P, z, r) => {
      const g = col => ab ? grayOf(col) : col, det = z >= .5, ok = !ab;
      const win = ab ? "#363636" : "#fff1c1", glass = ab ? "#4a4a4a" : "#8fb3d1";
      if(o.z === 1){
        const wall = g(PAL.rWall[v]), roof = g(PAL.rRoof[v]);
        if(det) poly(c, [P(.44, .64), P(.56, .64), P(.56, 1), P(.44, 1)], g("#d9cba6"));
        if(ok) treeAt(c, P, z, .86, .16, v === 3 ? 2 : 1, .6, v % 3);
        if(L === 1){
          shadow(c, P, .22, .26, .78, .66, 26);
          box(c, P, .22, .26, .78, .66, 0, 13, wall);
          if(det){ fy(c, P, .66, .45, .55, 0, 8, g("#7c4a2a")); fy(c, P, .66, .27, .38, 4, 9, win); fy(c, P, .66, .62, .73, 4, 9, win); fx(c, P, .78, .33, .43, 4, 9, shade(win, .8)); fx(c, P, .78, .5, .6, 4, 9, shade(win, .8)); }
          box(c, P, .62, .31, .7, .39, 12, 27, g("#8b5e3c"));
          gable(c, P, .22, .26, .78, .66, 13, 10, roof, wall);
        } else if(L === 2){
          shadow(c, P, .12, .16, .88, .68, 30);
          box(c, P, .12, .16, .6, .68, 0, 20, wall);
          if(det){
            fy(c, P, .68, .27, .36, 0, 8, g("#6d4c2f"));
            for(const h of [4, 13]){ fy(c, P, .68, .15, .24, h, h + 4.5, win); fy(c, P, .68, .44, .55, h, h + 4.5, win); fx(c, P, .6, .22, .32, h, h + 4.5, shade(win, .8)); fx(c, P, .6, .46, .58, h, h + 4.5, shade(win, .8)); }
            if(ok) fy(c, P, .68, .27, .36, 13, 17.5, win);
          }
          gable(c, P, .12, .16, .6, .68, 20, 10, roof, wall);
          if(det) poly(c, [P(.64, .68), P(.86, .68), P(.86, 1), P(.64, 1)], g("#bdb6aa"));
          box(c, P, .6, .32, .88, .68, 0, 10, wall, shade(roof, .9));
          if(det){ fy(c, P, .68, .64, .84, 0, 7, g("#e7e5e4")); for(let h = 1.5; h < 7; h += 1.7) line(c, [P(.64, .68, h), P(.84, .68, h)], "rgba(0,0,0,.12)", 1); }
          if(ok && v !== 1) miniCar(c, P, .75, .86, CARCOL[(v * 3) % CARCOL.length], "y");
        } else {
          shadow(c, P, .12, .12, .9, .86, 28);
          box(c, P, .12, .12, .58, .86, 0, 26, wall);
          if(det){ for(const h of [5, 16]){ fy(c, P, .86, .16, .54, h, h + 6, glass); fx(c, P, .58, .18, .8, h, h + 6, shade(glass, .8)); } fy(c, P, .86, .4, .5, 0, 9, g("#3b3b3b")); }
          parapet(c, P, .12, .12, .58, .86, 26, wall);
          if(det && ok) for(let k2 = 0; k2 < 2; k2++) poly(c, [P(.2, .2 + k2 * .3, 26.5), P(.5, .2 + k2 * .3, 26.5), P(.5, .42 + k2 * .3, 28.5), P(.2, .42 + k2 * .3, 28.5)], "#26407a");
          box(c, P, .58, .12, .9, .48, 0, 13, g("#a0714f"));
          if(det) fy(c, P, .48, .62, .86, 3, 10, glass);
          if(ok){ flat(c, P, .62, .56, .94, .94, 0, "#e7e5e4"); flat(c, P, .66, .6, .9, .9, 0, "#38bdf8"); line(c, [P(.68, .66), P(.82, .66)], "rgba(255,255,255,.6)", 1); }
        }
        if(ok && det){ if(v % 2 === 0) fence(c, P, z, "#f5f5f4"); else if(L < 3) box(c, P, .92, .06, .98, .94, 0, 4, "#3f8f3f", "#4fa34a", false); }
      } else if(o.z === 2){
        const hh = [0, 46, 74, 110][L] + v * 3, wall = g(PAL.rhWall[v]), acc = g(["#8d6e63", "#607d8b", "#a1887f", "#78909c"][v]);
        const top = L === 3 ? hh - 14 : hh;
        flat(c, P, .04, .04, .96, .96, 0, g("#b9bcc3"));
        shadow(c, P, .14, .14, .86, .86, hh);
        box(c, P, .14, .14, .86, .86, 0, 8, acc);
        if(det){ fy(c, P, .86, .4, .6, 0, 6.5, "#2f3542"); fx(c, P, .86, .2, .8, 2, 6, shade(glass, .8)); }
        box(c, P, .14, .14, .86, .86, 8, top, wall);
        windows(c, P, z, .14, .14, .86, .86, 8, top, win, 9, .08, r, glass);
        if(det && ok) for(let h = 17; h < top - 4; h += 9){
          if(v % 2){ flat(c, P, .2, .86, .8, .93, h, "#e5e7eb"); fy(c, P, .93, .2, .8, h - 1, h, "#cbd5e1"); fy(c, P, .93, .2, .8, h, h + 3, "rgba(255,255,255,.35)"); }
          else { flat(c, P, .86, .2, .93, .8, h, "#e5e7eb"); fx(c, P, .93, .2, .8, h - 1, h, "#aeb7c2"); fx(c, P, .93, .2, .8, h, h + 3, "rgba(255,255,255,.3)"); }
        }
        let rf = top;
        if(L === 3){ box(c, P, .24, .24, .76, .76, top, hh, wall); windows(c, P, z, .24, .24, .76, .76, top, hh, win, 9, .08, r, glass); rf = hh; }
        parapet(c, P, L === 3 ? .24 : .14, L === 3 ? .24 : .14, L === 3 ? .76 : .86, L === 3 ? .76 : .86, rf, wall);
        if(ok){ cyl(c, P, z, .4, .4, .08, rf, rf + 7, "#8d6e63"); cone(c, P, z, .4, .4, .085, rf + 7, rf + 10, "#6d4c41"); box(c, P, .56, .5, .68, .62, rf, rf + 3, "#cbd5e1"); }
        if(ok) treeAt(c, P, z, .94, .94, 1, .42, 1);
      } else if(o.z === 3){
        const hh = [0, 16, 24, 34][L], wall = g(PAL.cWall[v]), aw = g(PAL.aw[v]);
        flat(c, P, .02, .02, .98, .98, 0, g("#8e939b"));
        if(det) for(let k2 = 0; k2 < 5; k2++) line(c, [P(.12 + k2 * .19, .74), P(.12 + k2 * .19, .96)], "rgba(255,255,255,.55)", 1);
        shadow(c, P, .12, .1, .86, .66, hh);
        if(L === 3) box(c, P, .25, .2, .45, .35, 0, hh + 4, "#cbd5e1");
        box(c, P, .12, .1, .86, .66, 0, hh, wall);
        if(det){
          fy(c, P, .66, .16, .82, 1.5, 9, ab ? "#4a4a4a" : "#d3ecf8"); fx(c, P, .86, .14, .62, 1.5, 9, ab ? "#3f3f3f" : "#a9cfe2");
          for(let x = .16; x <= .83; x += .11) line(c, [P(x, .66, 1.5), P(x, .66, 9)], "rgba(60,70,90,.45)", 1);
          if(L >= 2) windows(c, P, z, .12, .1, .86, .66, 10, hh, win, 8, .1, r, glass);
        }
        parapet(c, P, .12, .1, .86, .66, hh, wall);
        if(L >= 2) box(c, P, .3, .2, .45, .32, hh, hh + 3, "#cbd5e1");
        poly(c, [P(.12, .66, 10.5), P(.86, .66, 10.5), P(.86, .77, 6.5), P(.12, .77, 6.5)], aw);
        poly(c, [P(.86, .1, 10.5), P(.86, .66, 10.5), P(.97, .66, 6.5), P(.97, .1, 6.5)], shade(aw, .78));
        if(det && ok) for(let x = .16; x < .86; x += .14) poly(c, [P(x, .66, 10.5), P(x + .06, .66, 10.5), P(x + .06, .77, 6.5), P(x, .77, 6.5)], "rgba(255,255,255,.55)");
        fy(c, P, .6, .28, .72, hh, hh + 6, aw); if(det) fy(c, P, .6, .33, .67, hh + 2, hh + 3.6, "rgba(255,255,255,.85)");
        if(ok){ miniCar(c, P, .22, .86, CARCOL[(v * 2) % CARCOL.length], "y"); if(L > 1) miniCar(c, P, .6, .86, CARCOL[(v * 3 + 1) % CARCOL.length], "y"); }
      } else if(o.z === 4){
        const hh = [0, 40, 70, 100][L] + v * 3, gl = g(PAL.glass[v]), pod = g(PAL.cWall[v]);
        flat(c, P, .03, .03, .97, .97, 0, g("#c9cdd4"));
        shadow(c, P, .08, .08, .92, .92, hh);
        box(c, P, .08, .08, .92, .92, 0, 12, pod);
        if(det){ fy(c, P, .92, .12, .88, 2, 9, ab ? "#4a4a4a" : "#d7eef9"); fx(c, P, .92, .12, .88, 2, 9, ab ? "#3f3f3f" : "#a9cfe2"); }
        fy(c, P, .92, .08, .92, 9.5, 12, g(PAL.aw[v])); fx(c, P, .92, .08, .92, 9.5, 12, shade(g(PAL.aw[v]), .78));
        box(c, P, .2, .2, .8, .8, 12, hh, gl);
        windows(c, P, z, .2, .2, .8, .8, 12, hh, ab ? "#444" : "rgba(255,255,255,.5)", 7, .1, r, ab ? null : "rgba(255,241,193,.8)");
        if(det && ok) poly(c, [P(.2, .8, 12 + (hh - 12) * .35), P(.42, .8, hh), P(.56, .8, hh), P(.2, .8, 12 + (hh - 12) * .1)], "rgba(255,255,255,.13)");
        parapet(c, P, .2, .2, .8, .8, hh, gl);
        if(ok){
          if(L === 1){ line(c, [P(.4, .5, hh), P(.4, .5, hh + 6)], "#64748b", 1.2 * z); line(c, [P(.6, .5, hh), P(.6, .5, hh + 6)], "#64748b", 1.2 * z); fy(c, P, .5, .32, .68, hh + 5, hh + 11, g(PAL.aw[(v + 1) % 4])); }
          else if(L === 2) box(c, P, .32, .32, .68, .68, hh, hh + 7, shade(gl, 1.2));
          else { const [hx, hy] = P(.5, .5, hh + .4); c.fillStyle = "#3f4756"; c.beginPath(); c.ellipse(hx, hy, 11 * z, 5.5 * z, 0, 0, 7); c.fill(); c.strokeStyle = "#fde047"; c.lineWidth = Math.max(1, z); c.beginPath(); c.moveTo(hx - 3 * z, hy - 2 * z); c.lineTo(hx - 3 * z, hy + 2 * z); c.moveTo(hx + 3 * z, hy - 2 * z); c.lineTo(hx + 3 * z, hy + 2 * z); c.moveTo(hx - 3 * z, hy); c.lineTo(hx + 3 * z, hy); c.stroke(); }
        }
      } else if(o.z === 5){
        const wall = g(PAL.iWall[v]), hh = [0, 16, 20, 24][L], ch = [0, 34, 38, 46][L];
        flat(c, P, .02, .02, .98, .98, 0, g("#a19a8c"));
        if(L === 3) cyl(c, P, z, .5, .14, .1, 0, 18, g("#d6d3d1"));
        cyl(c, P, z, .8, .2, .07, 0, ch, g("#b0a8a0"), null);
        if(ok){ cyl(c, P, z, .8, .2, .07, ch - 8, ch - 5, "#ef4444", null); cyl(c, P, z, .8, .2, .07, ch - 5, ch - 2, "#f8fafc", null); }
        cyl(c, P, z, .8, .2, .07, ch - 2, ch, g("#ef4444"), "#3b3b3b");
        shadow(c, P, .08, .3, .66, .92, hh + 6);
        box(c, P, .08, .3, .66, .92, 0, hh, wall);
        for(let i = 0; i < 3; i++){ const x = .08 + i * .193; poly(c, [P(x + .193, .3, hh), P(x + .193, .92, hh), P(x + .193, .92, hh + 7), P(x + .193, .3, hh + 7)], ab ? "#555" : "#9fc3dc"); poly(c, [P(x, .3, hh), P(x + .193, .3, hh + 7), P(x + .193, .92, hh + 7), P(x, .92, hh)], g(i % 2 ? "#8b95a1" : "#a7b0ba")); }
        if(det){ fy(c, P, .92, .14, .3, 0, 9, "#5b6472"); fy(c, P, .92, .38, .54, 0, 9, "#5b6472"); fx(c, P, .66, .38, .86, hh - 7, hh - 3, ab ? "#444" : "rgba(200,222,238,.85)"); }
        if(L >= 2) cyl(c, P, z, .84, .55, .12, 0, 14, g("#d6d3d1"));
        if(L === 3) box(c, P, .66, .52, .74, .58, 8, 10, "#9ca3af", null, false);
        box(c, P, .72, .74, .84, .86, 0, 5, g("#a0714f")); box(c, P, .76, .88, .9, .97, 0, 4, g("#8d6e63"));
        if(ok && L === 1) miniCar(c, P, .82, .42, "#e5e7eb", "y");
      } else {
        const hh = [0, 60, 96, 140][L] + v * 4, gl = g(PAL.glass[(v + 1) % 4]), top = L === 3 ? hh - 18 : hh;
        flat(c, P, .03, .03, .97, .97, 0, g("#d1d5db"));
        if(det) for(let k2 = .25; k2 < 1; k2 += .25){ line(c, [P(k2, .03), P(k2, .97)], "rgba(0,0,0,.06)", 1); line(c, [P(.03, k2), P(.97, k2)], "rgba(0,0,0,.06)", 1); }
        shadow(c, P, .14, .14, .86, .86, hh);
        box(c, P, .14, .14, .86, .86, 0, 9, shade(gl, .55));
        if(det){ fy(c, P, .86, .4, .6, 0, 7, ab ? "#333" : "#cfe6f4"); }
        box(c, P, .14, .14, .86, .86, 9, top, gl);
        if(det){
          for(let x = .2; x < .86; x += .09){ line(c, [P(x, .86, 9), P(x, .86, top)], "rgba(255,255,255,.16)", 1); line(c, [P(.86, x, 9), P(.86, x, top)], "rgba(255,255,255,.1)", 1); }
          for(let h = 18; h < top - 2; h += 12){ fy(c, P, .86, .14, .86, h, h + 2.5, ab ? "#444" : "rgba(225,240,255,.55)"); fx(c, P, .86, .14, .86, h, h + 2.5, ab ? "#333" : "rgba(205,225,250,.4)"); }
          if(ok) poly(c, [P(.14, .86, 9 + (top - 9) * .3), P(.4, .86, top), P(.55, .86, top), P(.14, .86, 9 + (top - 9) * .05)], "rgba(255,255,255,.12)");
        }
        parapet(c, P, .14, .14, .86, .86, top, gl);
        if(L === 1) box(c, P, .3, .3, .5, .45, top, top + 4, "#cbd5e1");
        if(L === 2) box(c, P, .22, .22, .78, .78, top, top + 10, shade(gl, 1.25));
        if(L === 3){
          box(c, P, .26, .26, .74, .74, top, hh, gl); windows(c, P, z, .26, .26, .74, .74, top, hh, "rgba(225,240,255,.5)", 6, .08);
          line(c, [P(.5, .5, hh), P(.5, .5, hh + 25)], "#cbd5e1", Math.max(1, 1.4 * z));
          if(ok){ const [ax2, ay2] = P(.5, .5, hh + 25); c.fillStyle = "#ef4444"; c.beginPath(); c.arc(ax2, ay2, 2 * z, 0, 7); c.fill(); }
        }
        if(ok){ treeAt(c, P, z, .07, .93, 1, .45, 0); treeAt(c, P, z, .93, .5, 1, .45, 1); }
      }
      if(ab && det) for(let k2 = 0; k2 < 6; k2++){ const [wx, wy] = P(.05 + r() * .9, .05 + r() * .9); c.fillStyle = k2 % 2 ? "#6b7f3a" : "#7a6a4a"; c.beginPath(); c.ellipse(wx, wy, 3 * z, 1.5 * z, 0, 0, 7); c.fill(); }
    });
  }
  function svcSprite(o){
    const key = "s" + o.t;
    return sprite(key, o.w, o.h, heightOf(o) + 30, (c, P, z, r) => {
      const w = o.w, h = o.h, det = z >= .5;
      const base = col => poly(c, [P(0, 0), P(w, 0), P(w, h), P(0, h)], col);
      const trees = list => list.sort((a, b) => a[0] + a[1] - b[0] - b[1]).forEach(([x, y, k2, s, ci]) => treeAt(c, P, z, x, y, k2 || 1, s || .8, ci || 0));
      switch(o.t){
        case "wind": {
          flat(c, P, .3, .3, .7, .7, 0, "#a8a29e");
          const [bx, by] = P(.5, .5, 0), [tx, ty] = P(.5, .5, 46);
          c.fillStyle = "rgba(16,32,20,.2)"; c.beginPath(); c.moveTo(bx, by); c.lineTo(...P(1.4, .5, 0)); c.lineTo(...P(1.4, .56, 0)); c.lineTo(bx + 3 * z, by + 2 * z); c.fill();
          poly(c, [[bx - 3 * z, by], [bx, by + 1.5 * z], [tx, ty], [tx - 1.3 * z, ty]], "#f3f4f6");
          poly(c, [[bx, by + 1.5 * z], [bx + 3 * z, by], [tx + 1.3 * z, ty], [tx, ty]], "#c7cbd1");
          box(c, P, .42, .4, .6, .56, 44, 50, "#e5e7eb", null, false);
          break;
        }
        case "coal": {
          base("#6b7280");
          if(det) for(let k2 = .5; k2 < 3; k2 += .5) line(c, [P(k2, 0), P(k2, 3)], "rgba(0,0,0,.08)", 1);
          cooling(c, P, z, .85, .85, .62, .42, .48, 46);
          cyl(c, P, z, 2.08, .38, .12, 0, 52, "#a8a29e", null); cyl(c, P, z, 2.08, .38, .12, 44, 48, "#ef4444", null); cyl(c, P, z, 2.08, .38, .12, 48, 52, "#f8fafc", "#333");
          cyl(c, P, z, 2.68, .48, .14, 0, 60, "#a8a29e", null); cyl(c, P, z, 2.68, .48, .14, 52, 56, "#ef4444", null); cyl(c, P, z, 2.68, .48, .14, 56, 60, "#f8fafc", "#333");
          shadow(c, P, 1.2, 1.3, 2.85, 2.85, 26);
          box(c, P, 1.2, 1.3, 2.85, 2.85, 0, 26, "#9c6b4f");
          windows(c, P, z, 1.2, 1.3, 2.85, 2.85, 0, 26, "rgba(255,200,120,.75)", 9, .14);
          parapet(c, P, 1.2, 1.3, 2.85, 2.85, 26, "#9c6b4f"); box(c, P, 1.6, 1.7, 2.3, 2.2, 26, 31, "#78716c");
          for(const [x, y, s] of [[.5, 2.2, .45], [.75, 2.65, .35]]){ poly(c, [P(x - s, y), P(x, y + s), P(x, y, 7)], "#4a4a52"); poly(c, [P(x, y + s), P(x + s, y), P(x, y, 7)], "#34343a"); }
          box(c, P, .9, 2.3, 1.2, 2.4, 0, 12, "#57534e", null, false);
          break;
        }
        case "solar": {
          base("#b5b08f");
          for(let j = 0; j < 3; j++) for(let i = 0; i < 3; i++){
            const x = i + .1, y = j + .14;
            line(c, [P(x + .1, y + .68, 0), P(x + .1, y + .68, 8)], "#6b7280", Math.max(1, z)); line(c, [P(x + .7, y + .68, 0), P(x + .7, y + .68, 8)], "#6b7280", Math.max(1, z));
            poly(c, [P(x, y, 3.5), P(x + .8, y, 3.5), P(x + .8, y + .72, 9.5), P(x, y + .72, 9.5)], "#cbd5e1");
            poly(c, [P(x + .04, y + .04, 4), P(x + .76, y + .04, 4), P(x + .76, y + .68, 9), P(x + .04, y + .68, 9)], "#1e3a8a");
            if(det){ c.strokeStyle = "rgba(147,197,253,.45)"; c.lineWidth = 1; c.beginPath(); for(let f = 1; f < 4; f++){ const xx = x + .04 + .72 * f / 4; c.moveTo(...P(xx, y + .04, 4)); c.lineTo(...P(xx, y + .68, 9)); } const yy = y + .36; c.moveTo(...P(x + .04, yy, 6.5)); c.lineTo(...P(x + .76, yy, 6.5)); c.stroke(); }
            poly(c, [P(x + .1, y + .1, 4.4), P(x + .3, y + .1, 4.4), P(x + .3, y + .3, 5.9), P(x + .1, y + .3, 5.9)], "rgba(255,255,255,.18)");
          }
          break;
        }
        case "tower": {
          flat(c, P, .12, .12, .88, .88, 0, "#b8b2a6");
          c.fillStyle = "rgba(16,32,20,.2)"; c.beginPath(); c.ellipse(...P(1.05, .5, 0), 16 * z, 8 * z, 0, 0, 7); c.fill();
          const legs = [[.25, .25], [.75, .25], [.25, .75], [.75, .75]];
          for(const [x, y] of legs) line(c, [P(x, y, 0), P(.5 + (x - .5) * .55, .5 + (y - .5) * .55, 26)], "#6b7280", Math.max(1.2, 2 * z));
          line(c, [P(.25, .75, 4), P(.36, .36, 18), P(.75, .75, 4)], "#9ca3af", 1); line(c, [P(.25, .75, 18), P(.75, .75, 18)], "#9ca3af", 1);
          cyl(c, P, z, .5, .5, .32, 24, 38, "#5b9de6", null); line(c, [P(.18, .5, 31), P(.5, .82, 31), P(.82, .5, 31)], "rgba(255,255,255,.45)", 1);
          cone(c, P, z, .5, .5, .34, 38, 46, "#7fb2ee");
          break;
        }
        case "pump": {
          base("#94a3b8");
          flat(c, P, 1.35, .15, 1.95, 1.85, 0, "#3b82f6"); if(det) line(c, [P(1.4, .5), P(1.9, .5)], "rgba(255,255,255,.5)", 1);
          cyl(c, P, z, .5, 1.62, .26, 0, 13, "#cbd5e1");
          shadow(c, P, .12, .12, 1.2, 1.25, 18);
          box(c, P, .12, .12, 1.2, 1.25, 0, 17, "#eef2f7"); fy(c, P, 1.25, .12, 1.2, 11, 13, "#3b82f6"); fx(c, P, 1.2, .12, 1.25, 11, 13, "#2f6bd0");
          windows(c, P, z, .12, .12, 1.2, 1.25, 0, 10, "#93c5fd", 9, .12); parapet(c, P, .12, .12, 1.2, 1.25, 17, "#eef2f7");
          for(const y of [.45, .9]) box(c, P, 1.2, y, 1.6, y + .1, 3, 6, "#2563eb", null, false);
          label(c, P, .66, .7, 24, "💧", z, 12);
          break;
        }
        case "police": {
          base("#8e939b");
          if(det) for(let x = .2; x < 1.9; x += .35) line(c, [P(x, 1.45), P(x, 1.9)], "rgba(255,255,255,.55)", 1);
          shadow(c, P, .1, .1, 1.9, 1.25, 26);
          box(c, P, .1, .1, 1.9, 1.25, 0, 24, "#3567c4");
          windows(c, P, z, .1, .1, 1.9, 1.25, 0, 14, "#dbeafe", 8, .13); windows(c, P, z, .1, .1, 1.9, 1.25, 15, 24, "#dbeafe", 8, .13);
          fy(c, P, 1.25, .1, 1.9, 13.5, 15.5, "#f8fafc"); fx(c, P, 1.9, .1, 1.25, 13.5, 15.5, "#d6dbe3");
          if(det) fy(c, P, 1.25, .85, 1.15, 0, 8, "#1e293b");
          parapet(c, P, .1, .1, 1.9, 1.25, 24, "#3567c4");
          box(c, P, .8, .5, 1.2, .75, 24, 27, "#1e3a8a"); label(c, P, 1, .62, 31, "🚓", z, 11);
          flat(c, P, .75, 1.25, 1.25, 1.42, 9, "#e5e7eb");
          for(const x of [.4, .82]){ miniCar(c, P, x, 1.68, "#f8fafc", "y"); box(c, P, x - .03, 1.66, x + .03, 1.7, 6.5, 7.8, x < .5 ? "#ef4444" : "#3b82f6", null, false); }
          flagAt(c, P, z, 1.75, 1.8, 28, "#3567c4");
          break;
        }
        case "fire": {
          base("#9ca3af");
          flat(c, P, .1, 1.5, 1.9, 1.95, 0, "#b4b0aa");
          box(c, P, 1.5, .12, 1.88, .5, 22, 42, "#b91c1c"); windows(c, P, z, 1.5, .12, 1.88, .5, 22, 42, "#fde68a", 7, .1);
          shadow(c, P, .1, .1, 1.9, 1.5, 24);
          box(c, P, .1, .1, 1.9, 1.5, 0, 22, "#dc2626");
          fy(c, P, 1.5, .1, 1.9, 15, 17, "#f8fafc"); fx(c, P, 1.9, .1, 1.5, 15, 17, "#d6dbe3");
          for(let i = 0; i < 3; i++){ const x = .2 + i * .57; fy(c, P, 1.5, x, x + .45, 0, 13, "#f3f4f6"); fy(c, P, 1.5, x + .04, x + .41, 0, 12, "#1f2937"); fy(c, P, 1.5, x + .08, x + .37, 1, 9, "#ef4444"); if(det) fy(c, P, 1.5, x + .12, x + .33, 6, 8.5, "#bfdbfe"); }
          windows(c, P, z, .1, .1, 1.9, 1.5, 15, 22, "#fde68a", 8, .14);
          parapet(c, P, .1, .1, 1.9, 1.5, 22, "#dc2626");
          flagAt(c, P, z, 1.85, 1.85, 26, "#dc2626");
          break;
        }
        case "clinic": {
          base("#86b86a"); flat(c, P, .9, 1.2, 1.15, 2, 0, "#d9cba6");
          shadow(c, P, .15, .15, 1.85, 1.15, 20);
          box(c, P, .15, .15, 1.85, 1.15, 0, 20, "#f8fafc"); windows(c, P, z, .15, .15, 1.85, 1.15, 0, 20, "#93c5fd", 8, .13);
          parapet(c, P, .15, .15, 1.85, 1.15, 20, "#f8fafc");
          flat(c, P, .9, .4, 1.1, .9, 20.2, "#ef4444"); flat(c, P, .75, .55, 1.25, .75, 20.2, "#ef4444");
          fy(c, P, 1.15, .1, 1.9, 7, 9, "#14b8a6");
          box(c, P, .15, 1.15, .75, 1.8, 0, 13, "#eef2f7"); windows(c, P, z, .15, 1.15, .75, 1.8, 0, 13, "#93c5fd", 8, .13); parapet(c, P, .15, 1.15, .75, 1.8, 13, "#eef2f7");
          miniCar(c, P, 1.55, 1.55, "#f8fafc", "x"); box(c, P, 1.45, 1.49, 1.65, 1.61, 3, 3.8, "#ef4444", null, false);
          trees([[1.85, 1.9, 1, .55, 1]]);
          break;
        }
        case "hospital": {
          base("#cbd5e1"); flat(c, P, .05, 2.2, 2.95, 2.95, 0, "#86b86a"); flat(c, P, 1.3, 2.1, 1.7, 2.95, .1, "#e5e7eb");
          shadow(c, P, .1, .1, 2.9, 2.1, 50);
          box(c, P, .1, .1, 2.9, 2.1, 0, 26, "#f1f5f9"); windows(c, P, z, .1, .1, 2.9, 2.1, 0, 26, "#93c5fd", 8, .13);
          fy(c, P, 2.1, .1, 2.9, 10, 12, "#0ea5e9"); parapet(c, P, .1, .1, 2.9, 2.1, 26, "#f1f5f9");
          box(c, P, .4, .3, 2.0, 1.6, 26, 58, "#e2e8f0"); windows(c, P, z, .4, .3, 2.0, 1.6, 26, 58, "#93c5fd", 8, .13);
          { const [hx, hy] = P(1.2, .95, 58.2); c.fillStyle = "#475569"; c.beginPath(); c.ellipse(hx, hy, 20 * z, 10 * z, 0, 0, 7); c.fill(); c.strokeStyle = "#f8fafc"; c.lineWidth = Math.max(1, 1.5 * z); c.beginPath(); c.ellipse(hx, hy, 16 * z, 8 * z, 0, 0, 7); c.moveTo(hx - 4 * z, hy - 3 * z); c.lineTo(hx - 4 * z, hy + 3 * z); c.moveTo(hx + 4 * z, hy - 3 * z); c.lineTo(hx + 4 * z, hy + 3 * z); c.moveTo(hx - 4 * z, hy); c.lineTo(hx + 4 * z, hy); c.stroke(); }
          fy(c, P, 1.6, .75, 1.05, 44, 50, "#ef4444"); fy(c, P, 1.6, .85, .95, 41, 53, "#ef4444");
          flat(c, P, 1.1, 2.1, 1.9, 2.45, 12, "#ef4444"); line(c, [P(1.15, 2.42, 0), P(1.15, 2.42, 12)], "#cbd5e1", 1); line(c, [P(1.85, 2.42, 0), P(1.85, 2.42, 12)], "#cbd5e1", 1);
          miniCar(c, P, .55, 2.55, "#f8fafc", "x"); box(c, P, .45, 2.5, .65, 2.6, 3, 3.8, "#ef4444", null, false);
          trees([[2.4, 2.5, 1, .8, 1], [2.75, 2.75, 1, .7, 0], [.25, 2.85, 1, .6, 2]]);
          break;
        }
        case "school": {
          base("#8bc34a");
          flat(c, P, 1.15, .15, 1.9, 1.85, 0, "#4caf50");
          if(det){ for(let k2 = 0; k2 < 4; k2++) flat(c, P, 1.15, .15 + k2 * .425, 1.9, .15 + k2 * .425 + .21, .05, "rgba(255,255,255,.07)"); c.strokeStyle = "rgba(255,255,255,.85)"; c.lineWidth = 1; c.beginPath(); const R = [P(1.22, .22), P(1.83, .22), P(1.83, 1.78), P(1.22, 1.78)]; c.moveTo(...R[0]); for(const p of R) c.lineTo(...p); c.closePath(); c.moveTo(...P(1.22, 1)); c.lineTo(...P(1.83, 1)); c.stroke(); c.beginPath(); c.ellipse(...P(1.525, 1), 7 * z, 3.5 * z, 0, 0, 7); c.stroke(); }
          shadow(c, P, .1, .15, 1.05, 1.85, 20);
          box(c, P, .1, .15, 1.05, 1.85, 0, 18, "#c8643f"); windows(c, P, z, .1, .15, 1.05, 1.85, 0, 18, "#fef3c7", 8, .12);
          if(det) fx(c, P, 1.05, .9, 1.1, 0, 8, "#4b2a17");
          parapet(c, P, .1, .15, 1.05, 1.85, 18, "#c8643f");
          box(c, P, .45, .75, .75, 1.05, 18, 30, "#b45309"); poly(c, [P(.45, 1.05, 30), P(.75, 1.05, 30), P(.6, .9, 37)], "#7c2d12"); poly(c, [P(.75, .75, 30), P(.75, 1.05, 30), P(.6, .9, 37)], "#5b210d");
          if(det){ const [cx2, cy2] = P(.6, 1.05, 25); c.fillStyle = "#f8fafc"; c.beginPath(); c.arc(cx2, cy2, 2.5 * z, 0, 7); c.fill(); }
          miniCar(c, P, .5, 1.94, "#facc15", "x");
          flagAt(c, P, z, 1.1, 1.95, 26, "#3b82f6");
          break;
        }
        case "univ": {
          base("#86c06c"); flat(c, P, 1.4, 1.3, 1.6, 2.95, .05, "#e7d7b9"); flat(c, P, 1.1, 2.0, 2.95, 2.2, .05, "#e7d7b9");
          shadow(c, P, .2, .2, 2.8, 1.3, 30);
          box(c, P, .2, .2, 2.8, 1.3, 0, 26, "#e7d7b9"); windows(c, P, z, .2, .2, 2.8, 1.3, 0, 26, "#fff7ed", 9, .12);
          parapet(c, P, .2, .2, 2.8, 1.3, 26, "#e7d7b9");
          cyl(c, P, z, 1.5, .75, .36, 26, 32, "#d6c3a1", null);
          { const [tx, ty] = P(1.5, .75, 32), rx = .36 * 45.25 * z; const gg = c.createLinearGradient(tx - rx, 0, tx + rx, 0); gg.addColorStop(0, "#7fbfa9"); gg.addColorStop(.4, "#a7dcc7"); gg.addColorStop(1, "#4f8f7b"); c.fillStyle = gg; c.beginPath(); c.ellipse(tx, ty, rx, rx * .5, 0, 0, Math.PI); c.ellipse(tx, ty, rx, rx * .8, 0, Math.PI, Math.PI * 2); c.fill(); }
          line(c, [P(1.5, .75, 44), P(1.5, .75, 50)], "#d6c3a1", Math.max(1, 1.5 * z));
          flat(c, P, 1.0, 1.3, 2.0, 1.55, 22, "#efe6d2");
          for(let x = 1.05; x < 2; x += .14) box(c, P, x, 1.46, x + .05, 1.52, 0, 22, "#f5f5f4", null, false);
          poly(c, [P(1.0, 1.55, 22), P(2.0, 1.55, 22), P(1.5, 1.55, 30)], "#efe6d2"); poly(c, [P(1.0, 1.55, 22), P(1.5, 1.55, 30), P(1.5, 1.3, 30), P(1.0, 1.3, 22)], "#d8ccb2");
          box(c, P, .2, 1.6, 1.1, 2.8, 0, 20, "#dccaa8"); windows(c, P, z, .2, 1.6, 1.1, 2.8, 0, 20, "#fff7ed", 9, .12); gable(c, P, .2, 1.6, 1.1, 2.8, 20, 8, "#8a5a2b", "#dccaa8");
          trees([[2.4, 2.5, 1, .8, 1], [2.75, 1.7, 1, .7, 0], [1.9, 2.75, 1, .7, 2], [2.75, 2.8, 2, .7]]);
          break;
        }
        case "landfill": {
          base("#8b7355");
          if(det){ c.strokeStyle = "#a8a29e"; c.lineWidth = 1; c.beginPath(); const E = [P(.03, .03, 4), P(2.97, .03, 4), P(2.97, 2.97, 4), P(.03, 2.97, 4)]; c.moveTo(...E[0]); for(const p of E) c.lineTo(...p); c.closePath(); c.stroke(); }
          for(const [x, y, s, hh] of [[.9, .9, .75, 12], [2.1, 1.1, .7, 14], [1.2, 2.1, .65, 10]]){
            poly(c, [P(x - s, y), P(x, y + s), P(x, y, hh)], "#a1887f"); poly(c, [P(x, y + s), P(x + s, y), P(x, y, hh)], "#7d6659");
            if(det) for(let k2 = 0; k2 < 10; k2++){ const a = r(), b = r() * (1 - a); const px2 = x - s * a + s * b * 0, py2 = y + s * b; const [sx, sy] = P(px2 + (r() - .5) * .3, py2, hh * (1 - a - b) * .9); c.fillStyle = ["#e5e7eb", "#60a5fa", "#f87171", "#facc15", "#4ade80"][k2 % 5]; c.fillRect(sx, sy, 2 * z, 1.5 * z); }
          }
          box(c, P, 2.2, 2.3, 2.55, 2.55, 0, 5, "#eab308"); box(c, P, 2.3, 2.35, 2.45, 2.5, 5, 8, "#334155"); box(c, P, 2.55, 2.25, 2.62, 2.6, 0, 4, "#a3a3a3", null, false);
          label(c, P, 1.5, 1.5, 24, "🗑️", z, 13);
          break;
        }
        case "recycle": {
          base("#9ca3af");
          shadow(c, P, .1, .1, 1.3, 1.4, 20);
          box(c, P, .1, .1, 1.3, 1.4, 0, 18, "#15803d"); fy(c, P, 1.4, .35, .95, 0, 11, "#d1d5db");
          if(det) for(let h = 1.5; h < 11; h += 1.8) line(c, [P(.35, 1.4, h), P(.95, 1.4, h)], "rgba(0,0,0,.15)", 1);
          parapet(c, P, .1, .1, 1.3, 1.4, 18, "#15803d"); label(c, P, .7, .75, 24, "♻️", z, 13);
          for(const [y, col] of [[.2, "#2563eb"], [.65, "#16a34a"], [1.1, "#eab308"]]) box(c, P, 1.45, y, 1.85, y + .3, 0, 8, col);
          for(const x of [.3, .6, .9]) box(c, P, x, 1.58, x + .2, 1.78, 0, 5, ["#d6c7a1", "#a3b8cc", "#c4b5a0"][Math.round(x * 3) % 3]);
          break;
        }
        case "bus": {
          base("#6b7280");
          if(det) for(const x of [.25, .7, 1.15, 1.6]) line(c, [P(x, 1.0), P(x, 1.9)], "rgba(255,255,255,.5)", 1);
          shadow(c, P, .1, .1, 1.9, .9, 16);
          box(c, P, .1, .1, 1.9, .9, 0, 16, "#f59e0b");
          for(const x of [.25, .75, 1.25]) fy(c, P, .9, x, x + .4, 0, 11, "#2a2f3a");
          parapet(c, P, .1, .1, 1.9, .9, 16, "#f59e0b"); label(c, P, 1, .5, 21, "🚌", z, 11);
          for(const [x, col] of [[.32, "#2563eb"], [.77, "#16a34a"], [1.22, "#2563eb"]]){
            box(c, P, x, 1.05, x + .26, 1.85, 0, 9, col, shade(col, 1.25)); fx(c, P, x + .26, 1.1, 1.8, 4, 7, "#bfdbfe"); fy(c, P, 1.85, x + .03, x + .23, 4, 7.5, "#bfdbfe");
          }
          break;
        }
        case "metro": {
          base("#d6d3d1");
          if(det) for(let k2 = .25; k2 < 2; k2 += .25){ line(c, [P(k2, 0), P(k2, 2)], "rgba(0,0,0,.07)", 1); line(c, [P(0, k2), P(2, k2)], "rgba(0,0,0,.07)", 1); }
          shadow(c, P, .45, .45, 1.55, 1.55, 14);
          box(c, P, .5, .5, 1.5, 1.5, 0, 10, "#9cc6ee"); fy(c, P, 1.5, .8, 1.2, 0, 7, "#1f2937");
          if(det) for(let x = .6; x < 1.5; x += .15) line(c, [P(x, 1.5, 0), P(x, 1.5, 10)], "rgba(255,255,255,.35)", 1);
          box(c, P, .4, .4, 1.6, 1.6, 10, 12.5, "#1e40af");
          line(c, [P(1.8, 1.8, 0), P(1.8, 1.8, 20)], "#64748b", Math.max(1, 1.3 * z));
          { const [mx, my] = P(1.8, 1.8, 23); c.fillStyle = "#dc2626"; c.beginPath(); c.arc(mx, my, 5.5 * z, 0, 7); c.fill(); if(det){ c.fillStyle = "#fff"; c.font = `bold ${Math.round(8 * z)}px sans-serif`; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("M", mx, my + .5 * z); } }
          trees([[.2, .2, 1, .55, 1], [1.85, .2, 1, .55, 0]]);
          break;
        }
        case "park": {
          flat(c, P, .02, .02, .98, .98, 0, "#63b95b");
          c.strokeStyle = "#e7d7b9"; c.lineWidth = 4 * z; c.beginPath(); c.moveTo(...P(0, .55)); c.quadraticCurveTo(...P(.5, .2), ...P(1, .5)); c.stroke();
          if(det) for(let k2 = 0; k2 < 9; k2++){ const [fx2, fy2] = P(.6 + r() * .3, .65 + r() * .28); c.fillStyle = ["#f472b6", "#facc15", "#f87171"][k2 % 3]; c.beginPath(); c.arc(fx2, fy2, 1.6 * z, 0, 7); c.fill(); }
          box(c, P, .42, .56, .58, .62, 2, 3.2, "#8b5e3c", null, false);
          trees([[.22, .25, 1, .8, 0], [.78, .26, 1, .65, 1], [.28, .8, 2, .65]]);
          break;
        }
        case "plaza": {
          base("#d6d3d1");
          if(det) for(let k2 = .25; k2 < 2; k2 += .25){ line(c, [P(k2, 0), P(k2, 2)], "rgba(0,0,0,.08)", 1); line(c, [P(0, k2), P(2, k2)], "rgba(0,0,0,.08)", 1); }
          trees([[.3, .3, 1, .7, 1], [1.7, .3, 1, .7, 0]]);
          cyl(c, P, z, 1, 1, .5, 0, 3.5, "#a8a29e", "#5cc2f2");
          { const [wx, wy] = P(1, 1, 3.5); c.fillStyle = "rgba(255,255,255,.35)"; c.beginPath(); c.ellipse(wx - 6 * z, wy - 2 * z, 7 * z, 3 * z, 0, 0, 7); c.fill(); }
          cyl(c, P, z, 1, 1, .08, 3.5, 11, "#e5e7eb"); cyl(c, P, z, 1, 1, .22, 11, 12.5, "#d6d3d1", "#7dd3fc");
          if(det){ c.strokeStyle = "rgba(255,255,255,.85)"; c.lineWidth = Math.max(1, z); const [tx, ty] = P(1, 1, 16); c.beginPath(); for(const [ex, ey] of [P(.75, 1, 3.5), P(1.25, 1, 3.5), P(1, .75, 3.5), P(1, 1.25, 3.5)]){ c.moveTo(tx, ty); c.quadraticCurveTo((tx + ex) / 2, ty - 6 * z, ex, ey); } c.stroke(); }
          for(const [x, y] of [[.2, 1.2], [1.2, .2]]) box(c, P, x, y, x + .3, y + .08, 2, 3.2, "#8b5e3c", null, false);
          trees([[.3, 1.7, 1, .7, 2], [1.7, 1.7, 1, .7, 1]]);
          break;
        }
        case "bigpark": {
          base("#5fb85a");
          c.strokeStyle = "#e7d7b9"; c.lineWidth = 4 * z; c.beginPath(); c.moveTo(...P(0, 1.6)); c.quadraticCurveTo(...P(1, .9), ...P(1.4, 3)); c.moveTo(...P(1.3, 0)); c.quadraticCurveTo(...P(1, 1.3), ...P(3, 2.6)); c.stroke();
          { const [px2, py2] = P(2.05, 1.05), rx = 1.05 * 45.25 * z * .75, ry = rx * .5; c.fillStyle = "#d9c38f"; c.beginPath(); c.ellipse(px2, py2, rx + 3 * z, ry + 2 * z, 0, 0, 7); c.fill(); c.fillStyle = "#3b8fd9"; c.beginPath(); c.ellipse(px2, py2, rx, ry, 0, 0, 7); c.fill(); c.fillStyle = "rgba(255,255,255,.3)"; c.beginPath(); c.ellipse(px2 - rx * .3, py2 - ry * .3, rx * .35, ry * .2, 0, 0, 7); c.fill(); if(det){ c.fillStyle = "#fff"; c.beginPath(); c.ellipse(px2 + rx * .3, py2 + ry * .1, 2.5 * z, 1.5 * z, 0, 0, 7); c.fill(); } }
          const items = [[.4, .45, 1, .85, 0], [.5, 2.6, 2, .8], [1.65, .3, 1, .8, 1], [2.65, 2.55, 1, .8, 2], [2.75, .35, 2, .75], [.35, 1.2, 1, .7, 3], [2.4, 2.85, 1, .6, 0], [1.9, 2.6, 2, .65]];
          items.push([1, 2.2, "gazebo"]); items.sort((a, b) => a[0] + a[1] - b[0] - b[1]);
          for(const it of items){ if(it[2] === "gazebo"){ cyl(c, P, z, 1, 2.2, .3, 0, 2, "#e5e7eb"); for(const [dx, dy] of [[-.2, -.2], [.2, -.2], [-.2, .2], [.2, .2]]) line(c, [P(1 + dx, 2.2 + dy, 2), P(1 + dx, 2.2 + dy, 12)], "#f8fafc", Math.max(1, z)); cone(c, P, z, 1, 2.2, .36, 12, 19, "#b45309"); } else treeAt(c, P, z, it[0], it[1], it[2], it[3], it[4] || 0); }
          break;
        }
        case "stadium": {
          base("#9ca3af");
          const pole = (x, y) => { line(c, [P(x, y, 0), P(x, y, 40)], "#6b7280", Math.max(1, 1.4 * z)); box(c, P, x - .08, y - .08, x + .08, y + .08, 38, 42, "#e5e7eb", "#fffbe6", false); };
          pole(.12, .12); pole(2.88, .12); pole(.12, 2.88);
          shadow(c, P, .25, .25, 2.75, 2.75, 22);
          box(c, P, .25, .25, 2.75, 2.75, 0, 22, "#e5e7eb");
          fy(c, P, 2.75, .25, 2.75, 16, 20, "#2563eb"); fx(c, P, 2.75, .25, 2.75, 16, 20, "#1d4ed8");
          if(det) for(let x = .5; x < 2.7; x += .45){ fy(c, P, 2.75, x, x + .18, 0, 7, "#374151"); fx(c, P, 2.75, x, x + .18, 0, 7, "#1f2937"); }
          flat(c, P, .35, .35, 2.65, 2.65, 22.1, "#dc2626"); flat(c, P, .55, .55, 2.45, 2.45, 22.2, "#f87171"); flat(c, P, .75, .75, 2.25, 2.25, 22.3, "#2f9e44");
          if(det){ for(let k2 = 0; k2 < 6; k2 += 2) flat(c, P, .75 + k2 * .25, .75, 1 + k2 * .25, 2.25, 22.35, "rgba(255,255,255,.09)"); c.strokeStyle = "rgba(255,255,255,.85)"; c.lineWidth = 1; c.beginPath(); const R = [P(.85, .85, 22.4), P(2.15, .85, 22.4), P(2.15, 2.15, 22.4), P(.85, 2.15, 22.4)]; c.moveTo(...R[0]); for(const p of R) c.lineTo(...p); c.closePath(); c.moveTo(...P(1.5, .85, 22.4)); c.lineTo(...P(1.5, 2.15, 22.4)); c.stroke(); c.beginPath(); c.ellipse(...P(1.5, 1.5, 22.4), 10 * z, 5 * z, 0, 0, 7); c.stroke(); }
          pole(2.88, 2.88);
          break;
        }
        case "spire": {
          base("#cbd5e1");
          if(det) for(let k2 = .25; k2 < 2; k2 += .25){ line(c, [P(k2, 0), P(k2, 2)], "rgba(0,0,0,.06)", 1); line(c, [P(0, k2), P(2, k2)], "rgba(0,0,0,.06)", 1); }
          shadow(c, P, .25, .25, 1.75, 1.75, 200, 1.2);
          box(c, P, .25, .25, 1.75, 1.75, 0, 14, "#94a3b8"); windows(c, P, z, .25, .25, 1.75, 1.75, 0, 14, "#e0f2fe", 8, .16);
          box(c, P, .45, .45, 1.55, 1.55, 14, 80, "#bfdbfe"); windows(c, P, z, .45, .45, 1.55, 1.55, 14, 80, "rgba(255,255,255,.55)", 7, .1);
          box(c, P, .6, .6, 1.4, 1.4, 80, 140, "#c7dcf5"); windows(c, P, z, .6, .6, 1.4, 1.4, 80, 140, "rgba(255,255,255,.55)", 7, .1);
          box(c, P, .75, .75, 1.25, 1.25, 140, 158, "#e0f2fe");
          cyl(c, P, z, 1, 1, .48, 158, 165, "#94a3b8", "#cbd5e1");
          if(det){ const [ox, oy] = P(1, 1, 161.5); c.strokeStyle = "rgba(255,241,193,.9)"; c.lineWidth = Math.max(1, 1.5 * z); c.beginPath(); c.ellipse(ox, oy, .48 * 45.25 * z, .48 * 22.63 * z, 0, .1, Math.PI - .1); c.stroke(); }
          box(c, P, .8, .8, 1.2, 1.2, 165, 178, "#e0f2fe");
          line(c, [P(1, 1, 178), P(1, 1, 205)], "#f8fafc", Math.max(1, 1.6 * z));
          { const [ax2, ay2] = P(1, 1, 205); c.fillStyle = "#ef4444"; c.beginPath(); c.arc(ax2, ay2, 2.2 * z, 0, 7); c.fill(); }
          trees([[.12, .12, 1, .55, 1], [1.88, 1.88, 1, .55, 0], [.12, 1.88, 1, .55, 2]]);
          break;
        }
      }
    });
  }
  function treeSprite(v, n){
    return sprite("t" + v + "-" + n, 1, 1, 40, (c, P, z, r) => {
      const all = [[.28, .3], [.7, .32], [.32, .72], [.74, .74], [.5, .52]];
      const count = v === 3 ? 3 + (n & 1) : 2 + (n & 1);
      const spots = all.slice(0, count).map(([x, y]) => [x + (r() - .5) * .14, y + (r() - .5) * .14]).sort((a, b) => a[0] + a[1] - b[0] - b[1]);
      spots.forEach(([x, y], k2) => {
        const kind = v === 2 ? 2 : v === 3 && k2 % 2 ? 2 : 1, ci = v === 1 ? 0 : (r() < .12 ? 3 : 1 + (k2 & 1));
        treeAt(c, P, z, x, y, kind, .75 + r() * .35, ci);
      });
      if(z >= .7) for(let k2 = 0; k2 < 4; k2++){ const [bx, by] = P(r(), r()); c.fillStyle = "rgba(30,80,30,.35)"; c.beginPath(); c.ellipse(bx, by, 2.5 * z, 1.2 * z, 0, 0, 7); c.fill(); }
    });
  }
  const LOT = {1:"#86b86a", 2:"#9fb59a", 3:"#b9bec8", 4:"#b7bcc6", 5:"#a59f92", 6:"#c7ccd6"};
  let time = 0;
  function groundColor(i, x, y){
    if(ter[i] === 1){ const s = Math.sin(time * 1.6 + x * 0.7 + y * 0.45) * 0.5 + 0.5; return `rgb(${40 + s * 14},${118 + s * 18},${190 + s * 16})`; }
    if(ter[i] === 2) return (x + y) % 2 ? "#e3d29b" : "#dccb92";
    const n = ((x * 73856093) ^ (y * 19349663)) & 7;
    return ["#6dab55", "#70ae57", "#6aa852", "#73b05a", "#6ca954", "#71ad58", "#68a651", "#6fac56"][n];
  }
  /* small details on open ground: grass tufts and flowers, foam where water meets land */
  function groundDetail(x, y, i){
    const z = zoomOf();
    if(ter[i] === 1){
      if(z < .5) return;
      const nb = [[1, 0], [0, 1], [-1, 0], [0, -1]], corner = [tilePt(x + 1, y), tilePt(x + 1, y + 1), tilePt(x, y + 1), tilePt(x, y)];
      c.strokeStyle = `rgba(255,255,255,${.35 + Math.sin(time * 2 + x + y) * .15})`; c.lineWidth = Math.max(1, 1.5 * z); c.beginPath(); let any = false;
      nb.forEach(([dx, dy], k2) => { const j = inb(x + dx, y + dy) ? idx(x + dx, y + dy) : -1; if(j >= 0 && ter[j] !== 1 && !road[j]){ any = true; c.moveTo(...corner[k2]); c.lineTo(...corner[(k2 + 1) % 4]); } });
      if(any) c.stroke();
      const hsh = (x * 374761393 + y * 668265263) >>> 0;
      if((hsh & 7) === 0){ const ph = (time * .6 + (hsh >> 8) % 10 / 10) % 1, [sx, sy] = tilePt(x + .3 + ((hsh >> 4) & 7) / 14, y + .3 + ((hsh >> 12) & 7) / 14); c.fillStyle = `rgba(255,255,255,${Math.sin(ph * Math.PI) * .6})`; c.fillRect(sx - 3 * z, sy, 6 * z, 1.2 * z); }
      return;
    }
    if(z < .7) return;
    const hsh = (x * 374761393 + y * 668265263) >>> 0;
    if((hsh & 3) !== 0) return;
    for(let k2 = 0; k2 < 3; k2++){
      const hv = (hsh >>> (k2 * 7 + 3)) & 127, [sx, sy] = tilePt(x + .15 + (hv & 15) / 20, y + .15 + (hv >> 4) / 9);
      if(ter[i] === 2){ c.fillStyle = "rgba(160,130,70,.35)"; c.fillRect(sx, sy, 1.6 * z, 1.2 * z); continue; }
      if(k2 === 2 && (hsh & 64)){ c.fillStyle = ["#fef9c3", "#fde047", "#f9a8d4", "#ffffff"][(hsh >> 20) & 3]; c.beginPath(); c.arc(sx, sy, 1.4 * z, 0, 7); c.fill(); }
      else { c.strokeStyle = "rgba(40,100,40,.55)"; c.lineWidth = Math.max(1, .8 * z); c.beginPath(); c.moveTo(sx - 1.5 * z, sy); c.lineTo(sx - 2 * z, sy - 3 * z); c.moveTo(sx, sy); c.lineTo(sx, sy - 3.5 * z); c.moveTo(sx + 1.5 * z, sy); c.lineTo(sx + 2 * z, sy - 3 * z); c.stroke(); }
    }
  }
  function drawRoad(c, x, y, i){
    const t = road[i], z = zoomOf(), water = ter[i] === 1;
    if(water){ const a = tilePt(x, y + 1), b = tilePt(x + 1, y + 1), d = tilePt(x + 1, y); poly(c, [a, b, [b[0], b[1] + 6 * z], [a[0], a[1] + 6 * z]], "#78716c"); poly(c, [b, d, [d[0], d[1] + 6 * z], [b[0], b[1] + 6 * z]], "#57534e"); }
    const asph = t === 3 ? "#3a3f4a" : t === 2 ? "#454a56" : "#555a66";
    if(z < 0.5){ diamond(c, x, y, asph); return; }
    const nb = [[1, 0], [0, 1], [-1, 0], [0, -1]].map(([dx, dy]) => inb(x + dx, y + dy) && road[idx(x + dx, y + dy)] ? 1 : 0);
    const cnt = nb[0] + nb[1] + nb[2] + nb[3];
    diamond(c, x, y, water ? "#8f8a84" : t === 3 ? "#7c8089" : "#b9bdc5");
    const s = t === 3 ? .05 : t === 2 ? .09 : .13;
    const ax0 = x + (nb[2] ? 0 : s), ax1 = x + 1 - (nb[0] ? 0 : s), ay0 = y + (nb[3] ? 0 : s), ay1 = y + 1 - (nb[1] ? 0 : s);
    const A = [tilePt(ax0, ay0), tilePt(ax1, ay0), tilePt(ax1, ay1), tilePt(ax0, ay1)];
    poly(c, A, asph);
    // curb edges where there is no road
    c.strokeStyle = t === 3 ? "#d1d5db" : "rgba(0,0,0,.28)"; c.lineWidth = Math.max(1, (t === 3 ? 1.6 : 1) * z); c.beginPath();
    const ed = [[1, 2], [2, 3], [3, 0], [0, 1]];   // +x: A1→A2, +y: A2→A3, -x: A3→A0, -y: A0→A1
    nb.forEach((on, k2) => { if(on) return; const [a, b] = ed[k2]; c.moveTo(...A[a]); c.lineTo(...A[b]); });
    c.stroke();
    if(t === 3 && !water){ c.strokeStyle = "#e5e7eb"; c.lineWidth = Math.max(1, 1.2 * z); c.beginPath(); nb.forEach((on, k2) => { if(on) return; const [a, b] = ed[k2]; c.moveTo(A[a][0], A[a][1] - 3 * z); c.lineTo(A[b][0], A[b][1] - 3 * z); }); c.stroke(); }
    const dirs = [[1, 0], [0, 1], [-1, 0], [0, -1]], cx = x + .5, cy = y + .5;
    if(cnt >= 3 && t < 3){
      // crossing: zebra stripes on every arm
      c.fillStyle = "rgba(255,255,255,.78)";
      nb.forEach((on, k2) => {
        if(!on) return; const [dx, dy] = dirs[k2], px2 = dy ? 1 : 0, py2 = dx ? 1 : 0;
        const q = (d, u) => tilePt(cx + dx * d + px2 * (u - .5), cy + dy * d + py2 * (u - .5));
        for(let j = 0; j < 5; j++){ const u0 = .17 + j * .14, u1 = u0 + .07; const p1 = q(.3, u0), p2 = q(.44, u0), p3 = q(.44, u1), p4 = q(.3, u1); c.beginPath(); c.moveTo(...p1); c.lineTo(...p2); c.lineTo(...p3); c.lineTo(...p4); c.fill(); }
      });
      return;
    }
    const [sx, sy] = tilePt(cx, cy);
    const seg = (o, col, w, dash) => {
      c.strokeStyle = col; c.lineWidth = Math.max(1, w * z); c.setLineDash(dash ? [4 * z, 4 * z] : []); c.beginPath(); let any = false;
      nb.forEach((on, k2) => { if(!on) return; any = true; const [dx, dy] = dirs[k2], px2 = dy ? 1 : 0, py2 = dx ? 1 : 0; c.moveTo(...tilePt(cx + px2 * o, cy + py2 * o)); c.lineTo(...tilePt(cx + dx * .5 + px2 * o, cy + dy * .5 + py2 * o)); });
      if(!any){ c.moveTo(sx - 4 * z, sy); c.lineTo(sx + 4 * z, sy); }
      c.stroke(); c.setLineDash([]);
    };
    if(t === 1) seg(0, "rgba(255,255,255,.75)", 1, true);
    else if(t === 2){ seg(-.025, "#facc15", 1, false); seg(.025, "#facc15", 1, false); }
    else { seg(0, "#fde047", 1.6, false); seg(-.24, "rgba(255,255,255,.7)", 1, true); seg(.24, "rgba(255,255,255,.7)", 1, true); }
  }
  /* a street lamp on some sidewalks, drawn with the objects so buildings in front hide it */
  function drawLamp(x, y, i){
    const t = road[i]; if(t === 3 || ter[i] === 1 || ((x * 3 + y * 5) % 4)) return;
    const z = zoomOf(); if(z < .7) return;
    const noY = !(inb(x, y + 1) && road[idx(x, y + 1)]), noX = !(inb(x + 1, y) && road[idx(x + 1, y)]);
    let lx, ly; if(noY){ lx = x + .5; ly = y + .95; } else if(noX){ lx = x + .95; ly = y + .5; } else return;
    const [bx, by] = tilePt(lx, ly), [tx, ty] = tilePt(lx, ly, 17);
    c.strokeStyle = "#4b5563"; c.lineWidth = Math.max(1, 1.1 * z); c.beginPath(); c.moveTo(bx, by); c.lineTo(tx, ty); c.lineTo(tx - 3 * z, ty + 1 * z); c.stroke();
    c.fillStyle = "#fef3c7"; c.fillRect(tx - 4.5 * z, ty, 3 * z, 1.6 * z);
  }
  /* overlay colour for tile i, or null */
  const OVL = {
    traffic: i => { if(!road[i]) return "rgba(15,20,35,.45)"; const r = flow[i] / ROADS[road[i]].cap; return r < .5 ? "rgba(34,197,94,.85)" : r < 1 ? "rgba(250,204,21,.85)" : "rgba(239,68,68,.9)"; },
    util: i => { const o = blds.get(bid[i]); if(!o) return road[i] ? null : "rgba(15,20,35,.4)"; return !o.pow ? "rgba(239,68,68,.75)" : !o.wat ? "rgba(147,51,234,.75)" : "rgba(34,197,94,.6)"; },
    land: i => ter[i] === 1 ? null : `hsla(${lv[i] * 1.2},80%,50%,.6)`,
    pollution: i => ter[i] === 1 ? null : pol[i] < 3 ? "rgba(15,20,35,.25)" : `rgba(120,53,15,${.2 + pol[i] / 130})`,
    happy: i => { const o = blds.get(bid[i]); if(!o || isSvc(o)) return "rgba(15,20,35,.4)"; if(o.ab) return "rgba(80,80,80,.8)"; return `hsla(${(o.happy || 50) * 1.2},80%,48%,.75)`; }
  };
  function coverageOverlay(){ const t = TOOLS[tool]; if(!t || t.kind !== "bld") return null; const d = SV[tool]; return d.cov ? d.cov : null; }

  function render(){
    const z = zoomOf();
    c.fillStyle = "#1f3b2c"; c.fillRect(0, 0, W, H);
    // visible tile range
    let x0 = N, x1 = -1, y0 = N, y1 = -1;
    for(const [sx, sy] of [[0, 0], [W, 0], [0, H + 220 * z], [W, H + 220 * z]]){ const [tx, ty] = pick(sx, sy); x0 = Math.min(x0, tx); x1 = Math.max(x1, tx); y0 = Math.min(y0, ty); y1 = Math.max(y1, ty); }
    x0 = Math.max(0, x0 - 1); y0 = Math.max(0, y0 - 1); x1 = Math.min(N - 1, x1 + 1); y1 = Math.min(N - 1, y1 + 1);
    const visible = (x, y) => { const [sx, sy] = tileTop(x, y); return sx > -40 * z && sx < W + 40 * z && sy > -40 * z && sy < H + 240 * z; };
    const covKey = coverageOverlay(), ovl = covKey ? (i => `rgba(34,197,94,${cov[covKey][i] * .7})`) : OVL[S.overlay];
    // edge of the map: a darker band
    { const a = tileTop(0, 0), b = tileTop(N, 0), d = tileTop(N, N), e = tileTop(0, N); poly(c, [[a[0], a[1] - 2], [b[0] + 3, b[1]], [d[0], d[1] + 12 * z], [e[0] - 3, e[1]]], "#16261c"); }
    for(let y = y0; y <= y1; y++) for(let x = x0; x <= x1; x++){
      if(!visible(x, y)) continue;
      const i = idx(x, y);
      if(road[i]) drawRoad(c, x, y, i);
      else {
        const o = bid[i] ? blds.get(bid[i]) : null;
        diamond(c, x, y, o ? (isSvc(o) ? "#9aa1ab" : LOT[o.z]) : groundColor(i, x, y));
        if(!o && !zone[i]) groundDetail(x, y, i);
        if(zone[i] && !o){ diamond(c, x, y, ZN[zone[i]].col + "55", .08); if(z >= .5){ c.strokeStyle = ZN[zone[i]].col; c.lineWidth = 1; const pts = [tilePt(x + .1, y + .1), tilePt(x + .9, y + .1), tilePt(x + .9, y + .9), tilePt(x + .1, y + .9)]; c.beginPath(); c.moveTo(...pts[0]); for(const p of pts.slice(1)) c.lineTo(...p); c.closePath(); c.stroke(); } }
      }
      if(ovl){ const col = ovl(i); if(col) diamond(c, x, y, col); }
    }
    drawCars();
    // objects back to front
    c.globalAlpha = ovl ? 0.55 : 1;
    const icons = [];
    for(let d = x0 + y0; d <= x1 + y1; d++){
      for(let x = Math.max(x0, d - y1); x <= Math.min(x1, d - y0); x++){
        const y = d - x; if(!visible(x, y)) continue;
        const i = idx(x, y);
        if(tree[i] && !bid[i] && !road[i]){ const s = treeSprite(tree[i], (x * 7 + y * 13) & 3), [sx, sy] = tileTop(x, y); c.drawImage(s.cv, sx - s.ax, sy - s.ay); }
        if(road[i]) drawLamp(x, y, i);
        const id = bid[i]; if(!id) continue;
        const o = blds.get(id); if(!o || x !== o.x + o.w - 1 || y !== o.y + o.h - 1) continue;
        const s = isSvc(o) ? svcSprite(o) : zoneSprite(o), [sx, sy] = tileTop(o.x, o.y);
        c.drawImage(s.cv, sx - s.ax, sy - s.ay);
        if(o.t === "wind") drawBlades(o);
        if(sel === o){ c.strokeStyle = "#fff"; c.lineWidth = 2; const pts = [tilePt(o.x, o.y), tilePt(o.x + o.w, o.y), tilePt(o.x + o.w, o.y + o.h), tilePt(o.x, o.y + o.h)]; c.beginPath(); c.moveTo(...pts[0]); for(const p of pts.slice(1)) c.lineTo(...p); c.closePath(); c.stroke(); }
        const ic = iconOf(o); if(ic) icons.push([o, ic]);
        smokeFrom(o);
      }
    }
    c.globalAlpha = 1;
    drawParts();
    for(const [o, ic] of icons){
      const [sx, sy] = tilePt(o.x + o.w / 2, o.y + o.h / 2, heightOf(o) + 18 + Math.sin(time * 4 + o.id) * 3);
      const r = Math.max(8, 11 * z); c.fillStyle = "rgba(255,255,255,.92)"; c.beginPath(); c.arc(sx, sy, r, 0, 7); c.fill();
      c.font = `${Math.round(r * 1.2)}px "Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif`; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(ic, sx, sy + 1);
    }
    drawPreview();
  }
  function iconOf(o){
    if(isSvc(o)) return o.road < 0 ? "🚧" : !o.pow ? "⚡" : null;
    if(o.ab) return null;
    if(o.fire > 0) return "🔥";
    if(!o.pow && o.noPow > 2) return "⚡";
    if(!o.wat && o.noWat > 2) return "💧";
    if(S.mile >= 1 && ST.pop > 200 && cov.garbage[idx(o.x, o.y)] < 0.2 && (o.id % 4 === 0)) return "🗑️";
    return null;
  }
  function drawBlades(o){
    const z = zoomOf(), [sx, sy] = tilePt(o.x + .5, o.y + .5, 47), a0 = time * (o.pow !== false ? 3 : 0.5) + o.id;
    c.strokeStyle = "#f8fafc"; c.lineWidth = Math.max(1.2, 2.2 * z); c.lineCap = "round"; c.beginPath();
    for(let k2 = 0; k2 < 3; k2++){ const a = a0 + k2 * 2.094; c.moveTo(sx, sy); c.lineTo(sx + Math.cos(a) * 18 * z, sy + Math.sin(a) * 18 * z); }
    c.stroke(); c.lineCap = "butt";
  }
  /* ---------- cars and particles ---------- */
  const CARCOL = ["#ef4444", "#3b82f6", "#f8fafc", "#facc15", "#22c55e", "#111827", "#a855f7", "#fb923c"];
  function spawnCars(dt){
    if(!carPaths.length || S.speed === 0) return;
    const want = traffic.cars || 0;
    let tries = 0;
    while(cars.length < want && tries++ < 4){
      let r = Math.random() * carPaths.reduce((a, p) => a + p.w, 0), P = carPaths[0];
      for(const p of carPaths){ r -= p.w; if(r <= 0){ P = p; break; } }
      const p = Math.random() < 0.5 ? P.p : P.p.slice().reverse();
      cars.push({p, t: Math.random() * Math.min(3, p.length - 1), col: CARCOL[rnd(CARCOL.length)], truck: P.truck});
    }
  }
  function moveCars(dt){
    const mult = [0, 1, 1.6, 2.4][S.speed];
    for(let n = cars.length - 1; n >= 0; n--){
      const car = cars[n], j = car.p[Math.min(car.p.length - 1, Math.floor(car.t))], ratio = road[j] ? flow[j] / ROADS[road[j]].cap : 0;
      car.t += dt * mult * 2.2 / (1 + Math.max(0, ratio - 0.7) * 2.5) * (car.truck ? 0.8 : 1);
      if(car.t >= car.p.length - 1) cars.splice(n, 1);
    }
  }
  function drawCars(){
    const z = zoomOf(); if(z < 0.5) return;
    for(const car of cars){
      const k2 = Math.floor(car.t), f = car.t - k2, a = car.p[k2], b = car.p[Math.min(k2 + 1, car.p.length - 1)];
      const ax = a % N + .5, ay = ((a / N) | 0) + .5, bx = b % N + .5, by = ((b / N) | 0) + .5;
      const dx = bx - ax, dy = by - ay, x = ax + dx * f - dy * .17, y = ay + dy * f + dx * .17;
      const L = car.truck ? .2 : .12, Wd = .065, col = car.col;
      const mk = (l0, l1, wd) => [[x + dx * l0 - dy * wd, y + dy * l0 + dx * wd], [x + dx * l1 - dy * wd, y + dy * l1 + dx * wd], [x + dx * l1 + dy * wd, y + dy * l1 - dx * wd], [x + dx * l0 + dy * wd, y + dy * l0 - dx * wd]];
      const prism = (pts, h0, h1, cl, topCol) => {
        const top = pts.map(p => tilePt(p[0], p[1], h1)), bot = pts.map(p => tilePt(p[0], p[1], h0));
        const sides = [0, 1, 2, 3].map(s => [s, (s + 1) % 4]).sort((u, v) => (pts[u[0]][0] + pts[u[0]][1] + pts[u[1]][0] + pts[u[1]][1]) - (pts[v[0]][0] + pts[v[0]][1] + pts[v[1]][0] + pts[v[1]][1]));
        for(const [a2, b2] of sides) poly(c, [bot[a2], bot[b2], top[b2], top[a2]], shade(cl, (pts[a2][0] + pts[b2][0]) / 2 - x > (pts[a2][1] + pts[b2][1]) / 2 - y ? .66 : .86));
        poly(c, top, topCol || cl);
      };
      if(car.truck){ prism(mk(-L, L * .38, Wd), .5, 7, "#e5e7eb"); prism(mk(L * .45, L, Wd * .9), .5, 5, col, shade(col, 1.1)); }
      else { prism(mk(-L, L, Wd), .5, 3, col); prism(mk(-L * .5, L * .35, Wd * .8), 3, 5.2, "#2b3445", shade(col, 1.12)); }
    }
  }
  function burst(x, y, h, cols, n, spd = 1){
    if(!cols) return;
    for(let i = 0; i < n; i++) parts.push({x, y, h, vx:(Math.random() - .5) * spd, vy:(Math.random() - .5) * spd, vh: 20 + Math.random() * 40 * spd, life: .6 + Math.random() * .6, col: cols[rnd(cols.length)], s: 2 + Math.random() * 2, g: 60});
  }
  function smokeFrom(o){
    if(S.speed === 0 || Math.random() > 0.08) return;
    if(o.fire > 0){ for(let i = 0; i < 2; i++) parts.push({x:o.x + .3 + Math.random() * .4, y:o.y + .3 + Math.random() * .4, h:heightOf(o) * .6, vx:0, vy:0, vh:25 + Math.random() * 20, life:.8, col: Math.random() < .5 ? "#f97316" : "#fbbf24", s:3 + Math.random() * 3, g:0}); return; }
    if(o.ab || !working(o)) return;
    if(o.z === 5 && o.k === "z") parts.push({x:o.x + .8, y:o.y + .2, h:[0, 34, 38, 46][o.lvl] + 2, vx:.05, vy:-.03, vh:14, life:2.2, col:"rgba(180,180,180,.5)", s:3, g:-2, grow:1});
    if(o.t === "coal"){ parts.push({x:o.x + .85 + (Math.random() - .5) * .3, y:o.y + .85, h:48, vx:.06, vy:-.04, vh:12, life:2.6, col:"rgba(245,245,245,.55)", s:7, g:-2, grow:1}); parts.push({x:o.x + 2.68, y:o.y + .48, h:62, vx:.08, vy:-.05, vh:16, life:3, col:"rgba(90,90,90,.55)", s:5, g:-2, grow:1}); parts.push({x:o.x + 2.08, y:o.y + .38, h:54, vx:.08, vy:-.05, vh:16, life:3, col:"rgba(110,110,110,.5)", s:4, g:-2, grow:1}); }
  }
  function moveParts(dt){
    for(let i = parts.length - 1; i >= 0; i--){
      const p = parts[i]; p.x += p.vx * dt; p.y += p.vy * dt; p.h += p.vh * dt; p.vh -= p.g * dt; if(p.grow) p.s += dt * 3;
      if((p.life -= dt) <= 0) parts.splice(i, 1);
    }
    if(parts.length > 600) parts.splice(0, parts.length - 600);
  }
  function drawParts(){
    const z = zoomOf();
    for(const p of parts){ const [sx, sy] = tilePt(p.x, p.y, p.h); c.globalAlpha = Math.min(1, p.life * 1.5); c.fillStyle = p.col; c.beginPath(); c.arc(sx, sy, p.s * z, 0, 7); c.fill(); }
    c.globalAlpha = 1;
  }

  /* ---------- building tools ---------- */
  const clampT = ([x, y]) => [clamp(x, 0, N - 1), clamp(y, 0, N - 1)];   // drags that leave the map stop at its edge
  function roadPath(a, b){
    [a, b] = [clampT(a), clampT(b)];
    const out = []; let [x, y] = a; const [bx, by] = b;
    const horizFirst = Math.abs(bx - x) >= Math.abs(by - y);
    const stepX = () => { while(x !== bx){ out.push([x, y]); x += Math.sign(bx - x); } }, stepY = () => { while(y !== by){ out.push([x, y]); y += Math.sign(by - y); } };
    if(horizFirst){ stepX(); stepY(); } else { stepY(); stepX(); }
    out.push([bx, by]);
    return out.filter(([px2, py2]) => inb(px2, py2));
  }
  function roadPlan(list, type){
    let cost = 0, n = 0, why = "";
    for(const [x, y] of list){
      const i = idx(x, y);
      if(road[i] >= type) continue;
      if(bid[i]){ why = "Something is in the way"; continue; }
      cost += (ROADS[type].cost - (road[i] ? ROADS[road[i]].cost : 0)) * (ter[i] === 1 ? 4 : 1) + (tree[i] ? 5 : 0); n++;
    }
    if(!why && !n) why = "Already built";
    if(!why && cost > 0 && cost > S.money) why = "Not enough money";
    return {cost, ok: !why, why, n};
  }
  function rectTiles(a, b){
    [a, b] = [clampT(a), clampT(b)];
    const out = [];
    for(let y = Math.min(a[1], b[1]); y <= Math.max(a[1], b[1]); y++) for(let x = Math.min(a[0], b[0]); x <= Math.max(a[0], b[0]); x++) if(inb(x, y)) out.push([x, y]);
    return out;
  }
  function rectPlan(list, t){
    let cost = 0, n = 0;
    for(const [x, y] of list){
      const i = idx(x, y), o = bid[i] ? blds.get(bid[i]) : null;
      if(t === "tree"){ if(ter[i] !== 1 && !road[i] && !o && !zone[i] && !tree[i]){ cost += 15; n++; } }
      else if(t === "dezone"){ if(zone[i]) n++; }
      else if(t === "doze"){ if((road[i] && road[i] < 3) || o || tree[i]) n++; }
      else if(TOOLS[t].kind === "zone"){ if(ter[i] !== 1 && !road[i] && (!o || (!isSvc(o) && o.z === TOOLS[t].zone)) && zone[i] !== TOOLS[t].zone) n++; }
    }
    const why = !n ? "Nothing to do here" : cost > 0 && cost > S.money ? "Not enough money" : "";
    return {cost, n, ok: !why, why};
  }
  function bldPlan(t, x0, y0){
    const d = SV[t]; let why = "", water = false;
    for(let y = y0; y < y0 + d.h; y++) for(let x = x0; x < x0 + d.w; x++){
      if(!inb(x, y)){ why = "Off the map"; continue; }
      const i = idx(x, y);
      if(ter[i] === 1) why = why || "Can't build on water";
      else if(road[i]) why = why || "A road is in the way";
      else if(bid[i]) why = why || "Something is in the way";
    }
    if(d.nearWater){
      for(let y = y0 - 1; y <= y0 + d.h; y++) for(let x = x0 - 1; x <= x0 + d.w; x++) if(inb(x, y) && ter[idx(x, y)] === 1) water = true;
      if(!water) why = why || "Must touch a lake or river";
    }
    if(!why && d.cost > S.money) why = "Not enough money";
    let hasRoad = false;
    if(!why){ const tmp = {x:x0, y:y0, w:d.w, h:d.h}; hasRoad = svcRoad(tmp) >= 0; }
    return {cost: d.cost, ok: !why, why, hasRoad};
  }
  const footAt = (t, tx, ty) => { const d = SV[t]; return [tx - Math.floor((d.w - 1) / 2), ty - Math.floor((d.h - 1) / 2)]; };
  function refresh(){ rebuildRoads(); utilities(); coverage(); candidates = null; }
  function apply(a, b){
    const t = TOOLS[tool]; if(!t) return;
    if(t.kind === "road"){
      const list = roadPath(a, b), plan = roadPlan(list, t.road);
      if(!plan.ok){ if(plan.why !== "Already built") say("🚫 " + plan.why); sfx.bad(); return; }
      for(const [x, y] of list){ const i = idx(x, y); if(road[i] >= t.road || bid[i]) continue; road[i] = t.road; tree[i] = 0; zone[i] = 0; }
      S.money -= plan.cost; refresh(); trafficDue = 0; sound.tone(300, .08, "square", .03, 200);
      return;
    }
    if(t.kind === "zone" || t.kind === "rect"){
      const list = rectTiles(a, b), plan = rectPlan(list, tool);
      if(!plan.ok){ say("🚫 " + plan.why); sfx.bad(); return; }
      for(const [x, y] of list){
        const i = idx(x, y), o = bid[i] ? blds.get(bid[i]) : null;
        if(tool === "tree"){ if(ter[i] !== 1 && !road[i] && !o && !zone[i] && !tree[i]) tree[i] = 1 + rnd(3); }
        else if(tool === "dezone"){ if(zone[i]){ zone[i] = 0; if(o && !isSvc(o)) removeBld(o); } }
        else if(tool === "doze"){
          if(o){ if(isSvc(o)) S.money += Math.round(SV[o.t].cost * 0.25); removeBld(o); burst(o.x + o.w / 2, o.y + o.h / 2, 5, ["#a8a29e", "#d6d3d1"], 12); }
          if(road[i] && road[i] < 3) road[i] = 0;
          tree[i] = 0;
        }
        else if(ter[i] !== 1 && !road[i] && (!o || (!isSvc(o) && o.z === t.zone))) zone[i] = t.zone;
      }
      S.money -= plan.cost; refresh(); trafficDue = 0;
      sound.tone(tool === "doze" ? 140 : 520, .07, tool === "doze" ? "sawtooth" : "triangle", .03);
      return;
    }
    if(t.kind === "bld"){
      const [x0, y0] = footAt(tool, b[0], b[1]), plan = bldPlan(tool, x0, y0);
      if(!plan.ok){ say("🚫 " + plan.why); sfx.bad(); return; }
      const d = SV[tool];
      for(let y = y0; y < y0 + d.h; y++) for(let x = x0; x < x0 + d.w; x++){ const i = idx(x, y); tree[i] = 0; zone[i] = 0; }
      const o = addBld({id: nextId++, k:"s", t: tool, x:x0, y:y0, w:d.w, h:d.h, built:S.day});
      S.money -= d.cost; refresh();
      if(!plan.hasRoad) say(`🚧 The ${d.name} needs a road touching it to work.`);
      burst(x0 + d.w / 2, y0 + d.h / 2, 10, ["#fde047", "#fff", "#a3e635"], 16); sound.tone(440, .1, "triangle", .04, 880);
      sel = o; showInfo();
    }
  }

  /* ---------- page ---------- */
  root.innerHTML = `<div class="pm">
    <div class="pm-bar">
      <div class="pm-stat" title="Money · change last month"><span>💰</span><b id="pmMoney"></b><small id="pmNet"></small></div>
      <div class="pm-stat" title="Citizens"><span>👥</span><b id="pmPop"></b><small id="pmTitle"></small></div>
      <div class="pm-stat" title="Average happiness"><span>😊</span><b id="pmHappy"></b></div>
      <div class="pm-stat" title="Date"><span>📅</span><b id="pmDate"></b></div>
      <div class="pm-rci" title="Demand: who wants to move in">${["R", "C", "I", "O"].map(key => `<i data-k="${key}"><em></em><u>${key}</u></i>`).join("")}</div>
      <div class="seg pm-speed" id="pmSpeed"><button data-d="0" title="Pause (Space)">⏸</button><button data-d="1" title="Normal (1)">▶</button><button data-d="2" title="Fast (2)">⏩</button><button data-d="3" title="Fastest (3)">⏭</button></div>
    </div>
    <div class="pm-view">
      <canvas class="pm-cv" width="${W}" height="${H}"></canvas>
      <div class="pm-msgs" id="pmMsgs"></div>
      <div class="pm-tip" id="pmTip" hidden></div>
      <div class="pm-info" id="pmInfo" hidden></div>
      <div class="pm-zoom"><button data-z="1" title="Zoom in (E)">＋</button><button data-z="-1" title="Zoom out (Q)">－</button></div>
    </div>
    <div class="pm-cats" id="pmCats"></div>
    <div class="pm-tools" id="pmTools"></div>
    <div class="pm-panels">
      <section class="pm-card" id="pmGoals"></section>
      <section class="pm-card"><h4>🗺️ Map overlay</h4><div class="pm-ovl" id="pmOvl">
        ${[["none", "None"], ["traffic", "🚗 Traffic"], ["util", "⚡ Power & water"], ["land", "💎 Land value"], ["pollution", "🏭 Pollution"], ["happy", "😊 Happiness"]].map(([d, n]) => `<button data-d="${d}">${n}</button>`).join("")}</div>
        <p class="pm-note">Placing a service shows its coverage in green.</p></section>
      <section class="pm-card" id="pmCity"></section>
      <section class="pm-card" id="pmBudget"></section>
    </div>
    <div class="hint">Drag with the left mouse button to build roads and zones · right-drag or arrow keys / WASD to move · wheel to zoom ·
      🔍 Inspect tool: drag to move, click to look · on touch: two fingers move and pinch · Space pauses <button class="btn ghost pm-new" id="pmNew">🆕 New city</button></div>
  </div>`;
  const cv = root.querySelector(".pm-cv"), c = cv.getContext("2d"), $ = id => root.querySelector("#" + id);
  let tool = "hand", cat = null, sel = null, hover = null, drag = null, budgetOpen = false;

  function say(t){
    const same = msgs.find(m => m.t === t && m.age < 9);
    if(same){ same.age = 0; msgs.splice(msgs.indexOf(same), 1); msgs.push(same); renderMsgs(); return; }
    msgs.push({t, day:S.day, age:0}); if(msgs.length > 30) msgs.shift(); renderMsgs(); }
  function renderMsgs(){
    $("pmMsgs").innerHTML = msgs.filter(m => m.age < 9).slice(-4).map(m => `<div style="opacity:${Math.min(1, (9 - m.age) / 2)}"></div>`).join("");
    const shown = msgs.filter(m => m.age < 9).slice(-4); $("pmMsgs").querySelectorAll("div").forEach((d, i) => d.textContent = shown[i].t);
  }
  function costText(t){
    const T = TOOLS[t];
    if(T.kind === "road") return `$${ROADS[T.road].cost}/tile`;
    if(T.kind === "zone" || t === "dezone") return "free";
    if(t === "tree") return "$15";
    if(t === "doze") return "";
    return money(SV[t].cost) + ` · ${money(SV[t].up)}/mo`;
  }
  const lockedBy = t => MILES.find(m => m.unlock.includes(t));
  function renderTools(){
    $("pmCats").innerHTML = `<button data-cat="hand" class="${tool === "hand" ? "on" : ""}" title="Inspect and move the map (Esc)"><span>🔍</span>Inspect</button>` +
      CATS.map(C => `<button data-cat="${C.id}" class="${cat === C.id ? "on" : ""}"><span>${C.icon}</span>${C.name}</button>`).join("");
    const C = CATS.find(x => x.id === cat);
    $("pmTools").innerHTML = C ? C.tools.map(t => {
      const T = TOOLS[t], open = unlocked(t), m = lockedBy(t);
      return `<button data-tool="${t}" class="${tool === t ? "on" : ""}" ${open ? "" : "disabled"} title="${open ? T.desc : `Unlocks at ${m.name} (${fmt(m.pop)} citizens)`}">
        <span>${open ? T.icon : "🔒"}</span><b>${T.name}</b><small>${open ? costText(t) : `${fmt(m.pop)} 👥`}</small></button>`;
    }).join("") : `<p class="pm-note">Pick a category above. Tip: press Esc to go back to 🔍 Inspect.</p>`;
  }
  function setTool(t){ tool = t; drag = null; if(t !== "hand"){ sel = null; $("pmInfo").hidden = true; } renderTools(); }
  function renderGoals(){
    const g = S.goals < GOALS.length;
    const next = MILES[S.mile + 1];
    let h = `<h4>${g ? "🎯 Getting started" : "🏆 " + MILES[S.mile].name}</h4>`;
    if(g) h += `<ol class="pm-goals">${GOALS.map((G, i) => `<li class="${i < S.goals ? "done" : i === S.goals ? "now" : ""}">${G.t}</li>`).join("")}</ol>`;
    if(next){
      const p = clamp(ST.pop / next.pop, 0, 1);
      h += `<p class="pm-note">Next: <b>${next.name}</b> at ${fmt(next.pop)} citizens (+${money(next.cash)})${next.unlock.length ? ` · unlocks ${next.unlock.map(t => TOOLS[t].name).join(", ")}` : ""}</p>
        <div class="pm-prog"><i style="width:${p * 100}%"></i></div>`;
    } else h += `<p class="pm-note">Every milestone reached. What a city!</p>`;
    $("pmGoals").innerHTML = h;
  }
  function renderCity(){
    const st = ST, pw = util.pw, pu = util.pwUse, wt = util.wt, wu = util.wtUse;
    const row = (k2, v, bad) => `<tr${bad ? ' class="bad"' : ""}><td>${k2}</td><td>${v}</td></tr>`;
    let spark = "";
    if(S.hist.length > 1){
      const m = Math.max(...S.hist.map(h => h[0]), 1), pts = S.hist.map((h, i) => `${(i / (S.hist.length - 1) * 200).toFixed(1)},${(40 - h[0] / m * 38).toFixed(1)}`).join(" ");
      spark = `<svg class="pm-spark" viewBox="0 0 200 42" preserveAspectRatio="none"><polyline points="${pts}"/></svg><p class="pm-note">Population, one point a month</p>`;
    }
    $("pmCity").innerHTML = `<h4>📊 City</h4><table class="pm-tab">
      ${row("Citizens", fmt(st.pop))}${row("Jobs", `${fmt(st.jobs)} (shops ${fmt(st.cJobs)}, industry ${fmt(st.iJobs)}, offices ${fmt(st.oJobs)})`)}
      ${row("Unemployed", Math.round(st.unemp * 100) + "%", st.unemp > .15)}
      ${row("Power", `${fmt(pu)} / ${fmt(pw)} MW`, pu > pw)}${row("Water", `${fmt(wu)} / ${fmt(wt)} units`, wu > wt)}
      ${row("Educated", Math.round(st.edu * 100) + "%")}${row("Traffic jams", Math.round(traffic.jam * 100) + "% of roads", traffic.jam > .1)}
      ${row("Using transit", fmt(traffic.transit) + " commuters")}${row("Abandoned", fmt(st.ab), st.ab > 0)}</table>${spark}`;
  }
  function renderBudget(){
    if(!$("pmBudT")){
      $("pmBudget").innerHTML = `<h4>💵 Budget &amp; taxes</h4>
        ${["R", "C", "I"].map(key => `<label class="pm-tax">${{R:"🏠 Residential", C:"🏪 Commercial", I:"🏭 Industry & offices"}[key]} <b>${S.tax[key]}%</b>
          <input type="range" min="0" max="25" value="${S.tax[key]}" data-tax="${key}"></label>`).join("")}
        <p class="pm-note">Higher taxes: more money, but less demand and unhappier citizens. 9% is neutral.</p><div id="pmBudT"></div>`;
    }
    const b = budget(), lines = o => Object.entries(o).filter(([, v]) => v).map(([key, v]) => `<tr><td>${key}</td><td>${money(v)}</td></tr>`).join("");
    $("pmBudT").innerHTML = `<table class="pm-tab"><tr><th>Income per month</th><th>${money(b.tIn)}</th></tr>${lines(b.inc)}
      <tr><th>Expenses per month</th><th>${money(b.tOut)}</th></tr>${lines(b.exp)}
      <tr class="${b.net < 0 ? "bad" : "good"}"><th>Balance</th><th>${b.net >= 0 ? "+" : ""}${money(b.net)}</th></tr></table>`;
    budgetOpen = true;
  }
  function infoHTML(o){
    if(!o) return "";
    const i = idx(o.x, o.y), close = `<button class="pm-x" data-act="close">✕</button>`;
    if(isSvc(o)){
      const d = SV[o.t], state = o.road < 0 ? "🚧 Needs a road touching it" : !o.pow ? "⚡ No power" : "✅ Working";
      return `${close}<h4>${d.icon} ${d.name}</h4><p>${d.desc}</p><table class="pm-tab">
        <tr><td>Status</td><td>${state}</td></tr>${d.pw ? `<tr><td>Power</td><td>${d.pw} MW</td></tr>` : ""}${d.wt ? `<tr><td>Water</td><td>${d.wt} units</td></tr>` : ""}
        ${d.r ? `<tr><td>Reach</td><td>${d.r} tiles</td></tr>` : ""}<tr><td>Upkeep</td><td>${money(d.up)} a month</td></tr></table>
        <button class="btn ghost" data-act="doze">🚜 Demolish (refund ${money(d.cost * .25)})</button>`;
    }
    const z = ZN[o.z], cap = ZN[o.z].cap[o.lvl], h = happiness(o);
    if(o.ab) return `${close}<h4>🏚️ Abandoned ${z.short.toLowerCase()}</h4><p>Nobody lives or works here any more. It will be cleared and rebuilt when people want to come back. Fix power, water and happiness first.</p>`;
    const names = {power:"Power", water:"Water", police:"Police", fire:"Fire safety", health:"Health care", school:"Schools", garbage:"Garbage", parks:"Parks", pollution:"Pollution", traffic:"Commute", taxes:"Taxes", city:"Landmarks"};
    const fl = Object.entries(h.f).filter(([, v]) => Math.abs(v) >= 0.5).sort((a, b) => a[1] - b[1]).map(([key, v]) => `<span class="${v < 0 ? "neg" : "pos"}">${names[key]} ${v > 0 ? "+" : ""}${Math.round(v)}</span>`).join("");
    const n = needOf(o), L = o.lvl, need = [];
    if(L < 3){
      if((o.happy || 0) < n.happy[L]) need.push(`happiness ${n.happy[L]}`);
      if(n.lv && lv[i] < n.lv[L]) need.push(`land value ${n.lv[L]} (now ${Math.round(lv[i])})`);
      if(n.edu && cov.edu[i] < n.edu[L]) need.push(L === 1 ? "a school nearby" : "great schools (or a university) nearby");
      if(n.cityEdu && ST.edu < n.cityEdu[L]) need.push(`${Math.round(n.cityEdu[L] * 100)}% educated citizens`);
    }
    return `${close}<h4>${["", "🏠", "🏢", "🏪", "🏬", "🏭", "💼"][o.z]} ${z.short} <span class="pm-lvl">${"★".repeat(L)}${"☆".repeat(3 - L)}</span></h4>
      <table class="pm-tab"><tr><td>${z.res ? "Residents" : "Jobs"}</td><td>${cap}</td></tr>
      <tr><td>Happiness</td><td>${Math.round(o.happy || 0)}%</td></tr><tr><td>Power · water</td><td>${o.pow ? "✅" : "❌"} · ${o.wat ? "✅" : "❌"}</td></tr>
      <tr><td>Land value</td><td>${Math.round(lv[i])}</td></tr>${pol[i] >= 3 ? `<tr><td>Pollution</td><td>${Math.round(pol[i])}</td></tr>` : ""}</table>
      <div class="pm-fac">${fl}</div>
      <p class="pm-note">${L >= 3 ? "Top level reached." : need.length ? "To level up it needs " + need.join(", ") + "." : "Ready to level up soon."}</p>`;
  }
  function tileHTML(x, y){
    const i = idx(x, y), close = `<button class="pm-x" data-act="close">✕</button>`;
    const what = road[i] ? `🛣️ ${ROADS[road[i]].name}${ter[i] === 1 ? " bridge" : ""}` : ter[i] === 1 ? "🌊 Water" : zone[i] ? `${ZN[zone[i]].name} zone (empty lot)` : tree[i] ? "🌲 Forest" : "🌱 Open land";
    let extra = "";
    if(road[i]) extra = `<tr><td>Traffic</td><td>${Math.round(flow[i])} / ${ROADS[road[i]].cap}</td></tr>`;
    else if(zone[i]){ const a = access[i]; extra = `<tr><td>Road</td><td>${a < 0 ? "❌ too far from a road" : comp[a] !== outComp ? "❌ not connected to the highway" : "✅"}</td></tr><tr><td>Demand</td><td>${Math.round(S.demand[demandClass(zone[i])])}</td></tr>`; }
    return `${close}<h4>${what}</h4><table class="pm-tab">${extra}${ter[i] === 1 ? "" : `<tr><td>Land value</td><td>${Math.round(lv[i])}</td></tr><tr><td>Pollution</td><td>${Math.round(pol[i])}</td></tr>`}</table>`;
  }
  let selTile = null;
  function showInfo(){
    const el = $("pmInfo");
    if(sel && !blds.has(sel.id)) sel = null;
    if(!sel && !selTile){ el.hidden = true; return; }
    el.hidden = false; el.innerHTML = sel ? infoHTML(sel) : tileHTML(...selTile);
  }
  function inspect(tx, ty){
    if(!inb(tx, ty)){ sel = null; selTile = null; showInfo(); return; }
    const o = blds.get(bid[idx(tx, ty)]);
    sel = o || null; selTile = o ? null : [tx, ty]; showInfo(); sound.tone(600, .04, "triangle", .02);
  }
  function updateBar(){
    $("pmMoney").textContent = money(S.money); $("pmMoney").classList.toggle("neg", S.money < 0);
    const net = budget().net; $("pmNet").textContent = `${net >= 0 ? "+" : ""}${money(net)}/mo`; $("pmNet").className = net < 0 ? "neg" : "pos";
    $("pmPop").textContent = fmt(ST.pop); $("pmTitle").textContent = MILES[S.mile].name;
    $("pmHappy").textContent = Math.round(ST.happy) + "%";
    $("pmDate").textContent = `${MONTHS[Math.floor(S.day / 30) % 12]} ${1 + Math.floor(S.day / 360)}, day ${S.day % 30 + 1}`;
    root.querySelectorAll(".pm-rci i").forEach(el => {
      const v = S.demand[el.dataset.k], em = el.firstChild;
      em.style.height = Math.abs(v) / 2 + "%"; em.style.bottom = v >= 0 ? "50%" : (50 - Math.abs(v) / 2) + "%"; em.className = v >= 0 ? "up" : "down";
      el.style.opacity = el.dataset.k === "O" && !unlocked("z6") ? .3 : 1;
    });
  }
  function tipText(){
    if(!hover) return "";
    const [tx, ty] = hover, t = TOOLS[tool];
    if(!t){
      if(!inb(tx, ty)) return "";
      const o = blds.get(bid[idx(tx, ty)]);
      if(o) return isSvc(o) ? SV[o.t].name : o.ab ? "Abandoned" : `${ZN[o.z].short} ${"★".repeat(o.lvl)} · ${ZN[o.z].cap[o.lvl]} ${ZN[o.z].res ? "residents" : "jobs"} · ${Math.round(o.happy)}% happy`;
      return "";
    }
    if(t.kind === "road"){ const plan = roadPlan(roadPath(drag ? drag.a : hover, hover), t.road); return plan.ok ? `${t.name}: ${money(plan.cost)}` : plan.why; }
    if(t.kind === "zone" || t.kind === "rect"){ if(!drag) return t.name + (tool === "doze" ? "" : ` · ${costText(tool)}`); const plan = rectPlan(rectTiles(drag.a, hover), tool); return plan.ok ? `${t.name}: ${plan.n} tile${plan.n === 1 ? "" : "s"}${plan.cost ? " · " + money(plan.cost) : ""}` : plan.why; }
    if(t.kind === "bld"){ const [x0, y0] = footAt(tool, tx, ty), plan = bldPlan(tool, x0, y0); return plan.ok ? `${t.name}: ${money(plan.cost)}${plan.hasRoad ? "" : " · ⚠️ no road touching it"}` : plan.why; }
    return "";
  }
  function outline(pts, col, w = 2){ c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(...pts[0]); for(const p of pts.slice(1)) c.lineTo(...p); c.closePath(); c.stroke(); }
  function drawPreview(){
    if(!hover) return;
    const t = TOOLS[tool], [tx, ty] = hover;
    if(!t){ if(inb(tx, ty)) outline([tilePt(tx, ty), tilePt(tx + 1, ty), tilePt(tx + 1, ty + 1), tilePt(tx, ty + 1)], "rgba(255,255,255,.7)", 1.5); return; }
    if(t.kind === "road"){
      const list = roadPath(drag ? drag.a : hover, hover), plan = roadPlan(list, t.road);
      for(const [x, y] of list) diamond(c, x, y, plan.ok ? "rgba(148,163,184,.75)" : "rgba(239,68,68,.55)");
      return;
    }
    if(t.kind === "zone" || t.kind === "rect"){
      const list = rectTiles(drag ? drag.a : hover, hover), col = tool === "doze" ? "rgba(239,68,68,.45)" : tool === "dezone" ? "rgba(148,163,184,.5)" : tool === "tree" ? "rgba(34,197,94,.45)" : ZN[t.zone].col + "88";
      for(const [x, y] of list) diamond(c, x, y, col);
      return;
    }
    if(t.kind === "bld"){
      const d = SV[tool], [x0, y0] = footAt(tool, tx, ty), plan = bldPlan(tool, x0, y0);
      for(let y = y0; y < y0 + d.h; y++) for(let x = x0; x < x0 + d.w; x++) if(inb(x, y)) diamond(c, x, y, plan.ok ? "rgba(34,197,94,.55)" : "rgba(239,68,68,.55)");
      const [sx, sy] = tilePt(x0 + d.w / 2, y0 + d.h / 2), z = zoomOf();
      if(d.r){ c.strokeStyle = "rgba(255,255,255,.85)"; c.setLineDash([6, 5]); c.lineWidth = 1.5; c.beginPath(); c.ellipse(sx, sy, d.r * 32 * Math.SQRT2 * z, d.r * 16 * Math.SQRT2 * z, 0, 0, 7); c.stroke(); c.setLineDash([]); }
      c.font = `${Math.round(26 * z)}px "Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif`; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(d.icon, sx, sy - 10 * z);
    }
  }

  /* ---------- input ---------- */
  const pointers = new Map(); let gesture = null, panning = null;
  function zoomAt(step, sx = W / 2, sy = H / 2){
    const nz = clamp(S.cam.z + step, 0, ZL.length - 1); if(nz === S.cam.z) return;
    const z0 = zoomOf(), wx = (sx - W / 2) / z0 + S.cam.x, wy = (sy - H / 2) / z0 + S.cam.y;
    S.cam.z = nz; const z1 = zoomOf(); S.cam.x = wx - (sx - W / 2) / z1; S.cam.y = wy - (sy - H / 2) / z1; clampCam();
  }
  function clampCam(){ S.cam.x = clamp(S.cam.x, -N * 32, N * 32); S.cam.y = clamp(S.cam.y, 0, N * 32); }
  const posOf = e => canvasPos(cv, e);
  k.on(cv, "contextmenu", e => e.preventDefault());
  k.on(cv, "pointerdown", e => {
    e.preventDefault(); cv.setPointerCapture(e.pointerId);
    const p = posOf(e); pointers.set(e.pointerId, p);
    if(pointers.size === 2){
      drag = null; panning = null;
      const [a, b] = [...pointers.values()]; gesture = {d: Math.hypot(a.x - b.x, a.y - b.y), m: {x:(a.x + b.x) / 2, y:(a.y + b.y) / 2}};
      return;
    }
    if(pointers.size > 2) return;
    hover = pick(p.x, p.y);
    if(e.button === 1 || e.button === 2 || tool === "hand"){ panning = {x:p.x, y:p.y, moved:0, click: e.button === 0}; return; }
    if(e.button === 0) drag = {a: hover};
  });
  k.on(cv, "pointermove", e => {
    const p = posOf(e);
    if(pointers.has(e.pointerId)) pointers.set(e.pointerId, p);
    if(gesture && pointers.size === 2){
      const [a, b] = [...pointers.values()], d = Math.hypot(a.x - b.x, a.y - b.y), m = {x:(a.x + b.x) / 2, y:(a.y + b.y) / 2}, z = zoomOf();
      S.cam.x -= (m.x - gesture.m.x) / z; S.cam.y -= (m.y - gesture.m.y) / z; gesture.m = m; clampCam();
      if(d / gesture.d > 1.3){ zoomAt(1, m.x, m.y); gesture.d = d; } else if(d / gesture.d < 0.77){ zoomAt(-1, m.x, m.y); gesture.d = d; }
      return;
    }
    if(panning){ const z = zoomOf(); S.cam.x -= (p.x - panning.x) / z; S.cam.y -= (p.y - panning.y) / z; panning.moved += Math.abs(p.x - panning.x) + Math.abs(p.y - panning.y); panning.x = p.x; panning.y = p.y; clampCam(); }
    hover = pick(p.x, p.y);
  });
  const endPointer = e => {
    if(!pointers.has(e.pointerId)) return;
    pointers.delete(e.pointerId);
    if(gesture){ if(!pointers.size){ gesture = null; hover = null; } return; }
    const p = posOf(e.changedTouches ? e : e);
    if(panning){ if(panning.click && panning.moved < 8 && tool === "hand") inspect(...pick(p.x, p.y)); panning = null; return; }
    if(drag && e.type === "pointerup"){ hover = pick(p.x, p.y); apply(drag.a, hover); }
    drag = null;
    if(e.pointerType !== "mouse") hover = null;
  };
  k.on(cv, "pointerup", endPointer); k.on(cv, "pointercancel", endPointer);
  k.on(cv, "pointerleave", e => { if(e.pointerType === "mouse" && !pointers.size) hover = null; });
  k.on(cv, "wheel", e => { e.preventDefault(); const p = posOf(e); zoomAt(e.deltaY < 0 ? 1 : -1, p.x, p.y); }, {passive:false});
  const keys = {};
  const typing = e => e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName) && e.target.type !== "range";
  k.on(window, "keydown", e => {
    if(typing(e) || !root.isConnected) return;
    const kk = e.key.toLowerCase();
    if(["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(kk)) e.preventDefault();
    keys[kk] = true;
    if(kk === " "){ setSpeed(S.speed ? 0 : (S.lastSpeed || 1)); }
    else if(kk === "1" || kk === "2" || kk === "3") setSpeed(+kk);
    else if(kk === "e" || kk === "+" || kk === "=") zoomAt(1);
    else if(kk === "q" || kk === "-") zoomAt(-1);
    else if(kk === "escape"){ cat = null; setTool("hand"); }
    else if(kk === "b"){ cat = "doze"; setTool("doze"); }
    else if(kk === "r"){ cat = "roads"; setTool("street"); }
  });
  k.on(window, "keyup", e => { keys[e.key.toLowerCase()] = false; });
  k.on(window, "blur", () => { for(const key in keys) keys[key] = false; });
  function setSpeed(v){ if(v) S.lastSpeed = v; S.speed = v; segment(root, "#pmSpeed", String(v), d => setSpeed(+d)); }
  k.on(root, "click", e => {
    const b = e.target.closest("button"); if(!b) return;
    if(b.dataset.cat){ const id = b.dataset.cat; if(id === "hand"){ cat = null; setTool("hand"); } else { cat = id; const C = CATS.find(x => x.id === id); setTool(C.tools.length === 1 ? C.tools[0] : (C.tools.includes(tool) ? tool : "hand")); } b.blur(); }
    else if(b.dataset.tool){ setTool(b.dataset.tool); b.blur(); }
    else if(b.dataset.z){ zoomAt(+b.dataset.z); b.blur(); }
    else if(b.dataset.act === "close"){ sel = null; selTile = null; showInfo(); }
    else if(b.dataset.act === "doze" && sel){ const o = sel; if(isSvc(o)) S.money += Math.round(SV[o.t].cost * .25); removeBld(o); sel = null; refresh(); showInfo(); sound.tone(140, .1, "sawtooth", .03); }
    else if(b.id === "pmNew"){ if(confirm("Start a new city on a new map? Your current city will be lost.")) newCity(); }
    else if(b.closest("#pmOvl")){ S.overlay = b.dataset.d; segment(root, "#pmOvl", S.overlay, d => S.overlay = d); b.blur(); }
  });
  k.on(root, "input", e => { const t = e.target; if(t.dataset && t.dataset.tax){ S.tax[t.dataset.tax] = +t.value; t.previousElementSibling.textContent = t.value + "%"; renderBudget(); } });

  /* ---------- start and main loop ---------- */
  function newCity(){
    const seed = (Math.random() * 1e9) | 0; S = newState(seed); generate(seed);
    sel = null; selTile = null; cars = []; parts = []; msgs = []; lastWarn = {}; carPaths = []; flow.fill(0);
    terrainDerived(); refresh(); trafficSim(); ST = stats(); setSpeed(1); cat = "roads"; setTool("street");
    $("pmBudget").innerHTML = ""; renderGoals(); renderCity(); renderBudget(); showInfo(); segment(root, "#pmOvl", S.overlay, d => S.overlay = d);
    say("🛣️ Welcome, mayor! The highway is your only link to the world. Start by dragging a street from its end.");
    save();
  }
  if(load()){
    terrainDerived(); refresh(); trafficSim(); ST = stats(); setSpeed(S.speed ?? 1); setTool("hand");
    renderGoals(); renderCity(); renderBudget(); segment(root, "#pmOvl", S.overlay || "none", d => S.overlay = d);
    say(`🏙️ Welcome back to ${MILES[S.mile].name.toLowerCase()} life, mayor.`);
  } else newCity();
  let acc = 0, uiT = 0, saveT = 0, cityT = 0;
  k.loop(dt => {
    time += dt;
    if(S.speed > 0){ acc += dt; let n = 0; while(acc >= SPEEDS[S.speed] && n++ < 3){ acc -= SPEEDS[S.speed]; dayTick(); } if(n >= 3) acc = 0; }
    const z = zoomOf(), pan = 520 * dt / z;
    if(keys.arrowleft || keys.a) S.cam.x -= pan; if(keys.arrowright || keys.d) S.cam.x += pan;
    if(keys.arrowup || keys.w) S.cam.y -= pan; if(keys.arrowdown || keys.s) S.cam.y += pan;
    clampCam();
    spawnCars(dt); moveCars(dt); moveParts(dt);
    render();
    if((uiT += dt) > 0.25){
      uiT = 0; updateBar();
      for(const m of msgs) m.age += 0.25; renderMsgs();
      const tip = tipText(), el = $("pmTip"); el.hidden = !tip; if(tip && el.textContent !== tip) el.textContent = tip;
      if(sel || selTile) showInfo();
    }
    if((cityT += dt) > 1.5){ cityT = 0; renderCity(); if(budgetOpen) renderBudget(); }
    if((saveT += dt) > 15){ saveT = 0; save(); }
  });
  k.on(window, "pagehide", save);
  k.on(document, "visibilitychange", () => { if(document.hidden) save(); });
  k.cleanup(save);
}});
