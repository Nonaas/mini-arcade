"use strict";
/* Critter Quest static data: types, moves, learnsets, species, items and the hand-made Verdant Vale map.
 * Species 0-19 are the original critters; their indices must never change (saves and NPC teams refer to them).
 * world.js builds the rest of the world around VALE_MAP. */
const CRITTER_DATA = (() => {
  const TYPES = {Normal:"#a8a29e", Flame:"#f97316", Tide:"#3b82f6", Leaf:"#22c55e", Spark:"#eab308", Stone:"#b45309", Wind:"#38bdf8",
    Frost:"#22d3ee", Venom:"#a21caf", Shade:"#4338ca", Mystic:"#ec4899", Metal:"#64748b"};
  const CHART = {
    Normal:{Stone:.5, Metal:.5},
    Flame:{Leaf:2, Frost:2, Metal:2, Tide:.5, Stone:.5, Flame:.5},
    Tide:{Flame:2, Stone:2, Leaf:.5, Tide:.5},
    Leaf:{Tide:2, Stone:2, Flame:.5, Leaf:.5, Wind:.5, Venom:.5, Metal:.5},
    Spark:{Tide:2, Wind:2, Stone:.5, Leaf:.5, Spark:.5},
    Stone:{Flame:2, Spark:2, Wind:2, Frost:2, Stone:.5, Metal:.5},
    Wind:{Leaf:2, Spark:.5, Stone:.5, Metal:.5},
    Frost:{Leaf:2, Wind:2, Flame:.5, Tide:.5, Frost:.5, Metal:.5},
    Venom:{Leaf:2, Mystic:2, Venom:.5, Stone:.5, Shade:.5, Metal:.5},
    Shade:{Mystic:2, Shade:2, Normal:.5, Metal:.5},
    Mystic:{Venom:2, Shade:2, Flame:.5, Mystic:.5, Metal:.5},
    Metal:{Frost:2, Stone:2, Mystic:2, Flame:.5, Tide:.5, Spark:.5, Metal:.5}
  };
  const eff = (mt, dt) => CHART[mt][dt] ?? 1;
  const MOVES = {
    "Tackle":{t:"Normal", p:40, a:100}, "Quick Jab":{t:"Normal", p:40, a:100, pri:1}, "Headbutt":{t:"Normal", p:70, a:90},
    "Growl":{t:"Normal", p:0, a:100, st:"atk", d:-1}, "Harden":{t:"Normal", p:0, a:100, st:"def", d:1, self:1}, "Snooze":{t:"Normal", p:0, a:100, heal:.5},
    "Hyper Ram":{t:"Normal", p:100, a:85},
    "Body Slam":{t:"Normal", p:80, a:95}, "Swift Strike":{t:"Normal", p:60, a:100}, "Focus":{t:"Normal", p:0, a:100, st:"atk", d:2, self:1}, "Mega Impact":{t:"Normal", p:120, a:80},
    "Ember":{t:"Flame", p:40, a:100, s:"burn", c:.1}, "Flame Fang":{t:"Flame", p:65, a:95, s:"burn", c:.2}, "Inferno":{t:"Flame", p:95, a:85, s:"burn", c:.3},
    "Fire Spin":{t:"Flame", p:55, a:95, s:"burn", c:.2}, "Heat Wave":{t:"Flame", p:80, a:90, s:"burn", c:.1}, "Magma Burst":{t:"Flame", p:110, a:85, s:"burn", c:.3},
    "Splash Shot":{t:"Tide", p:40, a:100}, "Bubble Beam":{t:"Tide", p:65, a:100, st:"spd", d:-1, c:.25}, "Tidal Crash":{t:"Tide", p:95, a:85},
    "Aqua Jet":{t:"Tide", p:40, a:100, pri:1}, "Whirlpool":{t:"Tide", p:80, a:90, st:"spd", d:-1, c:.3}, "Abyss Surge":{t:"Tide", p:110, a:85},
    "Vine Lash":{t:"Leaf", p:40, a:100}, "Drain Seed":{t:"Leaf", p:50, a:100, drain:1}, "Spore Cloud":{t:"Leaf", p:0, a:75, s:"sleep", c:1},
    "Leaf Blade":{t:"Leaf", p:70, a:95, crit:1}, "Venom Thorn":{t:"Leaf", p:45, a:100, s:"poison", c:.3}, "Solar Lance":{t:"Leaf", p:95, a:85},
    "Leech Vine":{t:"Leaf", p:75, a:95, drain:1}, "Petal Storm":{t:"Leaf", p:90, a:95},
    "Static":{t:"Spark", p:0, a:90, st:"spd", d:-2}, "Spark":{t:"Spark", p:40, a:100}, "Thunder Pounce":{t:"Spark", p:65, a:100}, "Voltstorm":{t:"Spark", p:95, a:85},
    "Shock Wave":{t:"Spark", p:75, a:100}, "Plasma Bolt":{t:"Spark", p:110, a:85},
    "Pebble Toss":{t:"Stone", p:40, a:100}, "Rock Slam":{t:"Stone", p:70, a:90}, "Iron Shell":{t:"Stone", p:0, a:100, st:"def", d:2, self:1}, "Quake":{t:"Stone", p:95, a:85},
    "Sand Blast":{t:"Stone", p:60, a:95, st:"spd", d:-1, c:.3}, "Landslide":{t:"Stone", p:85, a:90},
    "Gust":{t:"Wind", p:40, a:100}, "Tailwind":{t:"Wind", p:0, a:100, st:"spd", d:2, self:1}, "Air Slice":{t:"Wind", p:65, a:95, crit:1}, "Cyclone":{t:"Wind", p:95, a:85},
    "Prism Ray":{t:"Wind", p:110, a:90}, "Hurricane":{t:"Wind", p:110, a:75}, "Feather Dance":{t:"Wind", p:0, a:100, st:"atk", d:-2},
    "Icicle":{t:"Frost", p:40, a:100}, "Frost Fang":{t:"Frost", p:65, a:95, st:"spd", d:-1, c:.25}, "Snow Veil":{t:"Frost", p:0, a:100, st:"def", d:2, self:1},
    "Blizzard":{t:"Frost", p:95, a:85}, "Glacial Spear":{t:"Frost", p:110, a:85},
    "Acid Spit":{t:"Venom", p:40, a:100, s:"poison", c:.2}, "Toxic Fang":{t:"Venom", p:65, a:95, s:"poison", c:.3}, "Toxic Mist":{t:"Venom", p:0, a:90, s:"poison", c:1},
    "Sludge Wave":{t:"Venom", p:95, a:85, s:"poison", c:.3},
    "Night Nip":{t:"Shade", p:40, a:100}, "Phantom Strike":{t:"Shade", p:70, a:95, crit:1}, "Hex Gaze":{t:"Shade", p:0, a:100, st:"atk", d:-2},
    "Dread Pulse":{t:"Shade", p:95, a:85}, "Void Rend":{t:"Shade", p:110, a:85},
    "Fairy Wind":{t:"Mystic", p:40, a:100}, "Moonbeam":{t:"Mystic", p:65, a:100, st:"atk", d:-1, c:.3}, "Wish Song":{t:"Mystic", p:0, a:100, heal:.5},
    "Lullaby":{t:"Mystic", p:0, a:70, s:"sleep", c:1}, "Starfall":{t:"Mystic", p:95, a:85}, "Faewild Nova":{t:"Mystic", p:110, a:85},
    "Iron Tap":{t:"Metal", p:40, a:100}, "Gear Grind":{t:"Metal", p:65, a:95, crit:1}, "Steel Wall":{t:"Metal", p:0, a:100, st:"def", d:2, self:1},
    "Meteor Hammer":{t:"Metal", p:95, a:85}
  };
  const L = (...a) => { const o = []; for(let i = 0; i < a.length; i += 2) o.push([a[i], a[i + 1]]); return o; };
  const LM = {
    ember: L(1,"Tackle",1,"Growl",5,"Ember",9,"Quick Jab",13,"Flame Fang",19,"Headbutt",26,"Inferno",32,"Hyper Ram"),
    tide:  L(1,"Tackle",1,"Growl",5,"Splash Shot",8,"Harden",12,"Bubble Beam",18,"Headbutt",25,"Tidal Crash",32,"Hyper Ram"),
    leaf:  L(1,"Tackle",1,"Growl",5,"Vine Lash",9,"Drain Seed",12,"Spore Cloud",17,"Leaf Blade",25,"Solar Lance"),
    fluff: L(1,"Tackle",1,"Growl",6,"Quick Jab",11,"Snooze",15,"Headbutt",24,"Hyper Ram"),
    wind:  L(1,"Tackle",4,"Gust",8,"Quick Jab",12,"Tailwind",16,"Air Slice",26,"Cyclone"),
    spark: L(1,"Tackle",4,"Static",6,"Spark",10,"Quick Jab",15,"Thunder Pounce",26,"Voltstorm"),
    stone: L(1,"Tackle",1,"Harden",5,"Pebble Toss",12,"Rock Slam",16,"Iron Shell",25,"Quake"),
    moss:  L(1,"Tackle",4,"Vine Lash",9,"Venom Thorn",13,"Drain Seed",18,"Leaf Blade",27,"Solar Lance"),
    fish:  L(1,"Tackle",4,"Splash Shot",7,"Growl",12,"Bubble Beam",20,"Headbutt",24,"Tidal Crash"),
    moth:  L(1,"Tackle",5,"Ember",9,"Gust",14,"Flame Fang",19,"Air Slice",27,"Inferno"),
    lumi:  L(1,"Spark",1,"Quick Jab",12,"Thunder Pounce",18,"Air Slice",24,"Voltstorm"),
    prism: L(1,"Gust",1,"Air Slice",20,"Cyclone",28,"Prism Ray"),
    flame2: L(1,"Tackle",1,"Ember",8,"Growl",14,"Fire Spin",20,"Flame Fang",28,"Heat Wave",38,"Inferno"),
    tide2:  L(1,"Splash Shot",5,"Aqua Jet",10,"Harden",15,"Bubble Beam",22,"Whirlpool",34,"Tidal Crash"),
    leaf2:  L(1,"Vine Lash",6,"Growl",11,"Drain Seed",17,"Leech Vine",24,"Leaf Blade",34,"Petal Storm"),
    spark2: L(1,"Spark",5,"Quick Jab",10,"Static",16,"Thunder Pounce",24,"Shock Wave",36,"Voltstorm"),
    stone2: L(1,"Pebble Toss",6,"Harden",11,"Sand Blast",18,"Rock Slam",26,"Landslide",36,"Quake"),
    wind2:  L(1,"Gust",6,"Quick Jab",11,"Feather Dance",17,"Air Slice",25,"Tailwind",38,"Hurricane"),
    normal2: L(1,"Tackle",5,"Growl",10,"Quick Jab",16,"Swift Strike",24,"Body Slam",32,"Focus",40,"Mega Impact"),
    frost:  L(1,"Tackle",1,"Growl",5,"Icicle",10,"Quick Jab",15,"Snow Veil",20,"Frost Fang",28,"Body Slam",36,"Blizzard"),
    venom:  L(1,"Tackle",4,"Acid Spit",9,"Growl",13,"Toxic Mist",18,"Toxic Fang",26,"Headbutt",34,"Sludge Wave"),
    shade:  L(1,"Tackle",4,"Night Nip",9,"Hex Gaze",14,"Quick Jab",20,"Phantom Strike",30,"Dread Pulse"),
    mystic: L(1,"Tackle",3,"Fairy Wind",8,"Lullaby",13,"Moonbeam",18,"Wish Song",30,"Starfall"),
    metal:  L(1,"Tackle",1,"Harden",6,"Iron Tap",12,"Steel Wall",18,"Gear Grind",28,"Body Slam",36,"Meteor Hammer"),
    dragon: L(1,"Ember",1,"Gust",10,"Flame Fang",18,"Air Slice",26,"Heat Wave",34,"Cyclone",42,"Inferno"),
    skydragon: L(1,"Gust",1,"Spark",14,"Air Slice",22,"Shock Wave",30,"Cyclone",40,"Hurricane"),
    lgFrost:  L(1,"Icicle",1,"Snow Veil",30,"Blizzard",40,"Air Slice",45,"Glacial Spear"),
    lgFlame:  L(1,"Ember",1,"Landslide",30,"Heat Wave",40,"Quake",45,"Magma Burst"),
    lgTide:   L(1,"Aqua Jet",1,"Whirlpool",30,"Tidal Crash",40,"Moonbeam",45,"Abyss Surge"),
    lgMystic: L(1,"Fairy Wind",1,"Wish Song",30,"Starfall",40,"Leaf Blade",45,"Faewild Nova"),
    lgShade:  L(1,"Night Nip",1,"Hex Gaze",30,"Dread Pulse",40,"Air Slice",45,"Void Rend"),
    lgSky:    L(1,"Gust",1,"Tailwind",30,"Hurricane",40,"Plasma Bolt",45,"Prism Ray")
  };
  // b = base hp/atk/def/spd, cr = catch rate 0..1, ev = [level, species index], look = procedural sprite recipe
  const SP = [
    {n:"Emberpup",   t:"Flame",  b:[44,52,40,60],  cr:.45, ev:[16,1],  lm:LM.ember, look:{sh:"quad", c1:"#f97316", c2:"#fde68a", ears:"point", tail:"flame"}},
    {n:"Pyrohound",  t:"Flame",  b:[72,86,62,88],  cr:.2,               lm:LM.ember, look:{sh:"quad", c1:"#dc2626", c2:"#fbbf24", ears:"point", tail:"flame", spikes:1, size:1.25}},
    {n:"Drizzlet",   t:"Tide",   b:[50,46,52,50],  cr:.45, ev:[16,3],  lm:LM.tide,  look:{sh:"frog", c1:"#38bdf8", c2:"#e0f2fe"}},
    {n:"Torrentoad", t:"Tide",   b:[84,76,86,62],  cr:.2,               lm:LM.tide,  look:{sh:"frog", c1:"#2563eb", c2:"#bae6fd", spikes:1, size:1.3}},
    {n:"Budling",    t:"Leaf",   b:[48,48,50,52],  cr:.45, ev:[16,5],  lm:LM.leaf,  look:{sh:"blob", c1:"#4ade80", c2:"#fef9c3", sprout:1}},
    {n:"Briarox",    t:"Leaf",   b:[82,80,80,64],  cr:.2,               lm:LM.leaf,  look:{sh:"quad", c1:"#15803d", c2:"#bef264", horn:1, sprout:1, spikes:1, size:1.3}},
    {n:"Fluffin",    t:"Normal", b:[42,40,36,56],  cr:.9,  ev:[14,7],  lm:LM.fluff, look:{sh:"blob", c1:"#f5f5f4", c2:"#fda4af", ears:"long"}},
    {n:"Puffmane",   t:"Normal", b:[74,72,62,80],  cr:.35,              lm:LM.fluff, look:{sh:"quad", c1:"#e7e5e4", c2:"#fda4af", ears:"long", tail:"fluff", size:1.2}},
    {n:"Flitter",    t:"Wind",   b:[38,44,34,70],  cr:.85, ev:[15,9],  lm:LM.wind,  look:{sh:"bird", c1:"#7dd3fc", c2:"#ffffff"}},
    {n:"Tempestrel", t:"Wind",   b:[66,80,58,100], cr:.3,               lm:LM.wind,  look:{sh:"bird", c1:"#0284c7", c2:"#e0f2fe", horn:1, size:1.3}},
    {n:"Zappik",     t:"Spark",  b:[40,50,36,74],  cr:.6,  ev:[18,11], lm:LM.spark, look:{sh:"fox", c1:"#facc15", c2:"#fff7ed", ears:"point", tail:"bolt"}},
    {n:"Voltusk",    t:"Spark",  b:[70,88,64,96],  cr:.25,              lm:LM.spark, look:{sh:"quad", c1:"#eab308", c2:"#334155", horn:1, ears:"point", tail:"bolt", size:1.25}},
    {n:"Pebblet",    t:"Stone",  b:[46,54,70,26],  cr:.6,  ev:[18,13], lm:LM.stone, look:{sh:"golem", c1:"#a8a29e", c2:"#78716c"}},
    {n:"Bouldron",   t:"Stone",  b:[84,92,106,34], cr:.2,               lm:LM.stone, look:{sh:"golem", c1:"#78716c", c2:"#44403c", spikes:1, size:1.35}},
    {n:"Mosskit",    t:"Leaf",   b:[52,52,50,60],  cr:.6,               lm:LM.moss,  look:{sh:"fox", c1:"#84cc16", c2:"#ecfccb", ears:"point", sprout:1, tail:"leaf"}},
    {n:"Bubblin",    t:"Tide",   b:[44,40,44,54],  cr:.75, ev:[17,16], lm:LM.fish,  look:{sh:"fish", c1:"#67e8f9", c2:"#ecfeff", tail:"fin"}},
    {n:"Coralisk",   t:"Tide",   b:[78,80,74,74],  cr:.25,              lm:LM.fish,  look:{sh:"fish", c1:"#f472b6", c2:"#fce7f3", tail:"fin", spikes:1, horn:1, size:1.35}},
    {n:"Cindermoth", t:"Flame",  b:[50,64,44,78],  cr:.5,               lm:LM.moth,  look:{sh:"bug", c1:"#fb923c", c2:"#7c2d12"}},
    {n:"Lumifox",    t:"Spark",  b:[62,74,58,94],  cr:.15,              lm:LM.lumi,  look:{sh:"fox", c1:"#c4b5fd", c2:"#fef08a", ears:"point", tail:"fluff"}},
    {n:"Prismora",   t:"Wind",   b:[100,104,92,104], cr:.08,            lm:LM.prism, look:{sh:"bird", c1:"#e879f9", c2:"#a5f3fc", horn:1, spikes:1, size:1.5}}
  ];

  /* Evolution families added in the expansion. F(type, shape, colors per stage, stage-1 stats, evolution levels, names, look extras, learnset, options)
     Later stages get ×1.55 / ×1.95 stats, a bigger sprite, spikes on the last stage and lower catch rates. */
  const shade = (hex, f) => "#" + [1, 3, 5].map(i => Math.round(clampN(parseInt(hex.slice(i, i + 2), 16) * f, 0, 255)).toString(16).padStart(2, "0")).join("");
  function clampN(v, a, b){ return Math.max(a, Math.min(b, v)); }
  function F(t, sh, cols, base, evos, names, extra, lm, o){
    o = o || {};
    const first = SP.length, n = names.length, mult = n === 3 ? [1, 1.5, 1.95] : n === 2 ? [1, 1.55] : [o.solo || 1.35];
    const crs = n === 3 ? [.55, .28, .1] : n === 2 ? [.55, .25] : [o.cr != null ? o.cr : .3];
    names.forEach((name, i) => {
      const col = cols[i] || [shade(cols[0][0], 1 - i * .18), shade(cols[0][1], 1 - i * .1)];
      const look = Object.assign({sh, c1:col[0], c2:col[1]}, extra, (o.st && o.st[i]) || {});
      if(n > 1){ look.size = (extra.size || 1) * [1, 1.25, 1.45][i]; if(i === n - 1 && !o.noSpikes) look.spikes = 1; if(o.hornAt != null && i >= o.hornAt) look.horn = 1; }
      const sp = {n:name, t, b:base.map(v => Math.round(v * mult[i])), cr:+(crs[i] * (o.crMul || 1)).toFixed(3), lm:LM[lm], look};
      if(i < n - 1) sp.ev = [evos[i], first + i + 1];
      SP.push(sp);
    });
  }
  /* Sunscorch Desert */
  F("Stone","golem",[["#e7c98b","#b08d57"],["#d4a65a","#8a6a3a"],["#b8863b","#6b4f2a"]],[48,56,72,24],[18,34],["Grainling","Dunebrute","Sandtitan"],{},"stone2");
  F("Flame","quad",[["#fb923c","#fde047"],["#ea580c","#facc15"]],[44,58,40,66],[24],["Sunskink","Blazeback"],{tail:"flame", stripes:1},"flame2");
  F("Venom","snake",[["#d6b370","#7c2d12"],["#a16207","#581c87"]],[42,56,42,64],[22],["Hissand","Venomdune"],{spots:1},"venom");
  F("Normal","bird",[["#d6c7a1","#fff7ed"],["#a8865b","#fde68a"]],[44,50,40,68],[25],["Dustwing","Mirageon"],{crest:1},"normal2");
  F("Venom","crab",[["#f59e0b","#78350f"],["#b45309","#3f1d0b"]],[40,58,58,46],[26],["Scorplet","Stingrave"],{tail:"bolt"},"venom");
  F("Leaf","plant",[["#65a30d","#fde047"],["#3f6212","#f472b6"]],[50,48,62,30],[24],["Cactiny","Saguardian"],{spikes:1},"leaf2",{noSpikes:1});
  F("Mystic","ghost",[["#fcd34d","#c084fc"]],[60,72,60,84],[],["Mirajinn"],{glow:1, crest:1},"mystic",{cr:.12, solo:1.45});
  /* Mirefen Swamp */
  F("Tide","frog",[["#78716c","#d6d3d1"],["#57534e","#a3e635"]],[56,54,52,40],[20],["Muddle","Bogroar"],{spots:1},"tide2");
  F("Venom","blob",[["#a855f7","#e9d5ff"],["#7e22ce","#bef264"]],[58,50,52,36],[22],["Sludgie","Toxiglop"],{},"venom");
  F("Leaf","plant",[["#16a34a","#f87171"],["#166534","#dc2626"]],[48,62,48,40],[24],["Snaptrap","Gulpbloom"],{},"leaf2");
  F("Venom","bug",[["#a3a3a3","#dc2626"],["#525252","#b91c1c"]],[36,52,34,74],[18],["Mosquiri","Dronegnat"],{},"venom");
  F("Shade","ghost",[["#6ee7b7","#064e3b"],["#10b981","#022c22"]],[40,56,40,62],[26],["Wispot","Bogwraith"],{glow:1},"shade");
  F("Tide","turtle",[["#65a30d","#57534e"],["#4d7c0f","#44403c"],["#365314","#292524"]],[52,44,62,30],[18,33],["Shellmire","Mossback","Swampgrand"],{sprout:1},"tide2");
  F("Tide","snake",[["#0f766e","#99f6e4"],["#115e59","#5eead4"]],[46,58,44,62],[25],["Marsheel","Morasserp"],{stripes:1},"tide2",{hornAt:1});
  /* Ember Volcano */
  F("Flame","turtle",[["#dc2626","#44403c"],["#991b1b","#1c1917"]],[54,50,64,28],[24],["Cinderturt","Magmashell"],{},"flame2");
  F("Flame","quad",[["#f97316","#7c2d12"],["#dc2626","#fbbf24"],["#7f1d1d","#f59e0b"]],[46,62,46,58],[26,40],["Kindrake","Scorchwyrm","Infernyx"],{wings:1, tail:"flame"},"dragon",{hornAt:1, crMul:.5});
  F("Stone","golem",[["#44403c","#f97316"],["#1c1917","#ef4444"]],[50,58,70,28],[25],["Basaltot","Obsidrock"],{},"stone2");
  F("Metal","crab",[["#64748b","#f97316"],["#334155","#fbbf24"]],[46,62,66,34],[26],["Forgecrab","Anvilclaw"],{},"metal");
  F("Flame","bat",[["#ea580c","#fde68a"],["#9a3412","#fbbf24"]],[42,56,38,72],[22],["Emberbat","Pyroptera"],{},"flame2");
  F("Flame","blob",[["#f97316","#fde047"],["#c2410c","#facc15"]],[60,54,54,30],[28],["Lavalump","Vulcanoth"],{glow:1},"flame2");
  /* Crystal Caverns */
  F("Shade","bat",[["#4c1d95","#c4b5fd"],["#2e1065","#a78bfa"]],[44,54,40,74],[22],["Gloombat","Nocturnix"],{},"shade");
  F("Metal","golem",[["#94a3b8","#475569"],["#64748b","#334155"],["#475569","#f59e0b"]],[50,54,68,30],[20,38],["Gearlet","Ironmaw","Titanforge"],{},"metal");
  F("Spark","bug",[["#fde047","#38bdf8"],["#facc15","#0ea5e9"]],[40,52,40,68],[21],["Glowmite","Lumineth"],{glow:1},"spark2");
  F("Stone","snake",[["#a8a29e","#57534e"],["#78716c","#44403c"]],[54,60,62,34],[26],["Rockworm","Tunnelwyrm"],{stripes:1},"stone2",{hornAt:1});
  F("Shade","fox",[["#312e81","#a5b4fc"],["#1e1b4b","#818cf8"]],[46,62,42,72],[25],["Shadekit","Umbrafox"],{ears:"point", tail:"fluff"},"shade");
  F("Mystic","golem",[["#f0abfc","#a5f3fc"],["#e879f9","#67e8f9"]],[48,54,70,34],[30],["Geodite","Prismalith"],{glow:1},"mystic");
  /* Coral Coast */
  F("Tide","crab",[["#ef4444","#fecaca"],["#b91c1c","#fca5a5"]],[46,60,62,38],[22],["Clawdette","Crustacorn"],{},"tide2",{hornAt:1});
  F("Tide","jelly",[["#c4b5fd","#f5d0fe"],["#a78bfa","#f0abfc"]],[50,48,46,52],[24],["Jellop","Medusea"],{glow:1},"tide2");
  F("Spark","fish",[["#1e3a8a","#fde047"],["#172554","#facc15"]],[48,58,44,62],[27],["Voltray","Stormanta"],{tail:"fin"},"spark2");
  F("Wind","bird",[["#f8fafc","#94a3b8"],["#e2e8f0","#38bdf8"]],[42,50,38,72],[20],["Seapip","Galewing"],{},"wind2");
  F("Tide","blob",[["#cbd5e1","#f1f5f9"],["#94a3b8","#e0f2fe"],["#64748b","#bae6fd"]],[54,46,50,46],[20,35],["Sealpup","Surfseal","Tsunarch"],{ears:"long", tail:"fin"},"tide2",{st:[{}, {}, {crest:1}]});
  F("Mystic","fish",[["#fdf2f8","#f9a8d4"],["#fce7f3","#ec4899"]],[52,50,52,60],[30],["Pearlette","Pearlmaiden"],{tail:"fin", glow:1},"mystic",{crMul:.6});
  /* Faewood */
  F("Mystic","bug",[["#f9a8d4","#a5f3fc"],["#f472b6","#67e8f9"],["#db2777","#fde047"]],[40,50,40,66],[20,36],["Pixling","Glimmerie","Fayqueen"],{glow:1},"mystic",{st:[{}, {}, {crest:1}]});
  F("Leaf","quad",[["#a3e635","#fef9c3"],["#65a30d","#fde68a"]],[50,56,48,64],[28],["Fawnleaf","Stagrove"],{ears:"long", spots:1},"leaf2",{hornAt:1});
  F("Mystic","fox",[["#e0e7ff","#c4b5fd"],["#a5b4fc","#fde047"]],[46,56,44,70],[27],["Moonkit","Lunaris"],{ears:"point", tail:"fluff"},"mystic");
  F("Venom","plant",[["#f43f5e","#fff1f2"],["#be123c","#fecdd3"]],[56,50,58,32],[24],["Shroomlet","Fungaloom"],{spots:1},"venom");
  F("Shade","ghost",[["#64748b","#e9d5ff"],["#334155","#c084fc"]],[44,58,42,64],[30],["Hollowisp","Wraithorn"],{},"shade",{hornAt:1});
  F("Leaf","snake",[["#22c55e","#bbf7d0"],["#15803d","#86efac"]],[48,58,46,62],[25],["Vinesnek","Thornwyrm"],{sprout:1},"leaf2");
  /* Frostpeak Tundra */
  F("Frost","quad",[["#e0f2fe","#7dd3fc"],["#bae6fd","#0ea5e9"],["#7dd3fc","#0369a1"]],[48,58,46,64],[22,38],["Snowpup","Frostwolf","Glacifang"],{ears:"point", tail:"fluff"},"frost");
  F("Frost","bird",[["#f1f5f9","#67e8f9"],["#e2e8f0","#22d3ee"]],[44,52,42,70],[30],["Flurrin","Blizzowl"],{crest:1},"frost");
  F("Frost","blob",[["#f8fafc","#bae6fd"],["#e2e8f0","#7dd3fc"]],[62,56,56,28],[30],["Snowmote","Avalanchor"],{ears:"long"},"frost");
  F("Frost","turtle",[["#67e8f9","#e0f2fe"],["#22d3ee","#bae6fd"]],[56,48,66,26],[32],["Iceturt","Glaciershell"],{},"frost");
  F("Frost","fish",[["#a5f3fc","#f0f9ff"],["#67e8f9","#e0f2fe"]],[50,62,46,58],[30],["Floepike","Narwhalance"],{tail:"fin"},"frost",{hornAt:0});
  F("Metal","golem",[["#cbd5e1","#67e8f9"]],[78,84,100,32],[],["Rimegolem"],{glow:1, spikes:1},"metal",{cr:.15, solo:1});
  /* Skyreach Heights */
  F("Wind","quad",[["#bae6fd","#f8fafc"],["#7dd3fc","#e0e7ff"]],[52,62,50,66],[34],["Cloudrake","Skywyrm"],{wings:1, tail:"fluff"},"skydragon",{hornAt:1, crMul:.6});
  F("Mystic","jelly",[["#f5f3ff","#c4b5fd"],["#ede9fe","#a78bfa"]],[56,52,52,56],[32],["Driftling","Cumulora"],{},"mystic");
  F("Spark","bird",[["#facc15","#1e293b"],["#eab308","#0f172a"]],[44,60,40,74],[34],["Sparkwing","Thundraven"],{crest:1},"spark2");
  F("Mystic","quad",[["#fef9c3","#fde047"],["#fef3c7","#f59e0b"]],[52,60,50,66],[36],["Halopup","Seraphound"],{ears:"long", tail:"fluff", wings:1},"mystic");
  /* legendaries (one each, very rare catches) */
  const LEG = (n, t, sh, c1, c2, b, lm, x) => SP.push({n, t, b, cr:.04, lm:LM[lm], look:Object.assign({sh, c1, c2, size:1.5, glow:1, horn:1}, x)});
  LEG("Glaciaros", "Frost", "bird", "#a5f3fc", "#f0f9ff", [100, 100, 104, 106], "lgFrost", {spikes:1, crest:1});
  LEG("Magmaroth", "Flame", "quad", "#7f1d1d", "#f97316", [104, 112, 98, 92], "lgFlame", {spikes:1, wings:1, tail:"flame"});
  LEG("Abyssqua", "Tide", "fish", "#1e3a8a", "#22d3ee", [110, 100, 104, 96], "lgTide", {tail:"fin", spikes:1});
  LEG("Sylvanix", "Mystic", "quad", "#f0fdf4", "#f472b6", [100, 102, 100, 108], "lgMystic", {ears:"long", tail:"fluff", sprout:1});
  LEG("Umbravex", "Shade", "bat", "#1e1b4b", "#c084fc", [98, 110, 94, 112], "lgShade", {spikes:1});
  LEG("Aetherion", "Wind", "quad", "#fdf4ff", "#fde047", [112, 112, 108, 112], "lgSky", {wings:1, tail:"fluff", spikes:1, crest:1, size:1.6});

  const ITEMS = {
    potion:{n:"Potion", d:"Restores 30 HP.", price:30, heal:30}, superp:{n:"Super Potion", d:"Restores 90 HP.", price:90, heal:90},
    hyper:{n:"Hyper Potion", d:"Restores 200 HP.", price:220, heal:200},
    remedy:{n:"Remedy", d:"Cures burn, poison and sleep.", price:25, cure:1}, revive:{n:"Revive Herb", d:"Revives a fainted critter at half HP.", price:150, revive:1},
    orb:{n:"Snare Orb", d:"Throw it at a weakened wild critter.", price:40, ball:1}, great:{n:"Great Orb", d:"A stronger orb — better catch odds.", price:110, ball:1.7},
    ultra:{n:"Ultra Orb", d:"The best orb money can buy.", price:300, ball:2.5},
    calm:{n:"Calm Bell", d:"Wild critters leave you alone for 150 steps.", price:70, calm:150},
    feather:{n:"Warp Feather", d:"Whisks you back to the last Critter Center you visited.", price:150, warp:1},
    berry:{n:"Wonder Berry", d:"A rare treat. Raises a critter's level by 1.", price:0, level:1}
  };
  const ITEM_ORDER = ["potion", "superp", "hyper", "remedy", "revive", "orb", "great", "ultra", "calm", "feather", "berry"];

  const VALE_MAP = [
  "TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT",
  "TTTTTTTTTTTTTTTTTTffffffffffffffff######################",
  "TTTTTTTTTTTTTTTTTTf......=.......f##::::::::::::::::::##",
  "TTTTTTTTTTTTTTTTTTf......=.......f##::;;;;;:::::;;;;;:##",
  "TTTTTTTTTTTTTTTTTTf......=.......f##::;;;;;:##::;;;;;:##",
  "TTffffTTTTTTTTTTTTf......=.......f##::;;;;;:##::;;;;;:##",
  "TTffff...TTTTTTTTTfffffff=ffffffff##::::::::::::::::::##",
  "TT.......TTTTTTTTTTTTTTTT=TTTTTTTT##:;;;;::::::::;;;;:##",
  "TT..,,,,,,TTTTTTTTTTTTTTT=.TTTTTTT##:;;;;::###:::;;;;:##",
  "TT..,,,,,,TTTTTTTTTTTTTTT=STTTTTTT##:;;;;::###:::;;;;:##",
  "TTT=,,,,,,TTTTTTTTTTTTTTT============:::::::::::::::::##",
  "TTT==========TTTTTTTTTTTTTTTTTTTTT##::::::::::::::::::##",
  "T,,,,,,,TTTT=T,,,,,,TTTTTTTTTTTTTT############=#########",
  "T,,,,,,,,.TT=.,,,,,,TTTTTTTTTTTTTT###########:=#########",
  "T,,,,,,,,.TT=.,,,,,,TTTTTTTTTTTTTTTTTTTTTTTTTT=TTTTTTTTT",
  "T,,,,,,,,.TT=T,,,,,,TTTTTTTTTTTTTTTTTTTTT....S=.......TT",
  "TTTTT.....TT=T,,,,,,TTTTTTTTTTTTTTTTTTTTTHHHH.=.HHHH..TT",
  "TTTTTTTTTTTT=TTTTTTTTTTTTTTTTTTTTTTTTTTTTHDHH.=.HDHH..TT",
  "TTTTTT......=........TTTTTTTTTTTTTTTTTTTT.....=.......TT",
  "TTTTT.......=.,,,,,,..TTTTTTTTTTTTTTTTTTT.....=.......TT",
  "TTTTT.......=.,,,,,,..TT~~~~~~~~~~~~~~~TT.....=.......TT",
  "TTTTT.,,,,,.=.,,,,,,..TT~~~~~~~~~~~~~~~T......=........T",
  "TTTTT.,,,,,.=.,,,,,,..T~~~~~~~~~~~~~~~~T.,,,,.=........T",
  "TTTTT.,,,,,.=.,,,,,,..T~~~~~~~~~~~~~~~~~.,,,,.=..,,,,,.T",
  "TTTTT.,,,,,.=.,,,,,,..T~~~~~~~~~~~~~~~~~.,,,,.=..,,,,,.T",
  "TTTTT.,,,,,.=.........T~~~~~~~~~~~~~~~~~.,,,,.=..,,,,,.T",
  "TTTTT.,,,,,.=.........T~~~~~~~~b~~~~~~~~.,,,,.=..,,,,,.T",
  "TTTTT.,,,,,.===========bbbbbbbbbbbbbbbb========..,,,,,.T",
  "TTTTT.......=..,,,,,..T~~~~~~~~~~~~~~~~~......=..,,,,,.T",
  "TTTTT.......=..,,,,,..T~~~~~~~~~~~~~~~~~......=........T",
  "TTTTTT......=........TT~~~~~~~~~~~~~~~~~...............T",
  "TTT.........=..........~~~~~~~~~~~~~~~~.ssssss=sssssss~T",
  "TTT..HHHH...=..HHHH.f...~~~~~~~~~~~~~~~.ssssssssssssss~T",
  "TTT..HHDH...=..HDHH..f..~~~~~~~~~~~~~~~.sssssssss,,,,,~T",
  "TTT.f....f..=...........TTTTTTTTTTTTTTTssssssssss,,,,,~T",
  "TTT.........=...........TTTTTTTTTTTTTTTss,,,,,,ss,,,,,~T",
  "TTT=====================TTTTTTTTTTTTTTTss,,,,,,ss,,,,,~T",
  "TTT.....................TTTTTTTTTTTTTTTss,,,,,,ss,,,,,~T",
  "TTT............HHHH.....TTTTTTTTTTTTTTTss,,,,,,sssssss~T",
  "TTT.f..........HDHH...f.TTTTTTTTTTTTTTTsssssssssssssss~T",
  "TTT..f..............f...TTTTTTTTTTTTTTTs~~~~~~~~~~~~~~~T",
  "TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT"];
  const VALE_ZONES = [
    {r:[0, 0, 22, 17], name:"Whisperwood", bg:"forest", e:[[14,5,8,32],[8,5,8,28],[6,5,7,18],[17,6,8,14],[18,8,9,4],[4,6,7,4]]},
    {r:[0, 18, 23, 41], name:"Route 1", bg:"grass", e:[[6,2,4,45],[8,2,4,35],[14,3,4,20]]},
    {r:[39, 30, 55, 41], name:"Driftwood Beach", bg:"beach", e:[[15,8,11,45],[8,9,11,22],[12,9,10,15],[10,9,11,14],[2,9,10,4]]},
    {r:[40, 15, 55, 29], name:"Cragtop Fields", bg:"grass", e:[[10,9,12,38],[6,10,12,30],[17,10,12,28],[0,10,11,4]]},
    {r:[33, 0, 55, 14], name:"Windy Highlands", bg:"cave", e:[[12,13,16,34],[10,13,16,24],[17,13,15,20],[7,15,16,10],[18,15,16,8],[13,17,17,4]]}
  ];
  const VALE_SIGNS = {
    "13,30":["⬆ Route 1 · Whisperwood", "➡ Glassmere Lake"],
    "45,15":["Cragtop — the town above the clouds.", "⬆ Windy Highlands · Rangers only beyond Hiker Oda."],
    "26,9":["⬆ The Warden's Grove.", "Only tamers who have bested all three Rangers may enter."]
  };
  return {TYPES, CHART, eff, MOVES, LM, SP, ITEMS, ITEM_ORDER, VALE_MAP, VALE_ZONES, VALE_SIGNS};
})();
