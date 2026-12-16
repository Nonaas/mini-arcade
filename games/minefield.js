"use strict";
/* Minefield */
games.push({ id:"mines", name:"Minefield", icon:"💣", cat:"Puzzle", isNew:true, desc:"Reveal every safe square. Numbers count the mines touching each square.",
best: v => { const p = ["easy","medium","hard"].filter(d => v[d] != null).map(d => d[0].toUpperCase() + d.slice(1) + " " + fmtTime(v[d])); return p.length ? "Best: " + p.join(" · ") : "Not cleared yet"; },
start(root, k){
  const DIFF = {easy:{w:9, h:9, m:10}, medium:{w:12, h:12, m:24}, hard:{w:16, h:16, m:44}};
  root.innerHTML = hud([["Mines left","mn"],["Time","tm"],["Best","bs"]]) +
    '<div class="row" style="margin:0 0 10px"><div class="seg" id="diff"><button data-d="easy">Easy</button><button data-d="medium">Medium</button><button data-d="hard">Hard</button></div>' +
    '<button class="btn ghost" id="flagB">🚩 Flag mode: off</button></div>' +
    '<div class="status" id="st"></div><div class="mf" id="mf"></div><div class="row"><button class="btn" id="ng">New game</button></div>' +
    '<div class="hint">Click to reveal · right-click or long-press to flag · click a number to clear around it once its flags are placed · the first click is always safe</div>';
  const $ = id => root.querySelector("#" + id), grid = $("mf");
  let bests = store.get("mines", {}) || {}, diff = store.get("minesDiff", "easy");
  let W, H, M, mine, opn, flag, cnt, first, over, secs, timer, flagMode = false, cells, opened;
  const showBest = () => $("bs").textContent = bests[diff] == null ? "–" : fmtTime(bests[diff]);
  segment(root, "#diff", diff, d => { diff = d; store.set("minesDiff", d); newGame(); });
  $("flagB").onclick = () => { flagMode = !flagMode; $("flagB").textContent = "🚩 Flag mode: " + (flagMode ? "on" : "off"); $("flagB").classList.toggle("on", flagMode); };
  const nb = i => {
    const x = i % W, y = Math.floor(i / W), o = [];
    for(let dy = -1; dy <= 1; dy++) for(let dx = -1; dx <= 1; dx++){
      if(!dx && !dy) continue;
      const nx = x + dx, ny = y + dy;
      if(nx >= 0 && ny >= 0 && nx < W && ny < H) o.push(ny * W + nx);
    }
    return o;
  };
  function newGame(){
    if(timer) clearInterval(timer); timer = null;
    ({w:W, h:H, m:M} = DIFF[diff]);
    mine = new Array(W * H).fill(false); opn = new Array(W * H).fill(false); flag = new Array(W * H).fill(false); cnt = new Array(W * H).fill(0);
    first = true; over = false; secs = 0; opened = 0;
    grid.style.gridTemplateColumns = `repeat(${W}, 1fr)`; grid.style.width = `min(${W * 36}px, 100%)`;
    grid.innerHTML = ""; cells = [];
    for(let i = 0; i < W * H; i++){
      const b = document.createElement("button"); b.className = "mc";
      b.onclick = () => (flagMode ? toggleFlag(i) : reveal(i));
      b.oncontextmenu = e => { e.preventDefault(); toggleFlag(i); };
      let lp = null;
      b.addEventListener("touchstart", () => { lp = setTimeout(() => { lp = "done"; toggleFlag(i); }, 420); }, {passive:true});
      b.addEventListener("touchmove", () => { if(lp !== "done") clearTimeout(lp); lp = null; }, {passive:true});
      b.addEventListener("touchend", e => { if(lp === "done") e.preventDefault(); else clearTimeout(lp); lp = null; });
      grid.appendChild(b); cells.push(b);
    }
    $("tm").textContent = "0:00"; $("st").textContent = ""; showBest(); render();
  }
  function plant(safe){
    const forbid = new Set([safe, ...nb(safe)]);
    shuffle([...Array(W * H).keys()].filter(i => !forbid.has(i))).slice(0, M).forEach(i => mine[i] = true);
    for(let i = 0; i < W * H; i++) cnt[i] = nb(i).filter(j => mine[j]).length;
  }
  function flood(i){
    const st = [i];
    while(st.length){
      const j = st.pop(); if(opn[j] || flag[j]) continue;
      opn[j] = true; opened++;
      if(cnt[j] === 0) nb(j).forEach(n => { if(!opn[n] && !mine[n]) st.push(n); });
    }
  }
  function reveal(i){
    if(over || flag[i]) return;
    if(first){ first = false; plant(i); timer = k.interval(() => { secs++; $("tm").textContent = fmtTime(secs); }, 1000); }
    if(opn[i]){ chord(i); return; }
    if(mine[i]){ lose(i); return; }
    flood(i); sfx.click(); render(); checkWin();
  }
  function chord(i){
    if(!cnt[i]) return;
    const ns = nb(i); if(ns.filter(n => flag[n]).length !== cnt[i]) return;
    const bad = ns.find(n => !flag[n] && mine[n]);
    if(bad !== undefined){ lose(bad); return; }
    ns.forEach(n => { if(!flag[n] && !opn[n]) flood(n); }); sfx.click(); render(); checkWin();
  }
  function toggleFlag(i){ if(over || opn[i] || first) return; flag[i] = !flag[i]; sound.tone(flag[i] ? 760 : 520, .05, "triangle", .05); render(); }
  function lose(i){ over = true; clearInterval(timer); render(i); $("st").textContent = "💥 Boom! Better luck next time."; sfx.boom(); }
  function checkWin(){
    if(opened !== W * H - M) return;
    over = true; clearInterval(timer);
    for(let i = 0; i < W * H; i++) if(mine[i]) flag[i] = true;
    render();
    const rec = bests[diff] == null || secs < bests[diff];
    if(rec){ bests[diff] = secs; store.set("mines", bests); showBest(); }
    $("st").textContent = `🎉 Cleared in ${fmtTime(secs)}${rec ? " — new best!" : ""}`; sfx.win();
    award("mines"); if(diff === "hard") award("minesHard");
  }
  function render(boomAt){
    $("mn").textContent = M - flag.filter(Boolean).length;
    cells.forEach((b, i) => {
      let cls = "mc", t = "";
      if(opn[i]){ cls += " o"; if(cnt[i]){ t = cnt[i]; cls += " n" + cnt[i]; } }
      else if(over && mine[i]){ t = flag[i] ? "🚩" : "💣"; cls += flag[i] ? " f" : " m"; if(i === boomAt) cls += " boom"; }
      else if(over && flag[i]){ t = "❌"; }
      else if(flag[i]){ t = "🚩"; cls += " f"; }
      b.className = cls; b.textContent = t;
    });
  }
  $("ng").onclick = newGame;
  newGame();
}});
