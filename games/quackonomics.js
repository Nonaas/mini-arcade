"use strict";
/* Quackonomics: an idle clicker about building a rubber duck empire.
 * Squeeze the duck, buy buildings and upgrades, catch golden ducks, chase off thieving geese and
 * migrate south (prestige) for golden feathers that boost everything forever.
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
    {n:"Ducklike AI", p:"Ducklike AIs", i:"🤖", c:2.6e16, d:2.1e10, f:"Promised it won't take over the world. Then it quacked. Suspiciously."}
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
    ["Large Language Duck", "Prompt: \"More Ducks\"", "Neural Quack Network", "Duck Alignment Research", "GPU Bathtub Cluster", "Artificial General Duckness"]
  ];
  const TIER_AT = [1, 5, 25, 50, 100, 150], TIER_COST = [10, 50, 500, 5e4, 5e6, 5e8];
  const INTERN_AT = [1, 1, 10, 25, 50, 100], INTERN_COST = [100, 500, 1e4, 1e5, 1e7, 1e9], INTERN_FLAT = [0, 0, 0, 0.1, 1, 10];
  const ROMAN = ["I", "II", "III", "IV", "V", "VI"];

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
    ["Squeeze Theory", "🤌"], ["Quantum Finger", "💪"], ["Finger of the Duck God", "✨"]];
  CLICK_U.forEach(([name, icon], j) => U.push({id:"click" + j, name, icon, cost:5e4 * 100 ** j,
    desc:"Squeezes also gain <b>+1%</b> of your ducks per second.", unlock: () => S.clickEarned >= 1e3 * 100 ** j}));
  const GLOBAL_U = [
    ["puns", "Duck Puns", "😆", 2e5, 5e4, 0.05, "What do you call a duck that steals? A robber ducky."],
    ["retreat", "Corporate Retreat", "🏝️", 1e9, 1e8, 0.10, "Team building, but in a bathtub."],
    ["futures", "Rubber Futures", "📈", 1e11, 1e10, 0.10, "Buy low, squeak high."],
    ["synergy", "Synergy Seminar", "🤝", 1e13, 1e12, 0.15, "Nobody knows what synergy means, but everyone agrees there is more of it now."],
    ["fengshui", "Pond Feng Shui", "☯️", 1e15, 1e14, 0.15, "The lily pads now face north-north-quack."],
    ["sommelier", "Squeak Sommelier", "🍷", 1e17, 1e16, 0.20, "Notes of rubber, with a finish of bath foam."],
    ["final", "The Final Squeak", "🌌", 1e19, 1e18, 0.25, "There is no squeak after this one. (There is.)"]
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
    {id:"post3", name:"Corporate Values Statement", icon:"📜", cost:1e15, desc:"Achievement bonus <b>doubled</b> again.", f:"1. Squeak. 2. See value 1.", unlock: () => nAch >= 60}
  ].forEach(u => U.push(u));
  const U_BY = {}; U.forEach(u => U_BY[u.id] = u);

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
    {id:"rain", icon:"☔", name:"Rain Dance", cost:20, desc:"Golden ducks bring <b>Duck Rain</b> twice as often."}
  ];

  const COLORS = [
    {id:"classic", name:"Classic Yellow", sw:"#ffd43b"},
    {id:"pink", name:"Bubblegum", sw:"#ff9ecf", need:["Make 100,000 ducks (all-time)", () => S.allTime >= 1e5]},
    {id:"mint", name:"Mint Condition", sw:"#6ee7b7", need:["Make 10 million ducks (all-time)", () => S.allTime >= 1e7]},
    {id:"blue", name:"Blueberry", sw:"#7dd3fc", need:["Chase off 10 geese", () => S.geeseShooed >= 10]},
    {id:"night", name:"Midnight", sw:"#4b5563", need:["Unlock 25 achievements", () => nAch >= 25]},
    {id:"gold", name:"Solid Gold", sw:"#f5c542", need:["Catch 27 golden ducks", () => S.golden >= 27]},
    {id:"rainbow", name:"Pride of the Pond", sw:"linear-gradient(135deg,#f87171,#fbbf24,#4ade80,#60a5fa,#c084fc)", need:["Migrate 3 times", () => S.migrations >= 3]}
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
    {id:"grad", name:"Graduation Cap", e:"🎓", need:["Own every kind of building at once", () => S.owned.every(n => n > 0)]},
    {id:"crown", name:"Crown", e:"👑", need:["Make 1 billion ducks (all-time)", () => S.allTime >= 1e9]}
  ];
  const FACES = [
    {id:"none", name:"Bare face", e:"🙂"},
    {id:"shades", name:"Cool Shades", e:"🕶️", need:["Reach 100 ducks per second", () => C.base >= 100]},
    {id:"monocle", name:"Monocle", e:"🧐", need:["Own a Duck Bank", () => S.owned[6] > 0]},
    {id:"stache", name:"Distinguished Mustache", e:"👨", need:["Rename your company", () => !!S.ach.rename]}
  ];
  const WEAR = {color:COLORS, hat:HATS, face:FACES};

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
    [() => C.base >= 1e6, "Global supply of yellow paint exhausted."],
    [() => C.base >= 1e9, "Ducks now outnumber humans. Humans \"cautiously fine with it\"."],
    [() => C.base >= 1e12, "Earth's oceans now 40% rubber duck. Fish have formed a support group."]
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
  const A_BY = {}; A.forEach(a => A_BY[a.id] = a);

  /* ================= state ================= */
  const DEF = () => ({v:1, name:"Rubber Duck Inc.", ducks:0, earnedRun:0, allTime:0, clicks:0, clicksRun:0, clickEarned:0,
    owned:B.map(() => 0), upg:{}, ach:{}, golden:0, geeseSeen:0, geeseShooed:0, geeseRobbed:0, rainCaught:0, maxCombo:0,
    migrations:0, feathersTotal:0, feathersSpent:0, perks:{}, hat:"none", face:"none", color:"classic",
    seen:0, sold:0, newsClicks:0, spoke:0, playTime:0, runStart:now(), last:0, intro:false});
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
    return d;
  }
  let S = load(), wiped = false;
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
  function achPer(){ return 0.01 * (S.upg.post1 ? 1.5 : 1) * (S.upg.post2 ? 2 : 1) * (S.upg.post3 ? 2 : 1); }
  function calc(){
    const nonIntern = totalOwned() - S.owned[0];
    let flat = 0, dbl = 0;
    for(let t = 0; t < 6; t++) if(S.upg["b0t" + t]){ if(t < 3) dbl++; else flat += INTERN_FLAT[t]; }
    const per = B.map((b, i) => {
      if(!i) return b.d * 2 ** dbl + flat * nonIntern;
      let n = 0; for(let t = 0; t < 6; t++) if(S.upg[`b${i}t${t}`]) n++;
      return b.d * 2 ** n;
    });
    let g = (1 + S.feathersTotal * 0.02) * (1 + nAch * achPer()) * (S.perks.bed ? 1.25 : 1);
    for(const [id, m] of GLOBAL_MULTS) if(S.upg[id]) g *= 1 + m;
    let base = 0; per.forEach((p, i) => base += p * S.owned[i]);
    base *= g;
    const dps = base * (buffOn("frenzy") ? 7 : 1);
    let pct = 0; for(const id of CLICK_IDS) if(S.upg[id]) pct += 0.01;
    const clickBase = (2 ** dbl + flat * nonIntern) * g * (S.perks.iron ? 2 : 1);
    const comboCap = 50 + (S.upg.combo1 ? 25 : 0) + (S.upg.combo2 ? 25 : 0) + (S.perks.combo ? 50 : 0);
    return {per, g, base, dps, pct, clickBase, comboCap};
  }
  let C = calc();
  const clickValue = () => (C.clickBase + C.dps * C.pct) * (buffOn("storm") ? 777 : 1) * (1 + combo / 100);
  const costMult = () => S.perks.bargain ? 0.9 : 1;
  const R = 1.15;
  const bCost = (i, n) => Math.ceil(B[i].c * costMult() * R ** S.owned[i] * (R ** n - 1) / (R - 1));
  const bRefund = (i, n) => Math.floor(B[i].c * costMult() * R ** (S.owned[i] - n) * (R ** n - 1) / (R - 1) * 0.5);
  function bMax(i){
    const c0 = B[i].c * costMult() * R ** S.owned[i];
    let n = Math.max(0, Math.floor(Math.log(S.ducks * (R - 1) / c0 + 1) / Math.log(R)));
    while(n > 0 && bCost(i, n) > S.ducks) n--;
    return n;
  }
  const pendingFeathers = () => Math.max(0, Math.floor(Math.cbrt(S.allTime / 1e9)) - S.feathersTotal);
  function earn(v){ if(!(v > 0)) return; S.ducks += v; S.earnedRun += v; S.allTime += v; }

  /* ================= markup ================= */
  const DUCK_SVG = '<svg viewBox="0 0 200 200" aria-hidden="true">' +
    '<ellipse cx="105" cy="186" rx="70" ry="8" fill="rgba(0,0,0,.22)"/>' +
    '<path class="qk-b" d="M28 118C22 92 40 88 52 104C70 96 120 96 150 110C185 118 190 160 160 172C120 186 60 186 40 170C22 156 22 138 28 118Z"/>' +
    '<path class="qk-w" d="M74 126C92 108 128 112 136 130C122 150 90 152 74 126Z"/>' +
    '<circle class="qk-b" cx="128" cy="72" r="40"/>' +
    '<ellipse cx="112" cy="50" rx="11" ry="6" fill="#fff" opacity=".45" transform="rotate(-25 112 50)"/>' +
    '<path class="qk-k" d="M158 68C176 62 196 70 194 79C186 84 170 84 158 82Z"/>' +
    '<path class="qk-k2" d="M160 84C172 86 186 86 190 84C186 92 170 95 160 90Z"/>' +
    '<ellipse cx="146" cy="84" rx="7" ry="4" fill="#ff7a9a" opacity=".55"/>' +
    '<circle cx="140" cy="60" r="7" fill="#1b1b1b"/><circle cx="142.5" cy="57.5" r="2.4" fill="#fff"/>' +
    '<g class="qk-f qk-f-shades"><path d="M127 57L94 50" stroke="#111" stroke-width="4"/><path d="M127 52h30a2 2 0 0 1 2 2v3c0 8-7 13-17 13s-17-5-17-13v-3a2 2 0 0 1 2-2z" fill="#111"/><path d="M131 55h9l-7 9z" fill="#fff" opacity=".35"/></g>' +
    '<g class="qk-f qk-f-monocle"><circle cx="140" cy="60" r="12" fill="rgba(190,230,255,.25)" stroke="#d4a017" stroke-width="3"/><path d="M147 70q8 26-8 44" stroke="#d4a017" stroke-width="1.6" fill="none"/></g>' +
    '<g class="qk-f qk-f-stache"><path d="M150 90q8-9 16-1q8-8 16 1q-4 9-16 4q-12 5-16-4z" fill="#3b2314"/></g>' +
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
  const TABS = [["shop", "🛒 Shop"], ["ach", "🏅 Awards"], ["ward", "🎩 Wardrobe"], ["stats", "📊 Stats"], ["mig", "🧳 Migrate"]];

  root.innerHTML = `<div class="qk" id="qk">
    <section class="qk-left" id="qArena">
      <button class="qk-news" id="qNews" data-act="news" title="Next headline"><b>📰</b><span id="qNewsT"></span></button>
      <button class="qk-name" id="qName" data-act="name" title="Click to rename your company"></button>
      <div class="qk-count"><b id="qDucks">0</b><span>ducks</span></div>
      <div class="qk-rate"><b id="qDps">0</b> per second<span id="qFrz"></span></div>
      <div class="qk-buffs" id="qBuffs"></div>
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
        <div class="qk-head"><h4>Upgrades <small id="qUpN"></small></h4><button class="btn ghost qk-sm" id="qBuyAll" data-act="buyall">Buy all affordable</button></div>
        <div class="qk-ups" id="qUps"></div>
        <div class="qk-head"><h4>Buildings</h4>
          <div class="seg" id="qMode"><button data-d="buy">Buy</button><button data-d="sell">Sell</button></div>
          <div class="seg" id="qAmt"><button data-d="1">×1</button><button data-d="10">×10</button><button data-d="100">×100</button><button data-d="max">Max</button></div>
        </div>
        <div class="qk-blds" id="qBlds"></div>
      </div>
      <div class="qk-panel" id="pAch" hidden></div>
      <div class="qk-panel" id="pWard" hidden></div>
      <div class="qk-panel" id="pStats" hidden><div id="qStatT"></div><div class="row"><button class="btn ghost qk-sm" data-act="wipe">🗑️ Wipe Quackonomics save</button></div></div>
      <div class="qk-panel" id="pMig" hidden></div>
    </section>
    <div class="qk-modal" id="qModal"><div class="qk-box" id="qBox"></div></div>
  </div>
  <div class="qk-tip" id="qTip"></div>
  <div class="hint">Click / tap the duck or press Space · ✨ golden ducks are lucky · squeeze a goose before it waddles off with your ducks · the flock keeps working (slower) while you're away</div>`;
  const $ = id => root.querySelector("#" + id);
  const arena = $("qArena"), duckBtn = $("qDuck"), squishEl = $("qSquish"), bubble = $("qBubble"), pond = $("qPond");
  const ducksEl = $("qDucks"), dpsEl = $("qDps"), tipEl = $("qTip"), upsEl = $("qUps"), bldsEl = $("qBlds");
  const PANELS = {shop:$("pShop"), ach:$("pAch"), ward:$("pWard"), stats:$("pStats"), mig:$("pMig")};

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
    el.style.top = (y == null ? arena.clientHeight * 0.3 : clamp(y, 90, arena.clientHeight - 120)) + "px";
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
      const n = amt === "max" ? bMax(i) : amt;
      if(n < 1) return;
      const cost = bCost(i, n);
      if(cost > S.ducks){ sound.tone(180, .08, "square", .025); return; }
      const first = S.owned[i] === 0;
      S.ducks -= cost; S.owned[i] += n; buySnd();
      if(first) say(`A ${B[i].n}! ${pick(["Fancy.", "For me? 🥹", "We're moving up in the world!", "I'm telling my mom.", "The empire grows.", "Is that… safe?"])}`, true);
    }
    C = calc(); refreshShop(); renderPond(); checkAch();
  }
  function buyUpgrade(id){
    const u = U_BY[id]; if(!u || S.upg[id] || !u.unlock() || S.ducks < u.cost) return false;
    S.ducks -= u.cost; S.upg[id] = 1; C = calc();
    return true;
  }
  function buyAll(){
    let n = 0;
    for(const u of U.filter(x => !S.upg[x.id] && x.unlock()).sort((a, b) => a.cost - b.cost)) if(buyUpgrade(u.id)) n++;
    if(n){ upgSnd(); refreshShop(); checkAch(); }
  }
  function migrate(){
    const p = pendingFeathers(); if(p < 1) return;
    if(!confirm(`Migrate south?\n\nYou lose your ducks, buildings and upgrades, and earn ${p} golden feather${p === 1 ? "" : "s"} (+${p * 2}% production forever).\nAchievements, wardrobe and feather perks are kept.`)) return;
    S.feathersTotal += p; S.migrations++;
    S.ducks = 0; S.earnedRun = 0; S.clicksRun = 0; S.owned = B.map(() => 0); S.upg = {}; S.runStart = now();
    if(S.perks.head){ S.owned[0] = 10; S.owned[1] = 5; }
    for(const key of Object.keys(buffs)) delete buffs[key];
    combo = 0; C = calc();
    award("quackSouth"); refreshAll(); renderPond(); checkAch(); save();
    fx(`🌴 Welcome back from the south! +${p} golden feather${p === 1 ? "" : "s"}`, null, "gold");
    say("I got a tan! 😎", true); sfx.win();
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
    const f = (S.upg.shiny ? 1.15 : 1) * (S.upg.detect ? 1.15 : 1) * (S.perks.instinct ? 1.2 : 1);
    return rand(50, 160) * 1000 / f;
  }
  function spawnGolden(){
    const w = arena.clientWidth, h = arena.clientHeight;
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
  function goldenHit(y){
    S.golden++;
    const dur = (S.upg.midas ? 1.5 : 1) * (S.perks.linger ? 1.3 : 1), rainW = S.perks.rain ? 0.16 : 0.08, r = Math.random();
    if(r < 0.03){
      spawnGolden(); spawnGolden(); fx("✨ Golden Twins! Two more golden ducks appeared!", y, "gold");
    } else if(r < 0.10){
      buffs.storm = {until: now() + 13000 * dur, name:"Squeeze Storm ×777", icon:"🌪️"};
      fx(`🌪️ Squeeze Storm! Squeezes ×777 for ${Math.round(13 * dur)}s. SQUEEZE!`, y, "gold"); say("Oh no. Oh no no no.", true);
    } else if(r < 0.10 + rainW){
      startRain(dur); fx("🌧️ Duck Rain! Catch the falling ducklings!", y, "gold");
    } else if(r < 0.10 + rainW + 0.42){
      buffs.frenzy = {until: now() + 77000 * dur, name:"Quacktastic ×7", icon:"🔥"};
      fx(`🔥 Quacktastic! Production ×7 for ${Math.round(77 * dur)}s`, y, "gold");
    } else {
      const v = Math.min(S.ducks * 0.15, C.base * 900) + 13; earn(v);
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
  const rainValue = () => (C.base * 4 + C.clickBase * 10 + 5) * (S.upg.bucket ? 2 : 1);
  function spawnRainDuck(){
    const el = document.createElement("button"); el.className = "qk-rain"; el.textContent = pick(["🐥", "🐤", "🐣"]);
    el.setAttribute("aria-label", "Duckling");
    el.style.left = rand(3, 88) + "%"; el.style.setProperty("--fall", arena.clientHeight + 90 + "px");
    const life = rand(2.2, 3.6); el.style.animationDuration = life + "s";
    el.addEventListener("pointerdown", e => {
      e.preventDefault(); e.stopPropagation();
      const v = rainValue(); earn(v); S.rainCaught++; if(rain) rain.caught++;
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
    goose = {el, x: pond.clientWidth + 10, hp: S.upg.repel ? 2 : 3, speed: (pond.clientWidth + 100) / 16, gone:false};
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
    goose.gone = true; S.geeseShooed++;
    const v = (C.base * 30 + 50) * (S.upg.bounty ? 3 : 1); earn(v);
    const el = goose.el; el.classList.add("flee"); setTimeout(() => el.remove(), 900);
    goose = null; nextGoose = now() + rand(150, 330) * 1000;
    fx(`💨 Goose chased off! It dropped ${fmt(v)} ducks.`, arena.clientHeight - 150, "good");
    say(pick(["And stay out!", "My hero! 🦸", "Nobody messes with this pond.", "Was that… brave of us?"]), true);
    checkAch();
  }
  function gooseEscapes(){
    const el = goose.el; goose = null; el.remove(); nextGoose = now() + rand(150, 330) * 1000;
    if(S.perks.diplo){ fx("🕊️ The goose honked politely and left. Diplomacy works!", arena.clientHeight - 150, "good"); return; }
    const v = Math.min(S.ducks * 0.03, C.base * 120) * (S.upg.scare ? 0.5 : 1);
    if(v < 1){ fx("The goose found nothing worth stealing. It honks in disgust.", arena.clientHeight - 150); return; }
    S.ducks -= v; S.geeseRobbed++;
    fx(`😱 HONK! A goose stole ${fmt(v)} ducks!`, arena.clientHeight - 150, "bad");
    say(pick(["They took my friends! 😭", "Not again!", "I'll remember that goose's face."]), true); sfx.bad(); checkAch();
  }

  /* ================= achievements ================= */
  const pendingAnnounce = [];
  // unlocks are queued and announced together by the next checkAch() (at most a second later)
  function unlockAch(id){
    if(S.ach[id] || !A_BY[id]) return;
    S.ach[id] = now(); nAch++; pendingAnnounce.push(A_BY[id]);
  }
  function announce(list){
    if(!list.length) return;
    if(list.length > 3) toast(`🏅 ${list.length} achievements unlocked!`, list.map(a => a.name).join(" · "));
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
  }

  /* ================= rendering ================= */
  function applyLook(){
    duckBtn.className = `qk-duck qc-${S.color} qf-${S.face}`;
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
      } else {
        n = amt === "max" ? Math.max(1, bMax(i)) : amt; cost = bCost(i, n);
        ok = S.ducks >= cost; txt = `🦆 ${fmt(cost)}${n > 1 ? ` · ×${n}` : ""}`;
      }
      const state = `${mys}|${ok}|${txt}|${S.owned[i]}|${sellMode}`;
      if(state === r.state) return; r.state = state;
      r.el.classList.toggle("mys", mys); r.el.classList.toggle("ok", ok); r.el.classList.toggle("no", !ok); r.el.classList.toggle("sell", sellMode);
      r.ic.textContent = mys ? "❓" : B[i].i; r.nm.textContent = mys ? "???" : B[i].n;
      r.cs.textContent = txt; r.ow.textContent = S.owned[i] || "";
    });
    refreshUps();
  }
  let upKey = null, affordUps = 0;
  function refreshUps(){
    const av = U.filter(u => !S.upg[u.id] && u.unlock()).sort((a, b) => a.cost - b.cost);
    const key = av.map(u => u.id).join();
    if(key !== upKey){
      upKey = key;
      upsEl.innerHTML = av.length ? av.map(u => `<button class="qk-up" data-act="up:${u.id}" data-tip="u:${u.id}" aria-label="${esc(u.name)}">${u.icon}${u.badge ? `<i>${u.badge}</i>` : ""}</button>`).join("")
        : '<span class="qk-empty">New upgrades show up here as your empire grows.</span>';
    }
    affordUps = 0;
    upsEl.querySelectorAll(".qk-up").forEach(b => { const ok = S.ducks >= U_BY[b.dataset.act.slice(3)].cost; b.classList.toggle("ok", ok); if(ok) affordUps++; });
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
      '<p class="qk-note">Every achievement adds to your production. Hover one to see how to get it. Some are secret…</p>';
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
    PANELS.ward.innerHTML = sec("Color", "color") + sec("Hat", "hat") + sec("Face", "face") +
      '<p class="qk-note">Purely cosmetic, deeply important. Locked items unlock as you play — hover them to see how.</p>';
  }
  function renderStats(){
    const t = now(), feathers = S.feathersTotal;
    const rowsH = [
      ["Company", esc(S.name)],
      ["Ducks in the bank", fmt(S.ducks)],
      ["Ducks made this migration", fmt(S.earnedRun)],
      ["Ducks made all-time", fmt(S.allTime)],
      ["Ducks per second", fmt(C.dps, true) + (buffOn("frenzy") ? " 🔥" : "")],
      ["Production multiplier", "×" + C.g.toFixed(2)],
      ["Squeeze value", fmt(clickValue(), true)],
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
      ["Golden feathers (unspent)", `${feathers} (${feathers - S.feathersSpent}) · +${feathers * 2}%`],
      ["This migration started", fmtDur((t - S.runStart) / 1000) + " ago"],
      ["Time played", fmtDur(S.playTime)]
    ];
    $("qStatT").innerHTML = `<table class="qk-stats">${rowsH.map(([a, b]) => `<tr><td>${a}</td><td>${b}</td></tr>`).join("")}</table>`;
  }
  let migKey = null;
  function renderMig(){
    const p = pendingFeathers(), unspent = S.feathersTotal - S.feathersSpent;
    const key = `${p}|${unspent}|${Object.keys(S.perks).join()}|${S.feathersTotal}`;
    if(key === migKey) return; migKey = key;
    const nextAt = (S.feathersTotal + p + 1) ** 3 * 1e9;
    PANELS.mig.innerHTML = `<div class="qk-mig"><div class="qk-feather">🪶</div><h3>Migrate south</h3>
      <p>When winter comes, fly the whole flock south. You lose your ducks, buildings and upgrades, but keep achievements,
      wardrobe and perks — and you earn <b>golden feathers</b>. Every feather you have ever earned gives <b>+2% production</b>, forever.
      Spending them in the feather shop doesn't reduce that bonus.</p>
      <div class="qk-migs"><span>Feathers earned<b>${S.feathersTotal}</b></span><span>Bonus<b>+${S.feathersTotal * 2}%</b></span><span>Unspent<b>${unspent}</b></span><span>Migrate now for<b>${p}</b></span></div>
      <p class="qk-note">Next feather at ${nice(nextAt)} ducks made all-time (you have ${fmt(S.allTime)}).</p>
      <button class="btn" data-act="migrate" ${p < 1 ? "disabled" : ""}>🧳 Migrate for ${p} feather${p === 1 ? "" : "s"}</button></div>
      <h4>Feather shop</h4><div class="qk-perks">${PERKS.map(pk => {
        const own = !!S.perks[pk.id], can = !own && unspent >= pk.cost;
        return `<button class="qk-perk${own ? " own" : can ? " ok" : ""}" data-act="perk:${pk.id}" ${own || !can ? "disabled" : ""}><span class="ic">${pk.icon}</span>` +
          `<span class="tx"><b>${pk.name}</b><small>${pk.desc}</small></span><span class="pc">${own ? "✔ Owned" : `🪶 ${pk.cost}`}</span></button>`;
      }).join("")}</div>`;
  }
  function showTab(id){
    tab = id;
    root.querySelectorAll(".qk-tabs button").forEach(b => b.classList.toggle("on", b.dataset.tab === id));
    for(const [key, el] of Object.entries(PANELS)) el.hidden = key !== id;
    if(id === "ach") renderAch();
    if(id === "ward") renderWard(true);
    if(id === "stats") renderStats();
    if(id === "mig"){ migKey = null; renderMig(); }
  }
  function refreshAll(){
    upKey = null; rows.forEach(r => r.state = ""); refreshShop(); showTab(tab);
    $("qName").textContent = S.name; applyLook();
  }

  /* ================= tooltips (one element, event delegation) ================= */
  let tipTarget = null;
  function tipHTML(spec){
    const [type, a, b] = spec.split(":");
    if(type === "u"){
      const u = U_BY[a]; if(!u) return "";
      return `<b>${u.icon} ${esc(u.name)}</b><div class="qk-tc ${S.ducks >= u.cost ? "ok" : "no"}">🦆 ${fmt(u.cost)}</div><p>${u.desc}</p>${u.f ? `<p class="f">“${esc(u.f)}”</p>` : ""}<small>Click to buy</small>`;
    }
    if(type === "b"){
      const i = +a, bb = B[i];
      if(i > S.seen && !S.owned[i]) return `<b>❓ ???</b><p>Keep growing to discover this building.</p>`;
      const each = C.per[i] * C.g * (buffOn("frenzy") ? 7 : 1), tot = each * S.owned[i];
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
      return `<b>${o.name}</b><p>${un ? (S[a] === o.id ? "Wearing it." : "Click to wear.") : "🔒 " + o.need[0]}</p>`;
    }
    return "";
  }
  function moveTip(e){
    const t = e.target.closest ? e.target.closest("[data-tip]") : null;
    if(t !== tipTarget){ tipTarget = t; renderTip(); }
    if(!tipTarget) return;
    const w = tipEl.offsetWidth, h = tipEl.offsetHeight;
    let x = e.clientX + 16, y = e.clientY + 16;
    if(x + w > window.innerWidth - 8) x = e.clientX - w - 16;
    if(y + h > window.innerHeight - 8) y = e.clientY - h - 12;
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
  k.on(root, "pointerleave", () => { tipTarget = null; renderTip(); });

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
    if(act === "bld") buyBuilding(+a);
    else if(act === "up"){ if(buyUpgrade(a)){ upgSnd(); refreshShop(); checkAch(); } else sound.tone(180, .08, "square", .025); }
    else if(act === "buyall") buyAll();
    else if(act === "tab") showTab(a);
    else if(act === "news"){ S.newsClicks++; nextNews(); }
    else if(act === "name") rename();
    else if(act === "migrate") migrate();
    else if(act === "perk"){
      const pk = PERKS.find(x => x.id === a);
      if(pk && !S.perks[a] && S.feathersTotal - S.feathersSpent >= pk.cost){ S.perks[a] = 1; S.feathersSpent += pk.cost; upgSnd(); C = calc(); migKey = null; renderMig(); refreshShop(); save(); }
    }
    else if(act === "wear"){
      const o = (WEAR[a] || []).find(x => x.id === b);
      if(!o || (o.need && !o.need[1]())){ sound.tone(180, .08, "square", .025); return; }
      S[a] = b; applyLook(); renderWard(true); sfx.click();
      if(S.hat !== "none" || S.face !== "none" || S.color !== "classic") unlockAch("fashion");
      say(pick(["Do I look fabulous? Be honest.", "Very chic.", "I feel like a new duck.", "Runway ready. 💅"]), true);
    }
    else if(act === "close") $("qModal").classList.remove("on");
    else if(act === "wipe"){
      if(!confirm("Erase all Quackonomics progress (ducks, feathers, achievements, wardrobe)? This cannot be undone.")) return;
      wiped = true; store.set("quack", null); open("quack");
    }
    renderTip();
  });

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
    advance(); S.last = now();
    store.set("quack", S);
  }
  k.cleanup(save);
  k.on(window, "pagehide", save);
  k.on(document, "visibilitychange", () => { if(document.hidden) save(); });

  /* ================= start-up ================= */
  $("qName").textContent = S.name; applyLook(); renderPond(); showTab("shop"); nextNews();
  if(S.last){
    const away = (now() - S.last) / 1000;
    if(away > 60){
      const secs = Math.min(away, 7 * 86400), rate = S.perks.night ? 0.75 : 0.25, g = C.base * secs * rate;
      if(g >= 1){
        earn(g); unlockAch("offline");
        modal(`<div class="qk-big">🛋️</div><h3>Welcome back!</h3><p>You were away for <b>${fmtDur(away)}</b>${away > secs ? " (the flock stops after 7 days)" : ""}.
          Your flock kept squeaking at ${Math.round(rate * 100)}% speed and made</p><div class="qk-gain">+${fmt(g)} ducks</div>
          <button class="btn" data-act="close">Squeak on!</button>`);
      }
    }
  }
  if(!S.intro){
    S.intro = true;
    modal(`<div class="qk-big">🦆</div><h3>Welcome to Quackonomics</h3>
      <p><b>Squeeze the duck</b> to make ducks. Spend ducks on <b>buildings</b> that make ducks for you, and on <b>upgrades</b> that make everything better.</p>
      <p>Catch <b>✨ golden ducks</b> for big bonuses. Squeeze <b>geese</b> away before they steal from you. Later, <b>migrate south</b> for golden feathers.</p>
      <button class="btn" data-act="close">Let's squeak</button>`);
  }
  refreshShop(); refreshBuffs(); checkAch(); save();

  /* ================= main loop ================= */
  let uiAcc = 0, slowAcc = 0, saveAcc = 0;
  k.loop(() => {
    const dt = advance(), adt = Math.min(dt, 0.05), t = now();
    S.playTime += Math.min(dt, 1);
    // combo fades after a short pause
    if(combo > 0 && t - lastClick > 450) combo = Math.max(0, combo - 20 * (S.upg.metro ? 0.5 : 1) * (S.perks.combo ? 0.5 : 1) * adt);
    // golden ducks
    if(t >= nextGolden && !document.hidden){ spawnGolden(); nextGolden = t + goldenInterval(); }
    goldens = goldens.filter(g => { if(g.done) return false; if(t > g.until){ g.el.remove(); return false; } return true; });
    // geese
    if(!goose && t >= nextGoose && S.earnedRun >= 5000 && !document.hidden && !modalOpen()) spawnGoose();
    if(goose && !modalOpen()){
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
    uiAcc += dt;
    if(uiAcc >= 0.12){
      uiAcc = 0;
      dpsEl.textContent = fmt(C.dps, true);
      $("qFrz").textContent = buffOn("frenzy") ? " · 🔥 ×7" : "";
      $("qBar").style.width = (combo / C.comboCap * 100) + "%";
      $("qCombo").textContent = `+${fmt(clickValue(), true)} per squeeze` + (combo >= 1 ? ` · combo ${Math.floor(combo)} (+${Math.floor(combo)}%)` : "");
      refreshBuffs(); refreshShop();
      $("qBadge-shop").textContent = affordUps ? affordUps : "";
      $("qBadge-mig").textContent = pendingFeathers() >= 1 ? "🪶" : "";
      if(tipTarget) renderTip();
    }
    slowAcc += dt;
    if(slowAcc >= 1){
      slowAcc = 0; checkAch();
      if(tab === "stats") renderStats();
      if(tab === "ward") renderWard();
      if(tab === "mig") renderMig();
    }
    saveAcc += dt;
    if(saveAcc >= 10){ saveAcc = 0; save(); }
  });
}});
