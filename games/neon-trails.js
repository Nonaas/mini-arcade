"use strict";
/* Neon Trails — two light bikes, simultaneous play on one keyboard (or vs the computer) */
games.push({ id:"trails", name:"Neon Trails", icon:"🏍️", cat:"Action", isNew:true, twoPlayer:true,
desc:"Two light bikes, one arena — box your rival in with your trail. 2 players on one keyboard, or vs the computer.",
best: v => `Record vs computer: ${v.w}W · ${v.l}L`,
start(root, k){
  const CW = 64, CH = 40, S = 10, W = CW * S, H = CH * S, WIN = 5;
  const DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0];          // 0 up, 1 right, 2 down, 3 left
  const COL = ["#22d3ee", "#f472b6"], NAME = ["Cyan", "Pink"];
  const RATE = {slow: 11, normal: 15, fast: 20};          // steps per second
  root.innerHTML = hud([["Cyan","s1"],["Pink","s2"],["Round","rd"]]) +
    '<div class="row" style="margin:0 0 10px"><div class="seg" id="mode"><button data-d="2p">👥 2 Players</button><button data-d="cpu">🤖 vs Computer</button></div>' +
    '<div class="seg" id="spd"><button data-d="slow">Slow</button><button data-d="normal">Normal</button><button data-d="fast">Fast</button></div></div>' +
    `<canvas width="${W}" height="${H}"></canvas><div class="hint" id="hn"></div>`;
  const cv = root.querySelector("canvas"), c = cv.getContext("2d"), $ = id => root.querySelector("#" + id);
  // trails are painted once onto an offscreen canvas, so each frame only copies it
  const tc = document.createElement("canvas"); tc.width = W; tc.height = H; const t = tc.getContext("2d");
  let mode = store.get("trailsMode", "2p"), spd = store.get("trailsSpeed", "normal"), rec = store.get("trails", {w:0, l:0});
  let grid, bikes, score, round, state = "ready", timer = 0, acc = 0, msg = "", parts = [];

  const label = i => mode === "cpu" ? (i === 0 ? "You" : "Computer") : NAME[i];
  const sync = () => { $("s1").textContent = score[0]; $("s2").textContent = score[1]; $("rd").textContent = round; };
  const hint = () => { $("hn").textContent = mode === "2p"
    ? "Cyan: W A S D · Pink: arrow keys · Space to start · P to pause · first to win 5 rounds takes the match"
    : "You ride cyan: W A S D or arrow keys (swipe on touch screens) · Space to start · P to pause · first to win 5 rounds takes the match"; };

  function newMatch(go){ score = [0, 0]; round = 0; newRound(); state = go ? "count" : "ready"; timer = 1.2; }
  function newRound(){
    grid = new Uint8Array(CW * CH); parts = []; msg = ""; round++; sync();
    t.clearRect(0, 0, W, H);
    // point-symmetric start on different rows, so the bikes don't meet head-on if nobody steers
    bikes = [{x: 10, y: (CH >> 1) + 4, dir: 1, q: [], alive: true}, {x: CW - 11, y: CH - 1 - ((CH >> 1) + 4), dir: 3, q: [], alive: true}];
    bikes.forEach((b, i) => { grid[b.y * CW + b.x] = i + 1; });
  }
  const free = (x, y) => x >= 0 && y >= 0 && x < CW && y < CH && !grid[y * CW + x];
  function paint(i, x0, y0, x1, y1){
    const ax = x0 * S + S / 2, ay = y0 * S + S / 2, bx = x1 * S + S / 2, by = y1 * S + S / 2;
    t.lineCap = "round"; t.strokeStyle = COL[i];
    t.globalAlpha = .16; t.lineWidth = 10; t.beginPath(); t.moveTo(ax, ay); t.lineTo(bx, by); t.stroke();
    t.globalAlpha = 1; t.lineWidth = 4; t.beginPath(); t.moveTo(ax, ay); t.lineTo(bx, by); t.stroke();
  }
  function turn(i, d){
    if(state !== "run" && state !== "count") return;
    const b = bikes[i], last = b.q.length ? b.q[b.q.length - 1] : b.dir;
    if(d === last || (d + 2) % 4 === last || b.q.length >= 3) return;
    b.q.push(d);
  }

  /* computer: prefer the move that keeps the most free space, then cut toward the rival */
  function area(x, y, limit){
    if(!free(x, y)) return 0;
    const seen = new Uint8Array(CW * CH), st = [y * CW + x]; seen[st[0]] = 1; let n = 0;
    while(st.length && n < limit){
      const i = st.pop(); n++;
      const cx = i % CW, cy = (i / CW) | 0;
      for(let d = 0; d < 4; d++){ const nx = cx + DX[d], ny = cy + DY[d], j = ny * CW + nx; if(free(nx, ny) && !seen[j]){ seen[j] = 1; st.push(j); } }
    }
    return n;
  }
  function aiDir(){
    const b = bikes[1], o = bikes[0], ox = o.x + DX[o.dir], oy = o.y + DY[o.dir];
    let best = b.dir, bestS = -Infinity;
    for(const d of [b.dir, (b.dir + 1) % 4, (b.dir + 3) % 4]){
      const nx = b.x + DX[d], ny = b.y + DY[d];
      if(!free(nx, ny)) continue;
      let s = area(nx, ny, 700);
      if(nx === ox && ny === oy) s -= 400;                       // avoid a head-on crash
      if(d === b.dir) s += 3;
      s -= (Math.abs(nx - o.x) + Math.abs(ny - o.y)) * 0.15;     // stay close to cut the rival off
      s += Math.random() * 2;
      if(s > bestS){ bestS = s; best = d; }
    }
    return best;
  }

  function step(){
    if(mode === "cpu") bikes[1].q = [aiDir()];
    const next = bikes.map(b => { if(b.q.length) b.dir = b.q.shift(); return {x: b.x + DX[b.dir], y: b.y + DY[b.dir]}; });
    const crash = next.map(n => !free(n.x, n.y));
    if(next[0].x === next[1].x && next[0].y === next[1].y) crash[0] = crash[1] = true;
    bikes.forEach((b, i) => { if(!crash[i]){ paint(i, b.x, b.y, next[i].x, next[i].y); b.x = next[i].x; b.y = next[i].y; grid[b.y * CW + b.x] = i + 1; } });
    if(!crash[0] && !crash[1]) return;
    crash.forEach((x, i) => { if(x){ bikes[i].alive = false; burst(bikes[i], COL[i]); } });
    sfx.boom();
    if(crash[0] && crash[1]) msg = "Double crash — nobody scores";
    else { const w = crash[0] ? 1 : 0; score[w]++; msg = mode === "cpu" ? (w === 0 ? "You win the round!" : "The computer wins the round") : `${NAME[w]} wins the round!`; }
    sync(); state = "round"; timer = 1.6;
    if(score[0] >= WIN || score[1] >= WIN) endMatch();
  }
  function endMatch(){
    const w = score[0] > score[1] ? 0 : 1;
    state = "over"; msg = mode === "cpu" ? (w === 0 ? "You win the match! 🏆" : "The computer wins the match") : `${NAME[w]} wins the match! 🏆`;
    if(mode === "cpu"){ if(w === 0){ rec.w++; award("trailsWin"); } else rec.l++; store.set("trails", rec); }
    if(mode === "2p" || w === 0) sfx.win();
  }
  function burst(b, col){
    for(let i = 0; i < 36; i++){ const a = Math.random() * 7, v = 40 + Math.random() * 180;
      parts.push({x: b.x * S + S / 2, y: b.y * S + S / 2, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: .6 + Math.random() * .5, col}); }
  }
  function update(dt){
    parts.forEach(p => { p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= .96; p.vy *= .96; p.life -= dt; });
    parts = parts.filter(p => p.life > 0);
    if(state === "count"){ timer -= dt; if(timer <= 0){ state = "run"; acc = 0; } }
    else if(state === "run"){ acc += dt; const iv = 1 / RATE[spd]; while(acc >= iv && state === "run"){ acc -= iv; step(); } }
    else if(state === "round"){ timer -= dt; if(timer <= 0){ newRound(); state = "count"; timer = 1.2; } }
  }
  function draw(){
    c.fillStyle = "#070a16"; c.fillRect(0, 0, W, H);
    c.strokeStyle = "rgba(124,92,255,.09)"; c.lineWidth = 1; c.beginPath();
    for(let x = 0; x <= W; x += S * 4){ c.moveTo(x + .5, 0); c.lineTo(x + .5, H); }
    for(let y = 0; y <= H; y += S * 4){ c.moveTo(0, y + .5); c.lineTo(W, y + .5); }
    c.stroke();
    c.drawImage(tc, 0, 0);
    bikes.forEach((b, i) => {
      if(!b.alive) return;
      c.fillStyle = "#fff"; c.shadowColor = COL[i]; c.shadowBlur = 16;
      c.beginPath(); c.arc(b.x * S + S / 2, b.y * S + S / 2, 5, 0, 7); c.fill(); c.shadowBlur = 0;
    });
    parts.forEach(p => { c.globalAlpha = Math.min(1, p.life * 1.6); c.fillStyle = p.col; c.fillRect(p.x - 2, p.y - 2, 4, 4); });
    c.globalAlpha = 1;
    c.strokeStyle = "#3b4a85"; c.lineWidth = 2; c.strokeRect(1, 1, W - 2, H - 2);
    c.textAlign = "center"; c.font = "bold 15px system-ui,Segoe UI,sans-serif";
    if(state === "count"){
      if(round === 1) bikes.forEach((b, i) => { c.fillStyle = COL[i]; c.fillText(mode === "cpu" ? (i ? "CPU" : "YOU") : (i ? "↑ ← ↓ →" : "W A S D"), b.x * S + S / 2, b.y * S - 14); });
      c.fillStyle = "#fff"; c.font = "bold 64px system-ui,Segoe UI,sans-serif"; c.fillText(Math.ceil(timer / 0.4), W / 2, H / 2 + 22);
    }
    if(state === "round"){ c.fillStyle = "#fff"; c.font = "bold 28px system-ui,Segoe UI,sans-serif"; c.fillText(msg, W / 2, H / 2 + 10); }
    if(state === "ready") overlay(c, W, H, "🏍️ Neon Trails", "Press Space or click to start — first to 5 rounds");
    if(state === "pause") overlay(c, W, H, "Paused", "P, Space or click to continue");
    if(state === "over") overlay(c, W, H, msg, `${score[0]} – ${score[1]} · press Space or click for a rematch`);
  }
  function act(){ if(state === "ready" || state === "over") newMatch(true); else if(state === "pause") state = "run"; }

  const P1 = {KeyW:0, KeyD:1, KeyS:2, KeyA:3}, P2 = {ArrowUp:0, ArrowRight:1, ArrowDown:2, ArrowLeft:3};
  k.on(window, "keydown", e => {
    if(e.code in P1){ e.preventDefault(); turn(0, P1[e.code]); }
    else if(e.code in P2){ e.preventDefault(); turn(mode === "cpu" ? 0 : 1, P2[e.code]); }
    else if(e.key === " " || e.key === "Enter"){ e.preventDefault(); act(); }
    else if(e.key === "p" || e.key === "P"){ if(state === "run") state = "pause"; else if(state === "pause") state = "run"; }
  });
  const autoPause = () => { if(state === "run" || state === "count") state = "pause"; };
  k.on(window, "blur", autoPause);
  k.on(document, "visibilitychange", () => { if(document.hidden) autoPause(); });
  k.on(cv, "click", act);
  let ts = null;   // touch: swipe steers cyan, tap starts
  k.on(cv, "touchstart", e => { ts = canvasPos(cv, e); e.preventDefault(); }, {passive:false});
  k.on(cv, "touchend", e => {
    if(!ts) return; const r = cv.getBoundingClientRect(), p = e.changedTouches[0];
    const dx = (p.clientX - r.left) * W / r.width - ts.x, dy = (p.clientY - r.top) * H / r.height - ts.y; ts = null;
    if(Math.max(Math.abs(dx), Math.abs(dy)) < 20){ act(); return; }
    turn(0, Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : (dy > 0 ? 2 : 0));
  });
  segment(root, "#mode", mode, d => { mode = d; store.set("trailsMode", d); hint(); newMatch(false); document.activeElement.blur(); });
  segment(root, "#spd", spd, d => { spd = d; store.set("trailsSpeed", d); document.activeElement.blur(); });
  hint(); newMatch(false);
  k.loop(dt => { update(dt); draw(); });
}});
