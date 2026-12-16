"use strict";
/* Night Runner */
games.push({ id:"runner", name:"Night Runner", icon:"🌙", cat:"Action", isNew:true, desc:"An endless sprint through the night. Jump crates and spikes, duck under bats.",
best: v => `Farthest run: ${v} m`,
start(root, k){
  const W = 640, H = 260, GY = 214, PX = 70, PW = 26, PH = 44, PHD = 24;
  root.innerHTML = hud([["Distance","sc"],["Speed","sp"],["Best","bs"]]) + `<canvas width="${W}" height="${H}"></canvas>` +
    '<div class="hint">Space / ↑ / click to jump (hold for a higher jump) · ↓ to duck or drop fast · touch: tap to jump, swipe down to duck</div>';
  const cv = root.querySelector("canvas"), c = cv.getContext("2d"), $ = id => root.querySelector("#" + id);
  let best = store.get("runner", 0), p, obs, dist, speed, gap, state = "ready", time = 0, holding = false, down = false, duckT = 0, overT = 0, parts = [];
  const stars = Array.from({length:60}, () => ({x: Math.random() * W, y: Math.random() * (GY - 60), s: Math.random() * 1.6 + 0.3}));
  const meters = () => Math.floor(dist / 10);
  function reset(){ p = {y: GY, vy: 0, ground: true}; obs = []; dist = 0; speed = 330; gap = 500; parts = []; }
  function jump(){
    if(state === "ready" || (state === "over" && overT > 0.45)){ reset(); state = "run"; return; }
    if(state === "run" && p.ground){ p.vy = -780; p.ground = false; sound.tone(420, .1, "square", .03, 760); }
  }
  function spawn(){
    const r = Math.random(), m = meters();
    if(m > 250 && r < 0.27){ const hi = Math.random() < 0.5; obs.push({type:"bat", x: W + 20, w: 32, h: 18, y: hi ? GY - 66 : GY - 58}); }
    else if(r < 0.6){ const w = 22 + rnd(3) * 12, h = 28 + rnd(3) * 10; obs.push({type:"crate", x: W + 10, w, h, y: GY - h}); }
    else { const n = 1 + rnd(m > 400 ? 3 : 2); obs.push({type:"spike", x: W + 10, w: 18 * n, h: 22, y: GY - 22, n}); }
  }
  function die(){
    state = "over"; overT = 0; sfx.boom();
    for(let i = 0; i < 24; i++){ const a = Math.random() * 7, s = 60 + Math.random() * 200; parts.push({x: PX + PW / 2, y: p.y - 20, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 80, life: 0.8}); }
    if(meters() > best){ best = meters(); store.set("runner", best); }
  }
  function update(dt){
    speed = Math.min(800, speed + dt * 9); dist += speed * dt; duckT -= dt;
    p.vy += (holding && p.vy < 0 ? 1650 : 2900) * dt;
    if((down || duckT > 0) && !p.ground) p.vy += 3200 * dt;
    p.y += p.vy * dt;
    if(p.y >= GY){ p.y = GY; p.vy = 0; p.ground = true; }
    gap -= speed * dt;
    if(gap <= 0){ spawn(); gap = speed * 0.62 + 150 + Math.random() * 320; }
    const duck = (down || duckT > 0) && p.ground, ph = duck ? PHD : PH;
    const bx = PX + 4, bw = PW - 8, by = p.y - ph + 4, bh = ph - 4;
    for(const o of obs){
      o.x -= (speed + (o.type === "bat" ? 70 : 0)) * dt;
      const pad = o.type === "spike" ? 5 : 3;
      if(bx < o.x + o.w - pad && bx + bw > o.x + pad && by < o.y + o.h - pad && by + bh > o.y + pad){ die(); break; }
    }
    obs = obs.filter(o => o.x + o.w > -20);
    if(meters() >= 1000) award("run1000");
  }
  function hills(par, amp, base, col){
    c.fillStyle = col; c.beginPath(); c.moveTo(0, GY);
    for(let x = 0; x <= W; x += 8){ const wx = x + dist * par; c.lineTo(x, base - Math.sin(wx * 0.006) * amp - Math.sin(wx * 0.017) * amp * 0.4); }
    c.lineTo(W, GY); c.closePath(); c.fill();
  }
  function draw(dt){
    time += dt; if(state === "over") overT += dt;
    const g = c.createLinearGradient(0, 0, 0, GY); g.addColorStop(0, "#070a1f"); g.addColorStop(1, "#22205a");
    c.fillStyle = g; c.fillRect(0, 0, W, H);
    for(const s of stars){ c.fillStyle = `rgba(255,255,255,${0.3 + 0.3 * Math.sin(time * 2 + s.x)})`; c.fillRect((s.x - dist * 0.02 % W + W) % W, s.y, s.s, s.s); }
    c.fillStyle = "#fef3c7"; c.shadowColor = "#fde68a"; c.shadowBlur = 30; c.beginPath(); c.arc(540, 56, 26, 0, 7); c.fill(); c.shadowBlur = 0;
    c.fillStyle = "#22205a"; c.beginPath(); c.arc(530, 50, 22, 0, 7); c.fill();
    hills(0.12, 30, GY - 40, "#1a1a45"); hills(0.35, 18, GY - 12, "#131336");
    c.fillStyle = "#0e1026"; c.fillRect(0, GY, W, H - GY);
    c.fillStyle = "#3b4380"; c.fillRect(0, GY, W, 2);
    c.fillStyle = "#262b57"; for(let x = -(dist % 40); x < W; x += 40) c.fillRect(x, GY + 14, 18, 2);
    for(const o of obs){
      if(o.type === "crate"){
        c.fillStyle = "#7c5a3a"; c.fillRect(o.x, o.y, o.w, o.h); c.strokeStyle = "#4a3320"; c.lineWidth = 2; c.strokeRect(o.x + 1, o.y + 1, o.w - 2, o.h - 2);
        c.beginPath(); c.moveTo(o.x + 2, o.y + 2); c.lineTo(o.x + o.w - 2, o.y + o.h - 2); c.moveTo(o.x + o.w - 2, o.y + 2); c.lineTo(o.x + 2, o.y + o.h - 2); c.stroke();
      } else if(o.type === "spike"){
        c.fillStyle = "#f87171"; c.shadowColor = "#ef4444"; c.shadowBlur = 8;
        for(let i = 0; i < o.n; i++){ c.beginPath(); c.moveTo(o.x + i * 18, GY); c.lineTo(o.x + i * 18 + 9, o.y); c.lineTo(o.x + i * 18 + 18, GY); c.fill(); }
        c.shadowBlur = 0;
      } else {
        const fl = Math.sin(time * 22) * 8, cx = o.x + o.w / 2, cy = o.y + o.h / 2;
        c.fillStyle = "#6d28d9";
        c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx - 17, cy - fl); c.lineTo(cx - 8, cy + 4); c.fill();
        c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + 17, cy - fl); c.lineTo(cx + 8, cy + 4); c.fill();
        c.fillStyle = "#2e1065"; c.beginPath(); c.arc(cx, cy, 7, 0, 7); c.fill();
        c.fillStyle = "#fde047"; c.fillRect(cx - 4, cy - 2, 2, 2); c.fillRect(cx + 2, cy - 2, 2, 2);
      }
    }
    if(state !== "over"){
      const duck = (down || duckT > 0) && p.ground && state === "run", ph = duck ? PHD : PH, top = p.y - ph;
      const leg = p.ground && state === "run" ? Math.sin(time * 28) * 5 : 3;
      c.fillStyle = "#0e7490"; c.fillRect(PX + 5, p.y - 8, 6, 8 + Math.min(0, leg)); c.fillRect(PX + 15, p.y - 8, 6, 8 - Math.max(0, leg));
      c.fillStyle = "#22d3ee"; c.shadowColor = "#22d3ee"; c.shadowBlur = 14; rrect(c, PX, top, PW, ph - 6, 7); c.fill(); c.shadowBlur = 0;
      c.fillStyle = "#0a0d19"; c.fillRect(PX + PW - 9, top + 7, 4, 4);
      c.fillStyle = "rgba(34,211,238,.35)"; c.fillRect(PX - 10, top + 10, 8, 3); c.fillRect(PX - 16, top + 18, 10, 3);
    }
    for(const q of parts){ q.x += q.vx * dt; q.y += q.vy * dt; q.vy += 500 * dt; q.life -= dt; c.globalAlpha = Math.max(0, q.life); c.fillStyle = "#22d3ee"; c.fillRect(q.x, q.y, 4, 4); }
    c.globalAlpha = 1; parts = parts.filter(q => q.life > 0);
    if(state === "ready") overlay(c, W, H, "🌙 Night Runner", "Press Space or click to run");
    if(state === "over") overlay(c, W, H, "Wiped out!", `${meters()} m · Space or click to run again`);
    $("sc").textContent = meters() + " m"; $("sp").textContent = Math.round(speed / 10) + " km/h"; $("bs").textContent = best + " m";
  }
  const isJump = key => key === " " || key === "ArrowUp" || key === "w" || key === "W";
  const isDown = key => key === "ArrowDown" || key === "s" || key === "S";
  k.on(window, "keydown", e => {
    if(isJump(e.key)){ e.preventDefault(); if(!e.repeat){ holding = true; jump(); } }
    else if(isDown(e.key)){ e.preventDefault(); down = true; }
  });
  k.on(window, "keyup", e => { if(isJump(e.key)) holding = false; if(isDown(e.key)) down = false; });
  k.on(cv, "mousedown", e => { e.preventDefault(); holding = true; jump(); });
  k.on(window, "mouseup", () => holding = false);
  let ty = null;
  k.on(cv, "touchstart", e => { e.preventDefault(); ty = canvasPos(cv, e).y; holding = true; jump(); }, {passive:false});
  k.on(cv, "touchmove", e => { e.preventDefault(); if(ty != null && canvasPos(cv, e).y - ty > 25){ duckT = 0.6; holding = false; ty = null; } }, {passive:false});
  k.on(cv, "touchend", () => { holding = false; ty = null; });
  reset();
  k.loop(dt => { if(state === "run") update(dt); draw(dt); });
}});
