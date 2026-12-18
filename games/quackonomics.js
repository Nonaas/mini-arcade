"use strict";
/* Quackonomics: an idle clicker about building a rubber duck empire.
 * Squeeze the duck, buy buildings and upgrades, catch golden ducks, chase off thieving geese and
 * migrate south (prestige) for golden feathers that boost everything forever.
 * Depth on top of that: contracts (small goals with rewards), synergy and tier VII/VIII upgrades, auto-buyers, and a
 * feather shop in three parts: one-off perks in three tiers, levelled plumage, and flight paths (challenge migrations
 * with permanent rewards, S.route / S.routes). Bonus feathers from those live in S.featherBonus (see pendingFeathers()).
 * Goose Siege (quackonomics-siege.js) adds a tower defense: towers are tied to the buildings, abilities cost ducks,
 * and siege eggs and best waves feed back into production. It is created as `td` below and keeps its state in S.td.
 * The whole game lives inside start(); only the number formatter is global, because the home card's best() uses it.
 * Save: store key "quack" (the game id, so the home card can show progress). Production keeps running
 * while the player is in other games or away, at a reduced rate (see the offline block in start()). */
const QUACK_UNITS = ["million", "billion", "trillion", "quadrillion", "quintillion", "sextillion", "septillion",
  "octillion", "nonillion", "decillion", "undecillion", "duodecillion", "tredecillion"];
function quackFmt(n, frac){
  if(typeof n !== "number" || isNaN(n)) return "0";
  if(!isFinite(n)) return "∞";
  if(n < 0) return "-" + quackFmt(-n, frac);
  if(n < 1e6){
    if(frac && n < 100 && n % 1) return (Math.floor(n * 10) / 10).toFixed(1).replace(/\.0$/, "");
    return Math.floor(n).toLocaleString("en-US");
  }
  let i = Math.floor(Math.log10(n) / 3) - 2, v = n / 10 ** (3 * (i + 2));
  if(v >= 999.9995){ i++; v /= 1000; }
  if(v < 1){ i--; v *= 1000; }
  if(i >= QUACK_UNITS.length) return n.toExponential(3).replace("e+", "e");
  return v.toFixed(3) + " " + QUACK_UNITS[i];
}

games.push({ id:"quack", name:"Quackonomics", icon:"🦆", cat:"Action", isNew:true,
desc:"Squeeze a rubber duck. Hire interns, build a bathtub empire, catch golden ducks, fight off thieving geese and migrate south. An idle clicker.",
best: v => v && v.allTime ? `${quackFmt(v.allTime)} ducks made${v.feathersTotal ? ` · 🪶 ${v.feathersTotal} feathers` : ""}` : "Not played yet",
start(root, k){
  const fmt = quackFmt, now = () => Date.now(), rand = (a, b) => a + Math.random() * (b - a);
  const nice = n => quackFmt(n).replace(/\.?0+ /, " ");
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const esc = s => String(s).replace(/[&<>"]/g, c => ({"&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;"}[c]));
  const fmtDur = s => {
    s = Math.floor(s);
    const d = Math.floor(s / 86400), h = Math.floor(s % 86400 / 3600), m = Math.floor(s % 3600 / 60);
    return d ? `${d}d ${h}h` : h ? `${h}h ${m}m` : m ? `${m}m ${s % 60}s` : `${s}s`;
  };

  /* ================= data ================= */
  const B = [
    {n:"Squeaky Intern", p:"Squeaky Interns", i:"🧑‍🎓", c:15, d:0.1, f:"Squeezes a duck every few seconds. For the experience."},
    {n:"Bathtub", p:"Bathtubs", i:"🛁", c:100, d:1, f:"Ducks just… appear in bathtubs. Nobody knows why. Nobody asks."},
    {n:"Duck Pond", p:"Duck Ponds", i:"🏞️", c:1100, d:8, f:"Artisanal ripples, hand-crafted by local frogs."},
    {n:"Quack Farm", p:"Quack Farms", i:"🌾", c:12000, d:47, f:"Free-range, grass-fed, 100% organic rubber."},
    {n:"Rubber Mine", p:"Rubber Mines", i:"⛏️", c:130000, d:260, f:"Deep beneath the earth lie rich veins of raw squeak."},
    {n:"Duck Factory", p:"Duck Factories", i:"🏭", c:1.4e6, d:1400, f:"Fully unionized. The contract guarantees two bread breaks per shift."},
    {n:"Duck Bank", p:"Duck Banks", i:"🏦", c:2e7, d:7800, f:"Interest compounds quackly. Too big to squeak."},
    {n:"Temple of the Duck", p:"Temples", i:"🛕", c:3.3e8, d:44000, f:"All hail the Great Squeaker, who floats above all things."},
    {n:"Wizard Tower", p:"Wizard Towers", i:"🧙", c:5.1e9, d:260000, f:"Turns frogs into ducks. Mostly. Sometimes into slightly worried frogs."},
    {n:"Cloning Vat", p:"Cloning Vats", i:"🧪", c:7.5e10, d:1.6e6, f:"Each clone is slightly more yellow than the last."},
    {n:"Duck Rocket", p:"Duck Rockets", i:"🚀", c:1e12, d:1e7, f:"Imports ducks from the Moon. The Moon, it turns out, is a duck."},
    {n:"Time Machine", p:"Time Machines", i:"⏳", c:1.4e13, d:6.5e7, f:"Fetches tomorrow's ducks so you can squeeze them today."},
    {n:"Quantum Quacker", p:"Quantum Quackers", i:"⚛️", c:1.7e14, d:4.3e8, f:"Every duck is both squeaking and not squeaking until observed."},
    {n:"Duckiverse Portal", p:"Duckiverse Portals", i:"🌀", c:2.1e15, d:2.9e9, f:"A door to a universe made entirely of ducks. It is very loud in there."},
    {n:"Ducklike AI", p:"Ducklike AIs", i:"🤖", c:2.6e16, d:2.1e10, f:"Promised it won't take over the world. Then it quacked. Suspiciously."},
    {n:"Rubber Star", p:"Rubber Stars", i:"🌟", c:3.4e17, d:1.5e11, f:"A star made entirely of rubber, fusing squeaks into ducks at 15 million degrees."},
    {n:"Bathtub Big Bang", p:"Bathtub Big Bangs", i:"💥", c:4.6e18, d:1.1e12, f:"In the beginning there was a bathtub. Then it went off. Every universe since is mostly ducks."}
  ];
  B.forEach(b => b.d *= 1.5);
  const TIER_NAMES = [
    ["Coffee Machine", "Motivational Speech", "Ergonomic Chairs", "Unpaid Overtime", "Pizza Friday", "Intern Union (Pending)"],
    ["Bubble Bath", "Golden Rubber Plug", "Jacuzzi Mode", "Bath Bombs (Safe Ones)", "Infinity Faucet", "Bathtub Singularity"],
    ["Lily Pads", "Breadcrumb Subsidies", "Decorative Fountain", "Pond Wi-Fi", "Synchronized Swimming", "Upgraded to Lake"],
    ["Organic Fertilizer", "Duck-Friendly Scarecrows", "Squeaky Tractors", "Crop Circles", "Harvest Festival", "Genetically Modified Quack"],
    ["Squeaky Pickaxes", "Canary? No, Duck", "Rubber Dynamite", "Deep Squeak Drilling", "Mole Partnership", "Squishy Earth Core"],
    ["Conveyor Belts", "Robot Arms", "Six Sigma Squeak", "Lean Duckufacturing", "Night Shift", "Fully Automated Luxury Quack"],
    ["Duck Coins", "Compound Quackerest", "Offshore Ponds", "Too Big To Squeak", "Quacktitative Easing", "Hedge Fund (Actual Hedges)"],
    ["Bread Incense", "Sacred Squeak Hymns", "Holy Pilgrimage", "Relic of the First Duck", "Quackolyte Choir", "Divine Bathwater"],
    ["Pointier Hats", "Quackus Maximus", "Familiar Ducklings", "Enchanted Rubber", "Arcane Bubble Bath", "Wizard Pension Plan"],
    ["Bigger Vats", "Clone Name Tags", "CRISPR Quack", "Peaceful Clone Wars", "Evil Clone Containment", "Clones of Clones"],
    ["Moon Bread", "Reusable Boosters", "Zero-G Bathtubs", "Mars Pond", "Astroduck Academy", "Warp Squeak Drive"],
    ["Flux Quackacitor", "Grandfather Duck Paradox", "Dino Ducks", "Tomorrow's Ducks Today", "Butterfly Duck Effect", "Bathtub at the End of Time"],
    ["Schrödinger's Duck", "Quack Entanglement", "Superposition Squeak", "Duck Tunneling", "Many-Ducks Interpretation", "Quantum Duckpremacy"],
    ["Portal Snacks", "Interdimensional Bread", "Mirror Ducks", "Multiverse Treaty", "Parallel Ponds", "All The Ducks, Everywhere"],
    ["Large Language Duck", "Prompt: \"More Ducks\"", "Neural Quack Network", "Duck Alignment Research", "GPU Bathtub Cluster", "Artificial General Duckness"],
    ["Stellar Squeak", "Solar Bath Salts", "Fusion Foam", "Red Duck Giant", "Supernova Squeak", "Neutron Duck"],
    ["Primordial Soup (Bath Edition)", "Cosmic Inflation", "Dark Duck Matter", "Big Squeak Theory", "Heat Death Postponed", "Let There Be Ducks"]
  ];
  // tiers VII and VIII, at 200 and 250 owned
  [["Intern Union (Approved)", "Intern CEO Program"], ["Rubber Duck Spa", "Bathtub of Theseus"], ["A Pond for the Pond", "Ocean, Technically"],
   ["Combine Harquacker", "Interplanetary Crop Rotation"], ["Squeak Fracking", "Core of the Core"], ["3D Duck Printing", "Factory That Builds Factories"],
   ["Central Duck Reserve", "Infinite Money Glitch"], ["Pilgrimage Express", "Ascended Squeakhood"], ["Spell of Infinite Ducks", "Archwizard's Bathrobe"],
   ["Clone Daycare", "The Original Duck (Cloned)"], ["Dyson Duck Sphere", "Intergalactic Bread Route"], ["Yesterday's Ducks, Today", "Time Loop (Time Loop)"],
   ["Quantum Bread", "Heisenduck's Certainty"], ["Portal to the Portal Dimension", "Duckiverse Merger"], ["Duck-GPT 5", "Superquacktelligence"],
   ["Starquake", "Stellar Duck Nursery"], ["Universe 2: Electric Squeakaloo", "The Final Bath"]
  ].forEach((names, i) => TIER_NAMES[i].push(...names));
  const TIER_AT = [1, 5, 25, 50, 100, 150, 200, 250], TIER_COST = [10, 50, 500, 5e4, 5e6, 5e8, 5e10, 5e12];
  const INTERN_AT = [1, 1, 10, 25, 50, 100, 150, 200], INTERN_COST = [100, 500, 1e4, 1e5, 1e7, 1e9, 1e11, 1e13], INTERN_FLAT = [0, 0, 0, 0.1, 1, 10, 100, 1000];
  const NT = TIER_AT.length, ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII"];

  /* upgrades: every effect is read from S.upg[id] in calc() and elsewhere */
  const U = [];
  B.forEach((b, i) => TIER_NAMES[i].forEach((name, t) => U.push({
    id:`b${i}t${t}`, name, icon:b.i, badge:ROMAN[t],
    cost: i ? b.c * TIER_COST[t] : INTERN_COST[t],
    desc: i ? `${b.p} are <b>twice</b> as efficient.` : t < 3 ? "Interns <b>and</b> your squeezes are <b>twice</b> as efficient." :
      `Interns and squeezes gain <b>+${INTERN_FLAT[t]}</b> ducks for every non-intern building you own.`,
    unlock: () => S.owned[i] >= (i ? TIER_AT[t] : INTERN_AT[t])
  })));
  const CLICK_U = [["Ergonomic Squeezing", "👆"], ["Two-Handed Technique", "🙌"], ["Carpal Tunnel Insurance", "🩹"], ["Thumb of Destiny", "👍"],
    ["Squeeze Theory", "🤌"], ["Quantum Finger", "💪"], ["Finger of the Duck God", "✨"], ["Mega Squeeze", "🦾"], ["Squeezeverse", "🌌"], ["The Ultimate Squeeze", "🏅"]];
  CLICK_U.forEach(([name, icon], j) => U.push({id:"click" + j, name, icon, cost:5e4 * 100 ** j,
    desc:"Squeezes also gain <b>+1%</b> of your ducks per second.", unlock: () => S.clickEarned >= 1e3 * 100 ** j}));
  const GLOBAL_U = [
    ["puns", "Duck Puns", "😆", 2e5, 5e4, 0.05, "What do you call a duck that steals? A robber ducky."],
    ["retreat", "Corporate Retreat", "🏝️", 1e9, 1e8, 0.10, "Team building, but in a bathtub."],
    ["futures", "Rubber Futures", "📈", 1e11, 1e10, 0.10, "Buy low, squeak high."],
    ["synergy", "Synergy Seminar", "🤝", 1e13, 1e12, 0.15, "Nobody knows what synergy means, but everyone agrees there is more of it now."],
    ["fengshui", "Pond Feng Shui", "☯️", 1e15, 1e14, 0.15, "The lily pads now face north-north-quack."],
    ["sommelier", "Squeak Sommelier", "🍷", 1e17, 1e16, 0.20, "Notes of rubber, with a finish of bath foam."],
    ["final", "The Final Squeak", "🌌", 1e19, 1e18, 0.25, "There is no squeak after this one. (There is.)"],
    ["encore", "The Final Squeak: Encore", "🎤", 1e21, 1e20, 0.25, "See? There was."],
    ["cosmic", "Cosmic Quack Background", "🌠", 1e23, 1e22, 0.30, "If you tune an old radio between stations, about 1% of the static is squeaking."],
    ["omega", "Omega Squeak", "♾️", 1e25, 1e24, 0.35, "The last letter. The last squeak. The last duck. (Not really.)"],
    ["meta", "Meta-Duck", "🪞", 1e27, 1e26, 0.40, "A duck that squeezes ducks that squeeze ducks."]
  ];
  GLOBAL_U.forEach(([id, name, icon, cost, at, m, f]) => U.push({id, name, icon, cost, f,
    desc:`All production <b>+${Math.round(m * 100)}%</b>.`, unlock: () => S.earnedRun >= at}));
  [
    {id:"combo1", name:"Squeak Rhythm", icon:"🥁", cost:25000, desc:"Combo cap <b>+25</b>.", f:"Boots and squeaks and boots and squeaks.", unlock: () => S.maxCombo >= 30},
    {id:"metro", name:"Metronome", icon:"⏱️", cost:5e5, desc:"Combos fade <b>half</b> as fast.", unlock: () => S.maxCombo >= 45},
    {id:"combo2", name:"Drum Solo", icon:"🎸", cost:2.5e7, desc:"Combo cap <b>+25</b>.", f:"The duck has been practicing.", unlock: () => S.maxCombo >= 70 && !!S.upg.combo1},
    {id:"shiny", name:"Shiny Polish", icon:"🧽", cost:77777, desc:"Golden ducks appear <b>15%</b> more often.", unlock: () => S.golden >= 3},
    {id:"detect", name:"Gold Detector", icon:"🧲", cost:7.77e8, desc:"Golden ducks appear <b>15%</b> more often.", unlock: () => S.golden >= 10},
    {id:"midas", name:"Midas Bath", icon:"🏆", cost:7.77e10, desc:"Golden duck effects last <b>50%</b> longer.", unlock: () => S.golden >= 27},
    {id:"bucket", name:"Bigger Bucket", icon:"🪣", cost:1e6, desc:"Ducklings caught in a Duck Rain are worth <b>double</b>.", unlock: () => S.rainCaught >= 10},
    {id:"repel", name:"Goose Repellent", icon:"🧴", cost:50000, desc:"Geese flee after <b>2</b> squeezes instead of 3.", f:"Smells like bread that went bad. Geese hate it.", unlock: () => S.geeseSeen >= 1},
    {id:"scare", name:"Scareduck", icon:"🎃", cost:2e5, desc:"Geese steal <b>half</b> as much.", f:"It's a duck. In a scary costume. Geese fall for it every time.", unlock: () => S.geeseRobbed >= 1},
    {id:"bounty", name:"Goose Bounty", icon:"💰", cost:5e6, desc:"Chased-off geese drop <b>3×</b> as many ducks.", unlock: () => S.geeseShooed >= 5},
    {id:"post1", name:"Motivational Posters", icon:"🖼️", cost:1e7, desc:"Each achievement gives <b>+1.5%</b> production instead of +1%.", f:"HANG IN THERE (a duck, hanging from a bath tap).", unlock: () => nAch >= 15},
    {id:"post2", name:"Inspirational Mugs", icon:"☕", cost:1e11, desc:"Achievement bonus <b>doubled</b>.", f:"\"World's Okayest Duck\"", unlock: () => nAch >= 35},
    {id:"post3", name:"Corporate Values Statement", icon:"📜", cost:1e15, desc:"Achievement bonus <b>doubled</b> again.", f:"1. Squeak. 2. See value 1.", unlock: () => nAch >= 60},
    {id:"post4", name:"Wall of Fame", icon:"🏛️", cost:1e19, desc:"Achievement bonus <b>doubled</b> again.", f:"Every frame is a duck. Every duck is framed.", unlock: () => nAch >= 100},
    {id:"post5", name:"Hall of Squeaks", icon:"🎖️", cost:1e24, desc:"Achievement bonus <b>doubled</b> again.", f:"Admission: one squeak.", unlock: () => nAch >= 150},
    {id:"combo3", name:"Squeak Symphony", icon:"🎻", cost:5e10, desc:"Combo cap <b>+50</b>.", f:"In D-uck minor.", unlock: () => S.maxCombo >= 120 && !!S.upg.combo2},
    {id:"jackpot", name:"Golden Jackpot", icon:"🎰", cost:7.77e12, desc:"Lucky Squeaks pay <b>double</b>.", unlock: () => S.golden >= 50},
    {id:"forecast", name:"Weather Forecast", icon:"⛅", cost:7.77e14, desc:"Golden ducks bring <b>Duck Rain</b> 50% more often.", unlock: () => S.golden >= 77},
    {id:"bucket2", name:"Rain Barrel", icon:"🛢️", cost:1e10, desc:"Ducklings caught in a Duck Rain are worth <b>triple</b>.", unlock: () => S.rainCaught >= 250 && !!S.upg.bucket},
    {id:"fence", name:"Electric Fence", icon:"⚡", cost:1e9, desc:"Geese flee after a <b>single</b> squeeze.", f:"Very mild. Just enough to offend a goose.", unlock: () => S.geeseShooed >= 25 && !!S.upg.repel},
    {id:"bounty2", name:"Goose Ransom", icon:"🤑", cost:1e12, desc:"Chased-off geese drop <b>3×</b> as many ducks again.", unlock: () => S.geeseShooed >= 50 && !!S.upg.bounty},
    {id:"stamp", name:"Rubber Stamp", icon:"🔖", cost:5e6, desc:"Contracts pay <b>50%</b> more.", f:"APPROVED. QUACK.", unlock: () => S.jobsDone >= 5},
    {id:"mgmt", name:"Middle Management", icon:"👔", cost:5e11, desc:"Contracts pay <b>50%</b> more again.", f:"They manage the managers who manage the ducks.", unlock: () => S.jobsDone >= 25},
    {id:"feath1", name:"Feather Polish", icon:"🪶", cost:1e9, desc:"Each golden feather gives <b>+0.5%</b> more production.", f:"Buffed to a mirror shine.", unlock: () => S.feathersTotal >= 10},
    {id:"feath2", name:"Feather Duster Deluxe", icon:"🧹", cost:1e14, desc:"Each golden feather gives <b>+0.5%</b> more production.", unlock: () => S.feathersTotal >= 75},
    {id:"feath3", name:"Plumage Pageant", icon:"🦚", cost:1e20, desc:"Each golden feather gives <b>+1%</b> more production.", f:"The peacocks are furious.", unlock: () => S.feathersTotal >= 300}
  ].forEach(u => U.push(u));
  /* synergies: the first building gets +3% per building of the second kind, the second +0.2% per building of the first */
  const SYN = [[0, 6, "Intern Savings Plan", "🐷"], [1, 2, "Bath Water Runoff", "🚰"], [2, 3, "Irrigated Fields", "💦"], [3, 4, "Fertile Tunnels", "🪱"],
    [4, 5, "Raw Rubber Pipeline", "🛢️"], [5, 6, "Industrial Loans", "💳"], [6, 7, "Tithe Accounts", "🪙"], [7, 8, "Holy Magic", "🔮"],
    [8, 9, "Alchemical Clones", "⚗️"], [9, 10, "Clonestronauts", "🧑‍🚀"], [10, 11, "Wormhole Shortcuts", "🕳️"], [11, 12, "Uncertain Futures", "🎲"],
    [12, 13, "Entangled Portals", "🔗"], [13, 14, "Multiverse Training Data", "📚"], [14, 15, "Star-Powered Servers", "🔋"], [15, 16, "Stellar Genesis", "🌌"]];
  SYN.forEach(([a, b, name, icon]) => U.push({id:`syn${a}_${b}`, name, icon, badge:"⇄", cost:(B[a].c + B[b].c) * 2000,
    desc:`${B[a].p} gain <b>+3%</b> for every ${B[b].n} you own; ${B[b].p} gain <b>+0.2%</b> for every ${B[a].n}.`,
    unlock: () => S.owned[a] >= 25 && S.owned[b] >= 25}));
  const U_BY = {}; U.forEach(u => U_BY[u.id] = u);

  /* the Goose Siege. api is read lazily: S, C and the helpers below are only used once the game is running */
  const td = quackSiege({
    k, fmt, esc, pick, rand, bld: B, sfx, toast,
    get S(){ return S; }, get C(){ return C; },
    earn: v => earn(v), clickValue: () => clickValue(), buffOn: key => buffOn(key), goldenHit: () => goldenHit(),
    unlockAch: id => unlockAch(id), checkAch: () => checkAch(), modal: h => modal(h), modalOpen: () => modalOpen(),
    save: () => save(), recalc: () => { C = calc(); }, refreshShop: () => refreshShop(),
    squeak: () => squeak(), honk: () => honk(), honkSoft: () => sound.tone(330, .08, "sawtooth", .02, 250), chime: () => chime(),
    buySnd: () => buySnd(), upgSnd: () => upgSnd(), nope: () => sound.tone(180, .08, "square", .025)
  });

  const PERKS = [
    {id:"iron", icon:"🦾", name:"Iron Finger", cost:1, desc:"Squeezes are worth <b>twice</b> as much."},
    {id:"head", icon:"🎒", name:"Head Start", cost:2, desc:"Start every migration with <b>10 interns and 5 bathtubs</b>."},
    {id:"night", icon:"🌙", name:"Night Shift", cost:3, desc:"Earn <b>75%</b> instead of 25% of your production while away."},
    {id:"combo", icon:"🎶", name:"Eternal Rhythm", cost:5, desc:"Combo cap <b>+50</b> and combos fade half as fast."},
    {id:"instinct", icon:"🧭", name:"Golden Instinct", cost:6, desc:"Golden ducks appear <b>20%</b> more often."},
    {id:"diplo", icon:"🕊️", name:"Goose Diplomacy", cost:8, desc:"Geese <b>never</b> steal from you. They just honk."},
    {id:"bed", icon:"🛏️", name:"Feather Bed", cost:10, desc:"<b>+25%</b> production, forever."},
    {id:"linger", icon:"⌛", name:"Lingering Luck", cost:12, desc:"Golden duck effects last <b>30%</b> longer."},
    {id:"bargain", icon:"🏷️", name:"Bargain Hunter", cost:15, desc:"All buildings are <b>10%</b> cheaper."},
    {id:"rain", icon:"☔", name:"Rain Dance", cost:20, desc:"Golden ducks bring <b>Duck Rain</b> twice as often."},
    {id:"robot", icon:"🤖", name:"Robo-Squeezer", cost:4, desc:"A tiny robot squeezes the duck <b>twice a second</b> (no combo) — even while you're in other tabs."},
    {id:"alarm", icon:"🚨", name:"Goose Alarm", cost:3, desc:"Geese waddle <b>40% slower</b>."},
    {id:"egg", icon:"🪺", name:"Nest Egg", cost:5, desc:"Start every migration with <b>1,000 ducks per feather</b> you've earned."},
    // tier 2: after 3 migrations
    {id:"assist", icon:"🗂️", name:"Executive Assistant", cost:12, mig:3, desc:"Unlocks <b>auto-buy upgrades</b> (a toggle in the shop)."},
    {id:"lawyer", icon:"⚖️", name:"Contract Lawyer", cost:10, mig:3, desc:"Contracts pay <b>double</b> and you get a <b>4th contract</b> slot."},
    {id:"plump", icon:"🪶", name:"Plump Feathers", cost:15, mig:3, desc:"Every feather gives <b>+3%</b> production instead of +2%."},
    {id:"chaser", icon:"🌪️", name:"Storm Chaser", cost:16, mig:3, desc:"Squeeze Storms happen <b>twice as often</b> and last <b>twice as long</b>."},
    {id:"scholar", icon:"📚", name:"Quick Learner", cost:14, mig:3, desc:"All upgrades are <b>10%</b> cheaper."},
    {id:"veteran", icon:"🎖️", name:"Siege Veteran", cost:8, mig:3, desc:"Goose Siege battles start with <b>+200 bread</b> and <b>+5 lives</b>."},
    {id:"fanatic", icon:"🔥", name:"Frenzy Fanatic", cost:22, mig:3, desc:"Quacktastic multiplies production by <b>×10</b> instead of ×7."},
    // tier 3: after 8 migrations
    {id:"foreman", icon:"👷", name:"Foreman", cost:30, mig:8, desc:"Unlocks <b>auto-buy buildings</b>: always buys the best-value building you can afford."},
    {id:"net", icon:"🥅", name:"Golden Net", cost:30, mig:8, desc:"Golden ducks you miss are <b>caught automatically</b> before they fly off."},
    {id:"head2", icon:"🧳", name:"Head Start Deluxe", cost:25, mig:8, desc:"Start every migration with <b>25 of each</b> of the first five buildings."},
    {id:"memory", icon:"🧠", name:"Muscle Memory", cost:35, mig:8, desc:"Keep every building's <b>tier I and II upgrades</b> when you migrate."},
    {id:"van", icon:"🚚", name:"Moving Van", cost:45, mig:8, desc:"Keep <b>10%</b> of every kind of building when you migrate."},
    {id:"majestic", icon:"🦢", name:"Majestic Plumage", cost:50, mig:8, desc:"Every feather gives <b>+1%</b> more production (stacks with Plump Feathers)."}
  ];
  const PERK_TIERS = [[0, "🐣 Fledgling perks"], [3, "🦆 Flock perks · after 3 migrations"], [8, "🦢 Elder perks · after 8 migrations"]];
  /* plumage: levelled feather upgrades, cost ceil(c·g^level) feathers. Open after the first migration */
  const PLUM = [
    {id:"down", icon:"🛌", name:"Fluffy Down", c:2, g:1.45, max:60, desc:"<b>+10%</b> production per level.", v: l => `+${l * 10}% production`},
    {id:"wings", icon:"💪", name:"Strong Wings", c:2, g:1.45, max:40, desc:"<b>+20%</b> squeeze value per level.", v: l => `+${l * 20}% squeezes`},
    {id:"gleam", icon:"✨", name:"Golden Gleam", c:5, g:1.8, max:10, desc:"Golden ducks appear <b>4%</b> more often per level.", v: l => `+${l * 4}% golden ducks`},
    {id:"luck", icon:"🍀", name:"Four-Leaf Feathers", c:4, g:1.6, max:10, desc:"Lucky Squeaks and Duck Rain pay <b>+25%</b> per level.", v: l => `+${l * 25}% lucky ducks`},
    {id:"nest", icon:"🪹", name:"Cozy Nest", c:3, g:1.7, max:10, desc:"Earn <b>+5%</b> more of your production while away, per level (up to 100%).", v: l => `+${l * 5}% while away`},
    {id:"bulk", icon:"📦", name:"Bulk Discount", c:4, g:1.75, max:15, desc:"Buildings <b>1%</b> cheaper per level.", v: l => `−${l}% building prices`},
    {id:"rhythm", icon:"🥁", name:"Perfect Pitch", c:3, g:1.6, max:10, desc:"Combo cap <b>+10</b> per level.", v: l => `+${l * 10} combo cap`},
    {id:"gears", icon:"⚙️", name:"Robot Overclock", c:6, g:1.7, max:8, need:"robot", desc:"The Robo-Squeezer squeezes <b>once more per second</b> per level.", v: l => `${2 + l} robot squeezes/s`},
    {id:"towers", icon:"🏰", name:"Feathered Arrows", c:4, g:1.6, max:20, desc:"Goose Siege towers deal <b>+5%</b> damage per level.", v: l => `+${l * 5}% tower damage`}
  ];
  const PLUM_BY = {}; PLUM.forEach(p => PLUM_BY[p.id] = p);
  const pl = id => S.plum[id] || 0;
  const plumCost = p => Math.ceil(p.c * p.g ** pl(p.id));
  /* flight paths: a migration with a twist. Taking one migrates you (feathers included) and starts the run under its rule;
     reach the goal for a permanent reward and bonus feathers. Open after 2 migrations. All checks read S.route / S.routes */
  /* goals: ducks made in the routed migration (kind "geese": geese chased off). A ducks goal is the larger of base and
     sc × the ducks made in the migration you just left (S.lastRun), fixed when the route starts (S.routeGoal) */
  const ROUTES = [
    {id:"nointern", icon:"🪧", name:"Intern Strike", rule:"Interns refuse to work: you can't hire any.", base:1e9, sc:.5, fe:3, rw:"Interns and squeezes <b>×3</b>, forever."},
    {id:"butter", icon:"🧈", name:"Butterfingers", rule:"Squeezes make nothing at all (the robot's included).", base:1e10, sc:.5, fe:4, rw:"<b>+15%</b> production, forever."},
    {id:"noupg", icon:"🚫", name:"Back to Basics", rule:"Upgrades can't be bought.", base:1e8, sc:.02, fe:4, rw:"Upgrades <b>15%</b> cheaper, forever."},
    {id:"minimal", icon:"🧘", name:"Minimalism", rule:"You can own at most 10 of each building.", base:1e9, sc:.01, fe:5, rw:"<b>+2%</b> production for every kind of building you own, forever."},
    {id:"fog", icon:"🌫️", name:"Pea-Soup Fog", rule:"Golden ducks never show up.", base:1e11, sc:1, fe:5, rw:"Golden ducks <b>15%</b> more often and their effects last <b>15%</b> longer, forever."},
    {id:"season", icon:"🪿", name:"Goose Season", rule:"A goose every half minute. They steal three times as much.", kind:"geese", base:40, fe:5, rw:"Geese drop <b>5×</b> as many ducks and steal at most half as much, forever."},
    {id:"headwind", icon:"🌬️", name:"Headwind", rule:"Every building costs three times as much.", base:1e12, sc:.25, fe:7, rw:"Buildings <b>8%</b> cheaper, forever."},
    {id:"sprint", icon:"⏱️", name:"Red-Eye Flight", rule:"You have 20 minutes. Then the route fails.", base:1e10, sc:.1, fe:8, limit:1200, rw:"Production <b>×2</b> during the first hour of every migration."}
  ];
  const roundUp = x => { const m = 10 ** Math.floor(Math.log10(x)); return Math.ceil(x / m) * m; };
  /* the goal a route would have if taken now (lastRun: the run that taking it ends), or the one fixed when it started */
  const routeGoal = (r, lastRun) => r.kind === "geese" ? r.base : S.route === r.id && S.routeGoal > 0 ? S.routeGoal : roundUp(Math.max(r.base, (lastRun || 0) * r.sc));
  const routeGoalText = (r, n) => r.kind === "geese" ? `Chase off ${n} geese in this migration` : `Make ${nice(n)} ducks${r.limit ? ` within ${r.limit / 60} minutes` : ""}`;
  const routeProg = r => (r.kind === "geese" ? S.shooedRun : S.earnedRun) / routeGoal(r);
  const ROUTE_BY = {}; ROUTES.forEach(r => ROUTE_BY[r.id] = r);
  const route = id => S.route === id, routeDone = id => !!S.routes[id];

  const COLORS = [
    {id:"classic", name:"Classic Yellow", sw:"#ffd43b"},
    {id:"pink", name:"Bubblegum", sw:"#ff9ecf", need:["Make 100,000 ducks (all-time)", () => S.allTime >= 1e5]},
    {id:"mint", name:"Mint Condition", sw:"#6ee7b7", need:["Make 10 million ducks (all-time)", () => S.allTime >= 1e7]},
    {id:"blue", name:"Blueberry", sw:"#7dd3fc", need:["Chase off 10 geese", () => S.geeseShooed >= 10]},
    {id:"night", name:"Midnight", sw:"#4b5563", need:["Unlock 25 achievements", () => nAch >= 25]},
    {id:"gold", name:"Solid Gold", sw:"#f5c542", need:["Catch 27 golden ducks", () => S.golden >= 27]},
    {id:"rainbow", name:"Pride of the Pond", sw:"linear-gradient(135deg,#f87171,#fbbf24,#4ade80,#60a5fa,#c084fc)", need:["Migrate 3 times", () => S.migrations >= 3]},
    {id:"camo", name:"Siege Camouflage", sw:"linear-gradient(135deg,#4d7c0f,#a3a36b 40%,#3f6212 60%,#78716c)", wc:"#84a35a", need:["Stop 1,000 geese in the Goose Siege", () => td.kills() >= 1000]},
    {id:"lava", name:"Lava Lamp", sw:"#fb7185", need:["Reach 10,000 ducks per second", () => C.base >= 1e4]},
    {id:"grape", name:"Grape Soda", sw:"#c084fc", need:["Complete 10 contracts", () => S.jobsDone >= 10]},
    {id:"ocean", name:"Deep Ocean", sw:"#3b82f6", need:["Catch 500 ducklings in Duck Rains", () => S.rainCaught >= 500]},
    {id:"choco", name:"Chocolate", sw:"#a16207", need:["Own 500 buildings at once", () => totalOwned() >= 500]},
    {id:"neon", name:"Neon Lime", sw:"#a3e635", need:["Reach a combo of 150", () => S.maxCombo >= 150]},
    {id:"ghost", name:"Ghost Duck", sw:"#e5e7eb", need:["Squeeze the duck between midnight and 5 am", () => !!S.ach.owl]},
    {id:"rose", name:"Rose Gold", sw:"#f4b6a6", need:["Unlock 100 achievements", () => nAch >= 100]},
    {id:"diamond", name:"Diamond", sw:"linear-gradient(135deg,#e0f2fe,#a5f3fc 45%,#f0abfc)", wc:"#bae6fd", need:["Earn 100 golden feathers", () => S.feathersTotal >= 100]},
    {id:"galaxy", name:"Galaxy", sw:"linear-gradient(135deg,#1e1b4b,#7c3aed 50%,#ec4899)", wc:"#7c3aed", need:["Complete 4 flight paths", () => nRoutes() >= 4]}
  ];
  const HATS = [
    {id:"none", name:"No hat", e:"🚫"},
    {id:"bow", name:"Pretty Bow", e:"🎀"},
    {id:"cap", name:"Baseball Cap", e:"🧢", need:["Squeeze the duck 100 times", () => S.clicks >= 100]},
    {id:"bread", name:"Bread Loaf", e:"🍞", need:["Reach a combo of 50", () => S.maxCombo >= 50]},
    {id:"flower", name:"Flower", e:"🌸", need:["Catch 7 golden ducks", () => S.golden >= 7]},
    {id:"top", name:"Top Hat", e:"🎩", need:["Make 1 million ducks (all-time)", () => S.allTime >= 1e6]},
    {id:"helmet", name:"Goose-Proof Helmet", e:"⛑️", need:["Chase off 25 geese", () => S.geeseShooed >= 25]},
    {id:"sun", name:"Sun Hat", e:"👒", need:["Migrate south once", () => S.migrations >= 1]},
    {id:"grad", name:"Graduation Cap", e:"🎓", need:["Own one of each of the first 15 kinds of building at once", () => S.owned.slice(0, 15).every(n => n > 0)]},
    {id:"crown", name:"Crown", e:"👑", need:["Make 1 billion ducks (all-time)", () => S.allTime >= 1e9]},
    {id:"helmet2", name:"Siege Helmet", e:"🪖", need:["Clear wave 25 in the Goose Siege", () => td.maxBest() >= 25]},
    {id:"duckling", name:"Duckling Buddy", e:"🐤", need:["Catch 100 ducklings in Duck Rains", () => S.rainCaught >= 100]},
    {id:"frog", name:"Frog Friend", e:"🐸", need:["Own 50 Duck Ponds", () => S.owned[2] >= 50]},
    {id:"shroom", name:"Mushroom Cap", e:"🍄", need:["Own 50 Rubber Mines", () => S.owned[4] >= 50]},
    {id:"party", name:"Party Popper", e:"🎉", need:["Unlock 50 achievements", () => nAch >= 50]},
    {id:"pumpkin", name:"Pumpkin", e:"🎃", need:["Get robbed by geese 10 times", () => S.geeseRobbed >= 10]},
    {id:"cupcake", name:"Cupcake", e:"🧁", need:["Complete 25 contracts", () => S.jobsDone >= 25]},
    {id:"crab", name:"Sideways Crab", e:"🦀", need:["Sell 100 buildings", () => S.sold >= 100]},
    {id:"bulb", name:"Bright Idea", e:"💡", need:["Buy 100 upgrades in one migration", () => Object.keys(S.upg).length >= 100]},
    {id:"rocket", name:"Rocket Hat", e:"🚀", need:["Own a Duck Rocket", () => S.owned[10] > 0]},
    {id:"fire", name:"On Fire", e:"🔥", need:["Have Quacktastic and Squeeze Storm at the same time", () => !!S.ach.goldcombo]},
    {id:"planet", name:"Tiny Planet", e:"🪐", need:["Own a Rubber Star", () => S.owned[15] > 0]},
    {id:"goose", name:"Defeated Goose", e:"🪿", need:["Defeat 10 siege bosses", () => td.stat("bosses") >= 10]},
    {id:"ufo", name:"Flying Saucer", e:"🛸", need:["Make 1 quadrillion ducks (all-time)", () => S.allTime >= 1e15]}
  ];
  const FACES = [
    {id:"none", name:"Bare face", e:"🙂"},
    {id:"shades", name:"Cool Shades", e:"🕶️", need:["Reach 100 ducks per second", () => C.base >= 100]},
    {id:"monocle", name:"Monocle", e:"🧐", need:["Own a Duck Bank", () => S.owned[6] > 0]},
    {id:"stache", name:"Distinguished Mustache", e:"👨", need:["Rename your company", () => !!S.ach.rename]},
    {id:"blush", name:"Rosy Cheeks", e:"☺️", need:["Hear your duck speak 50 times", () => S.spoke >= 50]},
    {id:"hearts", name:"Heart Glasses", e:"😍", need:["Change your duck's outfit 25 times", () => S.outfits >= 25]},
    {id:"clown", name:"Clown Nose", e:"🔴", need:["Click the news ticker 50 times", () => S.newsClicks >= 50]},
    {id:"patch", name:"Eye Patch", e:"🏴‍☠️", need:["Chase off 100 geese", () => S.geeseShooed >= 100]},
    {id:"nerd", name:"Reading Glasses", e:"🤓", need:["Make 1 trillion ducks (all-time)", () => S.allTime >= 1e12]},
    {id:"visor", name:"Cyber Visor", e:"🥽", need:["Own a Ducklike AI", () => S.owned[14] > 0]},
    {id:"laser", name:"Laser Eyes", e:"🔺", need:["Reach 1 billion ducks per second", () => C.base >= 1e9]}
  ];
  const NECKS = [
    {id:"none", name:"Bare neck", e:"🚫"},
    {id:"bowtie", name:"Bow Tie", e:"🎀", need:["Own 10 Bathtubs", () => S.owned[1] >= 10]},
    {id:"tie", name:"Business Tie", e:"👔", need:["Complete a contract", () => S.jobsDone >= 1]},
    {id:"scarf", name:"Cozy Scarf", e:"🧣", need:["Come back to ducks your flock made while you were away", () => !!S.ach.offline]},
    {id:"bell", name:"Cow Bell", e:"🔔", need:["Squeeze the duck 10,000 times", () => S.clicks >= 1e4]},
    {id:"chain", name:"Gold Chain", e:"⛓️", need:["Have 1 billion ducks in the bank at once", () => S.ducks >= 1e9]},
    {id:"medal", name:"Medal of Honk", e:"🏅", need:["Clear wave 10 in the Goose Siege", () => td.maxBest() >= 10]},
    {id:"lei", name:"Flower Lei", e:"🌺", need:["Migrate south 5 times", () => S.migrations >= 5]},
    {id:"bandana", name:"Adventurer's Bandana", e:"🧭", need:["Complete a flight path", () => nRoutes() >= 1]},
    {id:"pearls", name:"Pearl Necklace", e:"🦪", need:["Earn 50 golden feathers", () => S.feathersTotal >= 50]}
  ];
  const WEAR = {color:COLORS, hat:HATS, face:FACES, neck:NECKS};
  const nRoutes = () => Object.keys(S.routes).filter(id => ROUTE_BY[id]).length;

  const LINES = ["Squeak!", "Okay, that tickles.", "Is this a job? Do I get paid?", "I'm not a cookie, you know.", "My lawyer will hear about this.",
    "Every squeeze makes a new duck. Don't ask how.", "I'm rubber, you're glue.", "Quack. (Professional quack.)",
    "Want to talk about your bug? I'm a great listener.", "Please wash your hands first.", "Ooh, right there!", "Unionizing in 3… 2…",
    "Do you ever just… float?", "I've seen things. Bathtub things.", "Faster! The geese are watching.", "I'm the CEO now.",
    "Squeeze responsibly.", "Is it hot in here or is it the friction?", "This is fine.", "I could do this all day. Literally. I'm a duck.",
    "Have you tried turning it off and on again?", "More ducks. MORE.", "You squeeze like a champion.", "My therapist is also a duck.",
    "Your code has a bug on line 42. Just a hunch.", "I'm not squeaking, I'm networking."];
  const GOOSE_LINES = ["Oh no. Not the goose.", "GOOSE! Squeeze it before it steals!", "Don't make eye contact with the goose.", "That goose owes me money.", "Hide the ducklings!"];
  const has = i => S.owned[i] > 0;
  const NEWS = [
    [() => S.earnedRun < 100, "Local person squeezes rubber duck. Neighbors \"a little concerned\"."],
    [() => S.earnedRun < 1000, "Rubber duck reports \"a weird feeling\" after being squeezed repeatedly."],
    [null, () => `${S.name} valued at ${fmt(S.ducks)} ducks. Analysts: "That's a lot of ducks."`],
    [null, "Scientists still don't know where the ducks come from. \"We've stopped asking,\" says lead researcher."],
    [null, "Study: 9 out of 10 ducks prefer being squeezed by you specifically."],
    [null, "Weather forecast: cloudy with a chance of ducks."],
    [null, "Philosophers debate: is a rubber duck a duck? Ducks decline to comment."],
    [null, "Developer explains bug to rubber duck. Duck fixes it, demands equity."],
    [null, "Cats furious. \"Where is OUR clicker game?\", asks cat."],
    [null, "Report: nobody has ever seen a baby rubber duck."],
    [null, "Bread company stock up 900% for no clear reason."],
    [null, "Squeak volume hits record levels; earplug sales follow."],
    [null, "Your duck has been named Employee of the Month. Again. For the 14th month in a row."],
    [() => has(0), () => `Interns at ${S.name} demand actual pay. Request denied with a squeak.`],
    [() => has(0), "Intern accidentally squeezes a real duck. Real duck \"not amused\"."],
    [() => has(1), "Plumbers baffled as bathtubs nationwide begin producing ducks."],
    [() => has(1), "Bathtub sales up 400%. Showers \"feeling a bit left out\"."],
    [() => has(2), "Bread prices soar as pond population explodes."],
    [() => has(3), "Farmers switch from wheat to ducks: \"Honestly, it's easier.\""],
    [() => has(4), "Miners strike rubber. Rubber strikes back (softly)."],
    [() => has(5), "Duck factory passes safety inspection after inspector was squeaked into submission."],
    [() => has(6), "Economists warn of a \"duck bubble\". Bubbles are a duck's natural habitat, notes duck."],
    [() => has(7), "New religion worships \"The Great Squeaker\". Services are held in bathtubs."],
    [() => has(8), "Wizard accidentally turns tax office into ducks. Nobody complains."],
    [() => has(9), "Clone #4,211 claims to be the original. Clone #4,212 agrees."],
    [() => has(10), "Astronomers confirm: the Moon was a rubber duck all along."],
    [() => has(11), "Time traveler warns: \"Whatever you do, don't build the duck AI.\" Nobody listens."],
    [() => has(12), "Duck simultaneously in stock and out of stock, says quantum retailer."],
    [() => has(13), "Interdimensional ducks arrive, immediately ask where the bread is."],
    [() => has(14), "Ducklike AI passes Turing test by saying \"quack\" with great confidence."],
    [() => has(14), "Ducklike AI writes its own news ticker. This headline is fine. Everything is fine. Quack."],
    [() => S.geeseRobbed > 0, "Goose seen fleeing the scene with stolen ducks. Police: \"We're not touching that.\""],
    [() => S.geeseSeen > 0, "Geese issue official statement: \"HONK.\" Translators are struggling."],
    [() => S.golden > 0, () => `Golden duck sightings now at ${S.golden}. Jewelers \"very confused\".`],
    [() => S.migrations > 0, "Flock returns from the south: sunburnt, relaxed and ready to squeak."],
    [() => td.on(), "Geese announce \"Operation Big Honk\". Ducks respond by building more towers."],
    [() => td.on(), "Bread prices spike as duck towers stockpile ammunition."],
    [() => td.maxBest() >= 10, "Goose Siege enters week three. Both sides still arguing about who started it."],
    [() => td.maxBest() >= 25, "Goose generals spotted studying a map of the pond. The map is upside down."],
    [() => td.kills() >= 1000, () => `${fmt(td.kills())} geese turned back at the pond. Goose HR \"extremely busy\".`],
    [() => C.base >= 1e6, "Global supply of yellow paint exhausted."],
    [() => C.base >= 1e9, "Ducks now outnumber humans. Humans \"cautiously fine with it\"."],
    [() => C.base >= 1e12, "Earth's oceans now 40% rubber duck. Fish have formed a support group."],
    [() => has(15), "Astronomers discover a star that squeaks. \"We'd like to stop looking now,\" they add."],
    [() => has(16), "Scientists recreate the Big Bang in a bathtub. Result: ducks. Always ducks."],
    [() => S.jobsDone > 0, () => `${S.name} completes ${fmt(S.jobsDone)} contract${S.jobsDone === 1 ? "" : "s"}. Clients describe the work as \"squeaky clean\".`],
    [() => S.jobsDone >= 10, "Rival duck firm accuses you of \"unfair squeezing practices\". Squeezes continue."],
    [() => !!S.route, () => `Flock spotted taking the scenic route south. \"${ROUTE_BY[S.route] ? ROUTE_BY[S.route].name : "It"} builds character,\" says lead duck.`],
    [() => nRoutes() > 0, "Travel agency adds \"Duck Migration Package\": no refunds, lots of honking."],
    [() => S.feathersTotal >= 50, "Pillow industry booms on rumours of a golden feather surplus."],
    [() => !!S.perks.robot, "Robo-Squeezer files for vacation days. Request denied: robot has no days."],
    [() => !!S.perks.foreman, "Foreman spotted buying buildings faster than anyone can name them."],
    [() => S.neck !== "none", "Fashion critics hail \"the neck\" as the duck accessory of the season."],
    [() => S.outfits >= 10, "Duck changes outfits for the tenth time today. \"It's called having range.\""],
    [null, "Goose lobbyists demand equal squeezing rights. Request denied with a squeak."],
    [null, "Local bathtub declares independence. Ducks inside \"unbothered\"."],
    [null, "Opinion: are we squeezing too much? Columnist squeezed mid-sentence."],
    [null, "Breaking: duck stares into the middle distance. Experts: \"Classic duck.\""],
    [() => C.base >= 1e15, "The Sun files a formal complaint: \"The ducks are blocking my light.\""]
  ];

  /* achievements: check() runs about once a second; secret ones hide their description until unlocked */
  const A = [];
  const ach = (id, icon, name, desc, check, secret) => A.push({id, icon, name, desc, check, secret});
  [[1, "First Squeak"], [100, "Bath Time"], [1e3, "Duck Hoarder"], [1e4, "Flock Off"], [1e5, "Quackstarter"], [1e6, "Duckionaire"],
   [1e7, "Squeak Peak"], [1e8, "Rubber Baron"], [1e9, "Billion-Duck Club"], [1e10, "Quack Magnate"], [1e11, "Fowl Play"],
   [1e12, "Trillion Tons of Rubber"], [1e13, "Bath of Plenty"], [1e15, "Quackdrillionaire"], [1e18, "Duckpocalypse"]]
    .forEach(([n, name], j) => ach("earn" + j, "🦆", name, `Make ${nice(n)} duck${n === 1 ? "" : "s"} in one migration`, () => S.earnedRun >= n));
  [[1, "Leaky Faucet"], [10, "Steady Drip"], [100, "Duck Stream"], [1e3, "Quack Torrent"], [1e4, "Duckfall"], [1e5, "Squeak Tsunami"],
   [1e6, "Rubber Monsoon"], [1e8, "Duck Hurricane"], [1e10, "Event Horizon of Ducks"]]
    .forEach(([n, name], j) => ach("dps" + j, "💧", name, `Make ${nice(n)} duck${n === 1 ? "" : "s"} per second`, () => C.dps >= n));
  [[1, "Boop"], [100, "Squeeze Me"], [1000, "Clicky McClickface"], [5000, "Carpal Tunnel Speedrun"], [25000, "Finger of Steel"]]
    .forEach(([n, name], j) => ach("click" + j, "👆", name, `Squeeze the duck ${nice(n)} time${n === 1 ? "" : "s"}`, () => S.clicks >= n));
  B.forEach((b, i) => {
    ach(`own${i}a`, b.i, `Hello, ${b.n}`, `Own 1 ${b.n}`, () => S.owned[i] >= 1);
    ach(`own${i}b`, b.i, `${b.n} Enthusiast`, `Own 50 ${b.p}`, () => S.owned[i] >= 50);
    ach(`own${i}c`, b.i, `${b.n} Tycoon`, `Own 100 ${b.p}`, () => S.owned[i] >= 100);
  });
  const totalOwned = () => S.owned.reduce((a, b) => a + b, 0);
  [[100, "Real Estate"], [400, "Duck Suburbia"], [1000, "Urban Sprawl"]]
    .forEach(([n, name], j) => ach("bld" + j, "🏘️", name, `Own ${n} buildings`, () => totalOwned() >= n));
  [[10, "Upgrade Addict"], [40, "Feature Creep"], [80, "Over-Engineered"]]
    .forEach(([n, name], j) => ach("upg" + j, "⬆️", name, `Buy ${n} upgrades in one migration`, () => Object.keys(S.upg).length >= n));
  [[1, "Midas Quack"], [7, "Lucky Seven"], [27, "Gold Rush"], [77, "Fowl Fortune"]]
    .forEach(([n, name], j) => ach("gold" + j, "✨", name, `Catch ${n} golden duck${n === 1 ? "" : "s"}`, () => S.golden >= n));
  [[1, "Shoo!"], [10, "Goose Buster"], [50, "Goosebumps"]]
    .forEach(([n, name], j) => ach("goose" + j, "💨", name, `Chase off ${n} goose${n === 1 ? "" : "s… geese"}`, () => S.geeseShooed >= n));
  ach("robbed", "😱", "HONK", "Get robbed by a goose. It happens to the best of us.", () => S.geeseRobbed >= 1);
  ach("combo50", "🔥", "Squeak Streak", "Reach a combo of 50", () => S.maxCombo >= 50);
  ach("combo100", "⚡", "Machine-Gun Duck", "Reach a combo of 100", () => S.maxCombo >= 100);
  ach("rain20", "🌧️", "Make It Rain", "Catch 20 ducklings in a single Duck Rain", null);
  ach("rain100", "☂️", "Umbrella Not Needed", "Catch 100 ducklings from Duck Rains", () => S.rainCaught >= 100);
  [[1, "Flying South"], [3, "Snowbird"], [10, "Eternal Migration"]]
    .forEach(([n, name], j) => ach("mig" + j, "🧳", name, `Migrate south ${n === 1 ? "once" : n + " times"}`, () => S.migrations >= n));
  ach("feather100", "🪶", "Birds of a Feather", "Earn 100 golden feathers", () => S.feathersTotal >= 100);
  ach("rename", "✏️", "Brand Identity", "Rename your company (click its name)", null, true);
  ach("fashion", "🎩", "Fashionista", "Dress up your duck in the Wardrobe", null, true);
  ach("remorse", "💸", "Buyer's Remorse", "Sell a building", null, true);
  ach("news", "📰", "Fake News", "Click the news ticker 10 times", () => S.newsClicks >= 10, true);
  ach("whisper", "💬", "Duck Whisperer", "Hear your duck speak 15 times", () => S.spoke >= 15, true);
  ach("offline", "🛋️", "Absentee Landlord", "Come back to ducks your flock made while you were away", null, true);
  ach("handsoff", "🧘", "Hands-Off Approach", "Make 1 million ducks in one migration with no more than 25 squeezes", () => S.earnedRun >= 1e6 && S.clicksRun <= 25, true);
  ach("speedrun", "⏱️", "Speedrunner", "Make 1 million ducks within 15 minutes of starting a migration", () => S.earnedRun >= 1e6 && now() - S.runStart <= 15 * 60000, true);
  ach("owl", "🦉", "Night Owl", "Squeeze the duck between midnight and 5 am", null, true);
  ach("zen", "🪷", "Zen Duck", "Keep the game open for 10 minutes without squeezing", () => now() - Math.max(sessionStart, lastClick) >= 600000, true);
  ach("balanced", "⚖️", "Perfectly Balanced", "Own exactly 10 of each of the first 10 buildings", () => S.owned.slice(0, 10).every(n => n === 10), true);
  ach("goldcombo", "🌟", "Double Rainbow", "Have Quacktastic and Squeeze Storm active at the same time", () => buffOn("frenzy") && buffOn("storm"), true);
  /* ----- the bigger list: more of everything ----- */
  [[1e21, "Sextillion Squeaks"], [1e24, "Septillion Splash"], [1e27, "Rubber Universe"], [1e30, "The Last Duck Count"]]
    .forEach(([n, name], j) => ach("earnX" + j, "🦆", name, `Make ${nice(n)} ducks in one migration`, () => S.earnedRun >= n));
  [[1e9, "Lifetime Achievement"], [1e12, "Generational Wealth"], [1e15, "Duck Dynasty"], [1e18, "Ancestral Quack"], [1e21, "Eternal Empire"], [1e24, "Duck of Ages"]]
    .forEach(([n, name], j) => ach("all" + j, "📜", name, `Make ${nice(n)} ducks in total, across all migrations`, () => S.allTime >= n));
  [[1e12, "Squeakularity"], [1e14, "Duck Big Bang"], [1e16, "Quackasar"], [1e18, "Infinite Bathtub"]]
    .forEach(([n, name], j) => ach("dpsX" + j, "💧", name, `Make ${nice(n)} ducks per second`, () => C.dps >= n));
  [[1e5, "The Squeezening"], [2.5e5, "Grip of Legends"]]
    .forEach(([n, name], j) => ach("clickX" + j, "👆", name, `Squeeze the duck ${nice(n)} times`, () => S.clicks >= n));
  [[1e6, "Hands-On Management"], [1e10, "Squeeze Economy"], [1e15, "The Hand of Fate"], [1e20, "Grip of the Gods"]]
    .forEach(([n, name], j) => ach("cearn" + j, "🤌", name, `Make ${nice(n)} ducks by squeezing`, () => S.clickEarned >= n));
  B.forEach((b, i) => {
    ach(`own${i}d`, b.i, `${b.n} Monopoly`, `Own 200 ${b.p}`, () => S.owned[i] >= 200);
    ach(`own${i}e`, b.i, `${b.n} Overlord`, `Own 300 ${b.p}`, () => S.owned[i] >= 300);
  });
  [[2000, "Megalopolis"], [3500, "Duck Planet"], [5000, "Concrete Pond"]]
    .forEach(([n, name], j) => ach("bldX" + j, "🏙️", name, `Own ${fmt(n)} buildings`, () => totalOwned() >= n));
  [[120, "Patch Notes"], [180, "Version 2.0"]]
    .forEach(([n, name], j) => ach("upgX" + j, "⬆️", name, `Buy ${n} upgrades in one migration`, () => Object.keys(S.upg).length >= n));
  ach("upgall", "🧰", "Completionist", "Own every upgrade at once", () => U.every(u => S.upg[u.id]));
  ach("tier8", "🌈", "Eighth Wonder", "Buy a tier VIII building upgrade", () => B.some((b, i) => S.upg[`b${i}t7`]));
  ach("syn1", "⇄", "Synergy!", "Buy a synergy upgrade", () => SYN.some(([a, b2]) => S.upg[`syn${a}_${b2}`]));
  ach("synall", "🕸️", "Everything Is Connected", "Own every synergy upgrade at once", () => SYN.every(([a, b2]) => S.upg[`syn${a}_${b2}`]));
  [[177, "Gold Standard"], [777, "Golden Age"]]
    .forEach(([n, name], j) => ach("goldX" + j, "✨", name, `Catch ${n} golden ducks`, () => S.golden >= n));
  [[100, "Goose Whisperer"], [250, "Honk If You're Scared"]]
    .forEach(([n, name], j) => ach("gooseX" + j, "💨", name, `Chase off ${n} geese`, () => S.geeseShooed >= n));
  ach("robbed10", "🦹", "Repeat Victim", "Get robbed by geese 10 times", () => S.geeseRobbed >= 10, true);
  ach("combo150", "🌋", "Squeak Volcano", "Reach a combo of 150", () => S.maxCombo >= 150);
  ach("combo200", "☄️", "Combo Comet", "Reach a combo of 200", () => S.maxCombo >= 200);
  ach("rain50", "⛈️", "Monsoon Season", "Catch 50 ducklings in a single Duck Rain", null);
  ach("rain1k", "🌊", "Duckling Flood", "Catch 1,000 ducklings from Duck Rains", () => S.rainCaught >= 1000);
  [[25, "Frequent Flyer"], [50, "Sky Nomad"], [100, "The Flock Never Lands"]]
    .forEach(([n, name], j) => ach("migX" + j, "🧳", name, `Migrate south ${n} times`, () => S.migrations >= n));
  [[10, "Fluffy"], [1000, "Feather Mattress"], [10000, "Feather Emperor"]]
    .forEach(([n, name], j) => ach("fea" + j, "🪶", name, `Earn ${fmt(n)} golden feathers`, () => S.feathersTotal >= n));
  ach("perk5", "🛍️", "Feather Shopper", "Own 5 feather perks", () => Object.keys(S.perks).length >= 5);
  ach("perkall", "🦚", "Fully Fledged", "Own every feather perk", () => PERKS.every(p => S.perks[p.id]));
  ach("plum1", "🧶", "Plumage", "Buy a level of plumage", () => Object.values(S.plum).some(v => v > 0));
  ach("plum50", "🧵", "Ruffled", "Buy 50 levels of plumage", () => Object.values(S.plum).reduce((a, b) => a + b, 0) >= 50);
  ach("plummax", "👑", "Peak Plumage", "Max out any plumage", () => PLUM.some(p => pl(p.id) >= p.max));
  ach("route1", "🗺️", "Off the Beaten Path", "Complete a flight path", () => nRoutes() >= 1);
  ach("route4", "🧭", "Seasoned Navigator", "Complete 4 flight paths", () => nRoutes() >= 4);
  ach("routeall", "🌍", "Around the World", "Complete every flight path", () => nRoutes() >= ROUTES.length);
  ach("routefail", "🛬", "Emergency Landing", "Fail or abandon a flight path", null, true);
  [[1, "First Day on the Job"], [10, "Reliable Contractor"], [50, "Contract Killer (of Geese)"], [200, "Duck of All Trades"], [500, "Contract Legend"]]
    .forEach(([n, name], j) => ach("job" + j, "📋", name, `Complete ${n === 1 ? "a contract" : n + " contracts"}`, () => S.jobsDone >= n));
  ach("jobshred", "🗑️", "Paper Shredder", "Shred 10 contracts", () => S.jobsShred >= 10, true);
  [[3600, "Committed"], [36000, "Dedicated"], [360000, "Duck for Life"]]
    .forEach(([n, name], j) => ach("time" + j, "⏳", name, `Play for ${n / 3600} hour${n === 3600 ? "" : "s"} in total`, () => S.playTime >= n));
  ach("nap", "😴", "Long Nap", "Come back after being away for at least 8 hours", null, true);
  ach("wardall", "👗", "Walk-In Closet", "Unlock every item in the wardrobe", () => Object.values(WEAR).every(list => list.every(o => !o.need || o.need[1]())));
  ach("outfit", "💃", "Fashion Week", "Change your duck's outfit 50 times", () => S.outfits >= 50, true);
  ach("fullfit", "🤵", "Dressed to the Nines", "Wear a hat, a face accessory and a neck accessory at once", () => S.hat !== "none" && S.face !== "none" && S.neck !== "none", true);
  ach("sevens", "🎰", "Lucky Sevens", "Have a number of ducks in the bank that starts with 777", () => /^777/.test(String(Math.floor(S.ducks))) && S.ducks >= 777, true);
  ach("broke", "🪹", "Flat Broke", "Spend your bank down to under 1% of what you made this migration (after making a million)", () => S.earnedRun >= 1e6 && S.ducks < S.earnedRun * 0.01, true);
  ach("traitor", "🪿", "Traitor", "Name your company after the enemy", () => /goose|geese|honk/i.test(S.name), true);
  ach("mono", "🎯", "One-Trick Pony", "Own 100 of one building and none of any other (after migrating)", () => S.migrations > 0 && S.owned.filter(n => n > 0).length === 1 && S.owned.some(n => n >= 100), true);
  ach("stairs", "🪜", "Stairway to Heaven", "Own exactly 1, 2, 3, … 10 of the first ten buildings", () => S.owned.slice(0, 10).every((n, i) => n === i + 1), true);
  ach("robotonly", "🦿", "Look, No Hands", "Make 1 billion ducks in one migration without squeezing yourself (the robot may)", () => S.earnedRun >= 1e9 && S.clicksRun === 0, true);
  ach("boom", "🏗️", "Boom Town", "Get a Building Boom from a golden duck", null, true);
  td.achs(ach);
  const A_BY = {}; A.forEach(a => A_BY[a.id] = a);

  /* ================= state ================= */
  const DEF = () => ({v:1, name:"Rubber Duck Inc.", ducks:0, earnedRun:0, allTime:0, clicks:0, clicksRun:0, clickEarned:0,
    owned:B.map(() => 0), upg:{}, ach:{}, golden:0, geeseSeen:0, geeseShooed:0, geeseRobbed:0, rainCaught:0, maxCombo:0,
    migrations:0, feathersTotal:0, feathersSpent:0, perks:{}, hat:"none", face:"none", color:"classic",
    seen:0, sold:0, newsClicks:0, spoke:0, playTime:0, runStart:now(), last:0, intro:false, worldOff:false, td:{},
    // added with contracts, plumage and flight paths (old saves get these defaults)
    neck:"none", outfits:0, featherBonus:0, plum:{}, route:"", routes:{}, shooedRun:0,
    jobs:{}, jobsDone:0, jobsShred:0, auto:{}, lastRun:0, routeGoal:0});
  function load(){
    const d = DEF(), s = store.get("quack", null);
    if(!s || typeof s !== "object") return d;
    for(const key of Object.keys(d)){
      const v = s[key], dv = d[key];
      if(typeof dv === "number") d[key] = typeof v === "number" && isFinite(v) && v >= 0 ? v : dv;
      else if(typeof dv === "string") d[key] = typeof v === "string" && v ? v.slice(0, 40) : dv;
      else if(typeof dv === "boolean") d[key] = !!v;
      else if(Array.isArray(dv)) d[key] = dv.map((x, i) => Array.isArray(v) && Number.isFinite(+v[i]) && +v[i] > 0 ? Math.floor(+v[i]) : 0);
      else if(v && typeof v === "object" && !Array.isArray(v)) d[key] = v;
    }
    for(const [slot, list] of Object.entries(WEAR)) if(!list.some(o => o.id === d[slot])) d[slot] = list[0].id;
    for(const p of PLUM){ const v = d.plum[p.id]; d.plum[p.id] = typeof v === "number" && v > 0 ? Math.min(p.max, Math.floor(v)) : 0; }
    if(d.route && !ROUTE_BY[d.route]) d.route = "";
    return d;
  }
  let S = load(), wiped = false;
  td.init();                              // fills in S.td (old saves have none)
  let nAch = Object.keys(S.ach).filter(id => A_BY[id]).length;
  const buffs = {};                       // key -> {until, name, icon}
  const buffOn = key => !!buffs[key] && buffs[key].until > now();
  const sessionStart = now();
  let lastClick = 0, combo = 0, rain = null, goose = null, goldens = [];
  let nextGolden = now() + rand(20, 50) * 1000, nextGoose = now() + rand(120, 260) * 1000;
  let tab = "shop", sellMode = false, amt = 1;

  /* ================= math ================= */
  const GLOBAL_MULTS = GLOBAL_U.map(g => [g[0], g[5]]);
  const CLICK_IDS = CLICK_U.map((_, j) => "click" + j);
  function achPer(){ return 0.01 * (S.upg.post1 ? 1.5 : 1) * (S.upg.post2 ? 2 : 1) * (S.upg.post3 ? 2 : 1) * (S.upg.post4 ? 2 : 1) * (S.upg.post5 ? 2 : 1); }
  /* production bonus of one golden feather */
  const featherPer = () => 0.02 + (S.perks.plump ? .01 : 0) + (S.perks.majestic ? .01 : 0) + (S.upg.feath1 ? .005 : 0) + (S.upg.feath2 ? .005 : 0) + (S.upg.feath3 ? .01 : 0);
  const frenzyX = () => S.perks.fanatic ? 10 : 7;
  const pctTxt = v => (Math.round(v * 1000) / 10).toLocaleString("en-US");
  function calc(){
    const nonIntern = totalOwned() - S.owned[0];
    let flat = 0, dbl = 0;
    for(let t = 0; t < NT; t++) if(S.upg["b0t" + t]){ if(t < 3) dbl++; else flat += INTERN_FLAT[t]; }
    const per = B.map((b, i) => {
      if(!i) return b.d * 2 ** dbl + flat * nonIntern;
      let n = 0; for(let t = 0; t < NT; t++) if(S.upg[`b${i}t${t}`]) n++;
      return b.d * 2 ** n;
    });
    for(const [a, b2] of SYN) if(S.upg[`syn${a}_${b2}`]){ per[a] *= 1 + .03 * S.owned[b2]; per[b2] *= 1 + .002 * S.owned[a]; }
    if(routeDone("nointern")) per[0] *= 3;
    if(route("nointern")) per[0] = 0;
    let g = (1 + S.feathersTotal * featherPer()) * (1 + nAch * achPer()) * (S.perks.bed ? 1.25 : 1) * td.prodMult() * (1 + .1 * pl("down"));
    for(const [id, m] of GLOBAL_MULTS) if(S.upg[id]) g *= 1 + m;
    if(routeDone("butter")) g *= 1.15;
    if(routeDone("minimal")) g *= 1 + .02 * S.owned.filter(n => n > 0).length;
    if(routeDone("sprint") && now() - S.runStart < 3600000) g *= 2;
    let base = 0; per.forEach((p, i) => base += p * S.owned[i]);
    base *= g;
    // buff: what golden ducks and contracts multiply production by right now
    const buff = (buffOn("frenzy") ? frenzyX() : 1) * (buffOn("overtime") ? 2 : 1) * (buffOn("boom") ? buffs.boom.mult : 1);
    const dps = base * buff;
    let pct = 0; for(const id of CLICK_IDS) if(S.upg[id]) pct += 0.01;
    const clickBase = (2 ** dbl + flat * nonIntern) * g * (S.perks.iron ? 2 : 1) * td.clickMult() * (1 + .2 * pl("wings")) * (routeDone("nointern") ? 3 : 1);
    const comboCap = 50 + (S.upg.combo1 ? 25 : 0) + (S.upg.combo2 ? 25 : 0) + (S.upg.combo3 ? 50 : 0) + (S.perks.combo ? 50 : 0) + 10 * pl("rhythm");
    return {per, g, base, buff, dps, pct, clickBase, comboCap};
  }
  let C = calc();
  /* one squeeze; withCombo false for the robot */
  const clickValue = (withCombo = true) => route("butter") ? 0 :
    (C.clickBase + C.dps * C.pct) * (buffOn("storm") ? 777 : 1) * (withCombo ? 1 + combo / 100 : 1);
  const robotRate = () => 2 + pl("gears");
  const costMult = () => (S.perks.bargain ? 0.9 : 1) * td.costMult() * (1 - .01 * pl("bulk")) * (routeDone("headwind") ? .92 : 1) * (route("headwind") ? 3 : 1);
  const upCost = u => Math.ceil(u.cost * (S.perks.scholar ? .9 : 1) * (routeDone("noupg") ? .85 : 1));
  const R = 1.15;
  const bCost = (i, n) => Math.ceil(B[i].c * costMult() * R ** S.owned[i] * (R ** n - 1) / (R - 1));
  const bRefund = (i, n) => Math.floor(B[i].c * costMult() * R ** (S.owned[i] - n) * (R ** n - 1) / (R - 1) * 0.5);
  /* how many more of building i the rules allow (Minimalism caps every building at 10, the Intern Strike forbids interns) */
  const bRoom = i => route("nointern") && !i ? 0 : route("minimal") ? Math.max(0, 10 - S.owned[i]) : Infinity;
  function bMax(i){
    const c0 = B[i].c * costMult() * R ** S.owned[i];
    let n = Math.min(bRoom(i), Math.max(0, Math.floor(Math.log(S.ducks * (R - 1) / c0 + 1) / Math.log(R))));
    while(n > 0 && bCost(i, n) > S.ducks) n--;
    return n;
  }
  /* feathers: one per cube root of a billion ducks made all-time, plus bonus feathers from flight paths and contracts */
  const featherBase = () => Math.floor(Math.cbrt(S.allTime / 1e9));
  const pendingFeathers = () => Math.max(0, featherBase() + S.featherBonus - S.feathersTotal);
  function earn(v){ if(!(v > 0)) return; S.ducks += v; S.earnedRun += v; S.allTime += v; }

  /* ================= markup ================= */
  /* beads on a necklace curve, for the lei and the pearls */
  const beads = (cols, r, cy) => { let h = ""; for(let i = 0; i <= 12; i++){ const t = i / 12, x = (1 - t) ** 2 * 94 + 2 * (1 - t) * t * 126 + t * t * 158, y = (1 - t) ** 2 * 98 + 2 * (1 - t) * t * cy + t * t * 96; h += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r}" fill="${cols[i % cols.length]}" stroke="rgba(0,0,0,.15)"/>`; } return h; };
  /* neck accessories (S.neck): shown by the qn-<id> class on the duck button, see quackonomics.css */
  const NECK_SVG = {
    bowtie: '<path d="M128 114L108 102V126Z M128 114L148 102V126Z" fill="#dc2626"/><circle cx="128" cy="114" r="5.5" fill="#991b1b"/>',
    tie: '<path d="M124 114h8l6 30-10 10-10-10z" fill="#2563eb"/><path d="M121 106h14l-3 8h-8z" fill="#1e40af"/><path d="M125 124l10 5M122 136l13 6" stroke="#93c5fd" stroke-width="2"/>',
    scarf: '<path d="M140 110l5 38 13-2-6-37z" fill="#dc2626"/><path d="M90 96Q126 120 162 94L164 108Q126 136 88 110Z" fill="#ef4444"/><path d="M104 104l-3 12M120 110l-1 13M136 110l1 13M150 103l3 12" stroke="#fff" stroke-width="3"/>',
    bell: '<path d="M94 98Q126 128 158 96" stroke="#7c2d12" stroke-width="6" fill="none"/><path d="M118 124q8-16 16 0l3 10h-22z" fill="#facc15" stroke="#a16207" stroke-width="1.5"/><circle cx="126" cy="136" r="3" fill="#a16207"/>',
    chain: '<path d="M94 98Q126 140 158 96" stroke="#facc15" stroke-width="4" stroke-dasharray="4 2" fill="none"/><circle cx="126" cy="124" r="8" fill="#eab308" stroke="#a16207" stroke-width="2"/><path d="M126 119v10M123 121h5a2 2 0 0 1 0 4h-4a2 2 0 0 0 0 4h5" stroke="#a16207" stroke-width="1.4" fill="none"/>',
    medal: '<path d="M108 98L126 126L144 98" stroke="#2563eb" stroke-width="7" fill="none"/><path d="M115 98L126 116L137 98" stroke="#ef4444" stroke-width="3" fill="none"/><circle cx="126" cy="133" r="10" fill="#f59e0b" stroke="#b45309" stroke-width="2"/><path d="M126 126l2.4 5 5.4.6-4 3.7 1.1 5.3-4.9-2.7-4.9 2.7 1.1-5.3-4-3.7 5.4-.6z" fill="#fde68a"/>',
    lei: beads(["#f472b6", "#fde047", "#fff", "#fb923c"], 5.5, 132),
    bandana: '<path d="M90 96Q126 112 162 94L128 136Z" fill="#dc2626"/><circle cx="114" cy="108" r="2" fill="#fff"/><circle cx="128" cy="112" r="2" fill="#fff"/><circle cx="142" cy="106" r="2" fill="#fff"/><circle cx="128" cy="124" r="2" fill="#fff"/>',
    pearls: beads(["#f8fafc", "#e2e8f0"], 3.6, 128)
  };
  const DUCK_SVG = '<svg viewBox="0 0 200 200" aria-hidden="true">' +
    '<ellipse cx="105" cy="186" rx="70" ry="8" fill="rgba(0,0,0,.22)"/>' +
    '<path class="qk-b" d="M28 118C22 92 40 88 52 104C70 96 120 96 150 110C185 118 190 160 160 172C120 186 60 186 40 170C22 156 22 138 28 118Z"/>' +
    '<path class="qk-w" d="M74 126C92 108 128 112 136 130C122 150 90 152 74 126Z"/>' +
    '<circle class="qk-b" cx="128" cy="72" r="40"/>' +
    Object.entries(NECK_SVG).map(([id, h]) => `<g class="qk-n qk-n-${id}">${h}</g>`).join("") +
    '<ellipse cx="112" cy="50" rx="11" ry="6" fill="#fff" opacity=".45" transform="rotate(-25 112 50)"/>' +
    '<path class="qk-k" d="M158 68C176 62 196 70 194 79C186 84 170 84 158 82Z"/>' +
    '<path class="qk-k2" d="M160 84C172 86 186 86 190 84C186 92 170 95 160 90Z"/>' +
    '<ellipse cx="146" cy="84" rx="7" ry="4" fill="#ff7a9a" opacity=".55"/>' +
    '<circle cx="140" cy="60" r="7" fill="#1b1b1b"/><circle cx="142.5" cy="57.5" r="2.4" fill="#fff"/>' +
    '<g class="qk-f qk-f-shades"><path d="M127 57L94 50" stroke="#111" stroke-width="4"/><path d="M127 52h30a2 2 0 0 1 2 2v3c0 8-7 13-17 13s-17-5-17-13v-3a2 2 0 0 1 2-2z" fill="#111"/><path d="M131 55h9l-7 9z" fill="#fff" opacity=".35"/></g>' +
    '<g class="qk-f qk-f-monocle"><circle cx="140" cy="60" r="12" fill="rgba(190,230,255,.25)" stroke="#d4a017" stroke-width="3"/><path d="M147 70q8 26-8 44" stroke="#d4a017" stroke-width="1.6" fill="none"/></g>' +
    '<g class="qk-f qk-f-stache"><path d="M150 90q8-9 16-1q8-8 16 1q-4 9-16 4q-12 5-16-4z" fill="#3b2314"/></g>' +
    '<g class="qk-f qk-f-blush"><ellipse cx="146" cy="84" rx="11" ry="6.5" fill="#fb7185" opacity=".8"/><ellipse cx="108" cy="80" rx="8" ry="5" fill="#fb7185" opacity=".5"/></g>' +
    '<g class="qk-f qk-f-hearts"><path d="M127 57L94 50" stroke="#be123c" stroke-width="3"/><path d="M142 73C125 62 127 47 142 54C157 47 159 62 142 73Z" fill="#ef4444"/><path d="M134 55q3-3 6 0" stroke="#fff" stroke-width="2" fill="none" opacity=".6"/></g>' +
    '<g class="qk-f qk-f-clown"><circle cx="184" cy="76" r="10" fill="#ef4444"/><circle cx="181" cy="72" r="3" fill="#fff" opacity=".6"/></g>' +
    '<g class="qk-f qk-f-patch"><path d="M96 44L170 70" stroke="#111" stroke-width="3"/><ellipse cx="140" cy="60" rx="11" ry="10" fill="#111"/></g>' +
    '<g class="qk-f qk-f-nerd"><circle cx="141" cy="60" r="11" fill="rgba(255,255,255,.25)" stroke="#111" stroke-width="3.5"/><path d="M130 58L96 50M152 58h8" stroke="#111" stroke-width="3"/></g>' +
    '<g class="qk-f qk-f-visor"><path d="M114 50L94 46" stroke="#0e7490" stroke-width="4"/><path d="M114 49h46a7 7 0 0 1 7 7v4a7 7 0 0 1-7 7h-46z" fill="#22d3ee" opacity=".88"/><path d="M119 55h38" stroke="#ecfeff" stroke-width="2" opacity=".8"/></g>' +
    '<g class="qk-f qk-f-laser"><path class="qk-beam" d="M146 60L320 76" stroke="#ef4444" stroke-width="8" opacity=".4"/><path class="qk-beam" d="M146 60L320 76" stroke="#fee2e2" stroke-width="2.5"/><circle cx="140" cy="60" r="8" fill="#ef4444"/><circle cx="140" cy="60" r="3.5" fill="#fff"/></g>' +
    '</svg>';
  const GOOSE_SVG = '<svg viewBox="0 0 120 120" aria-hidden="true">' +
    '<path d="M60 96v16h-8M78 96v16h-8" stroke="#f97316" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" fill="none"/>' +
    '<path d="M96 70l20-12-6 22z" fill="#cbd5e1"/>' +
    '<ellipse cx="72" cy="80" rx="34" ry="21" fill="#f1f5f9"/>' +
    '<path d="M62 76c12-10 32-8 40 4c-12 10-30 10-40-4z" fill="#cbd5e1"/>' +
    '<path d="M48 78C36 62 36 44 40 30" stroke="#f1f5f9" stroke-width="13" fill="none" stroke-linecap="round"/>' +
    '<circle cx="40" cy="26" r="12" fill="#f1f5f9"/>' +
    '<path d="M30 21L10 27L30 33Z" fill="#f97316"/>' +
    '<circle cx="37" cy="24" r="2.6" fill="#111"/>' +
    '<path d="M30 19l12-5" stroke="#111" stroke-width="3" stroke-linecap="round"/>' +
    '</svg>';
  const TABS = [["shop", "🛒 Shop"], ["jobs", "📋 Jobs"], ["ach", "🏅 Awards"], ["ward", "🎩 Wardrobe"], ["stats", "📊 Stats"], ["mig", "🧳 Migrate"]];
  /* on phones (see the max-width:760px block in quackonomics.css) the three columns become screens behind a bottom tab bar */
  const MTABS = [["duck", "🦆", "Duck"], ["shop", "🛒", "Shop"], ["jobs", "📋", "Jobs"], ["world", "🗺️", "World"], ["siege", "🏰", "Siege"], ["ach", "🏅", "Awards"], ["ward", "🎩", "Style"], ["stats", "📊", "Stats"], ["mig", "🧳", "Migrate"]];

  root.innerHTML = `<div class="qk" id="qk" data-m="duck">
    <div class="qk-mini" id="qMini"><b>🦆 <span id="qMiniD">0</span></b><span><b id="qMiniR">0</b> per second</span></div>
    <section class="qk-world" id="qWorld">
      <div class="qk-whead"><b>🗺️ Your duck empire</b><span>Your duck strolls past everything you've built · drag to look around · tap a building for details</span>
        <button class="btn ghost qk-sm" id="qWorldBtn" data-act="world">Hide</button></div>
      <canvas id="qWorldCv" aria-label="Your duck walking through your empire"></canvas>
    </section>
    <section class="qk-left" id="qArena">
      <button class="qk-news" id="qNews" data-act="news" title="Next headline"><b>📰</b><span id="qNewsT"></span></button>
      <button class="qk-name" id="qName" data-act="name" title="Click to rename your company"></button>
      <div class="qk-count"><b id="qDucks">0</b><span>ducks</span></div>
      <div class="qk-rate"><b id="qDps">0</b> per second<span id="qFrz"></span></div>
      <div class="qk-buffs" id="qBuffs"></div>
      <button class="qk-sgchip" id="qSgChip" data-act="siege" hidden></button>
      <div class="qk-field">
        <div class="qk-rays"></div>
        <button class="qk-duck" id="qDuck" aria-label="Squeeze the duck"><div class="qk-bob"><div class="qk-squish" id="qSquish">${DUCK_SVG}<span class="qk-hat" id="qHat"></span></div></div></button>
        <div class="qk-bubble" id="qBubble"></div>
      </div>
      <div class="qk-combo"><div class="qk-bar"><i id="qBar"></i></div><span id="qCombo"></span></div>
      <div class="qk-pond" id="qPond"></div>
    </section>
    <section class="qk-right">
      <div class="qk-tabs">${TABS.map(([id, l]) => `<button data-act="tab:${id}" data-tab="${id}">${l}<em id="qBadge-${id}"></em></button>`).join("")}</div>
      <div class="qk-panel" id="pShop">
        <div class="qk-route" id="qRoute" hidden></div>
        <div class="qk-head"><h4>Upgrades <small id="qUpN"></small></h4><button class="btn ghost qk-sm" id="qBuyAll" data-act="buyall">Buy all affordable</button></div>
        <div class="qk-autos" id="qAutos" hidden>
          <button class="qk-auto" id="qAutoUp" data-act="auto:up" data-tip="x:autoup">🗂️ Auto-upgrades <b></b></button>
          <button class="qk-auto" id="qAutoBld" data-act="auto:bld" data-tip="x:autobld">👷 Auto-buildings <b></b></button>
        </div>
        <div class="qk-ups" id="qUps"></div>
        <div class="qk-head"><h4>Buildings</h4>
          <div class="seg" id="qMode"><button data-d="buy">Buy</button><button data-d="sell">Sell</button></div>
          <div class="seg" id="qAmt"><button data-d="1">×1</button><button data-d="10">×10</button><button data-d="100">×100</button><button data-d="max">Max</button></div>
        </div>
        <div class="qk-blds" id="qBlds"></div>
      </div>
      <div class="qk-panel" id="pJobs" hidden></div>
      <div class="qk-panel" id="pAch" hidden></div>
      <div class="qk-panel" id="pWard" hidden></div>
      <div class="qk-panel" id="pStats" hidden><div id="qStatT"></div><div class="row"><button class="btn ghost qk-sm" data-act="wipe">🗑️ Wipe Quackonomics save</button></div></div>
      <div class="qk-panel" id="pMig" hidden></div>
    </section>
    ${td.markup()}
    <div class="qk-modal" id="qModal"><div class="qk-box" id="qBox"></div></div>
    <div class="qk-mtabs" id="qMTabs" role="tablist">${MTABS.map(([id, ic, l]) => `<button data-act="mtab:${id}" data-mtab="${id}"><span>${ic}</span><small>${l}</small><em id="qMB-${id}"></em></button>`).join("")}</div>
  </div>
  <div class="qk-tip" id="qTip"></div>
  <div class="hint">Click / tap the duck or press Space · ✨ golden ducks are lucky · squeeze a goose before it waddles off with your ducks · the flock keeps working (slower) while you're away · 📋 contracts pay extra · 🏰 defend the pond in the Goose Siege below</div>`;
  const $ = id => root.querySelector("#" + id);
  const arena = $("qArena"), duckBtn = $("qDuck"), squishEl = $("qSquish"), bubble = $("qBubble"), pond = $("qPond");
  const ducksEl = $("qDucks"), dpsEl = $("qDps"), tipEl = $("qTip"), upsEl = $("qUps"), bldsEl = $("qBlds");
  const PANELS = {shop:$("pShop"), jobs:$("pJobs"), ach:$("pAch"), ward:$("pWard"), stats:$("pStats"), mig:$("pMig")};
  const qk = $("qk");
  // on phones the arena can be hidden behind another tab: spawn things at a plausible size, they are placed when it is shown
  const arenaW = () => arena.clientWidth || Math.min(window.innerWidth - 30, 420), arenaH = () => arena.clientHeight || 560;
  const arenaShown = () => arena.clientWidth > 0;

  /* building rows are built once and updated in place */
  const rows = B.map((b, i) => {
    const el = document.createElement("button"); el.className = "qk-bld"; el.dataset.act = "bld:" + i; el.dataset.tip = "b:" + i;
    el.innerHTML = '<span class="ic"></span><span class="tx"><span class="nm"></span><span class="cs"></span></span><span class="ow"></span>';
    bldsEl.appendChild(el);
    return {el, ic:el.children[0], nm:el.querySelector(".nm"), cs:el.querySelector(".cs"), ow:el.children[2], state:""};
  });
  segment(root, "#qMode", "buy", d => { sellMode = d === "sell"; refreshShop(); });
  segment(root, "#qAmt", "1", d => { amt = d === "max" ? "max" : +d; refreshShop(); });

  /* ================= sounds ================= */
  let lastSq = 0;
  function squeak(){
    const t = performance.now(); if(t - lastSq < 45) return; lastSq = t;
    const f = rand(950, 1450); sound.tone(f, .07, "sine", .05, f * 1.45);
  }
  const chime = () => [1319, 1568, 2093].forEach((f, i) => k.timeout(() => sound.tone(f, .12, "triangle", .045), i * 70));
  const honk = () => { sound.tone(290, .16, "sawtooth", .045, 210); k.timeout(() => sound.tone(270, .2, "sawtooth", .045, 190), 190); };
  const buySnd = () => sound.tone(520, .06, "triangle", .045, 780);
  const upgSnd = () => { sound.tone(660, .07, "triangle", .05); k.timeout(() => sound.tone(990, .1, "triangle", .05), 70); };

  /* ================= effects ================= */
  let nPop = 0;
  function arenaXY(e){ const r = arena.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }
  function pop(x, y, text, cls){
    if(nPop > 40) return; nPop++;
    const el = document.createElement("span"); el.className = "qk-pop" + (cls ? " " + cls : ""); el.textContent = text;
    el.style.left = x + "px"; el.style.top = y + "px"; arena.appendChild(el);
    setTimeout(() => { el.remove(); nPop--; }, 1000);
  }
  function chick(x, y){
    if(nPop > 40) return; nPop++;
    const el = document.createElement("span"); el.className = "qk-chick"; el.textContent = pick(["🐤", "🐥", "🦆"]);
    el.style.left = x + "px"; el.style.top = y + "px";
    el.style.setProperty("--dx", rand(-130, 130) + "px"); el.style.setProperty("--dy", rand(-150, -60) + "px"); el.style.setProperty("--r", rand(-300, 300) + "deg");
    arena.appendChild(el);
    setTimeout(() => { el.remove(); nPop--; }, 950);
  }
  function fx(text, y, cls){
    const el = document.createElement("div"); el.className = "qk-fx" + (cls ? " " + cls : ""); el.textContent = text;
    el.style.top = (y == null ? arenaH() * 0.3 : clamp(y, 90, arenaH() - 120)) + "px";
    arena.appendChild(el); setTimeout(() => el.remove(), 3200);
  }
  let lastSay = 0, bubbleT = 0;
  function say(text, force){
    const t = now(); if(!force && t - lastSay < 9000) return;
    lastSay = t; bubble.textContent = text; bubble.classList.add("on"); S.spoke++;
    clearTimeout(bubbleT); bubbleT = k.timeout(() => bubble.classList.remove("on"), 3000);
  }
  function modal(html){ $("qBox").innerHTML = html; $("qModal").classList.add("on"); }
  const modalOpen = () => $("qModal").classList.contains("on");

  /* ================= actions ================= */
  function squeeze(x, y){
    const t = now();
    combo = Math.min(C.comboCap, combo + 1); lastClick = t;
    if(Math.floor(combo) > S.maxCombo) S.maxCombo = Math.floor(combo);
    const v = clickValue();
    earn(v); S.clickEarned += v; S.clicks++; S.clicksRun++;
    jobEvent("combo", combo);
    pop(x, y, "+" + fmt(v, true), buffOn("storm") ? "storm" : "");
    if(Math.random() < 0.5) chick(x, y);
    squishEl.classList.remove("sq"); void squishEl.offsetWidth; squishEl.classList.add("sq");
    squeak();
    if(Math.random() < 0.035) say(pick(LINES));
    if(new Date().getHours() < 5) unlockAch("owl");
  }
  function buyBuilding(i){
    if(sellMode){
      const n = amt === "max" ? S.owned[i] : Math.min(amt, S.owned[i]);
      if(n < 1) return;
      const r = bRefund(i, n); S.owned[i] -= n; S.ducks += r; S.sold += n;
      sound.tone(440, .08, "triangle", .04, 300); unlockAch("remorse");
    } else {
      const room = bRoom(i);
      if(room < 1){ sound.tone(180, .08, "square", .025); fx(route("nointern") && !i ? "🪧 The interns are on strike!" : "🧘 Minimalism: 10 of each is plenty.", null, "bad"); return; }
      const n = Math.min(room, amt === "max" ? bMax(i) : amt);
      if(n < 1) return;
      const cost = bCost(i, n);
      if(cost > S.ducks){ sound.tone(180, .08, "square", .025); return; }
      const first = S.owned[i] === 0;
      S.ducks -= cost; S.owned[i] += n; buySnd(); jobEvent("buy", n, i);
      if(first) say(`A ${B[i].n}! ${pick(["Fancy.", "For me? 🥹", "We're moving up in the world!", "I'm telling my mom.", "The empire grows.", "Is that… safe?"])}`, true);
    }
    C = calc(); refreshShop(); renderPond(); checkAch();
  }
  function buyUpgrade(id){
    const u = U_BY[id]; if(!u || S.upg[id] || route("noupg") || !u.unlock() || S.ducks < upCost(u)) return false;
    S.ducks -= upCost(u); S.upg[id] = 1; C = calc(); jobEvent("upg", 1);
    return true;
  }
  function buyAll(quiet){
    let n = 0;
    for(const u of U.filter(x => !S.upg[x.id] && x.unlock()).sort((a, b) => a.cost - b.cost)) if(buyUpgrade(u.id)) n++;
    if(n){ if(!quiet) upgSnd(); refreshShop(); checkAch(); }
    return n;
  }
  /* auto-buyers from the Executive Assistant and Foreman perks, about once a second */
  function autoBuy(){
    if(S.perks.assist && S.auto.up) buyAll(true);
    if(!(S.perks.foreman && S.auto.bld)) return;
    let n = 0;
    for(let tries = 0; tries < 40; tries++){
      // pick the building that pays for itself soonest, counting the wait to afford it; buy it only once it's affordable
      let bi = -1, bv = Infinity;
      for(let i = 0; i < B.length; i++){
        if(bRoom(i) < 1 || i > S.seen + 1) continue;
        const c = bCost(i, 1), gain = C.per[i] * C.g;
        if(!(gain > 0)) continue;
        const v = Math.max(0, c - S.ducks) / Math.max(C.base, 1e-9) + c / gain;
        if(v < bv){ bv = v; bi = i; }
      }
      if(bi < 0 || bCost(bi, 1) > S.ducks) break;
      S.ducks -= bCost(bi, 1); S.owned[bi]++; n++; jobEvent("buy", 1, bi); C = calc();
    }
    if(n){ refreshShop(); renderPond(); }
  }
  const stripTags = h => h.replace(/<[^>]+>/g, "");
  /* migrate south; with a route id this also starts that flight path */
  function migrate(toRoute){
    const p = pendingFeathers(), r = toRoute ? ROUTE_BY[toRoute] : null;
    if(!r && p < 1) return;
    const keep = (S.perks.memory ? "Muscle Memory keeps your tier I–II building upgrades. " : "") + (S.perks.van ? "The Moving Van keeps 10% of your buildings. " : "");
    const msg = r ? `Take the ${r.name} route south?\n\nThis migrates now (${p ? `+${p} golden feather${p === 1 ? "" : "s"}` : "no feathers yet"}) and the new migration runs under its rule:\n${r.rule}\n\nGoal: ${routeGoalText(r, routeGoal(r, S.earnedRun))}.\nReward: ${stripTags(r.rw)} Plus ${r.fe} bonus golden feathers.`
      : `Migrate south?\n\nYou lose your ducks, buildings and upgrades, and earn ${p} golden feather${p === 1 ? "" : "s"} (+${pctTxt(p * featherPer())}% production forever).\n${keep}` +
        (S.route ? `Your ${ROUTE_BY[S.route].name} flight path ends unfinished.\n` : "") + "Achievements, wardrobe, feather perks, plumage and all Goose Siege progress are kept.";
    if(!confirm(msg)) return;
    if(S.route) failRoute("abandoned");
    const kept = S.owned.map(n => S.perks.van ? Math.floor(n * .1) : 0), keptUpg = {};
    if(S.perks.memory) for(let i = 0; i < B.length; i++) for(const t of [0, 1]) if(S.upg[`b${i}t${t}`]) keptUpg[`b${i}t${t}`] = 1;
    S.feathersTotal += p; S.migrations++; S.lastRun = S.earnedRun;
    S.ducks = 0; S.earnedRun = 0; S.clicksRun = 0; S.shooedRun = 0; S.owned = kept; S.upg = keptUpg; S.runStart = now();
    if(S.perks.head){ S.owned[0] = Math.max(S.owned[0], 10); S.owned[1] = Math.max(S.owned[1], 5); }
    if(S.perks.head2) for(let i = 0; i < 5; i++) S.owned[i] = Math.max(S.owned[i], 25);
    if(S.perks.egg) S.ducks = S.feathersTotal * 1000;
    S.route = ""; S.routeGoal = r ? routeGoal(r, S.lastRun) : 0; S.route = r ? r.id : "";
    if(route("nointern")) S.owned[0] = 0;
    if(route("minimal")) S.owned = S.owned.map(n => Math.min(10, n));
    for(const key of Object.keys(buffs)) delete buffs[key];
    combo = 0; C = calc(); newJobs(true);
    award("quackSouth"); refreshAll(); renderPond(); checkAch(); save();
    fx(r ? `${r.icon} ${r.name} route started! ${routeGoalText(r, S.routeGoal)}.` : `🌴 Welcome back from the south! +${p} golden feather${p === 1 ? "" : "s"}`, null, "gold");
    say(r ? pick(["The scenic route? Really?", "Adventure! 🧭", "I packed snacks."]) : "I got a tan! 😎", true); sfx.win();
  }
  /* flight paths: checked about once a second */
  function checkRoute(){
    const r = ROUTE_BY[S.route]; if(!r) return;
    if(routeProg(r) >= 1){
      const first = !S.routes[r.id];
      if(first){ S.routes[r.id] = now(); S.featherBonus += r.fe; }
      S.route = ""; C = calc(); migKey = null; refreshShop();
      fx(`${r.icon} ${r.name} complete!${first ? ` +${r.fe} golden feathers (collect them by migrating)` : " Still got it."}`, null, "gold");
      toast(`🗺️ Flight path complete: ${r.name}`, stripTags(r.rw));
      sfx.win(); say("We made it! The long way round, but we made it.", true);
    } else if(r.limit && now() - S.runStart > r.limit * 1000) failRoute("time");
  }
  function failRoute(why){
    const r = ROUTE_BY[S.route]; S.route = "";
    if(!r) return;
    unlockAch("routefail"); C = calc(); migKey = null;
    if(why === "time"){ fx(`⏱️ Out of time! The ${r.name} route failed — the rest of this migration plays normally.`, null, "bad"); sfx.bad(); }
    refreshShop();
  }
  function rename(){
    const v = prompt("Name your duck empire:", S.name);
    if(v == null) return;
    const name = v.trim().slice(0, 32); if(!name) return;
    S.name = name; $("qName").textContent = name; unlockAch("rename");
    say(`${name}? I love it. Very professional.`, true);
  }

  /* golden ducks */
  function goldenInterval(){
    const f = (S.upg.shiny ? 1.15 : 1) * (S.upg.detect ? 1.15 : 1) * (S.perks.instinct ? 1.2 : 1) * td.goldMult() *
      (1 + .04 * pl("gleam")) * (routeDone("fog") ? 1.15 : 1);
    return rand(50, 160) * 1000 / f;
  }
  function spawnGolden(){
    const w = arenaW(), h = arenaH();
    const el = document.createElement("button"); el.className = "qk-golden"; el.setAttribute("aria-label", "Golden duck!");
    el.innerHTML = `<div class="qk-gw">${DUCK_SVG}</div>`;
    const x = rand(20, Math.max(30, w - 100)), y = rand(90, Math.max(100, h - 190));
    el.style.left = x + "px"; el.style.top = y + "px";
    const g = {el, until: now() + 13000, done:false};
    el.addEventListener("pointerdown", e => {
      e.preventDefault(); e.stopPropagation();
      if(g.done) return; g.done = true; el.remove(); goldenHit(y + 30);
    });
    arena.appendChild(el); goldens.push(g);
    sound.tone(1760, .15, "sine", .03, 2637);
  }
  /* what a golden duck does: twins, storm, rain, building boom, Quacktastic or a lucky squeak (weights below) */
  function goldenHit(y){
    S.golden++; jobEvent("golden", 1);
    const dur = (S.upg.midas ? 1.5 : 1) * (S.perks.linger ? 1.3 : 1) * (routeDone("fog") ? 1.15 : 1);
    const stormW = S.perks.chaser ? .14 : .07, rainW = .08 * (S.perks.rain ? 2 : 1) * (S.upg.forecast ? 1.5 : 1);
    const owned = B.map((b, i) => i).filter(i => S.owned[i] >= 10), boomW = owned.length ? .08 : 0;
    let r = Math.random();
    if((r -= .03) < 0){
      spawnGolden(); spawnGolden(); fx("✨ Golden Twins! Two more golden ducks appeared!", y, "gold");
    } else if((r -= stormW) < 0){
      const sd = 13 * dur * (S.perks.chaser ? 2 : 1);
      buffs.storm = {until: now() + sd * 1000, name:"Squeeze Storm ×777", icon:"🌪️"};
      fx(`🌪️ Squeeze Storm! Squeezes ×777 for ${Math.round(sd)}s. SQUEEZE!`, y, "gold"); say("Oh no. Oh no no no.", true);
    } else if((r -= rainW) < 0){
      startRain(dur); fx("🌧️ Duck Rain! Catch the falling ducklings!", y, "gold");
    } else if((r -= boomW) < 0){
      const i = pick(owned), m = 1 + S.owned[i] * .01;
      buffs.boom = {until: now() + 30000 * dur, name:`${B[i].n} Boom ×${m.toFixed(2)}`, icon:B[i].i, mult:m};
      fx(`${B[i].i} Building Boom! Your ${fmt(S.owned[i])} ${B[i].p} boost production ×${m.toFixed(2)} for ${Math.round(30 * dur)}s`, y, "gold");
      unlockAch("boom");
    } else if((r -= .42) < 0){
      buffs.frenzy = {until: now() + 77000 * dur, name:`Quacktastic ×${frenzyX()}`, icon:"🔥"};
      fx(`🔥 Quacktastic! Production ×${frenzyX()} for ${Math.round(77 * dur)}s`, y, "gold");
    } else {
      const v = (Math.min(S.ducks * 0.15, C.base * 900) + 13) * (S.upg.jackpot ? 2 : 1) * (1 + .25 * pl("luck")); earn(v);
      fx(`🍀 Lucky Squeak! +${fmt(v)} ducks`, y, "gold");
    }
    chime(); C = calc(); checkAch();
  }

  /* duck rain */
  function startRain(dur){
    const t = now();
    if(rain) rain.until = Math.max(rain.until, t + 9000 * dur);
    else rain = {until: t + 9000 * dur, next: t, caught: 0};
  }
  const rainValue = () => (C.base * 4 + C.clickBase * 10 + 5) * (S.upg.bucket ? 2 : 1) * (S.upg.bucket2 ? 3 : 1) * (1 + .25 * pl("luck"));
  function spawnRainDuck(){
    const el = document.createElement("button"); el.className = "qk-rain"; el.textContent = pick(["🐥", "🐤", "🐣"]);
    el.setAttribute("aria-label", "Duckling");
    el.style.left = rand(3, 88) + "%"; el.style.setProperty("--fall", arenaH() + 90 + "px");
    const life = rand(2.2, 3.6); el.style.animationDuration = life + "s";
    el.addEventListener("pointerdown", e => {
      e.preventDefault(); e.stopPropagation();
      const v = rainValue(); earn(v); S.rainCaught++; if(rain) rain.caught++; jobEvent("rain", 1);
      const [x, y] = arenaXY(e); pop(x, y, "+" + fmt(v, true), "gold"); el.remove();
      sound.tone(rand(1200, 1800), .05, "sine", .04);
    });
    arena.appendChild(el); setTimeout(() => el.remove(), life * 1000 + 100);
  }

  /* geese */
  function spawnGoose(){
    S.geeseSeen++;
    const el = document.createElement("button"); el.className = "qk-goose"; el.setAttribute("aria-label", "Goose! Squeeze it away");
    el.innerHTML = `<div class="qk-gz">${GOOSE_SVG}</div><span class="qk-honk">HONK!</span>`;
    pond.appendChild(el);
    goose = {el, x: pond.clientWidth + 10, hp: S.upg.fence ? 1 : S.upg.repel ? 2 : 3, speed: (pond.clientWidth + 100) / 16 * (S.perks.alarm ? .6 : 1), gone:false};
    el.style.transform = `translateX(${goose.x}px)`;
    el.addEventListener("pointerdown", e => { e.preventDefault(); e.stopPropagation(); hitGoose(); });
    honk(); say(pick(GOOSE_LINES), true);
  }
  function hitGoose(){
    if(!goose || goose.gone) return;
    goose.hp--; honk();
    const gz = goose.el.firstChild; gz.classList.remove("hit"); void gz.offsetWidth; gz.classList.add("hit");
    k.timeout(() => gz.classList.remove("hit"), 260);
    if(goose.hp > 0) return;
    goose.gone = true; S.geeseShooed++; S.shooedRun++; jobEvent("goose", 1);
    const v = (C.base * 30 + 50) * (S.upg.bounty ? 3 : 1) * (S.upg.bounty2 ? 3 : 1) * (routeDone("season") ? 5 : 1); earn(v);
    const el = goose.el; el.classList.add("flee"); setTimeout(() => el.remove(), 900);
    goose = null; nextGoose = now() + gooseGap();
    fx(`💨 Goose chased off! It dropped ${fmt(v)} ducks.`, arenaH() - 150, "good");
    say(pick(["And stay out!", "My hero! 🦸", "Nobody messes with this pond.", "Was that… brave of us?"]), true);
    checkAch();
  }
  function gooseEscapes(){
    const el = goose.el; goose = null; el.remove(); nextGoose = now() + gooseGap();
    if(S.perks.diplo){ fx("🕊️ The goose honked politely and left. Diplomacy works!", arenaH() - 150, "good"); return; }
    const v = Math.min(S.ducks * 0.03, C.base * 120) * (S.upg.scare ? 0.5 : 1) * (route("season") ? 3 : 1) * (routeDone("season") ? .5 : 1);
    if(v < 1){ fx("The goose found nothing worth stealing. It honks in disgust.", arenaH() - 150); return; }
    S.ducks -= v; S.geeseRobbed++;
    fx(`😱 HONK! A goose stole ${fmt(v)} ducks!`, arenaH() - 150, "bad");
    say(pick(["They took my friends! 😭", "Not again!", "I'll remember that goose's face."]), true); sfx.bad(); checkAch();
  }
  const gooseGap = () => (route("season") ? rand(25, 40) : rand(150, 330)) * 1000;

  /* ================= contracts =================
   * Up to 3 (4 with Contract Lawyer) small goals that pay out when collected. S.jobs = {list:[job], shredAt}.
   * A job: {k: kind, n: target, s0: stat snapshot (counter kinds), p: progress (event kinds), i: building, sec: payout size, rw: reward kind}.
   * Counter kinds measure a stat's growth since the job was offered; event kinds are fed by jobEvent(). */
  const JOBS = {
    squeeze: {i:"👆", stat: () => S.clicks, txt: j => `Squeeze the duck ${fmt(j.n)} times`},
    earn:    {i:"🦆", stat: () => S.allTime, txt: j => `Make ${nice(j.n)} ducks`},
    golden:  {i:"✨", stat: () => S.golden, txt: j => `Catch ${j.n} golden duck${j.n === 1 ? "" : "s"}`},
    goose:   {i:"💨", stat: () => S.geeseShooed, txt: j => `Chase off ${j.n} goose${j.n === 1 ? "" : "… geese"}`},
    rain:    {i:"🌧️", stat: () => S.rainCaught, txt: j => `Catch ${j.n} ducklings in Duck Rain`},
    siege:   {i:"🏰", stat: () => td.stat("waves"), txt: j => `Clear ${j.n} Goose Siege wave${j.n === 1 ? "" : "s"}`},
    buy:     {i:"🏗️", txt: j => `Buy ${j.n} ${j.n === 1 ? B[j.i].n : B[j.i].p}`},
    upg:     {i:"⬆️", txt: j => `Buy ${j.n} upgrade${j.n === 1 ? "" : "s"}`},
    combo:   {i:"🔥", txt: j => `Reach a combo of ${j.n}`}
  };
  const JOB_RW = {ducks:"🦆", overtime:"⏰", golden:"✨", feather:"🪶", eggs:"🥚"};
  const jobsOpen = () => S.migrations > 0 || S.allTime >= 500;
  const jobSlots = () => S.perks.lawyer ? 4 : 3;
  const jobMult = () => (S.upg.stamp ? 1.5 : 1) * (S.upg.mgmt ? 1.5 : 1) * (S.perks.lawyer ? 2 : 1);
  const jobProg = j => JOBS[j.k].stat ? JOBS[j.k].stat() - j.s0 : j.p;
  const jobDone = j => jobProg(j) >= j.n;
  function makeJob(){
    const kinds = ["squeeze", "earn", "earn", "combo"];
    if(!route("noupg") && U.some(u => !S.upg[u.id] && u.unlock())) kinds.push("upg");
    if(!route("minimal")) kinds.push("buy", "buy");
    if(!route("fog") && S.golden >= 1) kinds.push("golden");
    if(S.geeseSeen >= 1 && (S.earnedRun >= 5000 || route("season"))) kinds.push("goose");
    if(S.rainCaught >= 5) kinds.push("rain");
    if(td.on()) kinds.push("siege");
    const used = (S.jobs.list || []).map(j => j.k);
    const fresh = kinds.filter(x => !used.includes(x));
    const k2 = pick(fresh.length ? fresh : kinds), j = {k: k2, p: 0, n: 1, sec: 300};
    if(k2 === "squeeze"){ j.n = pick([50, 100, 150, 250]); j.sec = j.n * 2.4; }
    else if(k2 === "earn"){ const s = pick([120, 300, 600]); j.n = Math.max(1000, Math.round(C.base * s / 10) * 10 || 1000); j.sec = s * 1.2; }
    else if(k2 === "combo"){ j.n = Math.min(C.comboCap, pick([25, 40, 60, 80])); j.sec = 200 + j.n * 4; }
    else if(k2 === "upg"){ j.n = pick([1, 2, 3]); j.sec = 240 * j.n; }
    else if(k2 === "buy"){
      const cand = B.map((b, i) => i).filter(i => i <= S.seen && bRoom(i) > 0);
      j.i = cand.length ? cand[Math.max(0, cand.length - 1 - Math.floor(Math.random() * Math.min(3, cand.length)))] : 0;
      j.n = clamp(Math.round(S.owned[j.i] * .15) + 3, 3, 40); j.sec = 200 + j.n * 15;
    }
    else if(k2 === "golden"){ j.n = pick([1, 1, 2, 3]); j.sec = 500 * j.n; }
    else if(k2 === "goose"){ j.n = route("season") ? pick([2, 3]) : 1; j.sec = 700 * j.n; }
    else if(k2 === "rain"){ j.n = pick([10, 20, 30]); j.sec = 30 * j.n; }
    else if(k2 === "siege"){ j.n = pick([2, 3, 5]); j.sec = 160 * j.n; }
    if(JOBS[k2].stat) j.s0 = JOBS[k2].stat();
    const r = Math.random();
    j.rw = S.migrations >= 3 && r < .06 ? "feather" : r < .22 ? "overtime" : r < .34 ? "golden" : td.on() && r < .44 ? "eggs" : "ducks";
    return j;
  }
  function newJobs(reset){
    if(!S.jobs || typeof S.jobs !== "object" || Array.isArray(S.jobs)) S.jobs = {};
    let list = Array.isArray(S.jobs.list) ? S.jobs.list : [];
    list = reset ? [] : list.filter(j => j && JOBS[j.k] && Number.isFinite(j.n) && j.n > 0 && (j.k !== "buy" || B[j.i]) && JOB_RW[j.rw]);
    for(const j of list){ if(!Number.isFinite(j.p)) j.p = 0; if(JOBS[j.k].stat && !Number.isFinite(j.s0)) j.s0 = JOBS[j.k].stat(); if(!(j.sec > 0)) j.sec = 300; }
    S.jobs.list = list;
    if(!(S.jobs.shredAt >= 0)) S.jobs.shredAt = 0;
    if(!jobsOpen()) return;
    while(S.jobs.list.length < jobSlots()) S.jobs.list.push(makeJob());
  }
  function jobEvent(kind, v, i){
    const list = S.jobs.list; if(!list) return;
    for(const j of list){
      if(j.k !== kind || (kind === "buy" && j.i !== i)) continue;
      j.p = kind === "combo" ? Math.max(j.p, Math.floor(v)) : j.p + v;
    }
  }
  function jobRewardText(j){
    const m = jobMult();
    if(j.rw === "ducks") return `≈ ${fmt(Math.max(100, C.base * j.sec * m))} ducks`;
    if(j.rw === "overtime") return `Overtime: production ×2 for ${Math.round(90 * m)}s`;
    if(j.rw === "golden") return "A golden duck's luck";
    if(j.rw === "feather") return "+1 bonus golden feather";
    return `${fmt(Math.max(2, Math.round(j.sec / 60 * m)))} goose eggs`;
  }
  function collectJob(idx){
    const j = S.jobs.list[idx]; if(!j || !jobDone(j)) return;
    const m = jobMult();
    if(j.rw === "ducks"){ const v = Math.max(100, C.base * j.sec * m); earn(v); fx(`📋 Contract paid: +${fmt(v)} ducks`, null, "good"); }
    else if(j.rw === "overtime"){
      const t0 = Math.max(now(), buffOn("overtime") ? buffs.overtime.until : 0);
      buffs.overtime = {until: t0 + 90000 * m, name:"Overtime ×2", icon:"⏰"}; fx(`⏰ Overtime! Production ×2 for ${Math.round(90 * m)}s`, null, "good");
    }
    else if(j.rw === "golden") goldenHit(null);
    else if(j.rw === "feather"){ S.featherBonus++; fx("🪶 A golden feather! It joins your next migration.", null, "gold"); }
    else { const n = Math.max(2, Math.round(j.sec / 60 * m)); td.addEggs(n); fx(`🥚 +${fmt(n)} goose eggs for the siege`, null, "good"); }
    S.jobsDone++; S.jobs.list.splice(idx, 1, makeJob());
    upgSnd(); C = calc(); renderJobs(true); checkAch();
  }
  function shredJob(idx){
    if(!S.jobs.list[idx] || now() < S.jobs.shredAt) return;
    S.jobs.list.splice(idx, 1, makeJob()); S.jobs.shredAt = now() + 60000; S.jobsShred++;
    sound.tone(300, .12, "sawtooth", .03, 120); renderJobs(true);
  }
  const jobsReady = () => (S.jobs.list || []).filter(jobDone).length;

  /* ================= achievements ================= */
  const pendingAnnounce = [];
  // unlocks are queued and announced together by the next checkAch() (at most a second later)
  function unlockAch(id){
    if(S.ach[id] || !A_BY[id]) return;
    S.ach[id] = now(); nAch++; pendingAnnounce.push(A_BY[id]);
  }
  function announce(list){
    if(!list.length) return;
    if(list.length > 3) toast(`🏅 ${list.length} achievements unlocked!`, list.slice(0, 5).map(a => a.name).join(" · ") + (list.length > 5 ? ` and ${list.length - 5} more` : ""));
    else list.forEach(a => toast(`🏅 ${a.icon} ${a.name}`, "Quackonomics · " + a.desc));
    sound.tone(1047, .1, "triangle", .04); k.timeout(() => sound.tone(1568, .14, "triangle", .04), 90);
    C = calc(); if(tab === "ach") renderAch();
  }
  function checkAch(){
    for(const a of A) if(!S.ach[a.id] && a.check && a.check()) unlockAch(a.id);
    announce(pendingAnnounce.splice(0));
    if(S.allTime >= 1e6) award("quack1m");
    if(S.geeseShooed >= 10) award("quackGoose");
    if(S.migrations >= 1) award("quackSouth");
    if(td.maxBest() >= 25) award("quackSiege");
  }

  /* ================= rendering ================= */
  function applyLook(){
    duckBtn.className = `qk-duck qc-${S.color} qf-${S.face} qn-${S.neck}`;
    const h = HATS.find(x => x.id === S.hat);
    $("qHat").textContent = h && h.id !== "none" ? h.e : "";
    $("qHat").dataset.hat = S.hat;
  }
  let pondN = -1;
  function renderPond(){
    const n = Math.min(18, Math.ceil(Math.sqrt(totalOwned())));
    if(n === pondN) return; pondN = n;
    pond.querySelectorAll(".qk-ling").forEach(e => e.remove());
    for(let j = 0; j < n; j++){
      const el = document.createElement("span"); el.className = "qk-ling"; el.textContent = j % 5 === 4 ? "🦆" : "🐤";
      el.style.left = (4 + (j * 37 + rnd(9)) % 88) + "%"; el.style.bottom = rand(8, 30) + "px";
      el.style.animationDuration = rand(2.4, 4.6) + "s, " + rand(1.4, 2.4) + "s"; el.style.animationDelay = -rand(0, 4) + "s, " + -rand(0, 2) + "s";
      pond.appendChild(el);
    }
  }
  function refreshShop(){
    for(let i = 0; i < B.length; i++) if(i > S.seen && (S.owned[i] > 0 || S.earnedRun >= B[i].c * 0.6)) S.seen = i;
    rows.forEach((r, i) => {
      const vis = i <= S.seen + 1;
      r.el.hidden = !vis; if(!vis) return;
      const mys = i > S.seen && !S.owned[i];
      let cost, n, ok, txt;
      if(sellMode){
        n = amt === "max" ? S.owned[i] : Math.min(amt, S.owned[i]);
        ok = n > 0; txt = ok ? `Sell ${n} for +${fmt(bRefund(i, n))} 🦆` : "Nothing to sell";
      } else if(bRoom(i) < 1){
        ok = false; txt = route("nointern") && !i ? "🪧 On strike" : "🧘 Limit of 10 reached";
      } else {
        n = Math.min(bRoom(i), amt === "max" ? Math.max(1, bMax(i)) : amt); cost = bCost(i, n);
        ok = S.ducks >= cost; txt = `🦆 ${fmt(cost)}${n > 1 ? ` · ×${n}` : ""}`;
      }
      const state = `${mys}|${ok}|${txt}|${S.owned[i]}|${sellMode}`;
      if(state === r.state) return; r.state = state;
      r.el.classList.toggle("mys", mys); r.el.classList.toggle("ok", ok); r.el.classList.toggle("no", !ok); r.el.classList.toggle("sell", sellMode);
      r.ic.textContent = mys ? "❓" : B[i].i; r.nm.textContent = mys ? "???" : B[i].n;
      r.cs.textContent = txt; r.ow.textContent = S.owned[i] || "";
    });
    refreshUps(); refreshRoute();
  }
  /* the active flight path banner and the auto-buy toggles at the top of the shop */
  let routeH = null;
  function refreshRoute(){
    const r = ROUTE_BY[S.route];
    let h = "";
    if(r){
      const pr = clamp(routeProg(r), 0, 1), left = r.limit ? Math.max(0, r.limit - (now() - S.runStart) / 1000) : 0;
      h = `<b>${r.icon} ${r.name}</b><span>${r.rule}</span><span>Goal: ${routeGoalText(r, routeGoal(r))}${r.limit ? ` · ⏱️ ${fmtDur(left)} left` : ""}</span>` +
        `<div class="qk-bar"><i style="width:${(pr * 100).toFixed(1)}%"></i></div><button class="btn ghost qk-sm" data-act="abandon">Abandon route</button>`;
    }
    const el = $("qRoute");
    if(h !== routeH){ routeH = h; el.innerHTML = h; el.hidden = !h; }
    const ah = $("qAutos"), up = !!S.perks.assist, bl = !!S.perks.foreman;
    ah.hidden = !up && !bl;
    $("qAutoUp").hidden = !up; $("qAutoBld").hidden = !bl;
    $("qAutoUp").classList.toggle("on", !!S.auto.up); $("qAutoUp").lastElementChild.textContent = S.auto.up ? "on" : "off";
    $("qAutoBld").classList.toggle("on", !!S.auto.bld); $("qAutoBld").lastElementChild.textContent = S.auto.bld ? "on" : "off";
  }
  let upKey = null, affordUps = 0;
  function refreshUps(){
    const av = route("noupg") ? [] : U.filter(u => !S.upg[u.id] && u.unlock()).sort((a, b) => a.cost - b.cost);
    const key = av.map(u => u.id).join() + route("noupg");
    if(key !== upKey){
      upKey = key;
      upsEl.innerHTML = av.length ? av.map(u => `<button class="qk-up" data-act="up:${u.id}" data-tip="u:${u.id}" aria-label="${esc(u.name)}">${u.icon}${u.badge ? `<i>${u.badge}</i>` : ""}</button>`).join("")
        : `<span class="qk-empty">${route("noupg") ? "🚫 Back to Basics: no upgrades on this route." : "New upgrades show up here as your empire grows."}</span>`;
    }
    affordUps = 0;
    upsEl.querySelectorAll(".qk-up").forEach(b => { const ok = S.ducks >= upCost(U_BY[b.dataset.act.slice(3)]); b.classList.toggle("ok", ok); if(ok) affordUps++; });
    $("qUpN").textContent = av.length ? `${affordUps} of ${av.length} affordable` : "";
    $("qBuyAll").disabled = !affordUps;
  }
  let buffH = null;
  function refreshBuffs(){
    const t = now(); let h = "";
    for(const [key, b] of Object.entries(buffs)){
      if(b.until <= t){ delete buffs[key]; C = calc(); continue; }
      h += `<span class="qk-buff ${key}">${b.icon} ${b.name} <b>${Math.ceil((b.until - t) / 1000)}s</b></span>`;
    }
    if(rain) h += `<span class="qk-buff rain">🌧️ Duck Rain · <b>${rain.caught}</b> caught</span>`;
    if(h !== buffH){ buffH = h; $("qBuffs").innerHTML = h; }
    arena.classList.toggle("frenzy", buffOn("frenzy"));
    arena.classList.toggle("storm", buffOn("storm"));
  }
  function renderAch(){
    const pct = Math.round(nAch * achPer() * 1000) / 10;
    PANELS.ach.innerHTML = `<div class="qk-head"><h4>Achievements <small>${nAch} / ${A.length} · +${pct}% production</small></h4></div>` +
      `<div class="qk-achs">${A.map(a => { const got = !!S.ach[a.id]; return `<div class="qk-ach${got ? " got" : ""}" data-tip="a:${a.id}">${got || !a.secret ? a.icon : "❔"}</div>`; }).join("")}</div>` +
      '<p class="qk-note">Every achievement adds to your production. Hover or tap one to see how to get it. Some are secret…</p>';
  }
  let wardKey = null;
  function renderWard(force){
    const key = Object.entries(WEAR).map(([slot, list]) => S[slot] + ":" + list.map(o => !o.need || o.need[1]() ? 1 : 0).join("")).join("|");
    if(key === wardKey && !force) return; wardKey = key;
    const sec = (title, slot) => `<h4>${title}</h4><div class="qk-opts">${WEAR[slot].map(o => {
      const un = !o.need || o.need[1](), on = S[slot] === o.id;
      return `<button class="qk-opt${on ? " on" : ""}${un ? "" : " lock"}" data-act="wear:${slot}:${o.id}" data-tip="w:${slot}:${o.id}" aria-label="${esc(o.name)}">` +
        (slot === "color" ? `<span class="sw" style="background:${o.sw}"></span>` : un ? o.e : "🔒") + "</button>";
    }).join("")}</div>`;
    const got = Object.values(WEAR).reduce((a, list) => a + list.filter(o => !o.need || o.need[1]()).length, 0), all = Object.values(WEAR).reduce((a, l) => a + l.length, 0);
    PANELS.ward.innerHTML = `<div class="qk-head"><h4>Wardrobe <small>${got} / ${all} unlocked</small></h4>` +
      '<button class="btn ghost qk-sm" data-act="shuffle">🎲 Surprise outfit</button></div>' +
      sec("Color", "color") + sec("Hat", "hat") + sec("Face", "face") + sec("Neck", "neck") +
      '<p class="qk-note">Purely cosmetic, deeply important. Locked items unlock as you play — hover or tap them to see how. Your duck wears it in the world view too.</p>';
  }
  function wear(slot, id, quiet){
    S[slot] = id; S.outfits++; applyLook(); renderWard(true);
    if(S.hat !== "none" || S.face !== "none" || S.color !== "classic" || S.neck !== "none") unlockAch("fashion");
    if(!quiet) say(pick(["Do I look fabulous? Be honest.", "Very chic.", "I feel like a new duck.", "Runway ready. 💅", "Is this… me?", "Stunning. Truly."]), true);
  }
  function renderStats(){
    const t = now(), feathers = S.feathersTotal;
    const rowsH = [
      ["Company", esc(S.name)],
      ["Ducks in the bank", fmt(S.ducks)],
      ["Ducks made this migration", fmt(S.earnedRun)],
      ["Ducks made all-time", fmt(S.allTime)],
      ["Ducks per second", fmt(C.dps, true) + (C.buff > 1 ? ` (×${C.buff.toFixed(2)} from buffs)` : "")],
      ["Production multiplier", "×" + (C.g < 1e4 ? C.g.toFixed(2) : fmt(C.g))],
      ["Squeeze value", fmt(clickValue(), true)],
      ...(S.perks.robot ? [["Robo-Squeezer", `${robotRate()} squeezes/s · ${fmt(robotRate() * clickValue(false), true)} ducks/s`]] : []),
      ["Contracts completed", fmt(S.jobsDone)],
      ["Flight paths completed", `${nRoutes()} / ${ROUTES.length}`],
      ["Squeezes (this migration / all-time)", `${fmt(S.clicksRun)} / ${fmt(S.clicks)}`],
      ["Ducks made by squeezing", fmt(S.clickEarned)],
      ["Best combo", S.maxCombo],
      ["Buildings owned", fmt(totalOwned())],
      ["Upgrades bought", `${Object.keys(S.upg).length} / ${U.length}`],
      ["Achievements", `${nAch} / ${A.length}`],
      ["Golden ducks caught", S.golden],
      ["Ducklings caught in Duck Rain", S.rainCaught],
      ["Geese chased off / robberies", `${S.geeseShooed} / ${S.geeseRobbed}`],
      ["Migrations", S.migrations],
      ["Golden feathers (unspent)", `${feathers} (${feathers - S.feathersSpent}) · +${pctTxt(feathers * featherPer())}%`],
      ["Plumage levels", Object.values(S.plum).reduce((a, b2) => a + b2, 0)],
      ...td.statsRows(),
      ["This migration started", fmtDur((t - S.runStart) / 1000) + " ago"],
      ["Time played", fmtDur(S.playTime)]
    ];
    $("qStatT").innerHTML = `<table class="qk-stats">${rowsH.map(([a, b]) => `<tr><td>${a}</td><td>${b}</td></tr>`).join("")}</table>`;
  }
  /* the migrate tab: the migration itself, then the feather shop in three parts (perks, plumage, flight paths) */
  let migKey = null, migSub = "perks";
  const plumOpen = () => S.migrations >= 1, routesOpen = () => S.migrations >= 2;
  function renderMig(){
    const p = pendingFeathers(), unspent = S.feathersTotal - S.feathersSpent;
    const key = [p, unspent, Object.keys(S.perks).join(), JSON.stringify(S.plum), Object.keys(S.routes).join(), S.route, S.feathersTotal, S.migrations, migSub, Math.floor(Math.log10(S.earnedRun + 1) * 2)].join("|");
    if(key === migKey) return; migKey = key;
    if((migSub === "plum" && !plumOpen()) || (migSub === "routes" && !routesOpen())) migSub = "perks";
    const nextAt = (featherBase() + 1) ** 3 * 1e9, per = featherPer();
    const subs = [["perks", "🦢 Perks"], ["plum", "🧶 Plumage", plumOpen()], ["routes", "🗺️ Flight paths", routesOpen()]];
    let body = "";
    if(migSub === "perks"){
      body = PERK_TIERS.map(([need, title], ti) => {
        const list = PERKS.filter(pk => (pk.mig || 0) === need), open = S.migrations >= need;
        return `<h4 class="qk-ptier">${title}${open ? "" : ` <small>🔒 ${S.migrations} / ${need} migrations</small>`}</h4><div class="qk-perks">${list.map(pk => {
          const own = !!S.perks[pk.id], can = open && !own && unspent >= pk.cost;
          return `<button class="qk-perk${own ? " own" : can ? " ok" : ""}${open ? "" : " lock"}" data-act="perk:${pk.id}" ${own || !can ? "disabled" : ""}><span class="ic">${open ? pk.icon : "🔒"}</span>` +
            `<span class="tx"><b>${pk.name}</b><small>${pk.desc}</small></span><span class="qk-pc">${own ? "✔ Owned" : `🪶 ${pk.cost}`}</span></button>`;
        }).join("")}</div>`;
      }).join("");
    } else if(migSub === "plum"){
      body = '<p class="qk-note">Plumage can be bought again and again — every level costs a little more.</p><div class="qk-perks">' + PLUM.map(pp => {
        const lv = pl(pp.id), max = lv >= pp.max, cost = plumCost(pp), locked = pp.need && !S.perks[pp.need];
        const can = !max && !locked && unspent >= cost;
        return `<button class="qk-perk${max ? " own" : can ? " ok" : ""}${locked ? " lock" : ""}" data-act="plum:${pp.id}" ${max || !can ? "disabled" : ""}><span class="ic">${pp.icon}</span>` +
          `<span class="tx"><b>${pp.name} <small class="qk-lv">${lv}/${pp.max}</small></b><small>${pp.desc}${locked ? ` Needs <b>${PERKS.find(x => x.id === pp.need).name}</b>.` : ""}</small>` +
          `${lv ? `<small class="qk-now">Now: ${pp.v(lv)}</small>` : ""}</span><span class="qk-pc">${max ? "✔ Max" : `🪶 ${fmt(cost)}`}</span></button>`;
      }).join("") + "</div>";
    } else {
      const cur = ROUTE_BY[S.route];
      body = `<p class="qk-note">A flight path is a migration with a twist. Taking one <b>migrates you right away</b> (collecting any feathers) and the new migration runs under its rule.
        Reach the goal for a <b>permanent reward</b> plus bonus feathers. Migrating again or abandoning ends a route; you can try it again any time.</p><div class="qk-perks">` + ROUTES.map(r => {
        const done = routeDone(r.id), on = S.route === r.id;
        return `<div class="qk-perk qk-routec${done ? " own" : ""}${on ? " cur" : ""}"><span class="ic">${r.icon}</span><span class="tx"><b>${r.name}${done ? " ✔" : ""}</b>` +
          `<small>📜 ${r.rule}</small><small>🎯 ${routeGoalText(r, routeGoal(r, S.earnedRun))}</small><small>🎁 ${r.rw} <b>+${r.fe} 🪶</b>${done ? " (reward kept forever; replaying gives no more feathers)" : ""}</small></span>` +
          `<span class="qk-pc">${on ? "<em>Flying…</em>" : `<button class="btn qk-sm" data-act="route:${r.id}" ${cur ? "disabled" : ""}>${done ? "Replay" : "Take route"}</button>`}</span></div>`;
      }).join("") + "</div>";
    }
    PANELS.mig.innerHTML = `<div class="qk-mig"><div class="qk-feather">🪶</div><h3>Migrate south</h3>
      <p>When winter comes, fly the whole flock south. You lose your ducks, buildings and upgrades, but keep achievements,
      wardrobe, perks and plumage — and you earn <b>golden feathers</b>. Every feather you have ever earned gives <b>+${pctTxt(per)}% production</b>, forever.
      Spending them in the feather shop doesn't reduce that bonus.</p>
      <div class="qk-migs"><span>Feathers earned<b>${fmt(S.feathersTotal)}</b></span><span>Bonus<b>+${pctTxt(S.feathersTotal * per)}%</b></span><span>Unspent<b>${fmt(unspent)}</b></span><span>Migrate now for<b>${fmt(p)}</b></span></div>
      <p class="qk-note">Next feather at ${nice(nextAt)} ducks made all-time (you have ${fmt(S.allTime)}).${S.featherBonus ? ` Includes ${fmt(S.featherBonus)} bonus feather${S.featherBonus === 1 ? "" : "s"} from flight paths and contracts.` : ""}</p>
      <button class="btn" data-act="migrate" ${p < 1 ? "disabled" : ""}>🧳 Migrate for ${fmt(p)} feather${p === 1 ? "" : "s"}</button></div>
      <div class="seg qk-msub">${subs.map(([id, l, open]) => `<button class="${migSub === id ? "on" : ""}" data-act="msub:${id}" ${open === false ? "disabled" : ""}>${open === false ? "🔒 " + l.slice(l.indexOf(" ") + 1) : l}</button>`).join("")}</div>
      ${!plumOpen() || !routesOpen() ? `<p class="qk-note">${!plumOpen() ? "Plumage opens after your first migration. " : ""}${!routesOpen() ? "Flight paths open after your second migration." : ""}</p>` : ""}
      ${body}`;
  }
  /* the contracts tab */
  let jobsKey = null;
  function renderJobs(force){
    const list = S.jobs.list || [], wait = Math.max(0, S.jobs.shredAt - now());
    const key = list.map(j => `${j.k}${j.n}${Math.min(j.n, Math.floor(jobProg(j)))}${j.rw}`).join() + "|" + Math.ceil(wait / 1000) + "|" + fmt(C.base);
    if(key === jobsKey && !force) return; jobsKey = key;
    if(!jobsOpen()){ PANELS.jobs.innerHTML = '<div class="qk-empty">📋 Clients will start calling once you\'ve made 500 ducks.</div>'; return; }
    PANELS.jobs.innerHTML = `<div class="qk-head"><h4>Contracts <small>${fmt(S.jobsDone)} completed${jobMult() > 1 ? ` · rewards ×${jobMult()}` : ""}</small></h4></div>
      <div class="qk-jobs">${list.map((j, idx) => {
        const pr = Math.min(j.n, jobProg(j)), done = pr >= j.n, J = JOBS[j.k];
        return `<div class="qk-job${done ? " done" : ""}"><span class="ic">${j.k === "buy" ? B[j.i].i : J.i}</span><span class="tx"><b>${J.txt(j)}</b>` +
          `<div class="qk-bar"><i style="width:${(pr / j.n * 100).toFixed(1)}%"></i></div><small>${j.k === "earn" ? nice(Math.max(0, pr)) : fmt(Math.max(0, pr))} / ${j.k === "earn" ? nice(j.n) : fmt(j.n)} · ${JOB_RW[j.rw]} ${jobRewardText(j)}</small></span>` +
          (done ? `<button class="btn qk-sm" data-act="job:${idx}">Collect</button>` : `<button class="btn ghost qk-sm qk-shred" data-act="shred:${idx}" ${wait ? "disabled" : ""} title="Swap this contract for a new one">${wait ? Math.ceil(wait / 1000) + "s" : "🗑️"}</button>`) + "</div>";
      }).join("")}</div>
      <p class="qk-note">Finish a contract and collect its reward. 🗑️ swaps one you don't like for a new one (once a minute). New contracts are sized for your empire right now; migrating brings a fresh set.</p>`;
  }
  function showTab(id){
    tab = id;
    root.querySelectorAll(".qk-tabs button").forEach(b => b.classList.toggle("on", b.dataset.tab === id));
    for(const [key, el] of Object.entries(PANELS)) el.hidden = key !== id;
    if(id === "ach") renderAch();
    if(id === "ward") renderWard(true);
    if(id === "stats") renderStats();
    if(id === "mig"){ migKey = null; renderMig(); }
    if(id === "jobs") renderJobs(true);
  }
  let mtab = "duck";
  function setMTab(id){
    mtab = id; qk.dataset.m = id;
    qk.querySelectorAll(".qk-mtabs button").forEach(b => b.classList.toggle("on", b.dataset.mtab === id));
    if(PANELS[id]) showTab(id);
    tipTarget = null; renderTip();
    const top = qk.getBoundingClientRect().top;
    if(top < 0) window.scrollBy(0, top - 8);
  }
  function refreshAll(){
    upKey = null; rows.forEach(r => r.state = ""); refreshShop(); showTab(tab);
    $("qName").textContent = S.name; applyLook();
  }

  /* ================= tooltips (one element, event delegation) ================= */
  let tipTarget = null, touchTip = false, tipHide = 0, armedUp = null;
  function tipHTML(spec){
    const [type, a, b] = spec.split(":");
    if(type === "t") return td.tip(a, b);
    if(type === "u"){
      const u = U_BY[a]; if(!u) return "";
      const c = upCost(u);
      return `<b>${u.icon} ${esc(u.name)}</b><div class="qk-tc ${S.ducks >= c ? "ok" : "no"}">🦆 ${fmt(c)}</div><p>${u.desc}</p>${u.f ? `<p class="f">“${esc(u.f)}”</p>` : ""}<small>${touchTip ? "Tap again to buy" : "Click to buy"}</small>`;
    }
    if(type === "x"){
      if(a === "autoup") return `<b>🗂️ Auto-upgrades</b><p>Your Executive Assistant buys every upgrade you can afford, cheapest first, about once a second.</p><small>Click to switch on or off</small>`;
      if(a === "autobld") return `<b>👷 Auto-buildings</b><p>Your Foreman keeps buying whichever building pays for itself soonest (counting the time to save up for it).</p><small>Click to switch on or off</small>`;
    }
    if(type === "b"){
      const i = +a, bb = B[i];
      if(i > S.seen && !S.owned[i]) return `<b>❓ ???</b><p>Keep growing to discover this building.</p>`;
      const each = C.per[i] * C.g * C.buff, tot = each * S.owned[i];
      return `<b>${bb.i} ${bb.n}</b> <small>· ${S.owned[i]} owned</small><p class="f">“${bb.f}”</p>` +
        `<p>Each makes <b>${fmt(each, true)}</b> ducks/s.` + (S.owned[i] ? `<br>${S.owned[i]} make <b>${fmt(tot, true)}</b> ducks/s (${!C.dps ? 0 : tot / C.dps < 0.01 ? "<1" : Math.round(tot / C.dps * 100)}% of total).` : "") + "</p>";
    }
    if(type === "a"){
      const x = A_BY[a]; if(!x) return ""; const got = S.ach[a];
      return `<b>${got || !x.secret ? x.icon + " " + x.name : "❔ Secret achievement"}</b><p>${got || !x.secret ? x.desc : "???"}</p>` +
        (got ? `<small>✔ Unlocked ${new Date(got).toLocaleDateString()}</small>` : "<small>Locked</small>");
    }
    if(type === "w"){
      const o = (WEAR[a] || []).find(x => x.id === b); if(!o) return "";
      const un = !o.need || o.need[1]();
      return `<b>${o.name}</b><p>${un ? (S[a] === o.id ? "Wearing it." : touchTip ? "Tap to wear." : "Click to wear.") : "🔒 " + o.need[0]}</p>`;
    }
    return "";
  }
  /* mouse: the tip follows the pointer. touch: a tap shows it above the finger for a few seconds
     (buildings get none, a tap buys them; upgrades need a second tap to buy, see the click handler) */
  function moveTip(e){
    touchTip = e.pointerType === "touch";
    if(touchTip && e.type !== "pointerdown") return;
    let t = e.target.closest ? e.target.closest("[data-tip]") : null;
    if(touchTip && t && t.dataset.tip.startsWith("b:")) t = null;
    if(t !== tipTarget){ tipTarget = t; renderTip(); }
    if(!tipTarget) return;
    const w = tipEl.offsetWidth, h = tipEl.offsetHeight;
    let x = e.clientX + 16, y = e.clientY + 16;
    if(touchTip){
      x = clamp(e.clientX - w / 2, 8, window.innerWidth - w - 8); y = e.clientY - h - 30;
      if(y < 8) y = e.clientY + 34;
      clearTimeout(tipHide); tipHide = k.timeout(() => { tipTarget = null; armedUp = null; renderTip(); }, 3500);
    } else {
      if(x + w > window.innerWidth - 8) x = e.clientX - w - 16;
      if(y + h > window.innerHeight - 8) y = e.clientY - h - 12;
    }
    tipEl.style.left = Math.max(8, x) + "px"; tipEl.style.top = Math.max(8, y) + "px";
  }
  function renderTip(){
    if(!tipTarget || !tipTarget.isConnected){ tipTarget = null; tipEl.classList.remove("on"); return; }
    const h = tipHTML(tipTarget.dataset.tip);
    if(!h){ tipEl.classList.remove("on"); return; }
    if(tipEl.innerHTML !== h) tipEl.innerHTML = h;
    tipEl.classList.add("on");
  }
  k.on(root, "pointermove", moveTip);
  k.on(root, "pointerdown", moveTip);
  k.on(root, "pointerleave", e => { if(e.pointerType === "touch") return; tipTarget = null; renderTip(); });

  /* ================= input ================= */
  k.on(duckBtn, "pointerdown", e => { e.preventDefault(); const [x, y] = arenaXY(e); squeeze(x, y); });
  k.on(window, "keydown", e => {
    if(e.code !== "Space" || e.repeat || modalOpen()) return;
    const tg = e.target;
    if(tg && tg.closest && tg !== duckBtn && tg.closest("input,textarea,select,button")) return;
    e.preventDefault();
    const r = duckBtn.getBoundingClientRect(), ar = arena.getBoundingClientRect();
    squeeze(r.left - ar.left + r.width / 2 + rand(-40, 40), r.top - ar.top + r.height * 0.4 + rand(-30, 30));
  });
  k.on(root, "click", e => {
    const btn = e.target.closest("button"); if(btn && btn !== duckBtn) btn.blur();
    const el = e.target.closest("[data-act]"); if(!el || el.disabled) return;
    const [act, a, b] = el.dataset.act.split(":");
    if(act === "up" && touchTip && armedUp !== a){ armedUp = a; return; }   // first tap shows what it does
    armedUp = null;
    if(act === "bld") buyBuilding(+a);
    else if(act === "mtab") setMTab(a);
    else if(act === "td") td.act(a, b);
    else if(act === "siege"){
      if(getComputedStyle($("qMTabs")).display !== "none") setMTab("siege");
      else $("qTD").scrollIntoView({behavior:"smooth", block:"start"});
    }
    else if(act === "up"){ if(buyUpgrade(a)){ upgSnd(); refreshShop(); checkAch(); } else sound.tone(180, .08, "square", .025); }
    else if(act === "buyall") buyAll();
    else if(act === "tab") showTab(a);
    else if(act === "news"){ S.newsClicks++; nextNews(); }
    else if(act === "name") rename();
    else if(act === "migrate") migrate();
    else if(act === "route") migrate(a);
    else if(act === "abandon"){
      const r = ROUTE_BY[S.route];
      if(r && confirm(`Abandon the ${r.name} route? Its rule stops right away and this migration carries on normally (no reward).`)){ failRoute("abandoned"); fx(`🛬 ${r.name} abandoned.`, null); }
    }
    else if(act === "msub"){ migSub = a; renderMig(); }
    else if(act === "perk"){
      const pk = PERKS.find(x => x.id === a);
      if(pk && !S.perks[a] && S.migrations >= (pk.mig || 0) && S.feathersTotal - S.feathersSpent >= pk.cost){
        S.perks[a] = 1; S.feathersSpent += pk.cost; upgSnd(); C = calc(); migKey = null; renderMig(); refreshShop(); newJobs(false); checkAch(); save();
      }
    }
    else if(act === "plum"){
      const pp = PLUM_BY[a];
      if(pp && pl(a) < pp.max && (!pp.need || S.perks[pp.need]) && S.feathersTotal - S.feathersSpent >= plumCost(pp)){
        S.feathersSpent += plumCost(pp); S.plum[a] = pl(a) + 1; upgSnd(); C = calc(); migKey = null; renderMig(); refreshShop(); checkAch(); save();
      } else sound.tone(180, .08, "square", .025);
    }
    else if(act === "auto"){ S.auto[a] = !S.auto[a]; sfx.click(); refreshRoute(); }
    else if(act === "job") collectJob(+a);
    else if(act === "shred") shredJob(+a);
    else if(act === "wear"){
      const o = (WEAR[a] || []).find(x => x.id === b);
      if(!o || (o.need && !o.need[1]())){ sound.tone(180, .08, "square", .025); return; }
      wear(a, b); sfx.click();
    }
    else if(act === "shuffle"){
      for(const [slot, list] of Object.entries(WEAR)){ const un = list.filter(o => !o.need || o.need[1]()); S[slot] = pick(un).id; }
      wear("color", S.color); sfx.click();
    }
    else if(act === "close") $("qModal").classList.remove("on");
    else if(act === "world") toggleWorld();
    else if(act === "wipe"){
      if(!confirm("Erase all Quackonomics progress (ducks, feathers, achievements, wardrobe)? This cannot be undone.")) return;
      wiped = true; store.set("quack", null); open("quack");
    }
    renderTip();
  });

  /* ================= duck world =================
   * A side-scrolling strip above the game: a duck strolls past headquarters and one district per building type,
   * with up to 18 drawn copies per district (the sign shows the real count). It loops forever, has a day/night cycle,
   * can be dragged to look around, and pans to newly bought buildings. All coordinates are CSS pixels. */
  const TAU = Math.PI * 2, WH = 190, GY = 140;            // canvas height, y where buildings stand
  const SPACING = [24, 58, 86, 74, 70, 84, 74, 80, 52, 46, 54, 60, 58, 74, 60, 62, 70];
  const SIGN_W = 58, HQ_W = 200, DAY_LEN = 360;
  const EMOJI_FONT = "'Segoe UI Emoji','Apple Color Emoji','Noto Color Emoji',sans-serif";
  const W_LINES = [
    ["Morning, interns! 👋", "Keep up the squeezing, team!", "Who wants a promotion? …Anyone?"],
    ["Bubbles! 🫧", "Ahh, bath foam.", "Ducks just appear in there. Spooky."],
    ["Hello, frogs!", "Mind the lily pads.", "Pond life is the good life."],
    ["Smells like fresh rubber.", "Moo? No. Quack.", "The harvest looks squeaky this year."],
    ["Watch out for falling squeak!", "Hard hats on! 👷", "There's more rubber down there."],
    ["Bread break in five minutes!", "Conveyor go brrr.", "Quality control: approved. Quack."],
    ["Interest rates are quacktastic.", "Too big to squeak!", "Deposit one duck, withdraw one duck."],
    ["All hail the Great Squeaker. 🙏", "So shiny…", "Peaceful in here."],
    ["Abracaduckra! ✨", "Please don't turn me into a frog.", "Nice hat, wizard."],
    ["Is that… me? 😳", "Clone #4,213, looking sharp.", "They're getting more yellow."],
    ["To the Moon! 🚀", "T-minus squeak.", "Bring back bread. Moon bread."],
    ["Is it tomorrow yet?", "I've been here before. Or will have been.", "Tick tock, quack o'clock."],
    ["I'm here. And also not here.", "Don't look! Okay, look.", "Spooky quacks at a distance."],
    ["Hello, other me!", "It's very loud in there.", "Wipe your feet, interdimensional ducks."],
    ["Hello, AI. Please be nice.", "It said \"quack\" at me. Ominously.", "Beep boop quack."],
    ["Don't look straight at it!", "Warm, squeaky starlight. 🌟", "Twinkle, twinkle, little duck."],
    ["Did it just… go off again?", "Where do all these ducks come from? Oh.", "Mind the cosmic foam."]
  ];
  const HQ_LINES = ["Home sweet HQ. 🏠", "Back at headquarters!", "Another lap around the empire."];
  const SHIRTS = ["#3b82f6", "#ef4444", "#22c55e", "#a855f7", "#f97316"];
  const hash = n => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
  const mixA = (a, b, p) => a.map((v, i) => Math.round(v + (b[i] - v) * p));
  const rgb = a => `rgb(${a[0]},${a[1]},${a[2]})`;
  const easeBack = p => 1 + 2.7 * (p - 1) ** 3 + 1.7 * (p - 1) ** 2;
  const shownN = n => n <= 10 ? n : Math.min(18, 10 + Math.floor(Math.log2(n / 10) * 3));

  const wcv = $("qWorldCv"), wc = wcv.getContext("2d"), wStart = performance.now() / 1000;
  let wW = 0, wDpr = 1, wKey = "", wLayout = {ds: [], L: 800}, wShown = null;
  const popAt = B.map(() => -9), popFrom = B.map(() => 0);
  let duckW = 70, duckTotal = 0, camOff = 0, camGoal = 0, lastPan = -1e9, drag = null;
  let wHere = undefined, wInfo = null, wBubble = null, hopAt = -9, glows = [];

  function duckColor(t){
    if(S.color === "rainbow") return `hsl(${t * 70 % 360},90%,65%)`;
    if(S.color === "galaxy") return `hsl(${265 + Math.sin(t * 1.5) * 35},75%,${55 + Math.sin(t * 3) * 8}%)`;
    const o = COLORS.find(x => x.id === S.color);
    return o ? o.wc || o.sw : "#ffd43b";
  }
  /* a small side-view duck; (x, y) is the middle of its body, it faces right unless flip */
  function miniDuck(c, x, y, s, col, flip){
    c.save(); c.translate(x, y); c.scale(flip ? -s : s, s);
    c.fillStyle = col || "#ffd43b";
    c.beginPath(); c.ellipse(0, 0, 9, 6, 0, 0, TAU); c.fill();
    c.beginPath(); c.moveTo(-8, -2); c.lineTo(-12, -5); c.lineTo(-7, 1); c.fill();
    c.beginPath(); c.arc(6, -7, 5, 0, TAU); c.fill();
    c.fillStyle = "#ff8c1a"; c.beginPath(); c.moveTo(10, -8.5); c.lineTo(15.5, -6.5); c.lineTo(10, -4.8); c.fill();
    c.fillStyle = "#111"; c.beginPath(); c.arc(7.6, -8, 1.15, 0, TAU); c.fill();
    c.restore();
  }
  const glow = (x, y, r, col) => glows.push([x, y, r, col]);
  function roof(c, cx, y, hw, h, col){
    c.fillStyle = col; c.beginPath(); c.moveTo(cx - hw - 4, y + 1);
    c.quadraticCurveTo(cx - hw * 0.35, y - h * 0.25, cx, y - h); c.quadraticCurveTo(cx + hw * 0.35, y - h * 0.25, cx + hw + 4, y + 1);
    c.closePath(); c.fill();
  }
  function fade(c, a, fn){ c.globalAlpha = clamp(a, 0, 1); fn(); c.globalAlpha = 1; }

  /* one drawing per building type: (context, left x of the slot, ground y, time in s, copy index) */
  const DRAW = [
    (c, x, g, t, j) => {   // Squeaky Intern
      const cx = x + 12 + Math.sin(t * 0.8 + j * 1.7) * 5, ph = Math.sin(t * 7 + j);
      c.strokeStyle = "#334155"; c.lineWidth = 2.4; c.lineCap = "round";
      c.beginPath(); c.moveTo(cx - 2, g - 10); c.lineTo(cx - 2 + ph * 3, g - 1); c.moveTo(cx + 2, g - 10); c.lineTo(cx + 2 - ph * 3, g - 1); c.stroke();
      c.fillStyle = SHIRTS[j % 5]; rrect(c, cx - 5, g - 22, 10, 13, 3); c.fill();
      c.fillStyle = "#f2c9a0"; c.beginPath(); c.arc(cx, g - 27, 4.5, 0, TAU); c.fill();
      c.fillStyle = "#1f2937"; c.fillRect(cx - 6, g - 33, 12, 2.5); c.fillRect(cx - 3, g - 35.5, 6, 3);
      if(j % 3 === 0) miniDuck(c, cx + 6, g - 15, .45);
    },
    (c, x, g, t, j) => {   // Bathtub
      const l = x + 5, w = 48, top = g - 24;
      c.fillStyle = "#cbd5e1"; c.beginPath(); c.arc(l + 8, g - 3, 3, 0, TAU); c.arc(l + w - 8, g - 3, 3, 0, TAU); c.fill();
      c.fillStyle = "#7dd3fc"; c.beginPath(); c.ellipse(l + w / 2, top + 1, w / 2 - 2, 4, 0, 0, TAU); c.fill();
      miniDuck(c, l + w / 2 + Math.sin(t * 1.3 + j) * 12, top - 1 + Math.sin(t * 3 + j), .55, null, Math.cos(t * 1.3 + j) < 0);
      c.fillStyle = "#f8fafc"; c.beginPath(); c.moveTo(l, top); c.lineTo(l + w, top);
      c.quadraticCurveTo(l + w, g - 4, l + w - 10, g - 5); c.lineTo(l + 10, g - 5); c.quadraticCurveTo(l, g - 4, l, top); c.fill();
      c.fillStyle = "#e2e8f0"; c.fillRect(l - 2, top - 2, w + 4, 3);
      c.fillStyle = "#94a3b8"; c.fillRect(l + w - 3, top - 11, 3, 10); c.fillRect(l + w - 9, top - 11, 8, 3);
      c.fillStyle = "#fff";
      for(let b = 0; b < 4; b++){
        const p = (t * 0.6 + b * 0.25 + j * 0.13) % 1;
        fade(c, 1 - p, () => { c.beginPath(); c.arc(l + 10 + b * 10 + Math.sin(p * 6 + b) * 3, top - 2 - p * 26, 2 + b % 2, 0, TAU); c.fill(); });
      }
    },
    (c, x, g, t, j) => {   // Duck Pond
      const cx = x + 43, cy = g - 7;
      c.fillStyle = "#3f8f3f"; c.beginPath(); c.ellipse(cx, cy, 40, 10, 0, 0, TAU); c.fill();
      c.fillStyle = "#38bdf8"; c.beginPath(); c.ellipse(cx, cy, 36, 8, 0, 0, TAU); c.fill();
      c.strokeStyle = "#fff"; c.lineWidth = 1;
      for(let r = 0; r < 2; r++){
        const p = (t * 0.5 + r * 0.5 + j * 0.3) % 1;
        fade(c, (1 - p) * 0.6, () => { c.beginPath(); c.ellipse(cx - 12 + r * 20, cy, 4 + p * 12, 1 + p * 3, 0, 0, TAU); c.stroke(); });
      }
      c.fillStyle = "#22c55e"; c.beginPath(); c.moveTo(cx + 20, cy + 2); c.ellipse(cx + 20, cy + 2, 6, 2.2, 0, 0.4, TAU - 0.4); c.closePath(); c.fill();
      miniDuck(c, cx + Math.sin(t * 0.7 + j) * 22, cy - 3, .6, null, Math.cos(t * 0.7 + j) < 0);
      for(let r = 0; r < 3; r++){
        const rx = x + 6 + r * 4, sw = Math.sin(t * 2 + r + j) * 3;
        c.strokeStyle = "#4d7c0f"; c.lineWidth = 2; c.beginPath(); c.moveTo(rx, cy + 3); c.quadraticCurveTo(rx, cy - 10, rx + sw, cy - 20 - r * 2); c.stroke();
        c.fillStyle = "#78350f"; rrect(c, rx + sw - 1.5, cy - 26 - r * 2, 3, 7, 1.5); c.fill();
      }
    },
    (c, x, g, t, j) => {   // Quack Farm
      const l = x + 3, w = 38, h = 26, m = l + w / 2;
      c.fillStyle = "#b91c1c"; c.fillRect(l, g - h, w, h);
      c.fillStyle = "#7f1d1d"; c.beginPath(); c.moveTo(l - 4, g - h); c.lineTo(m, g - h - 16); c.lineTo(l + w + 4, g - h); c.fill();
      c.fillStyle = "#fef3c7"; c.fillRect(m - 8, g - 16, 16, 16);
      c.beginPath(); c.arc(m, g - h - 4, 3.5, 0, TAU); c.fill();
      c.strokeStyle = "#b91c1c"; c.lineWidth = 2; c.beginPath(); c.moveTo(m - 8, g - 16); c.lineTo(m + 8, g); c.moveTo(m + 8, g - 16); c.lineTo(m - 8, g); c.stroke();
      c.lineWidth = 1.6;
      for(let s = 0; s < 6; s++){
        const sx = l + w + 6 + s * 5, sw = Math.sin(t * 1.6 + s * 0.7 + j) * 2.5;
        c.strokeStyle = "#ca8a04"; c.beginPath(); c.moveTo(sx, g); c.quadraticCurveTo(sx, g - 10, sx + sw, g - 18); c.stroke();
        c.fillStyle = "#facc15"; c.beginPath(); c.ellipse(sx + sw, g - 21, 1.8, 4, sw * 0.08, 0, TAU); c.fill();
      }
    },
    (c, x, g, t, j) => {   // Rubber Mine
      const cx = x + 30;
      c.fillStyle = "#78716c"; c.beginPath(); c.ellipse(cx, g, 32, 30, 0, Math.PI, TAU); c.fill();
      c.fillStyle = "#57534e"; c.beginPath(); c.ellipse(cx - 14, g - 16, 7, 4, 0, 0, TAU); c.fill();
      c.beginPath(); c.ellipse(cx + 15, g - 22, 5, 3, 0, 0, TAU); c.fill();
      c.fillStyle = "#1c1917"; c.beginPath(); c.moveTo(cx - 10, g); c.lineTo(cx - 10, g - 12); c.arc(cx, g - 12, 10, Math.PI, TAU); c.lineTo(cx + 10, g); c.fill();
      c.strokeStyle = "#92400e"; c.lineWidth = 3; c.beginPath(); c.moveTo(cx - 11, g); c.lineTo(cx - 11, g - 17); c.lineTo(cx + 11, g - 17); c.lineTo(cx + 11, g); c.stroke();
      c.fillStyle = "#fbbf24"; c.fillRect(cx + 12, g - 22, 3, 4); glow(cx + 13.5, g - 20, 14, "255,200,80");
      c.strokeStyle = "#44403c"; c.lineWidth = 1.5; c.beginPath(); c.moveTo(cx - 8, g - 1); c.lineTo(x + 68, g - 1); c.stroke();
      const kx = cx - 6 + (Math.sin(t * 0.6 + j * 2) + 1) / 2 * 30;
      c.fillStyle = "#fde047"; c.beginPath(); c.arc(kx + 5, g - 10, 3, 0, TAU); c.arc(kx + 11, g - 10.5, 3, 0, TAU); c.fill();
      c.fillStyle = "#57534e"; c.fillRect(kx, g - 10, 16, 7);
      c.fillStyle = "#1c1917"; c.beginPath(); c.arc(kx + 4, g - 2, 2, 0, TAU); c.arc(kx + 12, g - 2, 2, 0, TAU); c.fill();
    },
    (c, x, g, t, j) => {   // Duck Factory
      const l = x + 4, w = 60, h = 26;
      c.fillStyle = "#64748b"; c.fillRect(l + 44, g - h - 24, 8, 24);
      c.fillStyle = "#475569"; c.fillRect(l, g - h, w, h);
      c.fillStyle = "#334155"; c.beginPath(); c.moveTo(l, g - h); for(let s = 0; s < 3; s++){ c.lineTo(l + s * 20, g - h - 10); c.lineTo(l + s * 20 + 20, g - h); } c.fill();
      for(let s = 0; s < 3; s++){ c.fillStyle = "#fde68a"; c.fillRect(l + 6 + s * 19, g - h + 6, 10, 7); glow(l + 11 + s * 19, g - h + 9, 10, "253,230,138"); }
      c.fillStyle = "#1e293b"; c.fillRect(l + 24, g - 12, 12, 12);
      for(let s = 0; s < 4; s++){
        const p = (t * 0.35 + s * 0.25 + j * 0.17) % 1;
        c.fillStyle = `rgba(226,232,240,${(0.55 * (1 - p)).toFixed(3)})`;
        c.beginPath(); c.arc(l + 48 + p * 14 + Math.sin(p * 5) * 3, g - h - 26 - p * 34, 3 + p * 7, 0, TAU); c.fill();
      }
      c.fillStyle = "#1f2937"; c.fillRect(l + w - 2, g - 5, 24, 4);
      for(let s = 0; s < 2; s++) miniDuck(c, l + w + 1 + (t * 0.5 + s * 0.5) % 1 * 20, g - 8, .32);
    },
    (c, x, g, t, j) => {   // Duck Bank
      const l = x + 6, w = 56;
      c.fillStyle = "#d6d3d1"; c.fillRect(l - 3, g - 4, w + 6, 4); c.fillRect(l, g - 7, w, 3);
      c.fillStyle = "#f5f5f4"; for(let s = 0; s < 5; s++) c.fillRect(l + 3 + s * 11, g - 33, 6, 26);
      c.fillStyle = "#e7e5e4"; c.fillRect(l, g - 37, w, 4);
      c.fillStyle = "#d6d3d1"; c.beginPath(); c.moveTo(l - 3, g - 37); c.lineTo(l + w / 2, g - 52); c.lineTo(l + w + 3, g - 37); c.fill();
      c.fillStyle = "#ca8a04"; c.beginPath(); c.arc(l + w / 2, g - 42, 4, 0, TAU); c.fill();
      for(let s = 0; s < 2; s++){
        const p = (t * 0.45 + s * 0.5 + j * 0.3) % 1;
        c.fillStyle = "#facc15";
        fade(c, 1 - p * p, () => { c.beginPath(); c.ellipse(l + w / 2 + (s ? 14 : -14) * p, g - 56 - p * 16, 3 * Math.abs(Math.cos(t * 5 + s)) + 0.4, 3, 0, 0, TAU); c.fill(); });
      }
    },
    (c, x, g, t, j) => {   // Temple of the Duck
      const cx = x + 38;
      c.fillStyle = "#7c2d12"; c.fillRect(cx - 26, g - 6, 52, 6);
      c.fillStyle = "#b45309"; c.fillRect(cx - 20, g - 30, 40, 24);
      c.fillStyle = "#1c1917"; c.fillRect(cx - 9, g - 24, 18, 18);
      roof(c, cx, g - 30, 26, 10, "#9a3412");
      c.fillStyle = "#b45309"; c.fillRect(cx - 12, g - 47, 24, 10);
      roof(c, cx, g - 47, 18, 9, "#9a3412");
      glow(cx, g - 14, 16 + 8 * Math.sin(t * 2 + j), "250,204,21");
      miniDuck(c, cx - 1, g - 12, .55, "#facc15");
      c.fillStyle = "#facc15"; c.beginPath(); c.arc(cx, g - 60, 2.6, 0, TAU); c.fill();
    },
    (c, x, g, t, j) => {   // Wizard Tower
      const cx = x + 24, h = 54 + j % 3 * 6;
      c.fillStyle = "#6b7280"; c.beginPath(); c.moveTo(cx - 10, g); c.lineTo(cx - 8, g - h); c.lineTo(cx + 8, g - h); c.lineTo(cx + 10, g); c.fill();
      c.strokeStyle = "rgba(0,0,0,.18)"; c.lineWidth = 1; c.beginPath();
      for(let y = g - 8; y > g - h; y -= 8){ c.moveTo(cx - 9, y); c.lineTo(cx + 9, y); } c.stroke();
      c.fillStyle = "#6d28d9"; c.beginPath(); c.moveTo(cx - 13, g - h); c.lineTo(cx + 2 + Math.sin(t + j) * 2, g - h - 26); c.lineTo(cx + 13, g - h); c.fill();
      c.fillStyle = "#fde047"; c.beginPath(); c.arc(cx - 3, g - h - 7, 1.3, 0, TAU); c.fill(); c.beginPath(); c.arc(cx + 4, g - h - 13, 1.1, 0, TAU); c.fill();
      c.fillStyle = "#c4b5fd"; fade(c, .7 + .3 * Math.sin(t * 3 + j), () => { rrect(c, cx - 3, g - h + 10, 6, 9, 3); c.fill(); });
      glow(cx, g - h + 14, 12, "196,181,253");
      c.fillStyle = "#1f2937"; c.beginPath(); c.moveTo(cx - 5, g); c.lineTo(cx - 5, g - 9); c.arc(cx, g - 9, 5, Math.PI, TAU); c.lineTo(cx + 5, g); c.fill();
      c.fillStyle = "#f0abfc";
      for(let s = 0; s < 3; s++){
        const a = t * 2 + s * 2.1 + j;
        fade(c, .6 + .4 * Math.sin(a * 3), () => { c.beginPath(); c.arc(cx + Math.cos(a) * 18, g - h + 4 + Math.sin(a) * 6, 1.8, 0, TAU); c.fill(); });
      }
    },
    (c, x, g, t, j) => {   // Cloning Vat
      const cx = x + 22, top = g - 48;
      c.fillStyle = "#475569"; c.fillRect(cx - 13, g - 7, 26, 7); c.fillRect(cx - 12, top - 6, 24, 6);
      c.fillStyle = "rgba(74,222,128,.55)"; c.fillRect(cx - 10, top + 6, 20, g - 13 - top);
      glow(cx, g - 26, 20, "74,222,128");
      miniDuck(c, cx, g - 24 + Math.sin(t * 1.5 + j) * 2, .7, "rgba(253,224,71,.85)");
      c.fillStyle = "#fff";
      for(let s = 0; s < 3; s++){ const p = (t * .7 + s / 3 + j * .2) % 1; fade(c, .7, () => { c.beginPath(); c.arc(cx - 6 + s * 6, g - 9 - p * (g - 17 - top), 1.4, 0, TAU); c.fill(); }); }
      c.strokeStyle = "rgba(255,255,255,.4)"; c.lineWidth = 1.5; c.strokeRect(cx - 10, top, 20, g - 7 - top);
      c.fillStyle = "rgba(255,255,255,.25)"; c.fillRect(cx - 8, top + 3, 2.5, g - 14 - top);
      c.fillStyle = Math.sin(t * 4 + j) > 0 ? "#ef4444" : "#7f1d1d"; c.beginPath(); c.arc(cx, top - 8, 2, 0, TAU); c.fill();
    },
    (c, x, g, t, j) => {   // Duck Rocket: sits on the pad, launches every 24 s, then a new one is rolled out
      const cx = x + 24, ph = (t + j * 5.3) % 24;
      c.fillStyle = "#52525b"; c.fillRect(cx - 16, g - 4, 32, 4);
      c.strokeStyle = "#a1a1aa"; c.lineWidth = 2; c.beginPath(); c.moveTo(cx + 14, g - 4); c.lineTo(cx + 14, g - 46); c.moveTo(cx + 14, g - 30); c.lineTo(cx + 7, g - 30); c.stroke();
      if(ph > 17.4 && ph < 21){
        c.fillStyle = "#e5e7eb";
        for(let s = 0; s < 3; s++) fade(c, .7 - (ph - 17.4) / 5, () => { c.beginPath(); c.arc(cx - 12 + s * 12, g - 5, 5 + (ph - 17.4) * 3, 0, TAU); c.fill(); });
      }
      if(ph > 22) return;
      const by = g - 6 - (ph > 18 ? (ph - 18) ** 2 * 18 : 0), sc = ph < 0.5 ? easeBack(ph * 2) : 1;
      c.save(); c.translate(cx, by); c.scale(sc, sc);
      if(ph > 17.4){
        const fl = 8 + Math.random() * 6;
        c.fillStyle = "#f97316"; c.beginPath(); c.moveTo(-5, 0); c.lineTo(0, fl + 4); c.lineTo(5, 0); c.fill();
        c.fillStyle = "#fde047"; c.beginPath(); c.moveTo(-3, 0); c.lineTo(0, fl * .6); c.lineTo(3, 0); c.fill();
        glow(cx, by + 6, 24, "251,146,60");
      }
      c.fillStyle = "#ef4444";
      c.beginPath(); c.moveTo(-6, -10); c.lineTo(-11, 0); c.lineTo(-6, 0); c.fill();
      c.beginPath(); c.moveTo(6, -10); c.lineTo(11, 0); c.lineTo(6, 0); c.fill();
      c.fillStyle = "#f8fafc"; c.beginPath(); c.moveTo(-6, 0); c.lineTo(-6, -30); c.quadraticCurveTo(0, -46, 6, -30); c.lineTo(6, 0); c.fill();
      c.fillStyle = "#ef4444"; c.beginPath(); c.moveTo(-4.4, -35); c.quadraticCurveTo(0, -45, 4.4, -35); c.fill();
      c.fillStyle = "#38bdf8"; c.beginPath(); c.arc(0, -22, 3.2, 0, TAU); c.fill();
      c.fillStyle = "#facc15"; c.beginPath(); c.arc(0, -21.5, 1.6, 0, TAU); c.fill();
      c.restore();
    },
    (c, x, g, t, j) => {   // Time Machine (its clock runs backwards, obviously)
      const cx = x + 28, cy = g - 30;
      c.fillStyle = "#92400e"; c.fillRect(cx - 12, g - 14, 24, 14); c.fillRect(cx - 3, cy + 10, 6, 8);
      c.fillStyle = "#b45309"; c.fillRect(cx - 15, g - 16, 30, 3);
      c.strokeStyle = "rgba(56,189,248,.75)"; c.lineWidth = 1.5;
      for(let r = 0; r < 2; r++){ c.beginPath(); c.ellipse(cx, cy, 22, 6, t * (r ? -1.3 : 1.1) + j, 0, TAU); c.stroke(); }
      c.fillStyle = "#fbbf24"; c.beginPath(); c.arc(cx, cy, 13, 0, TAU); c.fill();
      c.fillStyle = "#fffbeb"; c.beginPath(); c.arc(cx, cy, 10.5, 0, TAU); c.fill();
      c.strokeStyle = "#1f2937"; c.lineWidth = 1.6; c.lineCap = "round";
      const a1 = -t * 4 + j, a2 = -t * 0.4 + j;
      c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + Math.cos(a1) * 8, cy + Math.sin(a1) * 8); c.moveTo(cx, cy); c.lineTo(cx + Math.cos(a2) * 5, cy + Math.sin(a2) * 5); c.stroke();
      glow(cx, cy, 24, "56,189,248");
    },
    (c, x, g, t, j) => {   // Quantum Quacker
      const cx = x + 28, cy = g - 30;
      c.fillStyle = "#334155"; c.beginPath(); c.moveTo(cx - 12, g); c.lineTo(cx - 7, g - 12); c.lineTo(cx + 7, g - 12); c.lineTo(cx + 12, g); c.fill();
      c.lineWidth = 1.2;
      for(let r = 0; r < 3; r++){
        const rot = r * Math.PI / 3 + t * 0.3, a = t * 3 + r * 2 + j, ex = Math.cos(a) * 20, ey = Math.sin(a) * 6;
        c.strokeStyle = "rgba(167,139,250,.8)"; c.beginPath(); c.ellipse(cx, cy, 20, 6, rot, 0, TAU); c.stroke();
        c.fillStyle = "#c4b5fd"; c.beginPath(); c.arc(cx + ex * Math.cos(rot) - ey * Math.sin(rot), cy + ex * Math.sin(rot) + ey * Math.cos(rot), 2, 0, TAU); c.fill();
      }
      const q = Math.sin(t * 9 + j * 3) > 0.6 ? 4 : 0;
      fade(c, .55, () => miniDuck(c, cx - 3 + q, cy + 3, .6));
      fade(c, .55, () => miniDuck(c, cx + 3 - q, cy + 3, .6, null, true));
      glow(cx, cy, 20, "167,139,250");
    },
    (c, x, g, t, j) => {   // Duckiverse Portal
      const cx = x + 28, cy = g - 28;
      c.fillStyle = "#57534e"; c.beginPath(); c.ellipse(cx, cy, 17, 27, 0, 0, TAU); c.fill();
      c.save(); c.beginPath(); c.ellipse(cx, cy, 13, 23, 0, 0, TAU); c.clip();
      c.fillStyle = "#4c1d95"; c.fillRect(cx - 14, cy - 24, 28, 48);
      c.translate(cx, cy); c.scale(.56, 1); c.lineWidth = 3;
      for(let s = 0; s < 6; s++){ c.strokeStyle = s % 2 ? "#a855f7" : "#22d3ee"; c.beginPath(); c.arc(0, 0, 3 + s * 3.8, t * 3 + s, t * 3 + s + 2.6); c.stroke(); }
      c.restore();
      glow(cx, cy, 26, "168,85,247");
      c.fillStyle = "#44403c"; c.fillRect(cx - 14, g - 4, 28, 4);
      const p = (t * 0.4 + j * 0.37) % 1;
      fade(c, Math.min(1, p * 4) * (1 - p), () => miniDuck(c, cx + 6 + p * 36, g - 6, .5));
    },
    (c, x, g, t, j) => {   // Ducklike AI
      const l = x + 6, mx = l + 28;
      c.fillStyle = "#111827"; rrect(c, l, g - 50, 22, 50, 3); c.fill();
      for(let r = 0; r < 6; r++){
        c.fillStyle = "#1f2937"; c.fillRect(l + 3, g - 46 + r * 7.5, 16, 5);
        c.fillStyle = Math.sin(t * (3 + r) + j * 7 + r * 13) > 0 ? (r % 2 ? "#22c55e" : "#38bdf8") : "#334155"; c.fillRect(l + 14, g - 45 + r * 7.5, 3, 3);
      }
      c.strokeStyle = "#1f2937"; c.lineWidth = 2; c.beginPath(); c.moveTo(l + 22, g - 6); c.quadraticCurveTo(l + 30, g, mx + 11, g - 2); c.stroke();
      c.fillStyle = "#374151"; c.fillRect(mx + 9, g - 16, 4, 14); c.fillRect(mx + 3, g - 3, 16, 3);
      c.fillStyle = "#0f172a"; rrect(c, mx - 2, g - 38, 26, 22, 3); c.fill();
      glow(mx + 11, g - 27, 16, "34,211,238");
      const blink = (t * 0.7 + j) % 4 < 0.12;
      c.fillStyle = "#22d3ee"; c.fillRect(mx + 5, g - 31, 4, blink ? 1 : 5); c.fillRect(mx + 13, g - 31, 4, blink ? 1 : 5);
      c.fillStyle = "#fb923c"; c.beginPath(); c.moveTo(mx + 7, g - 23); c.lineTo(mx + 15, g - 23); c.lineTo(mx + 11, g - 20); c.fill();
    },
    (c, x, g, t, j) => {   // Rubber Star: a little sun on a cradle, with a duck in orbit
      const cx = x + 30, cy = g - 36, r = 13 + Math.sin(t * 2 + j) * .8;
      c.fillStyle = "#475569"; c.beginPath(); c.moveTo(cx - 12, g); c.lineTo(cx - 6, g - 16); c.lineTo(cx + 6, g - 16); c.lineTo(cx + 12, g); c.fill();
      c.strokeStyle = "#64748b"; c.lineWidth = 2; c.beginPath(); c.arc(cx, cy, r + 6, .25 * Math.PI, .75 * Math.PI); c.stroke();
      c.strokeStyle = "rgba(253,224,71,.8)"; c.lineWidth = 2;
      for(let s = 0; s < 8; s++){ const a = s * TAU / 8 + t * .6 + j, l = r + 4 + 3 * Math.sin(t * 5 + s); c.beginPath(); c.moveTo(cx + Math.cos(a) * (r + 1), cy + Math.sin(a) * (r + 1)); c.lineTo(cx + Math.cos(a) * l, cy + Math.sin(a) * l); c.stroke(); }
      const gr = c.createRadialGradient(cx - 4, cy - 4, 1, cx, cy, r);
      gr.addColorStop(0, "#fffbeb"); gr.addColorStop(.5, "#fde047"); gr.addColorStop(1, "#f59e0b");
      c.fillStyle = gr; c.beginPath(); c.arc(cx, cy, r, 0, TAU); c.fill();
      glow(cx, cy, 34, "253,224,71");
      const a = t * 1.4 + j * 2, ox = Math.cos(a) * 24, oy = Math.sin(a) * 7;
      miniDuck(c, cx + ox, cy + oy, .45, null, Math.sin(a) > 0);
    },
    (c, x, g, t, j) => {   // Bathtub Big Bang: a tub that keeps going off, flinging ducks and stardust
      const l = x + 10, w = 40, top = g - 18, cx = l + w / 2, p = (t * .32 + j * .37) % 1;
      if(p < .7){
        const q = p / .7, R = 6 + q * 34;
        c.fillStyle = `rgba(253,186,116,${(.5 * (1 - q)).toFixed(3)})`; c.beginPath(); c.arc(cx, top - 14, R * .6, 0, TAU); c.fill();
        glow(cx, top - 14, 20 + R, "251,146,60");
        const cols = ["#f472b6", "#a78bfa", "#38bdf8", "#facc15", "#4ade80"];
        for(let s = 0; s < 10; s++){
          const ang = s * TAU / 10 + j, d = R * (.6 + hash(s + j * 13) * .5);
          c.fillStyle = cols[s % 5];
          fade(c, 1 - q, () => { c.beginPath(); c.arc(cx + Math.cos(ang) * d, top - 14 + Math.sin(ang) * d * .7, 1.8, 0, TAU); c.fill(); });
        }
        for(let s = 0; s < 2; s++) fade(c, 1 - q, () => miniDuck(c, cx + (s ? 1 : -1) * q * 30, top - 14 - q * 22 + q * q * 18, .42, null, !s));
      }
      c.fillStyle = "#1e1b4b"; c.beginPath(); c.ellipse(cx, top + 1, w / 2 - 2, 3.5, 0, 0, TAU); c.fill();
      c.fillStyle = "#e9d5ff"; c.beginPath(); c.moveTo(l, top); c.lineTo(l + w, top);
      c.quadraticCurveTo(l + w, g - 4, l + w - 8, g - 5); c.lineTo(l + 8, g - 5); c.quadraticCurveTo(l, g - 4, l, top); c.fill();
      c.fillStyle = "#c4b5fd"; c.fillRect(l - 2, top - 2, w + 4, 3);
      c.fillStyle = "#a78bfa"; c.beginPath(); c.arc(l + 7, g - 3, 2.5, 0, TAU); c.arc(l + w - 7, g - 3, 2.5, 0, TAU); c.fill();
    }
  ];

  function drawHQ(c, x, g, t){
    const l = x + 46, w = 104, h = 48, m = l + w / 2;
    c.fillStyle = "#fde68a"; c.fillRect(l, g - h, w, h);
    c.fillStyle = "#f59e0b"; c.beginPath(); c.moveTo(l - 8, g - h); c.lineTo(m, g - h - 22); c.lineTo(l + w + 8, g - h); c.fill();
    miniDuck(c, m, g - h - 26 + Math.sin(t * 2) * 1.2, 2.1, duckColor(t));
    for(const wx of [l + 10, l + w - 28]){ c.fillStyle = "#fef9c3"; c.fillRect(wx, g - 22, 18, 12); glow(wx + 9, g - 16, 16, "254,240,138"); c.fillStyle = "#b45309"; c.fillRect(wx + 8, g - 22, 2, 12); }
    c.fillStyle = "#92400e"; rrect(c, m - 9, g - 22, 18, 22, [8, 8, 0, 0]); c.fill();
    c.fillStyle = "#fcd34d"; c.beginPath(); c.arc(m + 5, g - 10, 1.5, 0, TAU); c.fill();
    let fs = 11; c.font = `bold ${fs}px system-ui,sans-serif`;
    let tw = c.measureText(S.name).width;
    if(tw > w + 30){ fs = 9; c.font = `bold ${fs}px system-ui,sans-serif`; tw = c.measureText(S.name).width; }
    c.fillStyle = "#7c3aed"; rrect(c, m - tw / 2 - 8, g - h + 5, tw + 16, fs + 6, 4); c.fill();
    c.fillStyle = "#fff"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(S.name, m, g - h + 8 + fs / 2);
    // a mailbox and a flag, for curb appeal
    c.fillStyle = "#78350f"; c.fillRect(x + 22, g - 14, 3, 14); c.fillStyle = "#3b82f6"; rrect(c, x + 16, g - 22, 15, 9, 4); c.fill();
    c.fillStyle = "#e5e7eb"; c.fillRect(l + w + 18, g - 52, 2, 52);
    c.fillStyle = "#facc15"; c.beginPath(); c.moveTo(l + w + 20, g - 52); c.quadraticCurveTo(l + w + 30, g - 52 + Math.sin(t * 4) * 2, l + w + 38, g - 47); c.lineTo(l + w + 20, g - 42); c.fill();
  }
  function drawSign(c, x, g, d, t){
    const b = B[d.i], txt = "×" + d.n.toLocaleString("en-US");
    c.font = "bold 10px system-ui,sans-serif"; const tw = Math.max(44, c.measureText(txt).width + 30);
    c.fillStyle = "#78350f"; c.fillRect(x + 24, g - 26, 4, 26);
    c.fillStyle = "#a16207"; rrect(c, x + 26 - tw / 2, g - 48, tw, 24, 5); c.fill();
    c.strokeStyle = "#713f12"; c.lineWidth = 1.5; c.stroke();
    c.textBaseline = "middle"; c.textAlign = "left";
    c.fillStyle = "#fff7ed"; c.fillText(txt, x + 26 - tw / 2 + 23, g - 35.5);
    c.font = "13px " + EMOJI_FONT; c.fillText(b.i, x + 26 - tw / 2 + 5, g - 36);
    c.fillStyle = "#fbbf24"; c.beginPath(); c.arc(x + 26, g - 52, 2.5, 0, TAU); c.fill(); glow(x + 26, g - 52, 20, "255,214,120");
  }
  function drawEmptyPlot(c, x, g){
    c.fillStyle = "#78350f"; c.fillRect(x + 40, g - 26, 4, 26);
    c.fillStyle = "#facc15"; rrect(c, x + 2, g - 50, 84, 26, 5); c.fill();
    c.fillStyle = "#1f2937"; c.font = "bold 10px system-ui,sans-serif"; c.textAlign = "center"; c.textBaseline = "middle";
    c.fillText("🚧 Build here!", x + 44, g - 37);
    for(let s = 0; s < 3; s++){ const cx = x + 110 + s * 26; c.fillStyle = "#f97316"; c.beginPath(); c.moveTo(cx - 6, g); c.lineTo(cx, g - 16); c.lineTo(cx + 6, g); c.fill(); c.fillStyle = "#fff"; c.fillRect(cx - 3.5, g - 9, 7, 2.5); }
  }
  /* the neck accessory on the strolling duck, in its local coordinates (the head sits at about (9, -11), the neck at (9, -3)) */
  function neckPiece(c){
    const n = S.neck; if(n === "none") return;
    const arc = (cols, r, dip) => { for(let i = 0; i <= 6; i++){ const q = i / 6, px = (1 - q) ** 2 * 3 + 2 * (1 - q) * q * 9.5 + q * q * 16, py = (1 - q) ** 2 * -5 + 2 * (1 - q) * q * dip + q * q * -5; c.fillStyle = cols[i % cols.length]; c.beginPath(); c.arc(px, py, r, 0, TAU); c.fill(); } };
    const band = (col, w, dip) => { c.strokeStyle = col; c.lineWidth = w; c.lineCap = "round"; c.beginPath(); c.moveTo(3, -5); c.quadraticCurveTo(9.5, dip, 16, -5); c.stroke(); };
    if(n === "bowtie"){ c.fillStyle = "#dc2626"; c.beginPath(); c.moveTo(10, -3); c.lineTo(5.5, -6); c.lineTo(5.5, 0); c.closePath(); c.moveTo(10, -3); c.lineTo(14.5, -6); c.lineTo(14.5, 0); c.fill(); }
    else if(n === "tie"){ c.fillStyle = "#2563eb"; c.beginPath(); c.moveTo(8.5, -4); c.lineTo(11.5, -4); c.lineTo(12.5, 4); c.lineTo(10, 6.5); c.lineTo(7.5, 4); c.fill(); }
    else if(n === "scarf"){ band("#ef4444", 3.2, 0); c.fillStyle = "#dc2626"; c.fillRect(12, -3, 3, 8); }
    else if(n === "bell"){ band("#7c2d12", 1.6, -1); c.fillStyle = "#facc15"; c.beginPath(); c.arc(9.5, 0, 2.3, 0, TAU); c.fill(); }
    else if(n === "chain"){ band("#facc15", 1.2, 1); c.fillStyle = "#eab308"; c.beginPath(); c.arc(9.5, 1.5, 2, 0, TAU); c.fill(); }
    else if(n === "medal"){ c.strokeStyle = "#2563eb"; c.lineWidth = 1.6; c.beginPath(); c.moveTo(5, -5); c.lineTo(9.5, 1); c.lineTo(14, -5); c.stroke(); c.fillStyle = "#f59e0b"; c.beginPath(); c.arc(9.5, 2.5, 2.4, 0, TAU); c.fill(); }
    else if(n === "lei") arc(["#f472b6", "#fde047", "#fff", "#fb923c"], 1.5, 1);
    else if(n === "pearls") arc(["#f8fafc", "#e2e8f0"], 1, 0);
    else if(n === "bandana"){ c.fillStyle = "#dc2626"; c.beginPath(); c.moveTo(3, -5.5); c.lineTo(16, -5.5); c.lineTo(10, 3); c.fill(); }
  }
  /* the strolling duck: wardrobe colour, hat, face and neck accessory included */
  function walker(c, x, y, t, col){
    const ph = Math.sin(t * 9), s = 1.55;
    c.strokeStyle = "#f97316"; c.lineWidth = 2.2; c.lineCap = "round";
    c.beginPath(); c.moveTo(x - 3, y + 6); c.lineTo(x - 3 + ph * 3, y + 13); c.moveTo(x + 4, y + 6); c.lineTo(x + 4 - ph * 3, y + 13); c.stroke();
    c.save(); c.translate(x, y); c.rotate(ph * 0.06);
    miniDuck(c, 0, 0, s, col);
    if(S.face === "shades"){ c.fillStyle = "#111"; c.fillRect(7.5, -14.5, 11, 4.5); }
    else if(S.face === "monocle"){ c.strokeStyle = "#d4a017"; c.lineWidth = 1.3; c.beginPath(); c.arc(11.8, -12.4, 3.4, 0, TAU); c.stroke(); }
    else if(S.face === "stache"){ c.fillStyle = "#3b2314"; c.beginPath(); c.ellipse(17, -8, 4, 1.6, 0, 0, TAU); c.fill(); }
    else if(S.face === "blush"){ c.fillStyle = "rgba(251,113,133,.8)"; c.beginPath(); c.ellipse(14, -8, 2.6, 1.6, 0, 0, TAU); c.fill(); }
    else if(S.face === "hearts"){ c.fillStyle = "#ef4444"; c.beginPath(); c.arc(10.6, -13.4, 1.8, 0, TAU); c.arc(13, -13.4, 1.8, 0, TAU); c.fill(); c.beginPath(); c.moveTo(8.9, -12.8); c.lineTo(11.8, -9.2); c.lineTo(14.7, -12.8); c.fill(); }
    else if(S.face === "clown"){ c.fillStyle = "#ef4444"; c.beginPath(); c.arc(23.5, -9.5, 2.4, 0, TAU); c.fill(); }
    else if(S.face === "patch"){ c.strokeStyle = "#111"; c.lineWidth = 1; c.beginPath(); c.moveTo(3, -17); c.lineTo(16, -9); c.stroke(); c.fillStyle = "#111"; c.beginPath(); c.arc(11.8, -12.4, 2.7, 0, TAU); c.fill(); }
    else if(S.face === "nerd"){ c.strokeStyle = "#111"; c.lineWidth = 1.2; c.beginPath(); c.arc(11.8, -12.4, 3.2, 0, TAU); c.stroke(); }
    else if(S.face === "visor"){ c.fillStyle = "rgba(34,211,238,.9)"; rrect(c, 6, -15, 13, 4.5, 2); c.fill(); }
    else if(S.face === "laser"){
      c.strokeStyle = "rgba(239,68,68,.45)"; c.lineWidth = 3.5; c.beginPath(); c.moveTo(12, -12.4); c.lineTo(90, -4); c.stroke();
      c.strokeStyle = "#fee2e2"; c.lineWidth = 1; c.stroke(); glow(x + 12, y - 12, 12, "239,68,68");
    }
    neckPiece(c);
    const hat = HATS.find(h => h.id === S.hat);
    if(hat && hat.id !== "none"){ c.font = "15px " + EMOJI_FONT; c.textAlign = "center"; c.textBaseline = "alphabetic"; c.fillText(hat.e, 9, -16); }
    c.restore();
  }

  function layoutWorld(tt){
    const key = S.owned.join() + "|" + wW;
    if(key === wKey) return;
    wKey = key;
    const ds = []; let x = HQ_W, fly = null;
    B.forEach((b, i) => {
      const n = S.owned[i]; if(!n) return;
      const m = shownN(n), w = SIGN_W + m * SPACING[i] + 26;
      if(wShown && m > wShown[i]){ popAt[i] = tt; popFrom[i] = wShown[i]; fly = x + SIGN_W + (m - 0.5) * SPACING[i]; }
      ds.push({i, n, m, x, w}); x += w;
    });
    wShown = B.map((b, i) => shownN(S.owned[i]));
    wLayout = {ds, L: Math.max(x + (ds.length ? 40 : 260), wW + 320)};
    if(duckW >= wLayout.L) duckW %= wLayout.L;
    if(fly != null) flyTo(fly, tt);
  }
  const wrapD = (d, L) => { d = ((d % L) + L) % L; return d > L / 2 ? d - L : d; };
  /* pan the camera to a world x for a few seconds, unless it is already on screen */
  function flyTo(x, tt){
    const d = wrapD(x - duckW, wLayout.L), sx = d + wW * 0.35 - camOff;
    if(sx > 40 && sx < wW - 40) return;
    camGoal = d - wW * 0.15; lastPan = tt;
  }
  function districtAt(wx){
    const {ds, L} = wLayout; wx = ((wx % L) + L) % L;
    if(wx < HQ_W) return "hq";
    return ds.find(d => wx >= d.x && wx < d.x + d.w) || null;
  }
  function districtText(d){
    if(d === "hq") return `🏠 ${S.name} HQ · ${fmt(totalOwned())} building${totalOwned() === 1 ? "" : "s"} · ${fmt(C.dps, true)} ducks/s`;
    const each = C.per[d.i] * C.g * C.buff;
    return `${B[d.i].i} ${d.n === 1 ? B[d.i].n : B[d.i].p} · ${d.n.toLocaleString("en-US")} owned · ${fmt(each * d.n, true)} ducks/s`;
  }
  function worldSay(text, tt){ wBubble = {text, until: tt + 2.8}; }

  function drawWorld(dt){
    const cw = wcv.clientWidth; if(!cw) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    if(cw !== wW || dpr !== wDpr){ wW = cw; wDpr = dpr; wcv.width = Math.round(cw * dpr); wcv.height = Math.round(WH * dpr); }
    const tt = performance.now() / 1000, c = wc, W = wW;
    layoutWorld(tt);
    const {ds, L} = wLayout;
    glows = [];

    // walk and camera
    const speed = 36 * (buffOn("frenzy") ? 1.8 : 1) * (buffOn("storm") ? 2.6 : 1);
    duckW += speed * dt; duckTotal += speed * dt; if(duckW >= L) duckW -= L;
    if(!drag){
      if(tt - lastPan > 4) camGoal = 0;
      camOff += (camGoal - camOff) * (1 - Math.exp(-dt * 3));
      const w = wrapD(camOff, L); if(w !== camOff){ camGoal += w - camOff; camOff = w; }
    }
    const camX = duckW - W * 0.35 + camOff, camN = ((camX % L) + L) % L, par = duckTotal - W * 0.35 + camOff;

    // where is the duck? greet each district once on the way in
    const here = districtAt(duckW), hereKey = here === "hq" ? "hq" : here ? here.i : null;
    if(hereKey !== wHere){
      if(wHere !== undefined && here && Math.random() < 0.45) worldSay(here === "hq" ? pick(HQ_LINES) : pick(W_LINES[here.i]), tt);
      wHere = hereKey;
    }

    // light: a 6 minute day that starts in the morning
    const dayT = ((tt - wStart) / DAY_LEN + 0.3) % 1, raw = 0.5 - 0.5 * Math.cos(TAU * dayT);
    const light = Math.min(1, raw * 1.5), night = 1 - light, dusk = clamp(1 - Math.abs(raw - 0.3) / 0.18, 0, 1);
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    const sky = c.createLinearGradient(0, 0, 0, GY);
    sky.addColorStop(0, rgb(mixA([8, 14, 38], [80, 166, 236], light)));
    sky.addColorStop(1, rgb(mixA(mixA([26, 38, 78], [186, 226, 255], light), [255, 150, 92], dusk * 0.65)));
    c.fillStyle = sky; c.fillRect(0, 0, W, WH);
    if(night > 0.3){
      c.fillStyle = "#fff";
      for(let s = 0; s < 40; s++){
        const sx = ((hash(s) * 1400 - par * 0.02) % 1400 + 1400) % 1400, sy = hash(s + 50) * (GY - 50);
        if(sx < W) fade(c, (night - 0.3) * 1.4 * (0.5 + 0.5 * Math.sin(tt * 2 + s)), () => c.fillRect(sx, sy, 1.5, 1.5));
      }
    }
    const orb = (p, col, r) => {
      if(p < 0.2 || p > 0.8) return;
      const q = (p - 0.2) / 0.6, ox = W * (0.08 + 0.84 * q), oy = GY - 34 - Math.sin(q * Math.PI) * 88;
      c.fillStyle = col; c.beginPath(); c.arc(ox, oy, r, 0, TAU); c.fill(); return [ox, oy];
    };
    const sun = orb(dayT, "#fde047", 13);
    if(sun) glow(sun[0], sun[1], 40, "253,224,71");
    const moon = orb((dayT + 0.5) % 1, "#e2e8f0", 10);
    if(moon){ c.fillStyle = "#cbd5e1"; c.beginPath(); c.arc(moon[0] - 3, moon[1] - 2, 2.5, 0, TAU); c.fill(); c.beginPath(); c.arc(moon[0] + 3.5, moon[1] + 3, 1.8, 0, TAU); c.fill(); glow(moon[0], moon[1], 30, "226,232,240"); }
    // clouds
    const CP = Math.max(1300, W + 300);
    c.fillStyle = "#fff";
    for(let s = 0; s < 7; s++){
      const cx = (((s * 190 + hash(s + 9) * 90 - par * 0.12 - tt * 5) % CP) + CP) % CP - 120, cy = 18 + hash(s + 3) * 50, k2 = 0.7 + hash(s + 7) * 0.6;
      fade(c, 0.85 - night * 0.5, () => { c.beginPath(); c.arc(cx, cy, 12 * k2, 0, TAU); c.arc(cx + 14 * k2, cy - 6 * k2, 14 * k2, 0, TAU); c.arc(cx + 30 * k2, cy, 11 * k2, 0, TAU); c.rect(cx, cy, 30 * k2, 10 * k2); c.fill(); });
    }
    // far hills, near hills with trees
    const hills = (p, base, a1, f1, a2, f2, col) => {
      c.fillStyle = col; c.beginPath(); c.moveTo(0, GY + 10);
      for(let sx = 0; sx <= W + 8; sx += 8){ const wx = sx + par * p; c.lineTo(sx, base - a1 * Math.sin(wx * f1) - a2 * Math.sin(wx * f2 + 1)); }
      c.lineTo(W, GY + 10); c.fill();
    };
    hills(0.2, GY - 44, 16, 0.007, 9, 0.019, "#7fb7a0");
    hills(0.45, GY - 16, 9, 0.012, 6, 0.029, "#5f9e6e");
    for(let n = Math.floor(par * 0.45 / 46) - 1, end = n + Math.ceil(W / 46) + 3; n < end; n++){
      if(hash(n) < 0.45) continue;
      const wx = n * 46 + hash(n + 1) * 24, sx = wx - par * 0.45, by = GY - 16 - 9 * Math.sin(wx * 0.012) - 6 * Math.sin(wx * 0.029 + 1) + 6, h = 14 + hash(n + 2) * 12;
      c.fillStyle = "#6b4f2a"; c.fillRect(sx - 1.5, by - 5, 3, 6);
      c.fillStyle = "#2f6b45"; c.beginPath(); c.moveTo(sx - h * .4, by - 4); c.lineTo(sx, by - 4 - h); c.lineTo(sx + h * .4, by - 4); c.fill();
    }
    // ground: grass, path, flowers
    c.fillStyle = "#62b350"; c.fillRect(0, GY - 4, W, WH - GY + 4);
    c.fillStyle = "#d9bf8a"; c.fillRect(0, GY + 3, W, 16);
    c.fillStyle = "#c4a46e"; c.fillRect(0, GY + 3, W, 2); c.fillRect(0, GY + 17, W, 2);
    for(let n = Math.floor(camX / 31) - 1, end = n + Math.ceil(W / 31) + 2; n < end; n++){
      const sx = n * 31 - camX + hash(n) * 14, sy = GY + 26 + hash(n + 4) * (WH - GY - 32);
      c.fillStyle = "#4d9a3f"; c.fillRect(sx, sy, 2, 5); c.fillRect(sx + 3, sy + 1, 2, 4);
      if(hash(n + 8) > 0.72){ c.fillStyle = ["#f472b6", "#fde047", "#fff", "#a78bfa"][n & 3]; c.beginPath(); c.arc(sx + 2, sy - 1, 2.2, 0, TAU); c.fill(); }
    }

    // headquarters and districts (drawn up to three times so the loop wraps seamlessly)
    for(let k2 = -1; k2 <= 1; k2++){
      const off = k2 * L - camN;
      if(off + HQ_W > -20 && off < W + 20) drawHQ(c, off, GY, tt);
      if(!ds.length && off + HQ_W + 200 > 0 && off + HQ_W < W) drawEmptyPlot(c, off + HQ_W + 10, GY);
      for(const d of ds){
        const sx = d.x + off;
        if(sx + d.w < -30 || sx > W + 30) continue;
        drawSign(c, sx, GY, d, tt);
        const sp = SPACING[d.i], pa = tt - popAt[d.i];
        for(let j = 0; j < d.m; j++){
          const ix = sx + SIGN_W + j * sp;
          if(ix + sp + 40 < 0 || ix - 40 > W) continue;
          if(j >= popFrom[d.i] && pa < 0.7){
            const s = Math.max(0.01, easeBack(pa / 0.7)), mx = ix + sp / 2;
            c.save(); c.translate(mx, GY); c.scale(s, s); c.translate(-mx, -GY);
            DRAW[d.i](c, ix, GY, tt, j); c.restore();
            c.fillStyle = "#fde047";
            for(let q = 0; q < 6; q++){ const a = q * TAU / 6 + pa * 3, r = 10 + pa * 50; fade(c, 1 - pa / 0.7, () => { c.beginPath(); c.arc(mx + Math.cos(a) * r, GY - 24 + Math.sin(a) * r * 0.6, 2.2, 0, TAU); c.fill(); }); }
          } else DRAW[d.i](c, ix, GY, tt, j);
        }
      }
    }

    // the duck and its ducklings
    let dx = W * 0.35 - camOff; dx = wrapD(dx - W / 2, L) + W / 2;
    const hop = tt - hopAt < 0.5 ? Math.sin((tt - hopAt) / 0.5 * Math.PI) * 22 : 0, dy = GY + 6 - hop;
    const lings = Math.min(5, Math.floor(Math.log10(totalOwned() + 1) * 1.6));
    for(let q = lings; q >= 1; q--){
      const lx = dx - 14 - q * 17, ly = GY + 11 - Math.abs(Math.sin(tt * 9 + q)) * 2;
      miniDuck(c, lx, ly, .7, "#fde68a");
    }
    c.fillStyle = "rgba(0,0,0,.18)"; c.beginPath(); c.ellipse(dx + 2, GY + 19, 13 - hop * 0.2, 3, 0, 0, TAU); c.fill();
    walker(c, dx, dy, tt, duckColor(tt));
    if(buffOn("storm") || buffOn("frenzy")){
      c.strokeStyle = buffOn("storm") ? "#c4b5fd" : "#fdba74"; c.lineWidth = 2;
      for(let q = 0; q < 3; q++){ const y = dy - 6 + q * 6, o = (tt * 60 + q * 13) % 20; c.beginPath(); c.moveTo(dx - 22 - o, y); c.lineTo(dx - 34 - o, y); c.stroke(); }
    }
    // duck rain reaches the world too
    if(rain){
      c.font = "14px " + EMOJI_FONT; c.textAlign = "center"; c.textBaseline = "middle";
      for(let q = 0; q < 14; q++){ const p = (tt * 0.35 + hash(q)) % 1; c.fillText("🐤", hash(q + 20) * W, -10 + p * (GY + 20)); }
    }

    // night: darken, then light up windows, lamps, portals…
    if(night > 0.02){
      c.fillStyle = `rgba(6,10,36,${(night * 0.55).toFixed(3)})`; c.fillRect(0, 0, W, WH);
      c.globalCompositeOperation = "lighter";
      for(const [x, y, r, col] of glows){
        if(x + r < 0 || x - r > W) continue;
        const gr = c.createRadialGradient(x, y, 0, x, y, r);
        gr.addColorStop(0, `rgba(${col},${(0.45 * night).toFixed(3)})`); gr.addColorStop(1, `rgba(${col},0)`);
        c.fillStyle = gr; c.fillRect(x - r, y - r, r * 2, r * 2);
      }
      c.globalCompositeOperation = "source-over";
    }

    // speech bubble and the info chip
    if(wBubble && tt < wBubble.until){
      c.font = "bold 11px system-ui,sans-serif"; c.textAlign = "center"; c.textBaseline = "middle";
      const tw = c.measureText(wBubble.text).width + 16, bx = clamp(dx + 10, tw / 2 + 4, W - tw / 2 - 4), by = dy - 46;
      c.fillStyle = "#fff"; rrect(c, bx - tw / 2, by - 11, tw, 22, 9); c.fill();
      c.beginPath(); c.moveTo(dx + 2, by + 10); c.lineTo(dx + 10, by + 10); c.lineTo(dx + 4, by + 17); c.fill();
      c.fillStyle = "#1a1a2e"; c.fillText(wBubble.text, bx, by + 0.5);
    } else wBubble = null;
    const tapped = wInfo && tt < wInfo.until ? (wInfo.i === "hq" ? "hq" : ds.find(d => d.i === wInfo.i)) : null;
    const info = tapped || here;
    if(info){
      const label = (tapped ? "🔎 " : "📍 ") + districtText(info);
      c.font = "bold 11px system-ui,sans-serif"; c.textAlign = "left"; c.textBaseline = "middle";
      const tw = Math.min(W - 16, c.measureText(label).width + 18);
      c.fillStyle = "rgba(10,14,30,.72)"; rrect(c, 8, 8, tw, 22, 11); c.fill();
      c.fillStyle = "#fff"; c.fillText(label, 17, 19.5, tw - 18);
    }
  }

  /* drag to look around; a tap on a building shows its details, a tap on the duck makes it hop */
  k.on(wcv, "pointerdown", e => {
    const r = wcv.getBoundingClientRect();
    drag = {id: e.pointerId, x0: e.clientX, off0: camOff, moved: false, px: e.clientX - r.left};
    if(wcv.setPointerCapture) try{ wcv.setPointerCapture(e.pointerId); }catch(err){}
  });
  k.on(wcv, "pointermove", e => {
    if(!drag || e.pointerId !== drag.id) return;
    const dxp = e.clientX - drag.x0;
    if(Math.abs(dxp) > 6) drag.moved = true;
    if(drag.moved){ camOff = drag.off0 - dxp; camGoal = camOff; lastPan = performance.now() / 1000; }
  });
  const endDrag = e => {
    if(!drag || e.pointerId !== drag.id) return;
    const d0 = drag; drag = null;
    if(d0.moved || e.type === "pointercancel") return;
    const tt = performance.now() / 1000, W = wW, L = wLayout.L;
    const dxs = wrapD(W * 0.35 - camOff - W / 2, L) + W / 2;
    if(Math.abs(d0.px - dxs) < 28){
      hopAt = tt; squeak(); worldSay(pick(["Wheee!", "Quack!", "Boing!", "Hi! 👋", "Nice empire, right?"]), tt);
      return;
    }
    const d = districtAt(duckW - W * 0.35 + camOff + d0.px);
    if(d){ wInfo = {i: d === "hq" ? "hq" : d.i, until: tt + 4}; sfx.click(); }
  };
  k.on(wcv, "pointerup", endDrag);
  k.on(wcv, "pointercancel", endDrag);
  function toggleWorld(){
    S.worldOff = !S.worldOff;
    wcv.hidden = S.worldOff; $("qWorldBtn").textContent = S.worldOff ? "Show" : "Hide";
    $("qWorld").classList.toggle("off", S.worldOff);
    save();
  }
  wcv.hidden = S.worldOff; $("qWorldBtn").textContent = S.worldOff ? "Show" : "Hide"; $("qWorld").classList.toggle("off", S.worldOff);

  /* ================= news ticker ================= */
  let newsLast = -1;
  function nextNews(){
    const ok = [];
    NEWS.forEach((n, i) => { if(i !== newsLast && (!n[0] || n[0]())) ok.push(i); });
    const i = pick(ok); newsLast = i;
    const t = NEWS[i][1], el = $("qNewsT");
    el.textContent = typeof t === "function" ? t() : t;
    el.classList.remove("in"); void el.offsetWidth; el.classList.add("in");
  }
  k.interval(nextNews, 9000);

  /* ================= save / time ================= */
  let lastT = now();
  function advance(){
    const t = now(); let dt = (t - lastT) / 1000; lastT = t;
    if(!(dt > 0)) return 0;
    dt = Math.min(dt, 7 * 86400);
    C = calc(); earn(C.dps * dt);
    return dt;
  }
  function save(){
    if(wiped) return;
    advance(); S.last = now(); td.sync();
    store.set("quack", S);
  }
  k.cleanup(save);
  k.on(window, "pagehide", save);
  k.on(document, "visibilitychange", () => { if(document.hidden) save(); });

  /* ================= start-up ================= */
  $("qName").textContent = S.name; applyLook(); renderPond(); showTab("shop"); setMTab("duck"); nextNews();
  td.mount(root);
  newJobs(false);
  if(S.last){
    const away = (now() - S.last) / 1000;
    if(away > 60){
      const secs = Math.min(away, 7 * 86400), rate = Math.min(1, (S.perks.night ? 0.75 : 0.25) + .05 * pl("nest")), g = C.base * secs * rate;
      const eggs = td.offline(away), eggLine = eggs ? `<p>Your night watch also collected <b>🥚 ${fmt(eggs)}</b> goose eggs.</p>` : "";
      if(away >= 8 * 3600) unlockAch("nap");
      if(g >= 1){
        earn(g); unlockAch("offline");
        modal(`<div class="qk-big">🛋️</div><h3>Welcome back!</h3><p>You were away for <b>${fmtDur(away)}</b>${away > secs ? " (the flock stops after 7 days)" : ""}.
          Your flock kept squeaking at ${Math.round(rate * 100)}% speed and made</p><div class="qk-gain">+${fmt(g)} ducks</div>${eggLine}
          <button class="btn" data-act="close">Squeak on!</button>`);
      } else if(eggs) toast(`🌙 Night watch: +${fmt(eggs)} 🥚`, "Your siege towers gathered eggs while you were away");
    }
  }
  if(!S.intro){
    S.intro = true;
    modal(`<div class="qk-big">🦆</div><h3>Welcome to Quackonomics</h3>
      <p><b>Squeeze the duck</b> to make ducks. Spend ducks on <b>buildings</b> that make ducks for you, and on <b>upgrades</b> that make everything better.</p>
      <p>Catch <b>✨ golden ducks</b> for big bonuses. Squeeze <b>geese</b> away before they steal from you. Take <b>📋 contracts</b> for extra rewards.
      Later, <b>migrate south</b> for golden feathers to spend on perks, plumage and daring flight paths.</p>
      <button class="btn" data-act="close">Let's squeak</button>`);
  }
  refreshShop(); refreshBuffs(); checkAch(); save();

  /* ================= main loop ================= */
  let uiAcc = 0, slowAcc = 0, saveAcc = 0, robotAcc = 0, robotPop = 0;
  k.loop(() => {
    const dt = advance(), adt = Math.min(dt, 0.05), t = now();
    S.playTime += Math.min(dt, 1);
    // combo fades after a short pause
    if(combo > 0 && t - lastClick > 450) combo = Math.max(0, combo - 20 * (S.upg.metro ? 0.5 : 1) * (S.perks.combo ? 0.5 : 1) * adt);
    // the Robo-Squeezer
    if(S.perks.robot){
      robotAcc += Math.min(dt, 7 * 86400) * robotRate();
      const n = Math.floor(robotAcc);
      if(n > 0){
        robotAcc -= n; const v = clickValue(false) * n; earn(v); S.clickEarned += v;
        if(v > 0 && t - robotPop > 1100 && arenaShown()){
          robotPop = t; const r = duckBtn.getBoundingClientRect(), ar = arena.getBoundingClientRect();
          pop(r.left - ar.left + r.width * rand(.25, .75), r.top - ar.top + r.height * .25, "🤖 +" + fmt(v, true));
        }
      }
    }
    // golden ducks (the Pea-Soup Fog route hides them; the Golden Net catches the ones you miss)
    if(t >= nextGolden && !document.hidden){ if(!route("fog")) spawnGolden(); nextGolden = t + goldenInterval(); }
    const missed = [];
    goldens = goldens.filter(g => { if(g.done) return false; if(t > g.until){ g.el.remove(); if(S.perks.net) missed.push(g); return false; } return true; });
    for(const g of missed){ g.done = true; fx("🥅 The Golden Net caught a golden duck!", null, "gold"); goldenHit(null); }
    // geese
    if(!goose && t >= nextGoose && (S.earnedRun >= 5000 || route("season")) && !document.hidden && !modalOpen() && arenaShown()) spawnGoose();
    if(goose && !modalOpen() && arenaShown()){
      goose.x -= goose.speed * adt; goose.el.style.transform = `translateX(${goose.x}px)`;
      if(goose.x < -100) gooseEscapes();
    }
    // duck rain
    if(rain){
      if(t < rain.until && t >= rain.next){ spawnRainDuck(); rain.next = t + 260; }
      if(t > rain.until + 3800){
        fx(`🌧️ Duck Rain over: ${rain.caught} duckling${rain.caught === 1 ? "" : "s"} caught!`, null, "gold");
        if(rain.caught >= 20) unlockAch("rain20");
        rain = null;
      }
    }
    ducksEl.textContent = fmt(S.ducks);
    if(!S.worldOff && !document.hidden) drawWorld(adt);
    td.frame(adt);
    uiAcc += dt;
    if(uiAcc >= 0.12){
      uiAcc = 0;
      dpsEl.textContent = fmt(C.dps, true);
      $("qFrz").textContent = C.buff > 1 ? ` · ${buffOn("frenzy") ? "🔥" : "⚡"} ×${+C.buff.toFixed(2)}` : "";
      $("qBar").style.width = (combo / C.comboCap * 100) + "%";
      $("qCombo").textContent = `+${fmt(clickValue(), true)} per squeeze` + (combo >= 1 ? ` · combo ${Math.floor(combo)} (+${Math.floor(combo)}%)` : "");
      refreshBuffs(); refreshShop();
      $("qBadge-shop").textContent = affordUps ? affordUps : "";
      $("qBadge-mig").textContent = pendingFeathers() >= 1 ? "🪶" : "";
      if(!arenaShown()){   // phone layout on another tab: keep the money visible and point at what's happening by the duck
        $("qMiniD").textContent = fmt(S.ducks); $("qMiniR").textContent = fmt(C.dps, true);
        $("qMB-duck").textContent = goldens.length ? "✨" : rain ? "🌧️" : buffOn("storm") ? "🌪️" : "";
      } else $("qMB-duck").textContent = "";
      $("qMB-shop").textContent = affordUps ? affordUps : "";
      $("qMB-mig").textContent = pendingFeathers() >= 1 ? "🪶" : "";
      const ready = jobsReady();
      $("qBadge-jobs").textContent = ready || ""; $("qMB-jobs").textContent = ready || "";
      if(tab === "jobs") renderJobs();
      $("qMB-siege").textContent = td.badge();
      const chip = td.chip(), chipEl = $("qSgChip");
      chipEl.hidden = !chip; if(chipEl.textContent !== chip) chipEl.textContent = chip;
      td.ui();
      if(tipTarget) renderTip();
    }
    slowAcc += dt;
    if(slowAcc >= 1){
      slowAcc = 0;
      autoBuy(); checkRoute();
      if(jobsOpen() && (S.jobs.list || []).length < jobSlots()) newJobs(false);
      checkAch();
      if(tab === "stats") renderStats();
      if(tab === "ward") renderWard();
      if(tab === "mig") renderMig();
    }
    saveAcc += dt;
    if(saveAcc >= 10){ saveAcc = 0; save(); }
  });
}});
