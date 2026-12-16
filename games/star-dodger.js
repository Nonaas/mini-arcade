"use strict";
/* Star Dodger */
games.push({ id:"shooter", name:"Star Dodger", icon:"🚀", cat:"Action", isNew:true, desc:"Pilot your ship through endless waves of alien drones. Grab power-ups and survive.",
start(root, k){
  const W = 480, H = 560;
  root.innerHTML = hud([["Score","sc"],["Lives","lv"],["Wave","wv"],["Best","bs"]]) + `<canvas width="${W}" height="${H}" style="cursor:crosshair"></canvas>` +
    '<div class="hint">Mouse / finger or ← → to fly · firing is automatic · P to pause · power-ups: ⚡ triple shot · 🛡 shield · ❤ extra life</div>';
  const cv = root.querySelector("canvas"), c = cv.getContext("2d"), $ = id => root.querySelector("#" + id);
  let best = store.get("shooter", 0);
  const bg = Array.from({length:90}, () => ({x: Math.random() * W, y: Math.random() * H, s: 0.4 + Math.random() * 1.8}));
  let ship, shots, foes, eb, drops, parts, score, lives, wave, toSpawn, spawnT, fireT, triple, shield, inv, banner, state = "ready", aimX = null, time = 0;
  const keys = {l:0, r:0};
  function sync(){ $("sc").textContent = score; $("lv").textContent = lives > 0 ? "❤".repeat(lives) : "0"; $("wv").textContent = wave; $("bs").textContent = best; }
  function newGame(){
    ship = {x: W / 2, y: H - 50}; shots = []; foes = []; eb = []; drops = []; parts = [];
    score = 0; lives = 3; wave = 0; triple = 0; shield = false; inv = 0; fireT = 0; aimX = null; state = "run"; nextWave();
  }
  function nextWave(){ wave++; toSpawn = 6 + wave * 3; spawnT = 1.5; banner = 2; if(wave >= 5) award("wave5"); if(wave > 1) sfx.win(); sync(); }
  function spawn(){
    const r = Math.random(), t = wave >= 3 && r < 0.18 ? "tank" : wave >= 2 && r < 0.45 ? "dart" : "drone";
    const x = 30 + Math.random() * (W - 60);
    const f = {t, x, y: -20, x0: x, age: Math.random() * 6, hp: t === "tank" ? 3 + Math.floor(wave / 4) : 1, r: t === "tank" ? 18 : 13, cd: 1 + Math.random() * 2};
    f.max = f.hp;
    if(t === "dart"){ const dx = ship.x - x, dy = ship.y + 20, L = Math.hypot(dx, dy), sp = 200 + wave * 12; f.vx = dx / L * sp; f.vy = dy / L * sp; }
    foes.push(f);
  }
  function burst(x, y, col, n){
    for(let i = 0; i < n; i++){ const a = Math.random() * 7, s = 40 + Math.random() * 180; parts.push({x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: .4 + Math.random() * .5, col}); }
  }
  function hurt(){
    if(inv > 0) return;
    if(shield){ shield = false; inv = 1; sfx.hit(); burst(ship.x, ship.y, "#a5f3fc", 12); return; }
    lives--; inv = 1.8; burst(ship.x, ship.y, "#22d3ee", 30); sfx.boom(); sync();
    if(lives <= 0){ state = "over"; if(score > best){ best = score; store.set("shooter", best); } sync(); }
  }
  function kill(f){
    f.gone = true; score += {drone:10, dart:20, tank:50}[f.t]; sync();
    burst(f.x, f.y, f.t === "tank" ? "#a78bfa" : f.t === "dart" ? "#fb923c" : "#e879f9", f.t === "tank" ? 26 : 14); sfx.pop();
    if(Math.random() < (f.t === "tank" ? 0.4 : 0.07)){ const r = Math.random(); drops.push({x: f.x, y: f.y, t: r < 0.5 ? "triple" : r < 0.88 ? "shield" : "life"}); }
  }
  function update(dt){
    const mv = keys.r - keys.l;
    if(mv){ ship.x += mv * 380 * dt; aimX = null; } else if(aimX != null) ship.x += (aimX - ship.x) * Math.min(1, dt * 14);
    ship.x = clamp(ship.x, 20, W - 20);
    fireT -= dt;
    if(fireT <= 0){
      fireT = 0.19; shots.push({x: ship.x, y: ship.y - 18, vx: 0});
      if(triple > 0) shots.push({x: ship.x - 8, y: ship.y - 10, vx: -130}, {x: ship.x + 8, y: ship.y - 10, vx: 130});
    }
    triple = Math.max(0, triple - dt); inv = Math.max(0, inv - dt); banner = Math.max(0, banner - dt);
    for(const s of shots){ s.y -= 600 * dt; s.x += s.vx * dt; }
    if(toSpawn > 0){ spawnT -= dt; if(spawnT <= 0){ spawn(); toSpawn--; spawnT = Math.max(0.25, 0.95 - wave * 0.05) * (0.6 + Math.random() * 0.8); } }
    else if(!foes.length) nextWave();
    for(const f of foes){
      f.age += dt;
      if(f.t === "drone"){ f.y += (60 + wave * 6) * dt; f.x = f.x0 + Math.sin(f.age * 2.2) * 40; }
      else if(f.t === "dart"){ f.x += f.vx * dt; f.y += f.vy * dt; }
      else {
        f.y += 38 * dt; f.cd -= dt;
        if(f.cd <= 0 && f.y > 0){ f.cd = 1.5 + Math.random() * 1.2; const dx = ship.x - f.x, dy = ship.y - f.y, L = Math.hypot(dx, dy); eb.push({x: f.x, y: f.y + f.r, vx: dx / L * 180, vy: dy / L * 180}); }
      }
      if(f.y > H + 30 || f.x < -50 || f.x > W + 50){ f.gone = true; continue; }
      for(const s of shots){
        if(s.dead || Math.hypot(s.x - f.x, s.y - f.y) > f.r + 4) continue;
        s.dead = true; f.hp--;
        if(f.hp <= 0){ kill(f); break; } else { sfx.hit(); burst(s.x, s.y, "#fff", 4); }
      }
      if(!f.gone && Math.hypot(ship.x - f.x, ship.y - f.y) < f.r + 13){ f.gone = true; burst(f.x, f.y, "#f472b6", 14); hurt(); }
    }
    for(const b of eb){ b.x += b.vx * dt; b.y += b.vy * dt; if(Math.hypot(b.x - ship.x, b.y - ship.y) < 16){ b.dead = true; hurt(); } }
    for(const d of drops){
      d.y += 95 * dt;
      if(Math.hypot(d.x - ship.x, d.y - ship.y) < 26){
        d.dead = true; sfx.eat();
        if(d.t === "triple") triple = 9; else if(d.t === "shield") shield = true; else { lives = Math.min(5, lives + 1); sync(); }
      }
    }
    shots = shots.filter(s => !s.dead && s.y > -10 && s.x > -10 && s.x < W + 10);
    foes = foes.filter(f => !f.gone);
    eb = eb.filter(b => !b.dead && b.y < H + 10 && b.y > -10 && b.x > -10 && b.x < W + 10);
    drops = drops.filter(d => !d.dead && d.y < H + 20);
  }
  function drawShip(x, y){
    c.save(); c.translate(x, y);
    c.fillStyle = `rgba(251,146,60,${0.6 + Math.random() * 0.4})`;
    c.beginPath(); c.moveTo(-6, 12); c.lineTo(0, 22 + Math.random() * 9); c.lineTo(6, 12); c.fill();
    c.fillStyle = "#22d3ee"; c.shadowColor = "#22d3ee"; c.shadowBlur = 14;
    c.beginPath(); c.moveTo(0, -18); c.lineTo(15, 14); c.lineTo(0, 8); c.lineTo(-15, 14); c.closePath(); c.fill(); c.shadowBlur = 0;
    c.fillStyle = "#e0f2fe"; c.beginPath(); c.ellipse(0, -2, 3.5, 7, 0, 0, 7); c.fill();
    if(shield){ c.strokeStyle = `rgba(165,243,252,${0.6 + Math.sin(time * 8) * 0.25})`; c.lineWidth = 2.5; c.beginPath(); c.arc(0, 0, 24, 0, 7); c.stroke(); }
    c.restore();
  }
  function draw(dt){
    time += dt;
    c.fillStyle = "#05060f"; c.fillRect(0, 0, W, H);
    for(const s of bg){
      if(state === "run") { s.y += s.s * 40 * dt; if(s.y > H){ s.y = 0; s.x = Math.random() * W; } }
      c.fillStyle = `rgba(200,210,255,${0.25 + s.s * 0.3})`; c.fillRect(s.x, s.y, s.s, s.s * 2);
    }
    if(!ship) return;
    for(const s of shots){ c.fillStyle = "#67e8f9"; c.fillRect(s.x - 1.5, s.y - 7, 3, 12); }
    for(const f of foes){
      c.save(); c.translate(f.x, f.y);
      if(f.t === "drone"){
        c.fillStyle = "#e879f9"; c.shadowColor = "#e879f9"; c.shadowBlur = 10; c.beginPath(); c.arc(0, 0, f.r, 0, 7); c.fill(); c.shadowBlur = 0;
        c.fillStyle = "#4a044e"; c.fillRect(-f.r, -2, f.r * 2, 4);
        c.fillStyle = "#fff"; c.beginPath(); c.arc(0, 0, 4, 0, 7); c.fill();
      } else if(f.t === "dart"){
        c.rotate(Math.atan2(f.vy, f.vx));
        c.fillStyle = "#fb923c"; c.shadowColor = "#fb923c"; c.shadowBlur = 10;
        c.beginPath(); c.moveTo(16, 0); c.lineTo(-10, -10); c.lineTo(-5, 0); c.lineTo(-10, 10); c.closePath(); c.fill(); c.shadowBlur = 0;
      } else {
        c.fillStyle = "#7c3aed"; rrect(c, -18, -15, 36, 30, 8); c.fill();
        c.fillStyle = "#c4b5fd"; rrect(c, -10, -6, 20, 12, 4); c.fill();
        c.fillStyle = "#1e1b4b"; c.fillRect(-16, -22, 32, 4);
        c.fillStyle = "#a3e635"; c.fillRect(-16, -22, 32 * f.hp / f.max, 4);
      }
      c.restore();
    }
    for(const b of eb){ c.fillStyle = "#f87171"; c.shadowColor = "#ef4444"; c.shadowBlur = 8; c.beginPath(); c.arc(b.x, b.y, 4, 0, 7); c.fill(); c.shadowBlur = 0; }
    c.font = "16px system-ui"; c.textAlign = "center"; c.textBaseline = "middle";
    for(const d of drops){
      c.fillStyle = "rgba(255,255,255,.12)"; c.beginPath(); c.arc(d.x, d.y, 13, 0, 7); c.fill();
      c.fillText(d.t === "triple" ? "⚡" : d.t === "shield" ? "🛡" : "❤", d.x, d.y + 1);
    }
    c.textBaseline = "alphabetic";
    for(const p of parts){
      if(state === "run" || state === "over"){ p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; }
      c.globalAlpha = Math.max(0, Math.min(1, p.life * 2)); c.fillStyle = p.col; c.fillRect(p.x - 1.5, p.y - 1.5, 3, 3);
    }
    c.globalAlpha = 1; parts = parts.filter(p => p.life > 0);
    if(state !== "over" && !(inv > 0 && Math.floor(inv * 12) % 2)) drawShip(ship.x, ship.y);
    if(triple > 0){ c.fillStyle = "#facc15"; c.font = "bold 13px system-ui"; c.textAlign = "left"; c.fillText(`⚡ ${Math.ceil(triple)}s`, 10, H - 12); }
    if(banner > 0 && state === "run"){
      c.globalAlpha = Math.min(1, banner); c.fillStyle = "#fff"; c.font = "bold 34px system-ui,Segoe UI,sans-serif"; c.textAlign = "center";
      c.fillText(`Wave ${wave}`, W / 2, H / 2 - 40); c.globalAlpha = 1;
    }
    if(state === "ready") overlay(c, W, H, "🚀 Star Dodger", "Click or press Space to launch");
    if(state === "pause") overlay(c, W, H, "Paused", "P or click to continue");
    if(state === "over") overlay(c, W, H, "Ship destroyed", `Score ${score} · wave ${wave} · click or Space to fly again`);
  }
  function act(){ if(state === "ready" || state === "over") newGame(); else if(state === "pause") state = "run"; }
  k.on(cv, "mousemove", e => aimX = canvasPos(cv, e).x);
  k.on(cv, "touchmove", e => { e.preventDefault(); aimX = canvasPos(cv, e).x; }, {passive:false});
  k.on(cv, "touchstart", e => { e.preventDefault(); aimX = canvasPos(cv, e).x; act(); }, {passive:false});
  k.on(cv, "click", act);
  k.on(window, "keydown", e => {
    if(e.key === "ArrowLeft" || e.key === "a" || e.key === "A"){ keys.l = 1; e.preventDefault(); }
    else if(e.key === "ArrowRight" || e.key === "d" || e.key === "D"){ keys.r = 1; e.preventDefault(); }
    else if(e.key === " " || e.key === "Enter"){ e.preventDefault(); act(); }
    else if(e.key === "p" || e.key === "P"){ if(state === "run") state = "pause"; else if(state === "pause") state = "run"; }
  });
  k.on(window, "keyup", e => {
    if(e.key === "ArrowLeft" || e.key === "a" || e.key === "A") keys.l = 0;
    if(e.key === "ArrowRight" || e.key === "d" || e.key === "D") keys.r = 0;
  });
  newGame(); state = "ready"; banner = 0;
  k.loop(dt => { if(state === "run") update(dt); draw(dt); });
}});
