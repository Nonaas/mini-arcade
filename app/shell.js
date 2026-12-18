"use strict";
/* App shell: the sidebar (full menu / folded icon rail on computers, slide-out drawer on phones), the top bar,
 * the home, trophies and settings pages, opening/closing games, canvas sizing, sound, wake lock, install. */
const appEl = document.getElementById("app"), side = document.getElementById("side"), nav = document.getElementById("nav");
const stage = document.getElementById("stage"), mainEl = document.querySelector("main");
const gTitle = document.getElementById("gTitle"), gDesc = document.getElementById("gDesc"), tbTitle = document.getElementById("tbTitle");
const fsB = document.getElementById("fsB"), favB = document.getElementById("favB"), zoomB = document.getElementById("zoomB");
const sndB = document.getElementById("sndB"), sideSnd = document.getElementById("sideSnd"), menuB = document.getElementById("menuB");
const foldB = document.getElementById("foldB"), navQ = document.getElementById("navQ"), scrim = document.getElementById("scrim");
const syncB = document.getElementById("syncB"), tbSync = document.getElementById("tbSync"), instB = document.getElementById("instB");
const drawerMq = matchMedia("(max-width: 900px)");
const CATS = ["Action", "Adventure", "Puzzle", "Brain", "Classic"];
const CAT_IC = {Action: "⚡", Adventure: "🗺️", Puzzle: "🧩", Brain: "🧠", Classic: "🎲"};
const PAGES = {home: ["🏠", "All games"], trophies: ["🏆", "Trophies"], settings: ["⚙️", "Settings"]};
let kit = makeKit(), zoom = store.get("zoom", 1.25), page = "", wake = null;

const gameById = id => games.find(g => g.id === id);
const isGame = id => !!gameById(id);
const favs = () => store.get("favs", []).filter(isGame);
const plural = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;
function toggleFav(id){
  const f = favs(), i = f.indexOf(id);
  if(i < 0) f.push(id); else f.splice(i, 1);
  store.set("favs", f); sfx.click(); buildNav(); syncFav();
}

/* ---------- sidebar ---------- */
let navFold = store.get("navFold", {});
const navBtn = (id, icon, name, extra = "") =>
  `<button class="nb" data-id="${id}" title="${esc(name)}"><span class="ic">${icon}</span><span class="lbl">${esc(name)}</span>${extra}</button>`;
function group(key, title, list){
  const folded = !!navFold[key];
  return `<div class="grp${folded ? " folded" : ""}" data-g="${key}"><button class="gh" aria-expanded="${!folded}"><span class="lbl">${title}</span>` +
    `<span class="cnt">${list.length}</span><span class="chev" aria-hidden="true">▾</span></button><div class="gb">` +
    list.map(g => navBtn(g.id, g.icon, g.name, g.isNew && prefs.showNew ? '<em class="nnew">NEW</em>' : "")).join("") + "</div></div>";
}
function buildNav(){
  const plays = store.get("plays", {}), nT = Object.keys(trophies).length, tried = games.filter(g => plays[g.id]).length;
  const f = favs().map(gameById), recent = store.get("recent", []).filter(isGame).slice(0, 4).map(gameById);
  let h = '<div class="nsec">' + navBtn("home", "🏠", "All games", `<span class="cnt">${games.length}</span>`) +
    navBtn("trophies", "🏆", "Trophies", `<span class="cnt">${nT}/${TROPHIES.length}</span>`) + navBtn("settings", "⚙️", "Settings") + "</div>";
  h += `<button class="prog" data-id="trophies" title="Your progress"><div class="prow"><span>🏆 Trophies</span><b>${nT}/${TROPHIES.length}</b></div>` +
    `<div class="pbar"><i style="width:${nT / TROPHIES.length * 100}%"></i></div><div class="prow"><span>🎮 Games tried</span><b>${tried}/${games.length}</b></div>` +
    `<div class="pbar"><i style="width:${tried / games.length * 100}%"></i></div></button>`;
  if(f.length) h += group("fav", "★ Favourites", f);
  if(recent.length) h += group("recent", "🕘 Recent", recent);
  CATS.forEach(c => { const list = games.filter(g => g.cat === c); if(list.length) h += group(c, CAT_IC[c] + " " + c, list); });
  const other = games.filter(g => !CATS.includes(g.cat));
  if(other.length) h += group("other", "✨ More", other);
  nav.innerHTML = h + '<p class="nomatch" hidden>No game matches.</p>';
  nav.querySelectorAll("[data-id]").forEach(b => b.onclick = () => go(b.dataset.id));
  nav.querySelectorAll(".gh").forEach(b => b.onclick = () => {
    const g = b.parentNode, key = g.dataset.g;
    navFold[key] = !g.classList.toggle("folded"); b.setAttribute("aria-expanded", !navFold[key]);
    if(!navFold[key]) delete navFold[key];
    store.set("navFold", navFold);
  });
  document.getElementById("tagline").textContent = `${games.length} games · ${nT}/${TROPHIES.length} trophies`;
  markActive(); filterNav();
}
function markActive(){
  nav.querySelectorAll(".nb").forEach(b => b.classList.toggle("active", b.dataset.id === page));
}
function filterNav(){
  const q = navQ.value.trim().toLowerCase();
  nav.classList.toggle("searching", !!q);
  let shown = 0;
  nav.querySelectorAll(".grp").forEach(g => {
    if(g.dataset.g === "fav" || g.dataset.g === "recent") return;
    let n = 0;
    g.querySelectorAll(".nb").forEach(b => {
      const x = gameById(b.dataset.id), hit = !q || (x.name + " " + x.cat + " " + x.desc).toLowerCase().includes(q);
      b.classList.toggle("hide", !hit); if(hit) n++;
    });
    g.classList.toggle("hide", !n); shown += n;
  });
  nav.querySelector(".nomatch").hidden = !q || shown > 0;
}
navQ.addEventListener("input", filterNav);
navQ.addEventListener("keydown", e => {
  if(e.key === "Enter"){ const b = nav.querySelector(".grp:not(.hide) .nb:not(.hide)"); if(b && navQ.value.trim()){ navQ.value = ""; filterNav(); go(b.dataset.id); } }
  if(e.key === "Escape"){ navQ.value = ""; filterNav(); navQ.blur(); }
});

/* fold (computer) / drawer (phone) */
const drawerOpen = () => appEl.classList.contains("drawer-open");
function setDrawer(open){
  appEl.classList.toggle("drawer-open", open);
  document.documentElement.classList.toggle("drawer-lock", open);
  menuB.setAttribute("aria-expanded", open);
  side.inert = drawerMq.matches && !open;   // a closed drawer can't be tabbed into
  if(open){ const a = nav.querySelector(".nb.active"); if(a) a.scrollIntoView({block: "nearest"}); }
}
function syncFoldBtn(){
  const folded = document.documentElement.classList.contains("side-folded");
  if(drawerMq.matches){ foldB.textContent = "✕"; foldB.title = foldB.ariaLabel = "Close the menu"; }
  else{ foldB.textContent = "«"; foldB.title = foldB.ariaLabel = folded ? "Unfold the sidebar" : "Fold the sidebar to icons"; }
}
function setFold(folded){
  document.documentElement.classList.toggle("side-folded", folded);
  store.set("sideFold", folded); syncFoldBtn();
  setTimeout(fitCanvases, 260);   // after the width animation
}
foldB.onclick = () => drawerMq.matches ? setDrawer(false) : setFold(!document.documentElement.classList.contains("side-folded"));
menuB.onclick = () => setDrawer(!drawerOpen());
scrim.onclick = () => setDrawer(false);
document.getElementById("logoB").onclick = () => go("home");
drawerMq.addEventListener("change", () => { setDrawer(false); syncFoldBtn(); fitCanvases(); });
side.inert = drawerMq.matches;
document.addEventListener("keydown", e => { if(e.key === "Escape" && drawerOpen()){ e.stopPropagation(); setDrawer(false); } }, true);
/* swipe the drawer closed; swipe in from the left edge to open it (not on top of a game canvas) */
let swipe = null;
document.addEventListener("touchstart", e => {
  if(!drawerMq.matches || e.touches.length !== 1) return;
  const t = e.touches[0];
  if(drawerOpen() || (t.clientX < 18 && !e.target.closest("canvas,.cq.play,input,textarea"))) swipe = {x: t.clientX, y: t.clientY, open: drawerOpen()};
}, {passive: true});
document.addEventListener("touchmove", e => {
  if(!swipe) return;
  const t = e.touches[0], dx = t.clientX - swipe.x, dy = t.clientY - swipe.y;
  if(Math.abs(dy) > Math.abs(dx) + 10){ swipe = null; return; }
  if(swipe.open && dx < -60){ setDrawer(false); swipe = null; }
  else if(!swipe.open && dx > 50){ setDrawer(true); swipe = null; }
}, {passive: true});
document.addEventListener("touchend", () => { swipe = null; }, {passive: true});

function go(id){
  if(drawerMq.matches) setDrawer(false);
  if(id === page && !isGame(id)) return;
  open(id);
}

/* ---------- home ---------- */
function bestLabel(g){
  const v = store.get(g.id, null);
  if(v == null) return "Not played yet";
  return g.best ? g.best(v) : `Best score: ${v}`;
}
function renderHome(){
  const plays = store.get("plays", {}), nT = Object.keys(trophies).length;
  const total = Object.values(plays).reduce((a, b) => a + (+b || 0), 0), tried = games.filter(g => plays[g.id]).length;
  const recent = store.get("recent", []).filter(isGame).slice(0, 6).map(gameById);
  setTitle("Choose a game", `${games.length} games · ${nT}/${TROPHIES.length} trophies · everything is saved in this browser`);
  const CHIPS = ["All", "★ Favourites", ...CATS, "2 Players"];
  stage.innerHTML =
    `<div class="hero"><div class="stat"><b>${games.length}</b><span>games</span></div><div class="stat"><b>${nT}<small>/${TROPHIES.length}</small></b><span>trophies</span></div>` +
    `<div class="stat"><b>${tried}</b><span>games tried</span></div><div class="stat"><b>${total}</b><span>plays</span></div></div>` +
    (recent.length ? `<h3 class="sub">🕘 Continue playing</h3><div class="recent">${recent.map(g => `<button data-id="${g.id}"><span class="ic">${g.icon}</span><span><b>${esc(g.name)}</b><small>${esc(bestLabel(g))}</small></span></button>`).join("")}</div>` : "") +
    '<div class="toolbar"><input id="q" type="search" placeholder="Search games…" aria-label="Search games">' +
    `<div class="seg" id="cats">${CHIPS.map(x => `<button data-d="${x}">${x}</button>`).join("")}</div>` +
    '<button class="btn" id="rand">🎲 Surprise me</button></div><div class="cards" id="cards"></div>';
  let cat = store.get("homeCat", "All"), q = "";
  if(!CHIPS.includes(cat)) cat = "All";
  const wrap = stage.querySelector("#cards");
  const draw = () => {
    const f = favs();
    const inCat = g => cat === "All" || g.cat === cat || (cat === "2 Players" && g.twoPlayer) || (cat === "★ Favourites" && f.includes(g.id));
    const list = games.filter(g => inCat(g) && (g.name + " " + g.desc + " " + g.cat + (g.twoPlayer ? " 2 players two" : "")).toLowerCase().includes(q));
    wrap.innerHTML = list.map(x => `<div class="gcard" role="button" tabindex="0" data-id="${x.id}">` +
      `<button class="fav${f.includes(x.id) ? " on" : ""}" data-fav="${x.id}" title="${f.includes(x.id) ? "Remove from" : "Add to"} favourites" aria-label="Favourite">${f.includes(x.id) ? "★" : "☆"}</button>` +
      `${x.isNew && prefs.showNew ? '<em class="new">NEW</em>' : ""}<div class="ic">${x.icon}</div><span class="tag">${x.cat}</span>${x.twoPlayer ? '<span class="tag duo">👥 2 players</span>' : ""}` +
      `<h3>${esc(x.name)}</h3><p>${esc(x.desc)}</p><small>${esc(bestLabel(x))}</small>` +
      (prefs.showPlays ? `<small class="plays">▶ ${plural(plays[x.id] || 0, "play")}</small>` : "") + "</div>").join("") ||
      `<p class="empty">${cat === "★ Favourites" && !q ? "No favourites yet: tap the ☆ on a game to pin it here and in the sidebar." : "No games match your search."}</p>`;
  };
  wrap.onclick = e => {
    const fb = e.target.closest("[data-fav]");
    if(fb){ e.stopPropagation(); toggleFav(fb.dataset.fav); draw(); return; }
    const c = e.target.closest(".gcard"); if(c) open(c.dataset.id);
  };
  wrap.onkeydown = e => { const c = e.target.closest(".gcard"); if(c && e.target === c && (e.key === "Enter" || e.key === " ")){ e.preventDefault(); open(c.dataset.id); } };
  stage.querySelectorAll(".recent button").forEach(b => b.onclick = () => open(b.dataset.id));
  segment(stage, "#cats", cat, d => { cat = d; store.set("homeCat", d); draw(); });
  kit.on(stage.querySelector("#q"), "input", e => { q = e.target.value.trim().toLowerCase(); draw(); });
  stage.querySelector("#rand").onclick = () => open(games[rnd(games.length)].id);
  draw();
}

/* ---------- trophies ---------- */
function renderTrophies(){
  const n = Object.keys(trophies).length, plays = store.get("plays", {}), total = Object.values(plays).reduce((a, b) => a + (+b || 0), 0);
  setTitle("🏆 Trophies", `${n} of ${TROPHIES.length} unlocked`);
  stage.innerHTML = `<div class="progress"><i style="width:${n / TROPHIES.length * 100}%"></i></div>` +
    `<div class="trophies">${TROPHIES.map(t => `<div class="trophy${trophies[t.id] ? " got" : ""}"><div class="ic">${trophies[t.id] ? t.icon : "🔒"}</div><div><b>${t.name}</b><p>${t.desc}</p>` +
      `${trophies[t.id] ? `<small>Unlocked ${new Date(trophies[t.id]).toLocaleDateString()}</small>` : ""}</div></div>`).join("")}</div>` +
    `<h3 class="sub">Play stats · ${plural(total, "game")} started</h3>` +
    `<div class="stats">${games.slice().sort((a, b) => (plays[b.id] || 0) - (plays[a.id] || 0)).map(g => `<button data-id="${g.id}"><span>${g.icon} ${g.name}</span><b>${plays[g.id] || 0}</b></button>`).join("")}</div>` +
    '<p class="hint">Export, import, cloud sync and resetting your progress are in <a href="#settings" id="toSet">⚙️ Settings → Save data</a>.</p>';
  stage.querySelectorAll(".stats button").forEach(b => b.onclick = () => open(b.dataset.id));
  stage.querySelector("#toSet").onclick = e => { e.preventDefault(); open("settings", "s-data"); };
}

/* ---------- settings ---------- */
const THEMES = [["indigo", "Indigo", "#0e1120", "#21263f"], ["midnight", "Midnight", "#000000", "#16181f"], ["slate", "Slate", "#111418", "#242a32"],
  ["forest", "Forest", "#0c1512", "#1c2c26"], ["plum", "Plum", "#150d1a", "#2a1c33"], ["ocean", "Ocean", "#07141f", "#12293a"]];
const ACCENTS = [["#7c5cff", "Violet"], ["#3b82f6", "Blue"], ["#0ea5e9", "Sky"], ["#14b8a6", "Teal"], ["#22c55e", "Green"],
  ["#eab308", "Gold"], ["#f97316", "Orange"], ["#ec4899", "Pink"], ["#ef4444", "Red"]];
const swt = key => `<label class="sw"><input type="checkbox" data-p="${key}"${prefs[key] ? " checked" : ""}><i></i></label>`;
const row = (title, desc, ctl, id) => `<div class="srow"${id ? ` id="${id}"` : ""}><div class="stxt"><b>${title}</b>${desc ? `<small>${desc}</small>` : ""}</div><div class="sctl">${ctl}</div></div>`;
const segH = (id, opts) => `<div class="seg" id="${id}">${opts.map(([v, l]) => `<button data-d="${v}">${l}</button>`).join("")}</div>`;
function renderSettings(jump){
  setTitle("⚙️ Settings", "For the whole arcade. Each game keeps its own options inside the game.");
  const wakeOk = "wakeLock" in navigator;
  stage.innerHTML = '<div class="settings">' +
    '<div class="sjump">' + [["s-look", "🎨 Look"], ["s-sound", "🔊 Sound"], ["s-games", "🎮 Games"], ["s-data", "💾 Save data"], ["s-about", "ℹ️ About"]]
      .map(([id, l]) => `<button data-j="${id}">${l}</button>`).join("") + "</div>" +

    '<section class="scard" id="s-look"><h3>🎨 Appearance</h3>' +
    row("Theme", "Colours of the menus and panels.", `<div class="themes">${THEMES.map(([v, l, a, b]) =>
      `<button data-theme-pick="${v}" title="${l}" style="--a:${a};--b:${b}"><i></i><span>${l}</span></button>`).join("")}</div>`) +
    row("Accent colour", "Buttons, highlights and the active menu entry.", `<div class="accents">${ACCENTS.map(([c, l]) =>
      `<button data-accent="${c}" title="${l}" aria-label="${l}" style="--c:${c}"></button>`).join("")}</div>`) +
    row("Text size", "Size of the text in menus and in the games that use the page font.", segH("pText", [[90, "Small"], [100, "Normal"], [112, "Large"], [125, "Huge"]])) +
    row("Animations", "“Device” follows your system's reduce-motion setting.", segH("pMotion", [["system", "Device"], ["full", "Full"], ["reduce", "Reduced"]])) +
    row("Folded sidebar", "Show the sidebar on computers as a slim column of icons. The « button at its top does the same.",
      `<label class="sw"><input type="checkbox" id="pFold"${document.documentElement.classList.contains("side-folded") ? " checked" : ""}><i></i></label>`) +
    "</section>" +

    '<section class="scard" id="s-sound"><h3>🔊 Sound</h3>' +
    row("Sound effects", "All arcade sounds. The 🔊 button in the menu does the same.", `<label class="sw"><input type="checkbox" id="pSound"${sound.on ? " checked" : ""}><i></i></label>`) +
    row("Volume", "", `<div class="vol"><input type="range" id="pVol" min="0" max="100" step="5" value="${prefs.vol}" aria-label="Volume"><output id="pVolT">${prefs.vol}%</output><button class="btn ghost sm" id="pTest">▶ Test</button></div>`) +
    "</section>" +

    '<section class="scard" id="s-games"><h3>🎮 Games</h3>' +
    row("Game screen size", "How big canvas games are drawn on large screens (also the 🔍 button above a game).", segH("pZoom", [[1, "100%"], [1.25, "125%"], [1.5, "150%"], [1.75, "175%"]])) +
    row("Start page", "What opens when you start the arcade.", segH("pStart", [["home", "All games"], ["last", "Last game"], ["trophies", "Trophies"]])) +
    row("Trophy pop-ups", "Show a message when you unlock a trophy.", swt("toasts")) +
    row("NEW badges", "Mark new games on the home page and in the sidebar.", swt("showNew")) +
    row("Play counters", "Show how often you played each game on its card.", swt("showPlays")) +
    (wakeOk ? row("Keep the screen on", "Stop the phone or laptop from dimming its screen while a game is open.", swt("wake")) : "") +
    "</section>" +

    '<section class="scard" id="s-data"><h3>💾 Save data</h3><p class="sintro" id="dataSum"></p>' +
    row("Export a save file", "One file with the progress of <b>every</b> game, your trophies and settings. Keep it as a backup or load it on another device.",
      '<div class="sbtns"><button class="btn" id="expB">⬇ Export</button>' + (saves.canShare() ? '<button class="btn ghost" id="shareB">📤 Share…</button>' : "") + "</div>") +
    row("Import a save file", "Load a file exported on another device. It <b>replaces</b> the progress on this device.",
      '<div class="sbtns"><button class="btn ghost" id="impB">⬆ Import…</button><input type="file" id="impF" hidden></div>') +
    '<div class="cloud" id="cloudBox"></div>' +
    row("Device name", "Shown in save files, so you can tell your devices apart.",
      `<input class="txtin" id="devName" maxlength="40" placeholder="${esc(saves.device())}" value="${esc(store.get("device", ""))}">`) +
    "</section>" +

    '<section class="scard" id="s-about"><h3>ℹ️ About</h3>' +
    `<p class="sintro">Mini Arcade · ${games.length} games · ${TROPHIES.length} trophies. No ads, no accounts, nothing is sent anywhere: your progress lives in this browser (and in your own sync file, if you set one up).</p>` +
    (installEv ? row("Install as an app", "Adds Mini Arcade to your apps; it works offline too.", '<button class="btn" id="instS">📲 Install</button>') : "") +
    row("Reset all progress", "Erases every score, trophy and game save on this device (settings stay). With cloud sync on, the sync file is reset too.",
      '<button class="btn danger" id="wipe">🧹 Reset…</button>') +
    "</section></div>";

  const $ = s => stage.querySelector(s);
  stage.querySelectorAll("[data-j]").forEach(b => b.onclick = () => document.getElementById(b.dataset.j).scrollIntoView({behavior: "smooth", block: "start"}));
  // appearance
  const markLook = () => {
    stage.querySelectorAll("[data-theme-pick]").forEach(b => b.classList.toggle("on", b.dataset.themePick === prefs.theme));
    stage.querySelectorAll("[data-accent]").forEach(b => b.classList.toggle("on", b.dataset.accent === prefs.accent));
  };
  stage.querySelectorAll("[data-theme-pick]").forEach(b => b.onclick = () => { setPref("theme", b.dataset.themePick); markLook(); sfx.click(); });
  stage.querySelectorAll("[data-accent]").forEach(b => b.onclick = () => { setPref("accent", b.dataset.accent); markLook(); sfx.click(); });
  markLook();
  segment(stage, "#pText", String(prefs.text), d => { setPref("text", +d); fitCanvases(); });
  segment(stage, "#pMotion", prefs.motion, d => setPref("motion", d));
  $("#pFold").onchange = e => setFold(e.target.checked);
  // sound
  $("#pSound").onchange = e => setSound(e.target.checked);
  const vol = $("#pVol");
  vol.oninput = () => { sound.vol = vol.value / 100; $("#pVolT").textContent = vol.value + "%"; };
  vol.onchange = () => { setPref("vol", +vol.value); sfx.pop(); };
  $("#pTest").onclick = () => { if(!sound.on) setSound(true); sfx.win(); };
  // games
  segment(stage, "#pZoom", String(zoom), d => setZoom(+d));
  segment(stage, "#pStart", prefs.startPage, d => setPref("startPage", d));
  stage.querySelectorAll("input[data-p]").forEach(c => c.onchange = () => {
    setPref(c.dataset.p, c.checked);
    if(c.dataset.p === "showNew") buildNav();
  });
  // save data
  const sumUp = () => {
    const d = saves.describe(saves.snapshot());
    $("#dataSum").textContent = `On this device: progress in ${plural(d.games, "game")}, ${plural(d.trophies, "trophy").replace("trophys", "trophies")}, ${plural(d.plays, "play")} · ${saves.kb(d.size)} of save data.`;
  };
  sumUp();
  $("#expB").onclick = () => { saves.download(); toast("💾 Save file exported", "Look for it in your downloads."); };
  if($("#shareB")) $("#shareB").onclick = () => saves.share().catch(e => { if(e.name !== "AbortError") toast("📤 Sharing failed", e.message); });
  $("#impB").onclick = () => $("#impF").click();
  $("#impF").onchange = async e => {
    const f = e.target.files[0]; e.target.value = "";
    if(f) importFlow(f);
  };
  const dev = $("#devName");
  dev.onchange = () => { store.set("device", dev.value.trim().slice(0, 40)); };
  renderCloud($("#cloudBox"));
  kit.cleanup(saves.onChange(() => { if(document.contains($("#cloudBox"))) renderCloud($("#cloudBox")); }));
  // about
  if($("#instS")) $("#instS").onclick = () => instB.click();
  $("#wipe").onclick = async () => {
    const ok = await modal({icon: "🧹", title: "Reset all progress?",
      html: "<p>Every score, trophy and game save of Mini Arcade on this device is erased. Your settings stay.</p><p>Tip: export a save file first if you might want it back.</p>",
      buttons: [{label: "Export first", value: "exp", kind: "ghost"}, {label: "Cancel", value: null, kind: "ghost"}, {label: "Erase everything", value: "wipe", kind: "danger"}]});
    if(ok === "exp") saves.download();
    if(ok === "wipe") saves.resetAll();
  };
  if(jump) requestAnimationFrame(() => { const el = document.getElementById(jump); if(el) el.scrollIntoView({block: "start"}); });
}
async function importFlow(f){
  let file;
  try{
    if(f.size > 50 * 1048576) throw new Error("That file is far too big to be a Mini Arcade save.");
    file = saves.parse(await f.text());
  }catch(e){
    return modal({icon: "⚠️", title: "Can't import this file", html: `<p>${esc(e.message)}</p>`, buttons: [{label: "OK", value: 1}]});
  }
  const d = saves.describe(file.data);
  const ok = await modal({icon: "📥", title: "Load this save?",
    html: `<div class="cmp one"><div><b>📄 ${esc(f.name)}</b><span>Saved ${saves.when(file.savedAtMs)} on ${esc(file.device || "unknown device")}</span>` +
      `<span>🏆 ${plural(d.trophies, "trophy").replace("trophys", "trophies")} · 🎮 progress in ${plural(d.games, "game")} · ${saves.kb(d.size)}</span></div></div>` +
      "<p>The progress on this device is <b>replaced</b> by this save. The page reloads afterwards.</p>",
    buttons: [{label: "Cancel", value: false, kind: "ghost"}, {label: "Load save", value: true}]});
  if(!ok) return;
  try{ saves.importFile(file); }
  catch(e){ modal({icon: "⚠️", title: "Import failed", html: `<p>${esc(e.message)}</p>`, buttons: [{label: "OK", value: 1}]}); }
}
/* what "Save to sync file" does in this browser (one-tap mode) */
function saveHow(){
  if(typeof window.showSaveFilePicker === "function") return "opens a save dialog: pick any folder (cloud folders included) and replace the old file.";
  if(saves.canShare()) return "opens the share sheet: choose <b>Save to Files</b> (or your cloud app), pick the folder (iCloud Drive, OneDrive, Google Drive, on this device…) and tap <b>Replace</b> if the file is already there.";
  return `downloads <b>${esc(saves.SYNC_NAME)}</b> to your <b>Downloads</b> folder (${esc(saves.browserInfo().name)} can't ask where). Move it to your cloud folder with the Files app, or turn on “Ask where to save files” in the browser's download settings if it has that.`;
}
function renderCloud(box){
  const c = saves.cloud, m = saves.meta;
  const auto = saves.supported && c.state !== "manual";
  let h = '<div class="chead"><span class="cic">☁️</span><div><b>Sync file</b><small>' + (auto
    ? "Keep one save file wherever you like: on this device or in a OneDrive, Google Drive, Dropbox or iCloud folder. Every change is saved there automatically and picked up by your other devices."
    : "Keep one save file wherever you like: on this device or in iCloud Drive, OneDrive, Google Drive or Dropbox. Save to it with one tap, load it on your other devices.") + "</small></div></div>";
  if(c.state === "manual"){
    const dirty = saves.manualDirty();
    h += `<div class="cstat ${dirty ? "warn" : "ok"}"><i class="dot"></i><div><b>${esc(saves.SYNC_NAME)}</b><small>${dirty ? "This device has progress that isn't in the file yet." :
      m.lastSync ? "Up to date · saved or loaded " + esc(saves.when(m.lastSync)) : "Not saved yet"}</small></div></div>` +
      '<div class="sbtns"><button class="btn" data-ms="save">⬆ Save to sync file</button><button class="btn ghost" data-ms="load">⬇ Load from sync file</button>' +
      '<button class="btn ghost" id="cOff">⏏ Turn off</button></div>' +
      (saves.adviceHtml() ? `<div class="cnote">${saves.adviceHtml()}</div>` : "") +
      `<ul class="chow"><li><b>Save</b> ${saveHow()}</li>` +
      "<li><b>Load</b> opens the file picker: pick the same file to get the progress made on your other devices.</li>" +
      "<li>This browser doesn't let web pages write to a file by themselves, so here it takes one tap. The ☁️ status in the menu shows when there is unsaved progress.</li></ul>";
  }else if(c.state === "off"){
    if(saves.supported) h += '<ol class="chow"><li><b>First device:</b> “Create sync file” and save it wherever you like: a folder on this device, or your OneDrive, Google Drive, Dropbox or iCloud folder, e.g. <code>OneDrive\\Mini Arcade\\mini-arcade-sync.json</code>.</li>' +
      "<li><b>Other devices:</b> once the cloud app has the file there too, “Use existing file” and pick it.</li>" +
      "<li>You pick the file once in the system's file dialog (web pages can't take a typed-in path) and the arcade remembers it. From then on every change is saved to it automatically.</li></ol>" +
      (saves.ANDROID ? '<p class="cfine">On Android the dialog lists your cloud apps too (OneDrive, Drive, Dropbox…). If creating a new file there fails, save one with ⬇ Export first and then use “Use existing file”.</p>' : "") +
      '<div class="sbtns"><button class="btn" id="cNew">📁 Create sync file…</button><button class="btn ghost" id="cOpen">📂 Use existing file…</button></div>';
    else h += (saves.adviceHtml() ? `<div class="cnote">${saves.adviceHtml()}</div>` : "") +
      `<ol class="chow"><li><b>First device:</b> “Set up sync file”, then: ${saveHow()}</li>` +
      "<li><b>Other devices:</b> “Load existing file” and pick that file.</li>" +
      "<li>This browser doesn't let web pages write to a file by themselves, so saving takes one tap (the menu reminds you); computers with Chrome or Edge and Android phones save automatically.</li></ol>" +
      '<div class="sbtns"><button class="btn" id="mNew">📁 Set up sync file…</button><button class="btn ghost" id="mOpen">📂 Load existing file…</button></div>';
  }else{
    const st = {idle: ["ok", "Synced " + (m.lastSync ? saves.ago(m.lastSync) : "")], busy: ["busy", "Syncing…"],
      paused: ["warn", "Paused: the browser needs your OK to use the file again."], error: ["bad", c.error || "Sync problem"],
      conflict: ["warn", c.localChanged ? "Both this device and the file have new progress: choose which one to keep." : "A newer save from another device is waiting."]}[c.state] || ["", c.state];
    h += `<div class="cstat ${st[0]}"><i class="dot"></i><div><b>${esc(c.name || m.name || "sync file")}</b><small>${esc(st[1])}</small></div></div>`;
    if(c.state === "conflict" && c.remote) h += saves.compareHtml(c.remote, saves.describe(c.remote.data), saves.describe(saves.snapshot()));
    h += '<div class="sbtns">' +
      (c.state === "paused" ? '<button class="btn" id="cRe">🔓 Allow access</button>' : "") +
      (c.state === "conflict" ? '<button class="btn" id="cCloud">☁️ Load the cloud save</button><button class="btn ghost" id="cLocal">💻 Keep this device\'s</button>' : "") +
      (c.state === "idle" || c.state === "error" ? '<button class="btn ghost" id="cNow">🔄 Sync now</button>' : "") +
      '<button class="btn ghost" id="cOpen">📂 Other file…</button><button class="btn ghost" id="cOff">⏏ Turn off</button></div>' +
      '<p class="cfine">Saves are written a few seconds after a change and when you leave the page; the file is checked when you come back. ' +
      "Your cloud app's desktop client does the uploading.</p>";
  }
  box.innerHTML = h;
  const on = (id, fn) => { const b = box.querySelector("#" + id); if(b) b.onclick = fn; };
  on("cNew", () => saves.connect("new"));
  on("mNew", () => { saves.manualSetup(); saves.manualSave(); });
  on("mOpen", () => { saves.manualSetup(); saves.manualPick(); });
  manualButtons(box);
  on("cOpen", () => saves.connect("open"));
  on("cRe", () => saves.reconnect());
  on("cNow", () => saves.syncNow());
  on("cCloud", () => saves.useCloud());
  on("cLocal", () => saves.useLocal());
  on("cOff", async () => {
    const ok = await modal({icon: "⏏", title: "Turn cloud sync off?", html: "<p>The sync file stays where it is with your latest progress; this device just stops using it.</p>",
      buttons: [{label: "Cancel", value: false, kind: "ghost"}, {label: "Turn off", value: true}]});
    if(ok) saves.disconnect();
  });
}

/* ---------- cloud status in the sidebar / top bar ---------- */
let conflictAsked = false;
function syncStatus(){
  const c = saves.cloud, m = saves.meta;
  const dirty = c.state === "manual" && saves.manualDirty();
  const [cls, text] = c.state === "manual" ? (dirty ? ["warn", "Unsaved · tap to save"] : ["ok", m.lastSync ? "Saved to file " + saves.ago(m.lastSync) : "Tap to save or load"])
    : ({off: ["off", "Off · set up"], idle: ["ok", "Synced " + (m.lastSync ? saves.ago(m.lastSync) : "")],
    busy: ["busy", "Syncing…"], paused: ["warn", "Paused · tap to allow"], error: ["bad", "Problem · see settings"],
    conflict: ["warn", c.localChanged ? "Choose a save" : "Newer save waiting"]}[c.state] || ["off", c.state]);
  syncB.dataset.s = tbSync.dataset.s = cls;
  document.getElementById("syncT").textContent = text;
  syncB.title = tbSync.title = "Cloud sync: " + text;
  tbSync.hidden = c.state === "off";
}
function onSyncClick(){
  const st = saves.cloud.state;
  if(drawerMq.matches) setDrawer(false);
  if(st === "paused") return saves.reconnect();
  if(st === "conflict") return askConflict();
  if(st === "manual") return manualDialog();
  open("settings", "s-data");
}
syncB.onclick = onSyncClick; tbSync.onclick = onSyncClick;
async function askConflict(){
  const c = saves.cloud;
  if(c.state !== "conflict" || !c.remote) return;
  const v = await modal({icon: "☁️", title: c.localChanged ? "Two different saves" : "Newer save in the cloud",
    html: (c.localChanged ? "<p>Another device saved new progress to the sync file, and this device has new progress too. Which one should be kept? The other is replaced.</p>"
      : "<p>Another device saved newer progress to the sync file. Load it now? Unsaved progress in the open game is replaced.</p>") +
      saves.compareHtml(c.remote, saves.describe(c.remote.data), saves.describe(saves.snapshot())),
    buttons: [{label: "Later", value: null, kind: "ghost"}, {label: "Keep this device's", value: "local", kind: "ghost"}, {label: "Load the cloud save", value: "cloud"}]});
  if(v === "cloud") saves.useCloud();
  else if(v === "local") saves.useLocal();
}
/* sync file by hand (iPhone, Firefox, …): Save and Load must run straight from a tap, so the buttons act themselves */
function manualButtons(el){
  el.querySelectorAll("[data-ms]").forEach(b => b.onclick = () => {
    const m = el.closest(".modal");
    if(m) m.querySelector(".mbtns button").click();   // close the dialog first
    if(b.dataset.ms === "save") saves.manualSave(); else saves.manualPick();
  });
}
function manualDialog(){
  const dirty = saves.manualDirty(), m = saves.meta;
  modal({icon: "☁️", title: "Sync file",
    html: `<p>${dirty ? "This device has progress that isn't in your sync file yet." : m.lastSync ? "Last saved or loaded " + saves.when(m.lastSync) + "." : "Not saved yet."}</p>` +
      '<div class="mgrid"><button class="btn" data-ms="save">⬆ Save to sync file</button><button class="btn ghost" data-ms="load">⬇ Load from sync file</button></div>' +
      `<p class="mfine"><b>Save</b> ${saveHow()} <b>Load</b> opens the file picker: pick ${esc(saves.SYNC_NAME)}.</p>`,
    buttons: [{label: "Close", value: null, kind: "ghost"}], onOpen: manualButtons});
}
/* reminder bar on the menu pages (sync file by hand only) */
const syncBar = document.getElementById("syncBar");
function updateSyncBar(){
  let h = "";
  if(saves.cloud.state === "manual" && (page === "home" || page === "trophies")){
    let asked = false; try{ asked = !!sessionStorage.getItem("miniArcade.loadAsked"); }catch(e){}
    if(saves.manualDirty() && saves.meta.hash !== undefined && saves.meta.lastSync)
      h = '<span>☁️ You have progress that isn\'t in your sync file yet.</span><button class="btn sm" data-ms="save">⬆ Save</button>';
    else if(!asked)
      h = '<span>☁️ Played on another device? Load the latest save from your sync file.</span><button class="btn sm" data-ms="load">⬇ Load</button>';
    if(h) h += '<button class="btn ghost sm" id="sbX" aria-label="Hide">✕</button>';
  }
  syncBar.innerHTML = h; syncBar.hidden = !h;
  if(!h) return;
  manualButtons(syncBar);
  syncBar.querySelectorAll("[data-ms=load],#sbX").forEach(b => b.addEventListener("click", () => { try{ sessionStorage.setItem("miniArcade.loadAsked", "1"); }catch(e){} }));
  document.getElementById("sbX").addEventListener("click", () => { syncBar.hidden = true; });
}
saves.onChange(c => {
  syncStatus(); updateSyncBar();
  if(c.state === "conflict" && !conflictAsked){
    conflictAsked = true;
    if(isGame(page)) toast("☁️ Newer save in your sync file", "Tap the ☁️ cloud status to choose which save to keep.");
    else askConflict();
  }
  if(c.state !== "conflict") conflictAsked = false;
});
saves.beforeApply = () => { kit.dispose(); kit = makeKit(); stage.innerHTML = ""; };
saves.inGame = () => isGame(page);
setInterval(syncStatus, 30000);   // keeps "Synced 3 min ago" fresh

/* ---------- opening pages ---------- */
function setTitle(h, d){ gTitle.textContent = h; gDesc.textContent = d; }
function open(id, jump){
  kit.dispose(); kit = makeKit();
  if(document.activeElement && document.activeElement !== document.body && !side.contains(document.activeElement)) document.activeElement.blur();
  const g = gameById(id);
  page = g ? id : PAGES[id] ? id : "home";
  try{ history.replaceState(null, "", "#" + page); }catch(e){}
  store.set("lastPage", page);
  stage.innerHTML = ""; window.scrollTo(0, 0);
  document.body.dataset.page = g ? "game" : page;
  fsB.style.display = g && document.fullscreenEnabled ? "" : "none";
  favB.style.display = zoomB.style.display = g ? "" : "none";
  if(!g && document.fullscreenElement) document.exitFullscreen().catch(() => {});
  const [ic, nm] = g ? [g.icon, g.name] : PAGES[page];
  tbTitle.textContent = ic + " " + nm;
  document.title = g ? `${g.name} · Mini Arcade` : page === "home" ? "Mini Arcade" : `${nm} · Mini Arcade`;
  updateWake(); updateSyncBar();
  if(!g) buildNav();
  if(page === "home") return renderHome();
  if(page === "trophies") return renderTrophies();
  if(page === "settings"){ renderSettings(jump); if(saves.cloud.state === "conflict" && !conflictAsked){ conflictAsked = true; askConflict(); } return; }
  setTitle(g.icon + " " + g.name, g.desc); syncFav();
  const plays = store.get("plays", {}); plays[id] = (plays[id] || 0) + 1; store.set("plays", plays);
  const recent = store.get("recent", []).filter(x => x !== id && isGame(x)); recent.unshift(id); store.set("recent", recent.slice(0, 6));
  award("first");
  const tried = games.filter(x => plays[x.id]).length;
  if(tried >= 5) award("explorer");
  if(tried >= games.length) award("globetrotter");
  buildNav();
  g.start(stage, kit);
  fitCanvases();
}
function syncFav(){
  const on = favs().includes(page);
  favB.innerHTML = (on ? "★" : "☆") + '<span class="tl"> Favourite</span>'; favB.classList.toggle("on", on);
  favB.title = on ? "Remove from favourites" : "Add to favourites (shown at the top of the sidebar)";
}
favB.onclick = () => { if(isGame(page)) toggleFav(page); favB.blur(); };

/* canvas sizing: the size setting scales every canvas; fullscreen fills the screen */
function fitCanvases(){
  const fs = document.fullscreenElement === mainEl, avail = stage.clientWidth;
  stage.querySelectorAll("canvas").forEach(cv => {
    let w = cv.width * zoom;
    if(fs) w = Math.max(w, (window.innerHeight - 240) * cv.width / cv.height);
    cv.style.width = Math.floor(Math.min(w, avail)) + "px";
  });
}
new MutationObserver(fitCanvases).observe(stage, {subtree: true, childList: true, attributes: true, attributeFilter: ["width", "height"]});
window.addEventListener("resize", fitCanvases);
document.addEventListener("fullscreenchange", () => { fsB.innerHTML = document.fullscreenElement ? '✕<span class="tl"> Exit fullscreen</span>' : '⛶<span class="tl"> Fullscreen</span>'; fitCanvases(); });
fsB.onclick = () => { if(document.fullscreenElement) document.exitFullscreen().catch(() => {}); else if(mainEl.requestFullscreen) mainEl.requestFullscreen().catch(() => {}); };

/* sound + size */
function syncTools(){
  sndB.textContent = sound.on ? "🔊" : "🔇"; sndB.title = sound.on ? "Sound on (tap to mute)" : "Sound off (tap to turn on)";
  sideSnd.querySelector(".ic").textContent = sound.on ? "🔊" : "🔇";
  sideSnd.querySelector(".txt").textContent = sound.on ? "Sound on" : "Sound off";
  sideSnd.title = sndB.title;
  zoomB.textContent = `🔍 ${Math.round(zoom * 100)}%`;
}
function setSound(on){ sound.on = on; store.set("sound", on); syncTools(); sfx.click(); const c = document.getElementById("pSound"); if(c) c.checked = on; }
function setZoom(z){ zoom = z; store.set("zoom", z); syncTools(); fitCanvases(); }
sndB.onclick = () => { setSound(!sound.on); sndB.blur(); };
sideSnd.onclick = () => { setSound(!sound.on); sideSnd.blur(); };
zoomB.onclick = () => { const Z = [1, 1.25, 1.5, 1.75]; setZoom(Z[(Z.indexOf(zoom) + 1) % Z.length]); zoomB.blur(); };

/* keep the screen on while a game is open (setting) */
async function updateWake(){
  const want = prefs.wake && isGame(page) && !document.hidden && "wakeLock" in navigator;
  if(want && !wake){
    try{ wake = await navigator.wakeLock.request("screen"); wake.addEventListener("release", () => { wake = null; }); }catch(e){ wake = null; }
  }else if(!want && wake){ const w = wake; wake = null; w.release().catch(() => {}); }
}
document.addEventListener("visibilitychange", updateWake);

/* progressive web app: offline cache (sw.js) and an install button. Service workers need http(s),
   so when index.html is opened straight from disk (file://) this quietly does nothing. */
if("serviceWorker" in navigator && /^https?:$/.test(location.protocol))
  window.addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));
let installEv = null;
window.addEventListener("beforeinstallprompt", e => { e.preventDefault(); installEv = e; instB.hidden = false; });
window.addEventListener("appinstalled", () => { installEv = null; instB.hidden = true; toast("📲 Mini Arcade installed", "Find it with your other apps. It works offline too."); });
instB.onclick = async () => {
  instB.blur(); if(!installEv) return;
  installEv.prompt();
  try{ await installEv.userChoice; }catch(e){}
  installEv = null; instB.hidden = true;
};

/* start: wait (briefly) for the cloud check, so a newer save from another device is loaded before a game opens */
syncFoldBtn(); syncTools(); buildNav(); syncStatus();
(async () => {
  await Promise.race([saves.ready, new Promise(r => setTimeout(r, 2500))]);
  let first = (location.hash || "").slice(1);
  if(!first) first = prefs.startPage === "last" ? store.get("lastPage", "home") : prefs.startPage === "trophies" ? "trophies" : "home";
  open(first);
  try{
    const note = JSON.parse(sessionStorage.getItem("miniArcade.note") || "null");
    sessionStorage.removeItem("miniArcade.note");
    if(note) toast(`${note.icon} ${note.title}`, note.sub);
  }catch(e){}
})();
