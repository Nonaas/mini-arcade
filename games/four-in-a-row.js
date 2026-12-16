"use strict";
/* Four in a Row */
games.push({ id:"four", name:"Four in a Row", icon:"🔴", cat:"Classic", isNew:true, desc:"Drop discs into the grid and connect four before the computer does.",
best: v => `Record: ${v.w}W · ${v.l}L · ${v.d}D`,
start(root, k){
  root.innerHTML = hud([["You 🟡","w"],["Computer 🔴","l"],["Draws","d"]]) +
    '<div class="row" style="margin:0 0 6px"><div class="seg" id="diff"><button data-d="easy">Easy</button><button data-d="medium">Medium</button><button data-d="hard">Hard</button></div></div>' +
    '<div class="status" id="st"></div><div class="c4" id="c4"></div>' +
    '<div class="row"><button class="btn" id="nr">New round</button><button class="btn ghost" id="rs">Reset score</button></div>' +
    '<div class="hint">Click a column (or press 1–7) to drop your disc · the starting player alternates each round</div>';
  const $ = id => root.querySelector("#" + id), el = $("c4");
  const WIN = [], CELLWIN = Array.from({length:42}, () => []), ORDER = [3, 2, 4, 1, 5, 0, 6];
  for(let r = 0; r < 6; r++) for(let c = 0; c < 7; c++) for(const [dr, dc] of [[0,1],[1,0],[1,1],[1,-1]]){
    const er = r + dr * 3, ec = c + dc * 3; if(er >= 6 || ec < 0 || ec >= 7) continue;
    const w = [0, 1, 2, 3].map(i => (r + dr * i) * 7 + c + dc * i); WIN.push(w); w.forEach(i => CELLWIN[i].push(w));
  }
  let score = store.get("four", {w:0, l:0, d:0}), diff = store.get("fourDiff", "medium");
  let b, over, thinking, playerStarts = true, moves, last = -1, winLine = null;
  const cells = [];
  for(let i = 0; i < 42; i++){
    const d = document.createElement("div"); d.className = "c4c"; d.innerHTML = "<i></i>";
    d.onclick = () => play(i % 7); d.onmouseenter = () => hover(i % 7);
    el.appendChild(d); cells.push(d);
  }
  k.on(el, "mouseleave", () => hover(-1));
  function hover(col){ cells.forEach((d, i) => d.classList.toggle("hov", i % 7 === col && !over && !thinking)); }
  segment(root, "#diff", diff, d => { diff = d; store.set("fourDiff", d); });
  const dropRow = c => { for(let r = 5; r >= 0; r--) if(!b[r * 7 + c]) return r; return -1; };
  const winsAt = i => { const p = b[i]; for(const w of CELLWIN[i]) if(b[w[0]] === p && b[w[1]] === p && b[w[2]] === p && b[w[3]] === p) return w; return null; };
  function evalB(p){
    const o = 3 - p; let s = 0;
    for(let r = 0; r < 6; r++){ const v = b[r * 7 + 3]; if(v === p) s += 3; else if(v === o) s -= 3; }
    for(const w of WIN){
      let m = 0, t = 0;
      for(const i of w){ const v = b[i]; if(v === p) m++; else if(v === o) t++; }
      if(m && t) continue;
      if(m === 3) s += 6; else if(m === 2) s += 2;
      if(t === 3) s -= 5; else if(t === 2) s -= 2;
    }
    return s;
  }
  function negamax(depth, alpha, beta, p, mv){
    if(mv >= 42) return 0;
    if(depth === 0) return evalB(p);
    let best = -Infinity;
    for(const c of ORDER){
      const r = dropRow(c); if(r < 0) continue;
      const i = r * 7 + c; b[i] = p;
      const v = winsAt(i) ? 1000 + depth : -negamax(depth - 1, -beta, -alpha, 3 - p, mv + 1);
      b[i] = 0;
      if(v > best) best = v;
      if(best > alpha) alpha = best;
      if(alpha >= beta) break;
    }
    return best;
  }
  function aiPick(){
    const free = ORDER.filter(c => dropRow(c) >= 0);
    if(diff === "easy" && Math.random() < 0.45) return free[rnd(free.length)];
    const depth = diff === "easy" ? 2 : diff === "medium" ? 4 : 7;
    let bestC = free[0], bestV = -Infinity;
    for(const c of free){
      const i = dropRow(c) * 7 + c; b[i] = 2;
      const v = winsAt(i) ? 1000 + depth : -negamax(depth - 1, -Infinity, -bestV, 1, moves + 1);
      b[i] = 0;
      if(v > bestV){ bestV = v; bestC = c; }
    }
    return bestC;
  }
  function render(){
    cells.forEach((d, i) => {
      const disc = d.firstChild;
      disc.className = b[i] ? "p" + b[i] + (i === last ? " drop" : "") + (winLine && winLine.includes(i) ? " win" : "") : "";
      if(i === last) disc.style.setProperty("--r", Math.floor(i / 7) + 1);
    });
    $("w").textContent = score.w; $("l").textContent = score.l; $("d").textContent = score.d;
  }
  function end(p, w){
    over = true; winLine = w; hover(-1);
    if(p === 1){ score.w++; $("st").textContent = "🎉 You connected four!"; sfx.win(); if(diff === "hard") award("fourHard"); }
    else if(p === 2){ score.l++; $("st").textContent = "🤖 The computer wins this one."; sfx.bad(); }
    else { score.d++; $("st").textContent = "🤝 Board full — it's a draw."; }
    store.set("four", score); render();
  }
  function place(col, p){
    const r = dropRow(col); if(r < 0) return;
    const i = r * 7 + col; b[i] = p; last = i; moves++; sfx.click();
    const w = winsAt(i); render();
    if(w) end(p, w); else if(moves === 42) end(0, null);
  }
  function aiTurn(){
    thinking = true; hover(-1); $("st").textContent = "Computer is thinking…";
    k.timeout(() => { place(aiPick(), 2); thinking = false; if(!over) $("st").textContent = "Your turn 🟡"; }, 380);
  }
  function play(col){ if(over || thinking || dropRow(col) < 0) return; place(col, 1); if(!over) aiTurn(); }
  function newRound(){
    b = new Array(42).fill(0); over = false; thinking = false; moves = 0; last = -1; winLine = null; render();
    if(playerStarts) $("st").textContent = "Your turn 🟡"; else aiTurn();
    playerStarts = !playerStarts;
  }
  k.on(window, "keydown", e => { const n = "1234567".indexOf(e.key); if(n >= 0) play(n); });
  $("nr").onclick = () => { if(!thinking) newRound(); };
  $("rs").onclick = () => { score = {w:0, l:0, d:0}; store.set("four", score); render(); };
  newRound();
}});
