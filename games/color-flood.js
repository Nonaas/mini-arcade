"use strict";
/* Color Flood */
games.push({ id:"flood", name:"Color Flood", icon:"🌊", cat:"Puzzle", isNew:true, desc:"Flood the whole board with a single color from the top-left corner before you run out of moves.",
best: v => `Boards won: ${v.wins || 0}`,
start(root, k){
  const SIZES = {small:{n:10, m:19}, medium:{n:14, m:25}, large:{n:18, m:32}};
  const COLS = ["#ef4444","#f59e0b","#22c55e","#06b6d4","#8b5cf6","#ec4899"];
  root.innerHTML = hud([["Moves","mv"],["Wins","wn"],["Best","bs"]]) +
    '<div class="row" style="margin:0 0 10px"><div class="seg" id="diff"><button data-d="small">Small</button><button data-d="medium">Medium</button><button data-d="large">Large</button></div></div>' +
    '<canvas width="420" height="420"></canvas><div class="fcols" id="fc"></div><div class="status" id="st"></div><div class="row"><button class="btn" id="ng">New board</button></div>' +
    '<div class="hint">Pick a color (buttons, keys 1–6, or click any square) — your region grows from the top-left corner</div>';
  const cv = root.querySelector("canvas"), c = cv.getContext("2d"), $ = id => root.querySelector("#" + id);
  let data = store.get("flood", null) || {wins:0, best:{}}; data.best = data.best || {};
  let size = store.get("floodSize", "medium"), N, MAXM, g, moves, over, owned;
  segment(root, "#diff", size, d => { size = d; store.set("floodSize", d); newGame(); });
  COLS.forEach((col, i) => { const b = document.createElement("button"); b.style.background = col; b.title = "Color " + (i + 1); b.onclick = () => pick(i); $("fc").appendChild(b); });
  function region(){
    const seen = new Uint8Array(N * N), st = [0], col0 = g[0]; seen[0] = 1; let n = 0;
    while(st.length){
      const i = st.pop(); n++;
      const x = i % N, y = Math.floor(i / N);
      for(const j of [x > 0 ? i - 1 : -1, x < N - 1 ? i + 1 : -1, y > 0 ? i - N : -1, y < N - 1 ? i + N : -1])
        if(j >= 0 && !seen[j] && g[j] === col0){ seen[j] = 1; st.push(j); }
    }
    return {seen, n};
  }
  function newGame(){
    ({n:N, m:MAXM} = SIZES[size]);
    g = Array.from({length: N * N}, () => rnd(COLS.length)); moves = 0; over = false; owned = region().seen;
    $("st").textContent = ""; sync(); draw();
  }
  function sync(){
    $("mv").textContent = `${moves}/${MAXM}`; $("wn").textContent = data.wins; $("bs").textContent = data.best[size] != null ? data.best[size] + " moves" : "–";
    [...$("fc").children].forEach((b, i) => b.classList.toggle("cur", g && i === g[0]));
  }
  function pick(ci){
    if(over || ci === g[0]) return;
    const r = region().seen; for(let i = 0; i < N * N; i++) if(r[i]) g[i] = ci;
    moves++; sfx.click();
    const rg = region(); owned = rg.seen;
    if(rg.n === N * N){
      over = true; data.wins++;
      const rec = data.best[size] == null || moves < data.best[size]; if(rec) data.best[size] = moves;
      store.set("flood", data); award("flood"); sfx.win();
      $("st").textContent = `🎉 Flooded in ${moves} moves${rec ? " — new best!" : ""}`;
    } else if(moves >= MAXM){ over = true; sfx.bad(); $("st").textContent = `🌧️ Out of moves — ${Math.round(rg.n / (N * N) * 100)}% flooded.`; }
    sync(); draw();
  }
  function draw(){
    const S = cv.width / N;
    for(let i = 0; i < N * N; i++){
      const x = (i % N) * S, y = Math.floor(i / N) * S;
      c.fillStyle = COLS[g[i]]; c.fillRect(x, y, S + 0.5, S + 0.5);
      if(owned[i]){ c.fillStyle = "rgba(255,255,255,.16)"; c.fillRect(x, y, S + 0.5, S + 0.5); }
    }
    c.strokeStyle = "rgba(255,255,255,.85)"; c.lineWidth = 2;
    for(let i = 0; i < N * N; i++){
      if(!owned[i]) continue;
      const x = (i % N) * S, y = Math.floor(i / N) * S, cx = i % N, cy = Math.floor(i / N);
      c.beginPath();
      if(cy === 0 || !owned[i - N]){ c.moveTo(x, y); c.lineTo(x + S, y); }
      if(cy === N - 1 || !owned[i + N]){ c.moveTo(x, y + S); c.lineTo(x + S, y + S); }
      if(cx === 0 || !owned[i - 1]){ c.moveTo(x, y); c.lineTo(x, y + S); }
      if(cx === N - 1 || !owned[i + 1]){ c.moveTo(x + S, y); c.lineTo(x + S, y + S); }
      c.stroke();
    }
  }
  k.on(cv, "click", e => { const p = canvasPos(cv, e), S = cv.width / N, i = Math.floor(p.y / S) * N + Math.floor(p.x / S); if(i >= 0 && i < N * N) pick(g[i]); });
  k.on(window, "keydown", e => { const i = "123456".indexOf(e.key); if(i >= 0) pick(i); else if(e.key === "Enter" && over) newGame(); });
  $("ng").onclick = newGame;
  newGame();
}});
