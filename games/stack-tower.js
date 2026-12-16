"use strict";
/* Stack Tower */
games.push({ id:"stack", name:"Stack Tower", icon:"🏗️", cat:"Action", isNew:true, desc:"Drop sliding blocks to build the tallest tower you can. Overhangs get sliced off!",
best: v => `Tallest tower: ${v} floors`,
start(root, k){
  const W = 360, H = 560, LH = 26, BASE_W = 200, GROUND = 40;
  root.innerHTML = hud([["Floors","sc"],["Perfect streak","pf"],["Best","bs"]]) + `<canvas width="${W}" height="${H}"></canvas>` +
    '<div class="hint">Click, tap or press Space to drop · land 3 perfect drops in a row to grow the block back</div>';
  const cv = root.querySelector("canvas"), c = cv.getContext("2d"), $ = id => root.querySelector("#" + id);
  let best = store.get("stack", 0), layers, cur, speed, debris, cam, state = "ready", streak, flashT, time = 0;
  const col = (i, l = 58) => `hsl(${(i * 11 + 190) % 360},75%,${l}%)`;
  const yOf = i => H - GROUND - (i + 1) * LH + cam;
  const floors = () => layers.length - 1;
  const sync = () => { $("sc").textContent = floors(); $("pf").textContent = streak; $("bs").textContent = best; };
  function reset(){ layers = [{x: (W - BASE_W) / 2, w: BASE_W}]; debris = []; cam = 0; speed = 150; streak = 0; flashT = 0; spawnCur(); sync(); }
  function spawnCur(){
    const p = layers[layers.length - 1], fromLeft = layers.length % 2 === 1;
    cur = {x: fromLeft ? -40 : W - p.w + 40, w: p.w, dir: fromLeft ? 1 : -1};
  }
  function drop(){
    if(state === "ready"){ state = "run"; return; }
    if(state === "over"){ reset(); state = "run"; return; }
    const i = layers.length, p = layers[i - 1];
    const l = Math.max(cur.x, p.x), r = Math.min(cur.x + cur.w, p.x + p.w);
    if(r - l <= 0){
      debris.push({x: cur.x, w: cur.w, i, dy: 0, vy: 0, rot: 0, vr: cur.dir * 2}); state = "over"; sfx.bad();
      if(floors() > best){ best = floors(); store.set("stack", best); }
      sync(); return;
    }
    if(Math.abs(cur.x - p.x) <= 4){
      streak++; let x = p.x, w = p.w;
      if(streak >= 3 && w < BASE_W){ const g = Math.min(BASE_W - w, 12); x -= g / 2; w += g; }
      layers.push({x, w}); flashT = 0.4; sound.tone(440 + Math.min(streak, 12) * 60, .14, "triangle", .07);
      if(streak >= 5) award("perfect5");
    } else {
      streak = 0; layers.push({x: l, w: r - l});
      debris.push({x: cur.x < l ? cur.x : r, w: cur.w - (r - l), i, dy: 0, vy: 0, rot: 0, vr: cur.x < l ? -2 : 2}); sfx.hit();
    }
    speed = Math.min(430, speed + 7); spawnCur();
    if(floors() >= 25) award("stack25");
    sync();
  }
  function update(dt){
    cur.x += cur.dir * speed * dt;
    if(cur.x > W - cur.w + 40){ cur.x = W - cur.w + 40; cur.dir = -1; }
    if(cur.x < -40){ cur.x = -40; cur.dir = 1; }
  }
  function draw(dt){
    time += dt; flashT = Math.max(0, flashT - dt);
    cam += (Math.max(0, (layers.length - 12) * LH) - cam) * Math.min(1, dt * 6);
    const hgt = Math.min(1, floors() / 60);
    const g = c.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, `hsl(${230 + hgt * 40},${45 - hgt * 20}%,${14 - hgt * 8}%)`); g.addColorStop(1, `hsl(${210 + hgt * 50},50%,${24 - hgt * 14}%)`);
    c.fillStyle = g; c.fillRect(0, 0, W, H);
    if(hgt > 0.15){ c.fillStyle = `rgba(255,255,255,${Math.min(0.8, hgt)})`; for(let s = 0; s < 40; s++) c.fillRect((s * 97) % W, (s * 53 + cam * 0.2) % H, 1.5, 1.5); }
    c.fillStyle = "#11152b"; c.fillRect(0, H - GROUND + cam, W, GROUND + 4);
    const block = (x, y, w, i) => {
      c.fillStyle = col(i); c.fillRect(x, y, w, LH);
      c.fillStyle = col(i, 72); c.fillRect(x, y, w, 5);
      c.fillStyle = "rgba(0,0,0,.18)"; c.fillRect(x, y + LH - 4, w, 4);
    };
    layers.forEach((L, i) => { const y = yOf(i); if(y > -LH && y < H) block(L.x, y, L.w, i); });
    if(flashT > 0){ const L = layers[layers.length - 1]; c.strokeStyle = `rgba(255,255,255,${flashT * 2.2})`; c.lineWidth = 3; c.strokeRect(L.x - 3, yOf(layers.length - 1) - 3, L.w + 6, LH + 6); }
    for(const d of debris){
      d.vy += 1500 * dt; d.dy += d.vy * dt; d.rot += d.vr * dt;
      c.save(); c.translate(d.x + d.w / 2, yOf(d.i) + d.dy + LH / 2); c.rotate(d.rot); block(-d.w / 2, -LH / 2, d.w, d.i); c.restore();
    }
    debris = debris.filter(d => yOf(d.i) + d.dy < H + 80);
    if(state !== "over") block(cur.x, yOf(layers.length), cur.w, layers.length);
    c.fillStyle = "rgba(255,255,255,.9)"; c.font = "bold 46px system-ui,Segoe UI,sans-serif"; c.textAlign = "center"; c.fillText(floors(), W / 2, 64);
    if(streak >= 2 && state === "run"){ c.font = "bold 15px system-ui"; c.fillStyle = "#facc15"; c.fillText(`✨ perfect ×${streak}`, W / 2, 90); }
    if(state === "ready") overlay(c, W, H, "🏗️ Stack Tower", "Click or press Space to start");
    if(state === "over") overlay(c, W, H, "Tower complete!", `${floors()} floors · click or Space to build again`);
  }
  k.on(cv, "pointerdown", e => { e.preventDefault(); drop(); });
  k.on(window, "keydown", e => { if((e.key === " " || e.key === "Enter") && !e.repeat){ e.preventDefault(); drop(); } });
  reset();
  k.loop(dt => { if(state === "run") update(dt); draw(dt); });
}});
