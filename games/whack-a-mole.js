"use strict";
/* Whack-a-Mole */
games.push({ id:"whack", name:"Whack-a-Mole", icon:"🔨", cat:"Action", isNew:true, desc:"Bop as many moles as you can in 30 seconds. Crowns are worth triple — never hit a bomb!",
start(root, k){
  root.innerHTML = hud([["Score","sc"],["Combo","cb"],["Time","tm"],["Best","bs"]]) +
    '<div class="whack" id="wh"></div><div class="status" id="st" style="margin-top:14px"></div><div class="row"><button class="btn" id="go">Start</button></div>' +
    '<div class="hint">Click / tap the moles, or use the number pad (7 8 9 · 4 5 6 · 1 2 3) · 🐹 +1 · 👑 +3 · 💣 −5 · combo 10+ gives a bonus point</div>';
  const $ = id => root.querySelector("#" + id), DUR = 30, KEYMAP = "789456123";
  let best = store.get("whack", 0), score = 0, combo = 0, left = DUR, running = false, timer = null, gen = 0;
  const holes = [];
  $("bs").textContent = best; $("tm").textContent = DUR + "s";
  for(let i = 0; i < 9; i++){
    const el = document.createElement("button"); el.className = "hole"; el.innerHTML = '<span class="mole"></span>';
    const h = {el, mole: el.firstChild, type: null, tid: 0};
    k.on(el, "pointerdown", e => { e.preventDefault(); whack(h); });
    $("wh").appendChild(el); holes.push(h);
  }
  const sync = () => { $("sc").textContent = score; $("cb").textContent = combo; };
  function hide(h){ h.type = null; h.el.classList.remove("up", "hit"); }
  function show(h){
    const r = Math.random(), prog = 1 - left / DUR;
    h.type = r < 0.1 ? "gold" : r < 0.2 + prog * 0.12 ? "bomb" : "mole";
    h.mole.textContent = {mole:"🐹", gold:"👑", bomb:"💣"}[h.type];
    h.el.classList.add("up");
    const life = (h.type === "gold" ? 650 : 1000) * (1 - prog * 0.45);
    h.tid = k.timeout(() => { if(h.type === "mole" || h.type === "gold"){ combo = 0; sync(); } hide(h); }, life);
  }
  function pop(h, txt, col){ const f = document.createElement("span"); f.className = "float"; f.textContent = txt; f.style.color = col; h.el.appendChild(f); k.timeout(() => f.remove(), 600); }
  function whack(h){
    if(!running || !h.type || h.type === "hit") return;
    clearTimeout(h.tid);
    if(h.type === "bomb"){
      score = Math.max(0, score - 5); combo = 0; pop(h, "−5", "#ef4444"); sfx.boom();
      $("wh").classList.add("shake"); k.timeout(() => $("wh").classList.remove("shake"), 320);
    } else {
      combo++; const pts = (h.type === "gold" ? 3 : 1) + (combo >= 10 ? 1 : 0); score += pts;
      pop(h, "+" + pts, h.type === "gold" ? "#facc15" : "#4ade80"); sfx.pop();
    }
    h.type = "hit"; h.el.classList.add("hit"); h.tid = k.timeout(() => hide(h), 180);
    sync();
  }
  function schedule(g){
    if(!running || g !== gen) return;
    const free = () => holes.filter(h => !h.type), prog = 1 - left / DUR;
    let f = free(); if(f.length) show(f[rnd(f.length)]);
    if(prog > 0.45 && Math.random() < 0.35){ f = free(); if(f.length) show(f[rnd(f.length)]); }
    k.timeout(() => schedule(g), 760 - prog * 390);
  }
  function start(){
    gen++; score = 0; combo = 0; left = DUR; running = true;
    holes.forEach(h => { clearTimeout(h.tid); hide(h); }); sync();
    $("st").textContent = ""; $("go").textContent = "Restart";
    if(timer) clearInterval(timer);
    timer = k.interval(() => { left -= 0.1; $("tm").textContent = Math.max(0, Math.ceil(left)) + "s"; if(left <= 0) end(); }, 100);
    schedule(gen);
  }
  function end(){
    running = false; clearInterval(timer); holes.forEach(h => { clearTimeout(h.tid); hide(h); });
    const rec = score > best; if(rec){ best = score; store.set("whack", best); $("bs").textContent = best; }
    if(score >= 40) award("whack40");
    $("st").textContent = `⏱️ Time! You scored ${score}${rec ? " — new best! 🏆" : ""}`; $("go").textContent = "Play again"; sfx.win();
  }
  k.on(window, "keydown", e => {
    const i = KEYMAP.indexOf(e.key);
    if(i >= 0){ e.preventDefault(); whack(holes[i]); }
    else if(!running && (e.key === "Enter" || e.key === " ")){ e.preventDefault(); start(); }
  });
  $("go").onclick = start;
}});
