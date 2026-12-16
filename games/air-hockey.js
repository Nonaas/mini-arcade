"use strict";
/* Air Hockey */
games.push({ id:"hockey", name:"Air Hockey", icon:"🏒", cat:"Action", isNew:true, desc:"Fast-paced table hockey against the computer. First to 7 goals wins.",
best: v => `Record: ${v.w}W · ${v.l}L`,
start(root, k){
  const W = 400, H = 600, GW = 140, PR = 13, MR = 25, GOALS = 7;
  root.innerHTML = hud([["You","me"],["CPU","cpu"],["Record","rec"]]) +
    '<div class="row" style="margin:0 0 10px"><div class="seg" id="diff"><button data-d="easy">Easy</button><button data-d="medium">Medium</button><button data-d="hard">Hard</button></div></div>' +
    `<canvas width="${W}" height="${H}"></canvas>` +
    '<div class="hint">Move your mallet with the mouse / finger (or arrow keys) — it follows the mouse even outside the table · stay in your half · first to 7 wins · P to pause (also pauses when the mouse leaves the window)</div>';
  const cv = root.querySelector("canvas"), c = cv.getContext("2d"), $ = id => root.querySelector("#" + id);
  let rec = store.get("hockey", {w:0, l:0}), diff = store.get("hockeyDiff", "medium");
  const AISPD = {easy: 290, medium: 450, hard: 640};
  segment(root, "#diff", diff, d => { diff = d; store.set("hockeyDiff", d); });
  let puck, me, ai, tgt, ptr = null, sMe = 0, sAi = 0, state = "ready", pauseT = 0, msg = "", trail = [];
  const keys = {l:0, r:0, u:0, d:0};
  const sync = () => { $("me").textContent = sMe; $("cpu").textContent = sAi; $("rec").textContent = `${rec.w}–${rec.l}`; };
  function face(toward){
    puck = {x: W / 2, y: toward > 0 ? H / 2 + 80 : H / 2 - 80, vx: 0, vy: 0};
    me = {x: W / 2, y: H - 70, vx: 0, vy: 0}; ai = {x: W / 2, y: 70, vx: 0, vy: 0};
    tgt = tgt || {x: W / 2, y: H - 70}; trail = [];
  }
  function newMatch(){ sMe = 0; sAi = 0; face(1); state = "run"; msg = ""; pauseT = 0; sync(); }
  function steer(m, x, y, max, dt){
    const dx = x - m.x, dy = y - m.y, d = Math.hypot(dx, dy), step = Math.min(d, max * dt);
    m.vx = d > 0.01 ? dx / d * step / dt : 0; m.vy = d > 0.01 ? dy / d * step / dt : 0;
  }
  function hitM(m){
    const dx = puck.x - m.x, dy = puck.y - m.y, d = Math.hypot(dx, dy);
    if(d >= PR + MR || d === 0) return;
    const nx = dx / d, ny = dy / d;
    puck.x = m.x + nx * (PR + MR); puck.y = m.y + ny * (PR + MR);
    const vn = (puck.vx - m.vx) * nx + (puck.vy - m.vy) * ny;
    if(vn < 0){ puck.vx -= 1.9 * vn * nx; puck.vy -= 1.9 * vn * ny; sound.tone(220 + Math.min(400, -vn / 3), .04, "square", .04); }
    const s = Math.hypot(puck.vx, puck.vy); if(s > 950){ puck.vx *= 950 / s; puck.vy *= 950 / s; }
  }
  function goal(side){
    if(side > 0){ sMe++; msg = "GOAL! 🎉"; sfx.win(); } else { sAi++; msg = "CPU scores"; sfx.bad(); }
    sync();
    if(sMe >= GOALS || sAi >= GOALS){
      state = "over";
      if(sMe > sAi){ rec.w++; award("hockey"); if(sAi === 0) award("shutout"); } else rec.l++;
      store.set("hockey", rec); sync();
    } else { pauseT = 1.1; face(side > 0 ? -1 : 1); }
  }
  function update(dt){
    if(pauseT > 0){ pauseT -= dt; if(pauseT > 0) return; msg = ""; }
    const kx = keys.r - keys.l, ky = keys.d - keys.u;
    if(kx || ky){ tgt.x += kx * 440 * dt; tgt.y += ky * 440 * dt; }
    tgt.x = clamp(tgt.x, MR, W - MR); tgt.y = clamp(tgt.y, H / 2 + MR, H - MR);
    steer(me, tgt.x, tgt.y, 1900, dt);
    let ax, ay;
    if(puck.y < H / 2){
      if(puck.y < ai.y + 4){ ax = puck.x + (puck.x < W / 2 ? 45 : -45); ay = puck.y - 45; }
      else { ax = puck.x + (puck.x - W / 2) * 0.15; ay = puck.y - PR; }
    } else { ax = W / 2 + (puck.x - W / 2) * 0.45; ay = 62; }
    steer(ai, clamp(ax, MR, W - MR), clamp(ay, MR, H / 2 - MR), AISPD[diff], dt);
    const sp = Math.max(Math.hypot(puck.vx, puck.vy), Math.hypot(me.vx, me.vy), Math.hypot(ai.vx, ai.vy));
    const n = Math.max(1, Math.ceil(sp * dt / 4)), h = dt / n;
    for(let i = 0; i < n; i++){
      me.x = clamp(me.x + me.vx * h, MR, W - MR); me.y = clamp(me.y + me.vy * h, H / 2 + MR, H - MR);
      ai.x = clamp(ai.x + ai.vx * h, MR, W - MR); ai.y = clamp(ai.y + ai.vy * h, MR, H / 2 - MR);
      puck.x += puck.vx * h; puck.y += puck.vy * h;
      if(puck.x < PR){ puck.x = PR; puck.vx = Math.abs(puck.vx) * 0.9; }
      if(puck.x > W - PR){ puck.x = W - PR; puck.vx = -Math.abs(puck.vx) * 0.9; }
      const inGoal = Math.abs(puck.x - W / 2) < GW / 2 - PR * 0.4;
      if(puck.y < PR && !inGoal){ puck.y = PR; puck.vy = Math.abs(puck.vy) * 0.9; }
      if(puck.y > H - PR && !inGoal){ puck.y = H - PR; puck.vy = -Math.abs(puck.vy) * 0.9; }
      if(puck.y < -PR){ goal(1); return; }
      if(puck.y > H + PR){ goal(-1); return; }
      hitM(me); hitM(ai);
    }
    const f = Math.pow(0.78, dt); puck.vx *= f; puck.vy *= f;
    trail.push({x: puck.x, y: puck.y}); if(trail.length > 10) trail.shift();
  }
  function mallet(m, col){
    c.fillStyle = col; c.shadowColor = col; c.shadowBlur = 16; c.beginPath(); c.arc(m.x, m.y, MR, 0, 7); c.fill(); c.shadowBlur = 0;
    c.fillStyle = "rgba(0,0,0,.28)"; c.beginPath(); c.arc(m.x, m.y, MR * 0.68, 0, 7); c.fill();
    c.fillStyle = col; c.beginPath(); c.arc(m.x, m.y, MR * 0.42, 0, 7); c.fill();
    c.fillStyle = "rgba(255,255,255,.45)"; c.beginPath(); c.arc(m.x - 4, m.y - 4, MR * 0.16, 0, 7); c.fill();
  }
  function draw(){
    const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, "#0d1a3a"); g.addColorStop(0.5, "#10224a"); g.addColorStop(1, "#0d1a3a");
    c.fillStyle = g; c.fillRect(0, 0, W, H);
    c.strokeStyle = "rgba(244,114,182,.35)"; c.lineWidth = 3; c.beginPath(); c.moveTo(0, H / 2); c.lineTo(W, H / 2); c.stroke();
    c.strokeStyle = "rgba(148,163,255,.25)"; c.lineWidth = 2;
    c.beginPath(); c.arc(W / 2, H / 2, 56, 0, 7); c.stroke();
    c.beginPath(); c.arc(W / 2, 0, 80, 0, Math.PI); c.stroke();
    c.beginPath(); c.arc(W / 2, H, 80, Math.PI, 0); c.stroke();
    c.font = "bold 96px system-ui,Segoe UI,sans-serif"; c.textAlign = "center"; c.fillStyle = "rgba(255,255,255,.06)";
    c.fillText(sAi, W / 2, H / 2 - 90); c.fillText(sMe, W / 2 + 0, H / 2 + 160);
    c.fillStyle = "#f472b6"; c.fillRect(W / 2 - GW / 2, 0, GW, 5);
    c.fillStyle = "#22d3ee"; c.fillRect(W / 2 - GW / 2, H - 5, GW, 5);
    c.strokeStyle = "#3b4a85"; c.lineWidth = 4; c.strokeRect(2, 2, W - 4, H - 4);
    c.clearRect(W / 2 - GW / 2, 0, GW, 4); c.clearRect(W / 2 - GW / 2, H - 4, GW, 4);
    c.fillStyle = "#f472b6"; c.fillRect(W / 2 - GW / 2, 0, GW, 4); c.fillStyle = "#22d3ee"; c.fillRect(W / 2 - GW / 2, H - 4, GW, 4);
    trail.forEach((p, i) => { c.fillStyle = `rgba(226,232,240,${i / trail.length * 0.18})`; c.beginPath(); c.arc(p.x, p.y, PR * (i / trail.length), 0, 7); c.fill(); });
    c.fillStyle = "#e2e8f0"; c.shadowColor = "#fff"; c.shadowBlur = 10; c.beginPath(); c.arc(puck.x, puck.y, PR, 0, 7); c.fill(); c.shadowBlur = 0;
    c.strokeStyle = "#64748b"; c.lineWidth = 2; c.beginPath(); c.arc(puck.x, puck.y, PR - 4, 0, 7); c.stroke();
    if(ptr && state === "run" && Math.hypot(ptr.x - me.x, ptr.y - me.y) > MR * 1.4){
      const px = clamp(ptr.x, 6, W - 6), py = clamp(ptr.y, 6, H - 6);
      c.strokeStyle = "rgba(34,211,238,.35)"; c.lineWidth = 2; c.setLineDash([6, 6]);
      c.beginPath(); c.moveTo(me.x, me.y); c.lineTo(px, py); c.stroke(); c.setLineDash([]);
      c.beginPath(); c.arc(px, py, 6, 0, 7); c.stroke();
    }
    mallet(ai, "#f472b6"); mallet(me, "#22d3ee");
    if(msg && state === "run"){ c.fillStyle = "#fff"; c.font = "bold 34px system-ui,Segoe UI,sans-serif"; c.fillText(msg, W / 2, H / 2 + 12); }
    if(state === "ready") overlay(c, W, H, "🏒 Air Hockey", "Click to face off — first to 7");
    if(state === "pause") overlay(c, W, H, "Paused", "P or click to continue");
    if(state === "over") overlay(c, W, H, sMe > sAi ? "You win! 🏆" : "CPU wins", `${sMe} – ${sAi} · click for a rematch`);
  }
  function act(){ if(state === "ready" || state === "over") newMatch(); else if(state === "pause") state = "run"; }
  // the target is clamped to your half in update(), so pointer positions outside the table are fine
  const aim = e => { const p = canvasPos(cv, e); tgt.x = p.x; tgt.y = p.y; return p; };
  // mouse: track on the whole window so the mallet keeps following when the cursor leaves the table;
  // hide the cursor only where the mallet can actually be (your half)
  k.on(window, "mousemove", e => {
    ptr = aim(e);
    const mine = ptr.x >= 0 && ptr.x <= W && ptr.y >= H / 2 && ptr.y <= H;
    cv.style.cursor = mine && state === "run" ? "none" : "";
  });
  // pause when the mouse leaves the browser window or the window loses focus
  const autoPause = () => { if(state === "run"){ state = "pause"; cv.style.cursor = ""; } };
  k.on(document, "mouseout", e => { if(!e.relatedTarget && ptr) autoPause(); });
  k.on(window, "blur", autoPause);
  k.on(document, "visibilitychange", () => { if(document.hidden) autoPause(); });
  k.on(cv, "touchmove", e => { e.preventDefault(); ptr = null; aim(e); }, {passive:false});
  k.on(cv, "touchstart", e => { e.preventDefault(); ptr = null; aim(e); act(); }, {passive:false});
  k.on(cv, "click", act);
  const KM = {ArrowLeft:"l", a:"l", A:"l", ArrowRight:"r", d:"r", D:"r", ArrowUp:"u", w:"u", W:"u", ArrowDown:"d", s:"d", S:"d"};
  k.on(window, "keydown", e => {
    if(KM[e.key]){ keys[KM[e.key]] = 1; ptr = null; e.preventDefault(); }
    else if(e.key === " " || e.key === "Enter"){ e.preventDefault(); act(); }
    else if(e.key === "p" || e.key === "P"){ if(state === "run") state = "pause"; else if(state === "pause") state = "run"; }
  });
  k.on(window, "keyup", e => { if(KM[e.key]) keys[KM[e.key]] = 0; });
  face(1); sync();
  k.loop(dt => { if(state === "run") update(dt); draw(); });
}});
