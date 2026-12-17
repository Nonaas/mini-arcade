"use strict";
/* App shell: sidebar nav, home page, trophies page, opening/closing games, canvas sizing. */
const nav = document.getElementById("nav"), stage = document.getElementById("stage"), mainEl = document.querySelector("main");
const gTitle = document.getElementById("gTitle"), gDesc = document.getElementById("gDesc");
const fsB = document.getElementById("fsB"), sndB = document.getElementById("sndB"), zoomB = document.getElementById("zoomB");
let kit = makeKit(), zoom = store.get("zoom", 1.25);

function addNav(id, icon, name){
  const b = document.createElement("button"); b.dataset.id = id;
  b.innerHTML = `<span class="ic">${icon}</span><span>${name}</span>`;
  b.onclick = () => open(id); nav.appendChild(b);
}
addNav("home", "🏠", "All games");
addNav("trophies", "🏆", "Trophies");
nav.insertAdjacentHTML("beforeend", '<div class="navsep"></div>');
games.forEach(g => addNav(g.id, g.icon, g.name));
document.getElementById("tagline").textContent = `${games.length} games · ${TROPHIES.length} trophies · pick one on the left and switch any time.`;

function bestLabel(g){
  const v = store.get(g.id, null);
  if(v == null) return "Not played yet";
  return g.best ? g.best(v) : `Best score: ${v}`;
}
function renderHome(){
  const plays = store.get("plays", {});
  gTitle.textContent = "Choose a game";
  gDesc.textContent = `${games.length} games · ${Object.keys(trophies).length}/${TROPHIES.length} trophies · everything is saved in this browser`;
  const CATS = ["All", "Action", "Adventure", "Puzzle", "Brain", "Classic", "2 Players"];
  stage.innerHTML = '<div class="toolbar"><input id="q" type="search" placeholder="Search games…" aria-label="Search games">' +
    `<div class="seg" id="cats">${CATS.map(x => `<button data-d="${x}">${x}</button>`).join("")}</div>` +
    '<button class="btn" id="rand">🎲 Surprise me</button></div><div class="cards" id="cards"></div>';
  let cat = store.get("homeCat", "All"), q = "";
  if(!CATS.includes(cat)) cat = "All";
  const wrap = stage.querySelector("#cards");
  const draw = () => {
    wrap.innerHTML = "";
    const inCat = g => cat === "All" || g.cat === cat || (cat === "2 Players" && g.twoPlayer);
    const list = games.filter(g => inCat(g) && (g.name + " " + g.desc + " " + g.cat + (g.twoPlayer ? " 2 players two" : "")).toLowerCase().includes(q));
    list.forEach(x => {
      const card = document.createElement("button"); card.className = "gcard";
      card.innerHTML = `${x.isNew ? '<em class="new">NEW</em>' : ""}<div class="ic">${x.icon}</div><span class="tag">${x.cat}</span>${x.twoPlayer ? '<span class="tag duo">👥 2 players</span>' : ""}<h3>${x.name}</h3><p>${x.desc}</p>` +
        `<small>${bestLabel(x)}</small><small class="plays">▶ ${plays[x.id] || 0} play${plays[x.id] === 1 ? "" : "s"}</small>`;
      card.onclick = () => open(x.id); wrap.appendChild(card);
    });
    if(!list.length) wrap.innerHTML = '<p class="empty">No games match your search.</p>';
  };
  segment(stage, "#cats", cat, d => { cat = d; store.set("homeCat", d); draw(); });
  kit.on(stage.querySelector("#q"), "input", e => { q = e.target.value.trim().toLowerCase(); draw(); });
  stage.querySelector("#rand").onclick = () => open(games[rnd(games.length)].id);
  draw();
}
function renderTrophies(){
  const n = Object.keys(trophies).length, plays = store.get("plays", {}), total = Object.values(plays).reduce((a, b) => a + b, 0);
  gTitle.textContent = "🏆 Trophies"; gDesc.textContent = `${n} of ${TROPHIES.length} unlocked`;
  stage.innerHTML = `<div class="progress"><i style="width:${n / TROPHIES.length * 100}%"></i></div>` +
    `<div class="trophies">${TROPHIES.map(t => `<div class="trophy${trophies[t.id] ? " got" : ""}"><div class="ic">${trophies[t.id] ? t.icon : "🔒"}</div><div><b>${t.name}</b><p>${t.desc}</p>` +
      `${trophies[t.id] ? `<small>Unlocked ${new Date(trophies[t.id]).toLocaleDateString()}</small>` : ""}</div></div>`).join("")}</div>` +
    `<h3 class="sub">Play stats · ${total} game${total === 1 ? "" : "s"} started</h3>` +
    `<div class="stats">${games.slice().sort((a, b) => (plays[b.id] || 0) - (plays[a.id] || 0)).map(g => `<button data-id="${g.id}"><span>${g.icon} ${g.name}</span><b>${plays[g.id] || 0}</b></button>`).join("")}</div>` +
    '<div class="row"><button class="btn ghost" id="wipe">Reset all scores &amp; trophies</button></div>';
  stage.querySelectorAll(".stats button").forEach(b => b.onclick = () => open(b.dataset.id));
  stage.querySelector("#wipe").onclick = () => {
    if(!confirm("Erase every score, trophy and setting that Mini Arcade saved in this browser?")) return;
    try{ Object.keys(localStorage).filter(key => key.startsWith("miniArcade.")).forEach(key => localStorage.removeItem(key)); }catch(e){}
    trophies = {}; open("trophies");
  };
}
function open(id){
  kit.dispose(); kit = makeKit();
  if(document.activeElement && document.activeElement !== document.body) document.activeElement.blur();
  const g = games.find(x => x.id === id), page = g ? id : id === "trophies" ? "trophies" : "home";
  nav.querySelectorAll("button").forEach(b => b.classList.toggle("active", b.dataset.id === page));
  try{ history.replaceState(null, "", "#" + page); }catch(e){}
  stage.innerHTML = "";
  fsB.style.display = g && document.fullscreenEnabled ? "" : "none";
  if(!g && document.fullscreenElement) document.exitFullscreen().catch(() => {});
  if(page === "home") return renderHome();
  if(page === "trophies") return renderTrophies();
  gTitle.textContent = g.icon + " " + g.name; gDesc.textContent = g.desc;
  const plays = store.get("plays", {}); plays[id] = (plays[id] || 0) + 1; store.set("plays", plays);
  award("first");
  const tried = games.filter(x => plays[x.id]).length;
  if(tried >= 5) award("explorer");
  if(tried >= games.length) award("globetrotter");
  g.start(stage, kit);
  fitCanvases();
}

/* canvas sizing: the size button scales every canvas; fullscreen fills the screen */
function fitCanvases(){
  const fs = document.fullscreenElement === mainEl, avail = stage.clientWidth;
  stage.querySelectorAll("canvas").forEach(cv => {
    let w = cv.width * zoom;
    if(fs) w = Math.max(w, (window.innerHeight - 240) * cv.width / cv.height);
    cv.style.width = Math.floor(Math.min(w, avail)) + "px";
  });
}
new MutationObserver(fitCanvases).observe(stage, {subtree:true, childList:true, attributes:true, attributeFilter:["width","height"]});
window.addEventListener("resize", fitCanvases);
document.addEventListener("fullscreenchange", () => { fsB.textContent = document.fullscreenElement ? "✕ Exit fullscreen" : "⛶ Fullscreen"; fitCanvases(); });
fsB.onclick = () => { if(document.fullscreenElement) document.exitFullscreen().catch(() => {}); else if(mainEl.requestFullscreen) mainEl.requestFullscreen().catch(() => {}); };

const syncTools = () => { sndB.textContent = sound.on ? "🔊 Sound on" : "🔇 Sound off"; zoomB.textContent = `🔍 Size ${Math.round(zoom * 100)}%`; };
sndB.onclick = () => { sound.on = !sound.on; store.set("sound", sound.on); syncTools(); sfx.click(); sndB.blur(); };
zoomB.onclick = () => { const Z = [1, 1.25, 1.5, 1.75]; zoom = Z[(Z.indexOf(zoom) + 1) % Z.length]; store.set("zoom", zoom); syncTools(); fitCanvases(); zoomB.blur(); };
syncTools();

/* progressive web app: offline cache (sw.js) and an install button. Service workers need http(s),
   so when index.html is opened straight from disk (file://) this quietly does nothing. */
if("serviceWorker" in navigator && /^https?:$/.test(location.protocol))
  window.addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));
const instB = document.getElementById("instB");
let installEv = null;
window.addEventListener("beforeinstallprompt", e => { e.preventDefault(); installEv = e; instB.hidden = false; });
window.addEventListener("appinstalled", () => { installEv = null; instB.hidden = true; toast("📲 Mini Arcade installed", "Find it with your other apps. It works offline too."); });
instB.onclick = async () => {
  instB.blur(); if(!installEv) return;
  installEv.prompt();
  try{ await installEv.userChoice; }catch(e){}
  installEv = null; instB.hidden = true;
};

open((location.hash || "").slice(1) || "home");
