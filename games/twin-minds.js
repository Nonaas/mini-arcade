"use strict";
/* Twin Minds (brain twister) */
games.push({ id:"twins", cat:"Puzzle", name:"Twin Minds", icon:"🧠", desc:"One keypress moves two twins in two mazes, but the right twin hears your commands twisted. Get both home at the same moment.",
best: v => `Reached level ${v}`,
start(root, k){
  // directions clockwise: 0 up, 1 right, 2 down, 3 left
  const DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0], ARW = ["↑", "→", "↓", "←"];
  const MODES = {
    same:   {map:[0,1,2,3], name:"in sync",    text:"Warm-up: both twins obey you exactly the same way."},
    mirror: {map:[0,3,2,1], name:"mirrored ↔", text:"Twist: the right twin swaps LEFT and RIGHT."},
    flip:   {map:[2,1,0,3], name:"flipped ↕",  text:"Twist: the right twin swaps UP and DOWN."},
    reverse:{map:[2,3,0,1], name:"contrary ⇄", text:"Twist: the right twin does the exact opposite of everything."},
    rotcw:  {map:[1,2,3,0], name:"rotated ↻",  text:"Twist: the right twin turns every command 90° clockwise."},
    rotccw: {map:[3,0,1,2], name:"rotated ↺",  text:"Twist: the right twin turns every command 90° counter-clockwise."}
  };
  const COL_A = "#22d3ee", COL_B = "#f472b6";
  function mulberry32(s){ return () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function modeFor(l, R){
    if(l === 1) return "same";
    if(l <= 4) return "mirror";
    if(l <= 6) return "flip";
    if(l <= 9) return "reverse";
    if(l <= 12) return "rotcw";
    return ["mirror","flip","reverse","rotcw","rotccw"][Math.floor(R() * 5)];
  }
  function stepPos(bd, p, d, N){
    const x = p % N + DX[d], y = Math.floor(p / N) + DY[d];
    if(x < 0 || y < 0 || x >= N || y >= N) return p;
    const q = y * N + x; return bd.cells[q] === 1 ? p : q;
  }
  // BFS over the joint state (posA, posB); returns the shortest list of directions, or null
  function solve(L, sa, sb){
    const {A, B, N} = L, n2 = N * N, M = MODES[L.mode].map, start = sa * n2 + sb, goal = A.goal * n2 + B.goal;
    if(start === goal) return [];
    const prev = new Int32Array(n2 * n2).fill(-1), pd = new Int8Array(n2 * n2), q = [start]; prev[start] = start;
    for(let h = 0; h < q.length; h++){
      const s = q[h], a = Math.floor(s / n2), b = s % n2;
      for(let d = 0; d < 4; d++){
        const na = stepPos(A, a, d, N), nb = stepPos(B, b, M[d], N);
        if(A.cells[na] === 2 || B.cells[nb] === 2) continue;
        const ns = na * n2 + nb; if(prev[ns] !== -1) continue;
        prev[ns] = s; pd[ns] = d;
        if(ns === goal){ const path = []; let c = ns; while(c !== start){ path.push(pd[c]); c = prev[c]; } return path.reverse(); }
        q.push(ns);
      }
    }
    return null;
  }
  function makeBoard(R, N, pits){
    const cells = new Array(N * N).fill(0); // 0 floor, 1 wall, 2 pit
    for(let i = 0; i < cells.length; i++) if(R() < 0.24) cells[i] = 1;
    const take = () => { const f = cells.map((v, i) => v === 0 ? i : -1).filter(i => i >= 0); return f[Math.floor(R() * f.length)]; };
    for(let p = 0; p < pits; p++) cells[take()] = 2;
    const start = take(); cells[start] = 3; const goal = take(); cells[start] = 0;
    return {cells, start, goal};
  }
  const cache = {};
  function generate(l){
    if(cache[l]) return cache[l];
    const R = mulberry32(l * 7919 + 13), N = Math.min(9, 6 + Math.floor((l - 1) / 3));
    const mode = modeFor(l, R), minLen = Math.min(8 + l * 2, 30), pits = l >= 3 ? Math.min(1 + Math.floor(l / 3), 6) : 0;
    let best = null;
    for(let t = 0; t < 700; t++){
      const L = {N, mode, A: makeBoard(R, N, pits), B: makeBoard(R, N, pits)};
      const sol = solve(L, L.A.start, L.B.start);
      if(!sol || sol.length < 3 || sol.length > 45) continue;
      if(!best || sol.length > best.par){ best = L; L.par = sol.length; }
      if(sol.length >= minLen) break;
    }
    if(!best){ // practically never happens: open fallback level
      const e = () => ({cells: new Array(N * N).fill(0), start: 0, goal: N * N - 1});
      best = {N, mode, A: e(), B: e()}; best.par = solve(best, 0, 0).length;
    }
    return cache[l] = best;
  }

  root.innerHTML = hud([["Level","lv"],["Moves","mv"],["Par","par"],["Best","stars"]]) +
    '<div class="rule" id="rule" style="margin-bottom:8px"></div><div class="status" id="st"></div>' +
    '<canvas></canvas>' +
    '<div class="row"><button class="btn ghost" id="prev">◀ Level</button><button class="btn ghost" id="undo">Undo (Z)</button>' +
    '<button class="btn ghost" id="rst">Restart (R)</button><button class="btn ghost" id="hintB">Hint (H)</button><button class="btn" id="next">Level ▶</button></div>' +
    '<div class="hint">Arrows / WASD move BOTH twins · a twin that hits a wall stays put (use that to sync them!) · pits = fall · both must stand on their ◎ at the same time</div>';
  const cv = root.querySelector("canvas"), c = cv.getContext("2d"), $ = id => root.querySelector("#" + id);
  const CELL = 38, GAP = 44, PAD = 10, TOP = 30;
  let unlocked = store.get("twins", 1), starsAll = store.get("twinsStars", {});
  let lvl = Math.min(store.get("twinsLevel", 1), unlocked), L, a, b, hist, state, hintUsed, hintDir, ra, rb, shA, shB, time = 0, fellWho, lastStars;

  const xyOf = p => ({x: p % L.N, y: Math.floor(p / L.N)});
  function load(l){
    lvl = l; store.set("twinsLevel", l); L = generate(l);
    a = L.A.start; b = L.B.start; hist = []; state = "play"; hintUsed = false; hintDir = -1; shA = shB = 0;
    ra = xyOf(a); rb = xyOf(b);
    const bw = L.N * CELL; cv.width = PAD * 2 + bw * 2 + GAP; cv.height = TOP + bw + PAD;
    $("st").textContent = MODES[L.mode].text;
    $("st").style.color = (l === 1 || generate(l - 1).mode !== L.mode) ? "var(--warn)" : "var(--muted)";
    sync();
  }
  function sync(){
    $("lv").textContent = lvl; $("mv").textContent = hist.length; $("par").textContent = L.par;
    $("stars").textContent = starsAll[lvl] ? "★".repeat(starsAll[lvl]) + "☆".repeat(3 - starsAll[lvl]) : "–";
    const M = MODES[L.mode].map;
    $("rule").innerHTML = [0, 1, 2, 3].map(d => `<span class="chip${d === hintDir ? " hl" : ""}">${ARW[d]} key ⇒ <b style="color:${COL_A}">${ARW[d]}</b><b style="color:${COL_B}">${ARW[M[d]]}</b></span>`).join("");
    $("prev").disabled = lvl <= 1; $("next").disabled = lvl >= unlocked;
  }
  function move(d){
    if(state !== "play") return;
    const na = stepPos(L.A, a, d, L.N), nb = stepPos(L.B, b, MODES[L.mode].map[d], L.N);
    hist.push([a, b]);
    if(na === a) shA = 1;
    if(nb === b) shB = 1;
    a = na; b = nb; hintDir = -1;
    const fa = L.A.cells[a] === 2, fb = L.B.cells[b] === 2;
    if(fa || fb){ state = "fell"; sfx.bad(); fellWho = fa && fb ? "Both twins" : fa ? "The left twin" : "The right twin"; }
    else if(a === L.A.goal && b === L.B.goal){
      state = "won";
      const n = hist.length, st = n <= L.par ? 3 : n <= Math.ceil(L.par * 1.5) ? 2 : 1;
      lastStars = hintUsed ? Math.min(st, 2) : st;
      if(!starsAll[lvl] || lastStars > starsAll[lvl]){ starsAll[lvl] = lastStars; store.set("twinsStars", starsAll); }
      if(lvl + 1 > unlocked){ unlocked = lvl + 1; store.set("twins", unlocked); }
      if(unlocked >= 10) award("twins10"); sfx.win();
    }
    sync();
  }
  function undo(){ if(!hist.length || state === "won") return; [a, b] = hist.pop(); state = "play"; hintDir = -1; sync(); }
  function hint(){
    if(state !== "play") return;
    const sol = solve(L, a, b);
    if(!sol){ $("st").textContent = "😵 No way to win from here. Undo or restart."; $("st").style.color = "var(--bad)"; return; }
    hintUsed = true; hintDir = sol[0];
    $("st").textContent = `💡 Press ${ARW[hintDir]} (${sol.length} moves left from here; hints cap this level at 2★)`; $("st").style.color = "var(--warn)";
    sync();
  }

  function drawBoard(bd, ox, pos, rp, sh, col, label){
    const N = L.N, bw = N * CELL;
    c.fillStyle = col; c.font = "600 14px system-ui,Segoe UI,sans-serif"; c.textAlign = "center";
    c.fillText(label, ox + bw / 2, 19);
    for(let i = 0; i < N * N; i++){
      const x = ox + (i % N) * CELL, y = TOP + Math.floor(i / N) * CELL, v = bd.cells[i];
      c.fillStyle = (i % N + Math.floor(i / N)) % 2 ? "#141a31" : "#111628"; c.fillRect(x, y, CELL, CELL);
      if(v === 1){
        c.fillStyle = "#3a4270"; c.fillRect(x + 1, y + 1, CELL - 2, CELL - 2);
        c.fillStyle = "#4b5590"; c.fillRect(x + 1, y + 1, CELL - 2, 6);
      } else if(v === 2){
        const g = c.createRadialGradient(x + CELL/2, y + CELL/2, 2, x + CELL/2, y + CELL/2, CELL/2 - 3);
        g.addColorStop(0, "#000"); g.addColorStop(1, "#5b1424");
        c.fillStyle = g; c.beginPath(); c.arc(x + CELL/2, y + CELL/2, CELL/2 - 4, 0, 7); c.fill();
      }
    }
    const gx = ox + (bd.goal % N) * CELL + CELL/2, gy = TOP + Math.floor(bd.goal / N) * CELL + CELL/2;
    const pulse = 1 + Math.sin(time * 4) * 0.08;
    c.strokeStyle = col; c.lineWidth = 3; c.beginPath(); c.arc(gx, gy, (CELL/2 - 6) * pulse, 0, 7); c.stroke();
    c.lineWidth = 2; c.beginPath(); c.arc(gx, gy, 5, 0, 7); c.stroke();
    c.strokeStyle = "#2c3252"; c.lineWidth = 2; c.strokeRect(ox, TOP, bw, bw);
    const fell = state === "fell" && bd.cells[pos] === 2;
    const px = ox + rp.x * CELL + CELL/2 + Math.sin(time * 70) * 4 * sh, py = TOP + rp.y * CELL + CELL/2;
    const r = (CELL/2 - 6) * (fell ? 0.45 : 1);
    c.globalAlpha = fell ? 0.5 : 1;
    c.fillStyle = col; c.shadowColor = col; c.shadowBlur = 14; c.beginPath(); c.arc(px, py, r, 0, 7); c.fill(); c.shadowBlur = 0;
    c.fillStyle = "#0a0d19";
    c.beginPath(); c.arc(px - r * 0.35, py - r * 0.15, r * 0.16, 0, 7); c.arc(px + r * 0.35, py - r * 0.15, r * 0.16, 0, 7); c.fill();
    c.globalAlpha = 1;
  }
  function draw(dt){
    time += dt;
    const ta = xyOf(a), tb = xyOf(b), f = Math.min(1, dt * 18);
    ra.x += (ta.x - ra.x) * f; ra.y += (ta.y - ra.y) * f; rb.x += (tb.x - rb.x) * f; rb.y += (tb.y - rb.y) * f;
    shA = Math.max(0, shA - dt * 5); shB = Math.max(0, shB - dt * 5);
    c.fillStyle = "#0a0d19"; c.fillRect(0, 0, cv.width, cv.height);
    const bw = L.N * CELL;
    drawBoard(L.A, PAD, a, ra, shA, COL_A, "Left twin · obeys you");
    drawBoard(L.B, PAD + bw + GAP, b, rb, shB, COL_B, "Right twin · " + MODES[L.mode].name);
    c.fillStyle = "#8b91b4"; c.font = "22px system-ui"; c.textAlign = "center"; c.fillText("⇆", PAD + bw + GAP / 2, TOP + bw / 2 + 7);
    if(state === "fell") overlay(c, cv.width, cv.height, `💀 ${fellWho} fell!`, "Z to undo · R to restart");
    if(state === "won") overlay(c, cv.width, cv.height, `${"★".repeat(lastStars)}${"☆".repeat(3 - lastStars)}  Level ${lvl} solved!`,
      `${hist.length} moves (par ${L.par}) · Enter or click for the next level`);
  }
  const KEYS = {ArrowUp:0,w:0,W:0,ArrowRight:1,d:1,D:1,ArrowDown:2,s:2,S:2,ArrowLeft:3,a:3,A:3};
  k.on(window, "keydown", e => {
    if(e.key in KEYS){ e.preventDefault(); move(KEYS[e.key]); }
    else if(e.key === "z" || e.key === "Z" || e.key === "Backspace"){ e.preventDefault(); undo(); }
    else if(e.key === "r" || e.key === "R") load(lvl);
    else if(e.key === "h" || e.key === "H") hint();
    else if(e.key === "Enter" && state === "won"){ e.preventDefault(); load(lvl + 1); }
  });
  k.on(cv, "click", () => { if(state === "won") load(lvl + 1); });
  let ts = null;
  k.on(cv, "touchstart", e => { ts = canvasPos(cv, e); e.preventDefault(); }, {passive:false});
  k.on(cv, "touchend", e => {
    if(!ts) return; const t = e.changedTouches[0], r = cv.getBoundingClientRect();
    const dx = (t.clientX - r.left) * cv.width / r.width - ts.x, dy = (t.clientY - r.top) * cv.height / r.height - ts.y; ts = null;
    if(Math.max(Math.abs(dx), Math.abs(dy)) < 20){ if(state === "won") load(lvl + 1); return; }
    move(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : (dy > 0 ? 2 : 0));
  });
  $("prev").onclick = () => { if(lvl > 1) load(lvl - 1); };
  $("next").onclick = () => { if(lvl < unlocked) load(lvl + 1); };
  $("undo").onclick = undo; $("rst").onclick = () => load(lvl); $("hintB").onclick = hint;
  load(lvl);
  k.loop(draw);
}});
