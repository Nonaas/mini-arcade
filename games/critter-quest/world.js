"use strict";
/* Critter Quest world: a 3×3 grid of 56×42 regions. The middle one is the hand-made Verdant Vale (CRITTER_DATA.VALE_MAP);
 * the eight biomes around it are generated deterministically (same world on every load) from the biome table below:
 * noise decides ground, obstacles, water and tall grass; then a town is stamped in the middle and paths are carved from
 * every region exit to the town, so everything stays reachable. Trainers, items, signs and legendary critters are
 * placed next to those paths. Every door ('D') leads to an interior built by getInterior().
 * Nothing here touches the save; the engine (game.js) decides what is visible / beaten. */
const CRITTER_WORLD = (() => {
  const {SP, VALE_MAP, VALE_ZONES, VALE_SIGNS} = CRITTER_DATA;
  const SPI = {}; SP.forEach((s, i) => SPI[s.n] = i);
  const sid = n => { if(SPI[n] == null) throw new Error("Unknown critter " + n); return SPI[n]; };
  const RW = 56, RH = 42, WW = RW * 3, WH = RH * 3, VOX = RW, VOY = RH;

  /* tiles. world: walkable / tall grass (encounters) / everything else blocks. 'D' is a door (entered, not walked on). */
  const WALK = new Set([..."., =b:;sfyYnNiaGmMuheEgFjJ"]);
  const ENC = new Set([...",;YNGMuhEFJ"]);
  const IN_WALK = new Set([..."_R"]);

  /* ---------- deterministic randomness ---------- */
  const h2 = (x, y, s) => { let h = (x * 374761393 + y * 668265263 + s * 1442695041) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
  function vnoise(x, y, sc, s){
    const gx = x / sc, gy = y / sc, x0 = Math.floor(gx), y0 = Math.floor(gy), sm = t => t * t * (3 - 2 * t);
    const u = sm(gx - x0), v = sm(gy - y0), a = h2(x0, y0, s), b = h2(x0 + 1, y0, s), c = h2(x0, y0 + 1, s), d = h2(x0 + 1, y0 + 1, s);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }
  function rng(seed){ let t = seed >>> 0; return () => { t = (t + 0x6D2B79F5) >>> 0; let r = Math.imul(t ^ (t >>> 15), 1 | t); r ^= r + Math.imul(r ^ (r >>> 7), 61 | r); return ((r ^ (r >>> 14)) >>> 0) / 4294967296; }; }

  /* ---------- biomes ---------- */
  // e = wild table [name, minLv, maxLv, weight]; ew = table for shallow water ('h'); tier orders shops & gifts
  const BIOMES = [
    {key:"vale", c:1, r:1, name:"Verdant Vale", tier:0, hand:true},
    {key:"desert", c:1, r:2, name:"Sunscorch Desert", town:"Dunehaven", tier:1, ground:"y", enc:"Y", wall:"#", obs:"kk#", obsT:.67, encT:.6, water:"~", waterT:.8, bg:"desert", roof:"#c2410c", lv:[12, 18],
      e:[["Grainling",12,15,30],["Sunskink",12,16,25],["Hissand",13,16,20],["Dustwing",13,17,20],["Scorplet",14,17,15],["Cactiny",13,16,18],["Dunebrute",18,19,4],["Mirajinn",16,18,2]],
      leader:{name:"Leader Sahra", badge:"Dune Badge", type:"Stone", team:[["Stingrave",20],["Bouldron",21],["Dunebrute",22]],
        intro:"Sahra: The desert tests patience. Let's see if your team can stand the heat!", lose:"Sahra: Like a mirage, my victory vanished. Take the Dune Badge!", after:"Sahra: Stone critters hate a good soaking. Remember that."},
      classes:["Nomad", "Explorer", "Ruin Maniac", "Sand Witch"],
      lines:["The sand gets EVERYWHERE. In my shoes. In my soup. In my dreams.", "Old ruins lie under the dunes. Sometimes a Mirajinn glows above them at noon.", "Drink water! Your critters too!", "My cousin rides a bicycle across the dunes. Says it's the only way to travel."]},
    {key:"swamp", c:0, r:1, name:"Mirefen Swamp", town:"Bogwater", tier:2, ground:"m", enc:"M", wall:"z", obs:"zz", obsT:.66, encT:.55, water:"q", waterT:.66, bg:"swamp", roof:"#4d7c0f", lv:[16, 22],
      e:[["Muddle",16,19,25],["Sludgie",16,19,22],["Snaptrap",17,20,18],["Mosquiri",16,19,25],["Wispot",18,21,12],["Shellmire",16,19,15],["Marsheel",18,21,12],["Toxiglop",22,23,3],["Mossback",20,22,3]],
      leader:{name:"Leader Mortimer", badge:"Bog Badge", type:"Venom", team:[["Bogroar",24],["Dronegnat",24],["Toxiglop",25],["Morasserp",26]],
        intro:"Mortimer: Welcome to my bog. Mind the smell. Mind my critters even more!", lose:"Mortimer: Bah! Clean win. Here, the Bog Badge.", after:"Mortimer: Mystic critters can't stand my poison. Yours did. Impressive."},
      classes:["Bug Catcher", "Fisher", "Bog Hermit", "Mystic"],
      lines:["Don't step in the dark water. Something blinked at me from it once.", "Wispots lead travelers astray at night. Or to snacks. Depends on the Wispot.", "The frogs here sing in harmony. It's beautiful and also very loud.", "Bring Remedies. Lots of Remedies."]},
    {key:"volcano", c:2, r:1, name:"Ember Volcano", town:"Cinderhold", tier:3, ground:"a", enc:"G", wall:"v", obs:"vv#", obsT:.64, encT:.58, water:"l", waterT:.7, bridge:"=", bg:"volcano", roof:"#7f1d1d", lv:[19, 25],
      e:[["Cinderturt",19,22,22],["Basaltot",19,23,22],["Forgecrab",20,23,18],["Emberbat",19,22,25],["Lavalump",20,24,15],["Cindermoth",19,22,10],["Kindrake",21,24,4],["Obsidrock",25,26,3]],
      leader:{name:"Leader Ignatia", badge:"Ember Badge", type:"Flame", team:[["Pyroptera",27],["Magmashell",27],["Vulcanoth",28],["Pyrohound",29]],
        intro:"Ignatia: Feel that heat? That's my critters warming up!", lose:"Ignatia: You extinguished my flames… The Ember Badge is yours!", after:"Ignatia: Some say a lava beast sleeps in the crater. Only Ember Badge holders can find it."},
      classes:["Firebreather", "Blacksmith", "Hiker", "Ranger"],
      lines:["Don't touch the orange stuff. Trust me.", "Our smiths forge the finest orbs from volcanic glass.", "The ground rumbles when Magmaroth dreams.", "I came here for the hot springs. I stayed for the critters."]},
    {key:"caverns", c:1, r:0, name:"Crystal Caverns", town:"Geodia", tier:4, ground:"e", enc:"E", wall:"#", obs:"##x", obsT:.6, encT:.52, water:"~", waterT:.78, bg:"cave", roof:"#57534e", lv:[22, 28], dark:1,
      e:[["Gloombat",22,25,28],["Gearlet",22,25,20],["Glowmite",22,26,22],["Rockworm",23,26,18],["Shadekit",23,27,12],["Geodite",24,27,10],["Bouldron",26,28,4],["Nocturnix",27,28,4],["Ironmaw",26,28,3]],
      leader:{name:"Leader Quill", badge:"Geode Badge", type:"Shade", team:[["Nocturnix",30],["Ironmaw",30],["Umbrafox",31],["Prismalith",32]],
        intro:"Quill: In the dark, only the strong shine. Show me your light!", lose:"Quill: Dazzling. The Geode Badge suits you.", after:"Quill: A shadow with wings hides deep in the crystals. It only shows itself to Geode Badge holders."},
      classes:["Spelunker", "Miner", "Medium", "Crystal Collector"],
      lines:["We mine crystals here. The crystals sometimes mine us back.", "Lost? Follow the path. Always follow the path.", "Glowmites are the only lamps we need.", "I haven't seen the sun in three weeks. I'm FINE."]},
    {key:"coast", c:2, r:2, name:"Coral Coast", town:"Port Saltbreeze", tier:5, ground:"s", enc:"u", wall:"p", obs:"pc", obsT:.7, encT:.58, water:"~", waterT:.82, bg:"beach", roof:"#0e7490", lv:[25, 31], sea:1,
      e:[["Clawdette",25,28,25],["Seapip",25,29,28],["Sealpup",25,28,18],["Zappik",26,29,10],["Pearlette",27,30,6],["Galewing",30,31,4]],
      ew:[["Jellop",25,29,30],["Voltray",26,29,22],["Sealpup",25,28,15],["Bubblin",25,28,15],["Coralisk",29,31,5],["Medusea",30,31,3],["Pearlette",27,30,5]],
      leader:{name:"Leader Marina", badge:"Tide Badge", type:"Tide", team:[["Crustacorn",33],["Stormanta",33],["Medusea",34],["Surfseal",35]],
        intro:"Marina: The tide is turning — against you!", lose:"Marina: You rode that wave perfectly. The Tide Badge!", after:"Marina: On stormy nights, something huge swims beyond the reef. Tide Badge holders sometimes spot it."},
      classes:["Swimmer", "Sailor", "Surfer", "Beach Bum"],
      lines:["Wade into the shallows — water critters love it there.", "The seagulls stole my sandwich. The SEAPIPS, I mean.", "Port Saltbreeze has the best fish soup in the world. Don't tell the fish.", "Pearlettes are rare. If you see one, don't sneeze."]},
    {key:"fae", c:0, r:2, name:"Faewood", town:"Glimmerglen", tier:6, ground:"g", enc:"F", wall:"Z", obs:"ZZU", obsT:.62, encT:.55, water:"~", waterT:.8, deco:"f", decoT:.7, bg:"fae", roof:"#be185d", lv:[28, 34],
      e:[["Pixling",28,31,22],["Fawnleaf",28,32,20],["Moonkit",29,32,15],["Shroomlet",28,31,22],["Hollowisp",29,33,12],["Vinesnek",28,32,18],["Glimmerie",32,34,4],["Lumifox",30,33,3]],
      leader:{name:"Leader Fennick", badge:"Glimmer Badge", type:"Mystic", team:[["Lunaris",36],["Fungaloom",36],["Stagrove",37],["Glimmerie",38]],
        intro:"Fennick: Welcome, traveler! The forest has been whispering about you. Let's dance!", lose:"Fennick: What a magical battle! The Glimmer Badge is yours.", after:"Fennick: The forest spirit Sylvanix appears to Glimmer Badge holders. Look where the light is brightest."},
      classes:["Fairy Tale Fan", "Herbalist", "Bard", "Dreamer"],
      lines:["The mushrooms here glow at night. Please don't eat them.", "If a Pixling offers you a riddle, answer it. Trust me.", "Time moves strangely in the Faewood. I came here for lunch… in spring.", "The trees hum when Fayqueens fly by."]},
    {key:"frost", c:0, r:0, name:"Frostpeak Tundra", town:"Rimeholt", tier:7, ground:"n", enc:"N", wall:"A", obs:"AAA#", obsT:.63, encT:.58, water:null, deco:"i", decoT:.66, bg:"snow", roof:"#0369a1", lv:[31, 37], snow:1,
      e:[["Snowpup",31,34,25],["Flurrin",31,35,22],["Snowmote",31,35,20],["Iceturt",32,35,15],["Floepike",32,36,12],["Rimegolem",34,37,4],["Frostwolf",35,37,4]],
      leader:{name:"Leader Yuki", badge:"Rime Badge", type:"Frost", team:[["Blizzowl",39],["Avalanchor",39],["Narwhalance",40],["Frostwolf",41]],
        intro:"Yuki: Cold hands, warm heart, frozen opponents. Ready?", lose:"Yuki: Brr… you melted my whole team. The Rime Badge is yours.", after:"Yuki: An ice bird circles the peaks. It lands only for Rime Badge holders."},
      classes:["Skier", "Ice Climber", "Snowboarder", "Musher"],
      lines:["Wear a scarf. Wear two scarves.", "I built a snowcritter and it walked away. Turned out it was a Snowmote.", "Flame moves are a tamer's best friend up here.", "Hot cocoa is a basic human right."]},
    {key:"sky", c:2, r:0, name:"Skyreach Heights", town:"Zenith", tier:8, ground:"j", enc:"J", wall:"K", obs:"KKI", obsT:.64, encT:.57, water:null, bg:"sky", roof:"#7c3aed", lv:[34, 40],
      e:[["Driftling",34,38,25],["Sparkwing",34,38,22],["Halopup",35,38,18],["Cloudrake",34,37,12],["Tempestrel",36,39,12],["Thundraven",38,40,4],["Seraphound",38,40,3],["Skywyrm",39,40,3]],
      leader:{name:"Leader Celeste", badge:"Zenith Badge", type:"Wind", team:[["Cumulora",42],["Thundraven",42],["Seraphound",43],["Skywyrm",44]],
        intro:"Celeste: Up here, the wind decides. Today it's on my side!", lose:"Celeste: You soared higher than I ever have. The Zenith Badge!", after:"Celeste: With all eight badges, the Grand Warden will see you at the summit."},
      classes:["Sky Monk", "Aviator", "Cloud Dancer", "Stargazer"],
      lines:["Don't look down. Seriously. There's no down.", "The clouds here are solid. Mostly.", "Aetherion is said to guard the summit. Only the Grand Champion has seen it.", "We meditate to the hum of the wind. Ommmmm."]}
  ];
  const BY_KEY = {}; BIOMES.forEach(b => BY_KEY[b.key] = b);
  const regionOf = (x, y) => BIOMES.find(b => b.c === Math.floor(x / RW) && b.r === Math.floor(y / RH));
  // region exits: [c1, r1, c2, r2, pos] — (c2, r2) lies east or south of (c1, r1); pos = row (east-west link) or column (north-south link)
  const LINKS = [[0,1, 1,1, 36], [1,1, 2,1, 18], [1,0, 1,1, 44], [1,1, 1,2, 12], [0,0, 0,1, 28], [0,1, 0,2, 20],
    [1,2, 2,2, 20], [2,0, 2,1, 30], [1,0, 2,0, 22], [0,2, 1,2, 24], [0,0, 1,0, 14], [2,1, 2,2, 30]];

  /* ---------- world grid ---------- */
  const G = []; for(let y = 0; y < WH; y++) G.push(new Array(WW).fill("K"));
  const npcs = [], signs = {}, doors = {}, towns = [], zones = [];
  // copy the Verdant Vale and open its four exits
  VALE_MAP.forEach((row, y) => [...row].forEach((ch, x) => G[VOY + y][VOX + x] = ch));
  [[0, 36], [1, 36], [2, 36], [54, 18], [55, 18]].forEach(([x, y]) => G[VOY + y][VOX + x] = "=");
  G[VOY + 0][VOX + 44] = ":"; G[VOY + 1][VOX + 44] = ":";
  G[VOY + 41][VOX + 12] = "=";
  VALE_ZONES.forEach(z => zones.push({r:[z.r[0] + VOX, z.r[1] + VOY, z.r[2] + VOX, z.r[3] + VOY], name:z.name, bg:z.bg, e:z.e}));
  for(const [k, v] of Object.entries(VALE_SIGNS)){ const [x, y] = k.split(",").map(Number); signs[(x + VOX) + "," + (y + VOY)] = v; G[y + VOY][x + VOX] = "S"; }
  // the Vale's original characters (healers, merchants and Grandma moved indoors)
  const P = (body, hat, hair) => ({body, hat, hair: hair || "#4b2e1a"});
  [
    {id:"kid", x:19, y:36, dir:3, look:P("#fbbf24", "#ef4444"), name:"Kid", talk:["Kid: Fire beats leaf, leaf beats water, water beats fire! Stone shrugs off electric shocks."]},
    {id:"pip", x:13, y:25, dir:3, look:P("#86efac", "#166534"), name:"Bug Fan Pip",
      trainer:{team:[[6,4],[8,5]], reward:60, sight:1, intro:"Pip: Hey! Our eyes met — that means we battle!", lose:"Pip: Aww, my critters need a nap…", after:"Pip: I'll train in the tall grass some more."}},
    {id:"tilly", x:6, y:6, dir:2, look:P("#22c55e", "#854d0e"), name:"Ranger Tilly", ranger:1,
      trainer:{team:[[8,7],[14,8],[6,9]], reward:200, sight:3, intro:"Tilly: The forest sent word about you. Show me what your team can do!", lose:"Tilly: You and your critters move like the wind. Take my Ranger leaf!", after:"Tilly: Rare Lumifox are said to glow in this forest's grass…"}},
    {id:"bram", x:31, y:27, dir:3, look:P("#1d4ed8", "#f8fafc"), name:"Sailor Bram", ranger:1, moveTo:[31, 26],
      trainer:{team:[[15,11],[10,11],[15,13]], reward:320, sight:4, intro:"Bram: Ahoy! Nobody crosses my bridge without a battle!", lose:"Bram: Blow me down! The bridge is yours, tamer.", after:"Bram: Spark critters are tough for water types. Remember that!"}},
    {id:"nia", x:47, y:34, dir:3, look:P("#06b6d4", "#fde047"), name:"Swimmer Nia",
      trainer:{team:[[15,10],[10,11]], reward:150, sight:3, intro:"Nia: The beach is my turf — let's splash!", lose:"Nia: You're making waves!", after:"Nia: Stone critters wash up here from the highlands sometimes."}},
    {id:"elder", x:51, y:21, dir:3, look:P("#78716c", null, "#d6d3d1"), name:"Old Climber", talk:["Old Climber: Legends say a prismatic bird roosts in the highlands — but it only shows itself to the champion.", "Old Climber: Beyond the Vale lie eight more lands, each with its own leader and badge. Follow the paths out of the Vale!"]},
    {id:"oda", x:46, y:13, dir:2, look:P("#92400e", "#57534e"), name:"Hiker Oda", ranger:1, moveTo:[45, 13],
      trainer:{team:[[12,15],[17,15],[12,17]], reward:420, sight:2, intro:"Oda: Hold it! The highlands are dangerous. Prove you're ready!", lose:"Oda: Solid as a rock! Go on up, champ-to-be.", after:"Oda: Leaf and water moves crack stone like nothing else."}},
    {id:"guard", x:25, y:8, dir:2, look:P("#475569", "#0f172a"), name:"Grove Guard", moveTo:[26, 8], gate:"grove"},
    {id:"warden", x:25, y:3, dir:2, look:P("#7c3aed", "#facc15", "#f8fafc"), name:"Warden Sylva", boss:1,
      trainer:{team:[[7,21],[9,21],[16,22],[5,23]], reward:1000, sight:0, intro:"Sylva: So you are the tamer the Rangers whisper about. Let the grove judge your bond!", lose:"Sylva: Magnificent. The grove has a new champion — you!", after:"Sylva: Something stirs in the highlands since your victory… and beyond the Vale, eight leaders await."}},
    {id:"prism", x:51, y:2, dir:3, legend:19, lv:30, need:"champ", name:"Prismora"},
    {id:"valeNorth", x:45, y:3, dir:2, look:P("#0ea5e9", "#e0f2fe"), name:"Traveler", talk:["Traveler: North of the highlands lie the Crystal Caverns. Bring light… or Glowmites."]},
    {id:"valeSouth", x:13, y:40, dir:3, look:P("#f59e0b", "#7c2d12"), name:"Traveler", talk:["Traveler: South of here is the Sunscorch Desert. They sell bicycles in Dunehaven!"]},
    {id:"valeWest", x:4, y:35, dir:1, look:P("#65a30d", "#365314"), name:"Traveler", talk:["Traveler: West lies Mirefen Swamp. Pack Remedies — the critters there love poison."]},
    {id:"valeEast", x:53, y:19, dir:3, look:P("#dc2626", "#1f2937"), name:"Traveler", talk:["Traveler: East of Cragtop the ground gets hot. That's Ember Volcano."]}
  ].forEach(n => { n.x += VOX; n.y += VOY; if(n.moveTo) n.moveTo = [n.moveTo[0] + VOX, n.moveTo[1] + VOY]; npcs.push(n); });
  // Vale buildings: the old outdoor healer/merchant houses become a real Critter Center (C) and Mart (R)
  function retag(x, y, letter){
    const seen = new Set(), st = [[x, y]];
    while(st.length){
      const [cx, cy] = st.pop(), key = cx + "," + cy;
      if(seen.has(key) || !"HDCR".includes(G[cy][cx])) continue; seen.add(key);
      if(G[cy][cx] !== "D") G[cy][cx] = letter;
      st.push([cx + 1, cy], [cx - 1, cy], [cx, cy - 1], [cx, cy + 1]);
    }
  }
  const V = (x, y) => [x + VOX, y + VOY];
  retag(...V(16, 33), "C"); retag(...V(16, 39), "R"); retag(...V(42, 17), "C"); retag(...V(49, 17), "R");
  const door = (x, y, spec) => doors[x + "," + y] = Object.assign({region:"vale", tier:0}, spec);
  door(...V(7, 33), {kind:"house", special:"gran", town:"Mossbrook"});
  door(...V(16, 33), {kind:"center", town:"Mossbrook", healer:"Healer Rosa"});
  door(...V(16, 39), {kind:"mart", town:"Mossbrook", clerk:"Merchant Teo"});
  door(...V(42, 17), {kind:"center", town:"Cragtop", healer:"Healer Ivy"});
  door(...V(49, 17), {kind:"mart", town:"Cragtop", clerk:"Merchant Lio"});
  towns.push({name:"Mossbrook", region:"vale", x:VOX + 12, y:VOY + 35, r:[VOX, VOY + 30, VOX + 23, VOY + 41]});
  towns.push({name:"Cragtop", region:"vale", x:VOX + 46, y:VOY + 18, r:[VOX + 40, VOY + 15, VOX + 55, VOY + 21]});

  /* ---------- generated regions ---------- */
  const FIRST = ["Ava", "Ben", "Cleo", "Dax", "Eli", "Fay", "Gus", "Hana", "Ivo", "Jade", "Kai", "Lena", "Milo", "Nora", "Oto", "Pia", "Quin", "Rhea", "Sol", "Tess", "Uma", "Vic", "Wren", "Xia", "Yan", "Zed",
    "Bo", "Cy", "Dot", "Ezra", "Finn", "Greta", "Hal", "Iris", "Juno", "Kip", "Lou", "Mae", "Ned", "Opal", "Pax", "Ruby", "Sid", "Tam"];
  const LOOKS = ["#ef4444", "#f97316", "#eab308", "#22c55e", "#14b8a6", "#3b82f6", "#8b5cf6", "#ec4899", "#78716c", "#0f172a", "#f8fafc", "#a3e635"];
  const HAIR = ["#3b2416", "#4b2e1a", "#111827", "#fcd34d", "#b45309", "#e5e7eb", "#7f1d1d", "#f472b6"];
  const pickW = (r, table) => { let t = r() * table.reduce((a, e) => a + e[3], 0); for(const e of table){ t -= e[3]; if(t <= 0) return e; } return table[0]; };
  const look = r => ({body: LOOKS[Math.floor(r() * LOOKS.length)], hat: r() < .5 ? LOOKS[Math.floor(r() * LOOKS.length)] : null, hair: HAIR[Math.floor(r() * HAIR.length)]});
  const ITEM_POOL = t => [["potion", 30], ["superp", 22], ["remedy", 14], ["great", 14], ["revive", 8], ["calm", 8], ["feather", 6], ["berry", 4]]
    .concat(t >= 4 ? [["hyper", 12], ["ultra", 8]] : []).map(([id, w]) => [id, 0, 0, w]);

  function genRegion(b, bi){
    const ox = b.c * RW, oy = b.r * RH, r = rng(9173 + bi * 7919);
    const set = (x, y, ch) => { if(x >= 0 && y >= 0 && x < RW && y < RH) G[oy + y][ox + x] = ch; };
    const get = (x, y) => (x < 0 || y < 0 || x >= RW || y >= RH) ? b.wall : G[oy + y][ox + x];
    // 1. terrain from noise
    for(let y = 0; y < RH; y++) for(let x = 0; x < RW; x++){
      const wx = ox + x, wy = oy + y;
      const n1 = vnoise(wx, wy, 6, bi * 3 + 1), n2 = vnoise(wx, wy, 5, bi * 3 + 2), n3 = vnoise(wx, wy, 9, bi * 3 + 3);
      let ch = b.ground;
      if(b.water && n3 > b.waterT) ch = b.water;
      else if(n1 > b.obsT) ch = b.obs[Math.floor(h2(wx, wy, 77) * b.obs.length)];
      else if(n2 > b.encT) ch = b.enc;
      else if(b.deco && vnoise(wx, wy, 4, bi * 3 + 9) > b.decoT) ch = b.deco;
      if(x < 2 || y < 2 || x >= RW - 2 || y >= RH - 2) ch = b.wall;
      if(b.sea){ const d = Math.max(x - 43, y - 31); if(d >= 4) ch = "~"; else if(d >= 1) ch = "h"; }
      set(x, y, ch);
    }
    // 2. the town (22×13) in the middle
    const tx = 17, ty = 14, TWN = {name:b.town, region:b.key, x:ox + tx + 12, y:oy + ty + 6, r:[ox + tx, oy + ty, ox + tx + 21, oy + ty + 12]};
    towns.push(TWN);
    for(let y = 0; y < 13; y++) for(let x = 0; x < 22; x++) set(tx + x, ty + y, b.ground);
    for(let x = 0; x < 22; x++){ set(tx + x, ty + 4, "="); set(tx + x, ty + 10, "="); }
    for(let y = 0; y < 13; y++) set(tx + 12, ty + y, "=");
    const building = (x0, y0, w, h, letter, dx, kind, spec) => {
      for(let y = 0; y < h; y++) for(let x = 0; x < w; x++) set(tx + x0 + x, ty + y0 + y, letter);
      const dX = tx + x0 + dx, dY = ty + y0 + h - 1;
      set(dX, dY, "D"); set(dX, dY + 1, "=");
      doors[(ox + dX) + "," + (oy + dY)] = Object.assign({kind, region:b.key, town:b.town, tier:b.tier}, spec);
    };
    building(2, 1, 4, 2, "C", 1, "center", {healer:"Healer " + FIRST[Math.floor(r() * FIRST.length)]});
    building(7, 1, 4, 2, "R", 1, "mart", {clerk:"Clerk " + FIRST[Math.floor(r() * FIRST.length)]});
    building(15, 0, 6, 3, "Q", 2, "hall", {});
    building(2, 7, 4, 2, "H", 1, "house", b.key === "desert" ? {special:"bike"} : {});
    building(7, 7, 4, 2, "H", 1, "house", {});
    building(15, 7, 4, 2, "H", 1, "house", {});
    set(tx + 19, ty + 3, "S"); signs[(ox + tx + 19) + "," + (oy + ty + 3)] = [`${b.leader.name}'s Hall. Win the ${b.leader.badge} inside!`];
    set(tx + 13, ty + 5, "S"); signs[(ox + tx + 13) + "," + (oy + ty + 5)] = [`Welcome to ${b.town}!`, `${b.name} · wild critters around Lv ${b.lv[0]}–${b.lv[1]}.`];
    npcs.push({id:`town_${b.key}_1`, x:ox + tx + 6, y:oy + ty + 5, dir:2, look:look(r), name:"Local", talk:[`Local: ${b.lines[0]}`]});
    npcs.push({id:`town_${b.key}_2`, x:ox + tx + 20, y:oy + ty + 11, dir:3, look:look(r), name:"Local", talk:[`Local: ${b.lines[1]}`]});
    // 3. paths from every exit to the town
    const used = new Set(), mark = (x, y) => used.add(x + "," + y);
    for(let y = 0; y < 13; y++) for(let x = -1; x < 23; x++) mark(tx + x, ty + y);
    const exits = [];
    for(const [c1, r1, c2, r2, pos] of LINKS){
      const horiz = r1 === r2;
      if(c1 === b.c && r1 === b.r) exits.push(horiz ? {side:"E", pos, to:[c2, r2]} : {side:"S", pos, to:[c2, r2]});
      if(c2 === b.c && r2 === b.r) exits.push(horiz ? {side:"W", pos, to:[c1, r1]} : {side:"N", pos, to:[c1, r1]});
    }
    const routes = [];
    const carve = (x, y) => { const ch = get(x, y); if("CRQHDS".includes(ch)) return; set(x, y, ch === b.water || ch === "~" || ch === "q" ? (b.bridge || "b") : "="); };
    for(const ex of exits){
      const pts = [];
      let x, y, ix, iy;
      if(ex.side === "N"){ x = ex.pos; y = 0; ix = ex.pos; iy = 5; }
      if(ex.side === "S"){ x = ex.pos; y = RH - 1; ix = ex.pos; iy = RH - 6; }
      if(ex.side === "W"){ x = 0; y = ex.pos; ix = 5; iy = ex.pos; }
      if(ex.side === "E"){ x = RW - 1; y = ex.pos; ix = RW - 6; iy = ex.pos; }
      const step = (nx, ny) => { while(x !== nx || y !== ny){ if(x !== nx) x += Math.sign(nx - x); else y += Math.sign(ny - y); pts.push([x, y]); } };
      pts.push([x, y]);
      step(ix, iy);
      if(ex.side === "N" || ex.side === "S"){ const goal = ex.side === "N" ? ty - 1 : ty + 13; step(tx + 12, iy); step(tx + 12, goal); }
      else { const goal = ex.side === "W" ? tx - 1 : tx + 22; step(ix, ty + 4); step(goal, ty + 4); }
      pts.forEach(([px, py]) => { carve(px, py); mark(px, py); });
      routes.push({pts, ex});
      // sign just inside the exit
      const nb = BIOMES.find(o => o.c === ex.to[0] && o.r === ex.to[1]);
      const sp = pts[3], sdx = ex.side === "N" || ex.side === "S" ? 1 : 0, sdy = 1 - sdx;
      const sx = sp[0] + sdx, sy = sp[1] + sdy;
      if(!used.has(sx + "," + sy)){ set(sx, sy, "S"); mark(sx, sy); signs[(ox + sx) + "," + (oy + sy)] = [`${{N:"⬆", S:"⬇", W:"⬅", E:"➡"}[ex.side]} ${nb.name}`, `${b.name} — ${b.town} lies ahead.`]; }
    }
    // 4. trainers, items and the legendary beside the routes
    const free = (x, y) => x >= 2 && y >= 2 && x < RW - 2 && y < RH - 2 && !used.has(x + "," + y);
    let tn = 0, it = 0;
    const tbl = b.e;
    routes.forEach((rt, ri) => {
      const pts = rt.pts;
      for(let i = 7; i < pts.length - 4; i += 9){
        if(tn >= 7) break;
        const [px, py] = pts[i], [qx, qy] = pts[i + 1];
        const dx = qx - px, dy = qy - py, side = (i + ri) % 2 ? 1 : -1;
        const nx = px + (dy ? side : 0), ny = py + (dx ? side : 0);
        if(!free(nx, ny)) continue;
        set(nx, ny, b.ground); mark(nx, ny);
        const dir = nx < px ? 1 : nx > px ? 3 : ny < py ? 2 : 0;
        const size = 1 + Math.floor(r() * 3), team = [];
        for(let k = 0; k < size; k++){ const e = pickW(r, tbl); team.push([sid(e[0]), Math.min(e[2] + 2, e[1] + Math.floor(r() * (e[2] - e[1] + 3)))]); }
        const cls = b.classes[tn % b.classes.length], nm = FIRST[Math.floor(r() * FIRST.length)], top = Math.max(...team.map(t => t[1]));
        npcs.push({id:`t_${b.key}_${tn}`, x:ox + nx, y:oy + ny, dir, look:look(r), name:`${cls} ${nm}`,
          trainer:{team, reward: top * 14 * team.length, sight:3,
            intro:`${cls} ${nm}: ${["You look strong! Let's battle!", "Hey, tamer! Show me your critters!", "No one passes without a battle!", "I've been training all day for this!", "Finally, a challenger!"][tn % 5]}`,
            lose:`${cls} ${nm}: ${["Wow, you're good!", "Aww, I lost…", "My critters need a rest.", "You've got real talent!", "Next time I'll win!"][tn % 5]}`,
            after:`${cls} ${nm}: ${b.lines[2 + tn % 2]}`}});
        tn++;
      }
      for(let i = 10; i < pts.length - 6; i += 17){
        if(it >= 5) break;
        const [px, py] = pts[i], [qx, qy] = pts[i + 1];
        const dx = qx - px, dy = qy - py, side = (i + ri) % 2 ? -1 : 1;
        const n1 = [px + (dy ? side : 0), py + (dx ? side : 0)], n2 = [px + (dy ? side * 2 : 0), py + (dx ? side * 2 : 0)];
        if(!free(...n1) || !free(...n2)) continue;
        set(...n1, b.ground); set(...n2, b.ground); mark(...n1); mark(...n2);
        const e = pickW(r, ITEM_POOL(b.tier));
        npcs.push({id:`i_${b.key}_${it}`, x:ox + n2[0], y:oy + n2[1], item:e[0], qty:e[0] === "berry" || e[0] === "ultra" ? 1 : 1 + Math.floor(r() * 2)});
        it++;
      }
    });
    zones.push({r:[ox, oy, ox + RW - 1, oy + RH - 1], name:b.name, bg:b.bg, e:b.e.map(e => [sid(e[0]), e[1], e[2], e[3]]), ew:b.ew && b.ew.map(e => [sid(e[0]), e[1], e[2], e[3]]), region:b.key});
    return {routes, used, free, set, get, ox, oy, tx, ty};
  }
  const GEN = {};
  BIOMES.forEach((b, bi) => { if(!b.hand) GEN[b.key] = genRegion(b, bi); });

  /* legendaries: a little dead-end path off a route; they appear once their condition is met (see game.js) */
  const LEGENDS = [["frost", "Glaciaros", 50, "badge:frost"], ["volcano", "Magmaroth", 45, "badge:volcano"], ["coast", "Abyssqua", 48, "badge:coast"],
    ["fae", "Sylvanix", 50, "badge:fae"], ["caverns", "Umbravex", 47, "badge:caverns"]];
  for(const [key, name, lv, need] of LEGENDS){
    const g = GEN[key], b = BY_KEY[key];
    let placed = false;
    for(const rt of g.routes){
      for(let i = rt.pts.length - 8; i > 8 && !placed; i -= 3){
        const [px, py] = rt.pts[i], [qx, qy] = rt.pts[i + 1], dx = qx - px, dy = qy - py;
        for(const side of [1, -1]){
          const cells = [1, 2, 3, 4].map(d => [px + (dy ? side * d : 0), py + (dx ? side * d : 0)]);
          if(!cells.every(([x, y]) => g.free(x, y))) continue;
          cells.forEach(([x, y], j) => { g.set(x, y, j < 3 ? "=" : b.ground); g.used.add(x + "," + y); });
          // shrine flowers around the legend's spot
          const [lx, ly] = cells[3];
          npcs.push({id:"leg_" + key, x:g.ox + lx, y:g.oy + ly, dir:3, legend:sid(name), lv, need, name});
          placed = true; break;
        }
      }
      if(placed) break;
    }
    if(!placed) throw new Error("no spot for legend " + name);
  }
  /* Skyreach summit: a path north from Zenith to the Grand Warden, guarded until you hold all eight badges */
  {
    const g = GEN.sky, b = BY_KEY.sky, cx = g.tx + 12;
    for(let y = 3; y < g.ty; y++){ g.set(cx, y, "="); g.used.add(cx + "," + y); }
    for(let y = 2; y <= 6; y++) for(let x = cx - 3; x <= cx + 3; x++) if(!(x === cx && y > 2)) { g.set(x, y, y === 2 ? "K" : b.ground); g.used.add(x + "," + y); }
    for(let x = cx - 4; x <= cx + 4; x++) g.set(x, 1, "K");
    g.set(cx - 3, 3, "I"); g.set(cx + 3, 3, "I");
    npcs.push({id:"grand", x:g.ox + cx, y:g.oy + 4, dir:2, name:"Grand Warden Aurelia", look:{body:"#fef3c7", hat:"#facc15", hair:"#f8fafc"}, grand:1,
      trainer:{team:[[sid("Infernyx"), 46], [sid("Titanforge"), 46], [sid("Tsunarch"), 47], [sid("Fayqueen"), 48], [sid("Glacifang"), 49], [sid("Prismora"), 50]], reward:5000, sight:0,
        intro:"Aurelia: Eight badges and the Grove's crown. Few have stood where you stand. Show me everything!",
        lose:"Aurelia: The winds have chosen. You are the Grand Champion of all the lands!", after:"Aurelia: The sky itself bows to you, Grand Champion."}});
    npcs.push({id:"skyguard", x:g.ox + cx, y:g.oy + 9, dir:2, name:"Summit Guard", look:{body:"#e0e7ff", hat:"#7c3aed", hair:"#111827"}, gate:"summit", moveTo:[g.ox + cx + 1, g.oy + 9]});
    g.set(cx + 1, 9, b.ground);
    npcs.push({id:"leg_sky", x:g.ox + cx + 2, y:g.oy + 3, dir:3, legend:sid("Aetherion"), lv:60, need:"grand", name:"Aetherion"});
    signs[(g.ox + cx - 1) + "," + (g.oy + 10)] = ["⬆ The Summit. Only holders of all eight badges and the Grove's crown may climb."];
    g.set(cx - 1, 10, "S");
  }

  const ROWS = G.map(r => r.join(""));
  const tile = (x, y) => (x < 0 || y < 0 || x >= WW || y >= WH) ? "K" : ROWS[y][x];
  const zoneAt = (x, y) => zones.find(z => x >= z.r[0] && y >= z.r[1] && x <= z.r[2] && y <= z.r[3]);
  const townAt = (x, y) => towns.find(t => x >= t.r[0] && y >= t.r[1] && x <= t.r[2] && y <= t.r[3]);
  // where each species lives (for the dex)
  const HABITAT = SP.map(() => []);
  zones.forEach(z => [...z.e, ...(z.ew || [])].forEach(e => { const n = z.region ? BY_KEY[z.region].name : z.name; if(!HABITAT[e[0]].includes(n)) HABITAT[e[0]].push(n); }));

  /* ---------- interiors ---------- */
  const T = {
    center:["WWWWWWWWWWWWW", "WL_________QW", "W___KKKKK___W", "W___________W", "WP_________PW", "W___________W", "W__OO___OO__W", "W___________W", "WWWWWWXWWWWWW"],
    mart:["WWWWWWWWWWW", "WLLLL_LLLLW", "W_________W", "WKKK______W", "W_____O_O_W", "W_LL______W", "W_________W", "WWWWWXWWWWW"],
    houseA:["WWWWWWWWWW", "WLL_V__BBW", "W______BBW", "W__OO____W", "W__OO__P_W", "W________W", "WWWWXWWWWW"],
    houseB:["WWWWWWWWWWWW", "WP_LLL__V_PW", "W__________W", "W_OO____BB_W", "W_OO____BB_W", "W__________W", "WWWWWXWWWWWW"],
    houseC:["WWWWWWWW", "WBB_L_PW", "W______W", "W_O__O_W", "W______W", "WWWXWWWW"],
    hall:["WWWWWWWWWWW", "WP_______PW", "W_________W", "WP_RRRRR_PW", "W__RRRRR__W", "W__RRRRR__W", "WP_RRRRR_PW", "W__RRRRR__W", "W__RRRRR__W", "WP_RRRRR_PW", "W_________W", "WWWWWXWWWWW"]
  };
  const HOUSE_SPOTS = {houseA:[[6, 3], [2, 5]], houseB:[[5, 2], [9, 5]], houseC:[[3, 2], [5, 4]]};
  const GENERIC = ["Did you know? Critters hold a bit of XP even when they don't battle.", "A Calm Bell keeps wild critters away. Handy on long trips!",
    "Warp Feathers take you straight back to the last Critter Center you used.", "Status moves are underrated. Ever tried lowering a foe's attack?",
    "My grandma says every critter type has a weakness. Even Metal ones!", "If you hold Shift, you run. If you ride a bicycle, you FLY.",
    "There are over a hundred kinds of critters out there. I've seen four.", "I'm thinking about becoming a tamer. Tomorrow. Probably.",
    "The Town Map shows every place you've been. Press M to open it!", "Throw orbs at sleeping or poisoned critters — they're easier to catch.",
    "My critter learned a new move today. I'm so proud I baked a cake.", "Some critters only evolve after a battle. Keep at it!",
    "Legend says six mighty critters rule the lands. Prismora is just the first.", "I collect rocks. This one is called Gerald."];
  const cache = {};
  function getInterior(id){
    if(cache[id]) return cache[id];
    const [dx, dy] = id.slice(2).split(",").map(Number), spec = doors[dx + "," + dy];
    if(!spec) return null;
    const hr = rng(dx * 92821 + dy * 68917), b = BY_KEY[spec.region];
    let kind = spec.kind, tpl;
    if(kind === "house") tpl = spec.special === "bike" ? "mart" : ["houseA", "houseB", "houseC"][Math.floor(hr() * 3)];
    else tpl = kind;
    if(spec.special === "gran") tpl = "houseA";
    const rows = T[tpl].slice(), w = rows[0].length, h = rows.length, ex = rows[h - 1].indexOf("X");
    const m = {id, kind, tpl, rows, w, h, door:[dx, dy], arrive:[ex, h - 2], npcs:[], region:spec.region, tier:spec.tier || 0, town:spec.town,
      title: kind === "center" ? `${spec.town} Critter Center` : kind === "mart" ? `${spec.town} Mart` : kind === "hall" ? `${b.leader.name}'s Hall` : spec.special === "bike" ? "Wheelie Good Cycles" : `${spec.town} house`,
      accent: kind === "hall" ? CRITTER_DATA.TYPES[b.leader.type] : null};
    const add = o => m.npcs.push(o);
    if(kind === "center"){
      add({id:id + "_heal", x:6, y:1, dir:2, name:spec.healer, look:{body:"#f472b6", hat:"#fff", hair:"#7f1d1d"}, heal:1});
      add({id:id + "_v", x:2, y:5, dir:1, name:"Visitor", look:look(hr), talk:["Visitor: " + GENERIC[Math.floor(hr() * GENERIC.length)]]});
    } else if(kind === "mart"){
      add({id:id + "_clerk", x:2, y:2, dir:2, name:spec.clerk, look:{body:"#38bdf8", hat:"#1e3a8a", hair:"#3b2416"}, shop:spec.tier || 0});
      add({id:id + "_v", x:7, y:5, dir:3, name:"Shopper", look:look(hr), talk:["Shopper: " + GENERIC[Math.floor(hr() * GENERIC.length)]]});
    } else if(kind === "hall"){
      const L = b.leader, top = Math.max(...L.team.map(t => t[1]));
      add({id:"leader_" + b.key, x:5, y:1, dir:2, name:L.name, look:{body:CRITTER_DATA.TYPES[L.type], hat:"#facc15", hair:HAIR[Math.floor(hr() * HAIR.length)]}, leader:b.key,
        trainer:{team:L.team.map(([n, lv]) => [sid(n), lv]), reward:top * 40, sight:0, intro:L.intro, lose:L.lose, after:L.after}});
      const app = (n, x, y, dir) => {
        const team = []; for(let k = 0; k < 2; k++){ const e = pickW(hr, b.e); team.push([sid(e[0]), top - 3 - k]); }
        add({id:`app_${b.key}_${n}`, x, y, dir, name:`Apprentice ${FIRST[Math.floor(hr() * FIRST.length)]}`, look:look(hr),
          trainer:{team, reward:(top - 3) * 25, sight:4, intro:`Apprentice: You want the ${L.badge}? Get past me first!`, lose:"Apprentice: Ugh! Go on then, the leader is waiting.", after:`Apprentice: ${L.name} uses ${L.type} critters. Plan accordingly!`}});
      };
      app(1, 1, 7, 1); app(2, 9, 4, 3);
    } else if(spec.special === "gran"){
      add({id:"gran", x:6, y:3, dir:2, name:"Grandma Fern", look:{body:"#a78bfa", hat:null, hair:"#e5e7eb"}, gran:1});
    } else if(spec.special === "bike"){
      add({id:id + "_bike", x:2, y:2, dir:2, name:"Cyclist Rex", look:{body:"#22c55e", hat:"#facc15", hair:"#111827"}, bike:1});
      add({id:id + "_v", x:7, y:5, dir:3, name:"Customer", look:look(hr), talk:["Customer: With a bicycle you're almost three times as fast. I just come here for the smell of new tires."]});
    } else {
      const spots = HOUSE_SPOTS[tpl], n = 1 + Math.floor(hr() * 2), pool = (b.lines || []).concat(GENERIC);
      for(let i = 0; i < n; i++){
        const nm = FIRST[Math.floor(hr() * FIRST.length)], gift = i === 0 && hr() < .4 ? pickW(hr, ITEM_POOL(spec.tier || 0))[0] : null;
        add({id:`${id}_r${i}`, x:spots[i][0], y:spots[i][1], dir:2, name:nm, look:look(hr), gift,
          talk:[`${nm}: ${pool[Math.floor(hr() * pool.length)]}`]});
      }
    }
    m.tile = (x, y) => (x < 0 || y < 0 || x >= w || y >= h) ? "W" : rows[y][x];
    return cache[id] = m;
  }
  const doorIds = () => Object.keys(doors).map(k => "i:" + k);

  return {RW, RH, WW, WH, VOX, VOY, WALK, ENC, IN_WALK, BIOMES, BY_KEY, regionOf, tile, ROWS, zones, zoneAt, towns, townAt, signs, npcs, doors, getInterior, doorIds, HABITAT};
})();
