"use strict";
/* Typing Rush */
games.push({ id:"typing", name:"Typing Rush", icon:"⌨️", cat:"Action", isNew:true, desc:"Words rain down from the sky — type them before they hit the ground.",
start(root, k){
  const W = 600, H = 420, GROUND = H - 26;
  root.innerHTML = hud([["Score","sc"],["Words","wc"],["Lives","lv"],["Best","bs"]]) + `<canvas width="${W}" height="${H}"></canvas>` +
    '<div class="row"><input id="ti" class="tin" placeholder="Tap here to type on a phone or tablet" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false"></div>' +
    '<div class="hint">Just start typing — the lowest word starting with your letter locks on · Esc drops the target · Space / Enter / click to start</div>';
  const cv = root.querySelector("canvas"), c = cv.getContext("2d"), $ = id => root.querySelector("#" + id), ti = $("ti");
  const ALL = [...new Set(SHORT_WORDS.concat(...Object.values(WORDS)))];
  let best = store.get("typing", 0), words = [], target = null, score = 0, count = 0, lives = 5, state = "ready", t = 0, spawnT = 0, parts = [], shake = 0, missFlash = 0;
  const FONT = "bold 20px ui-monospace,Consolas,Menlo,monospace";
  function sync(){ $("sc").textContent = score; $("wc").textContent = count; $("lv").textContent = lives > 0 ? "♥".repeat(lives) : "0"; $("bs").textContent = best; }
  function newGame(){ words = []; target = null; score = 0; count = 0; lives = 5; t = 0; spawnT = 0.3; parts = []; state = "run"; sync(); }
  function spawn(){
    const lvl = Math.min(6, 1 + Math.floor(t / 18)), maxLen = 3 + lvl, minLen = Math.min(3 + Math.floor(lvl / 2), 6);
    const pool = ALL.filter(w => w.length >= minLen && w.length <= maxLen), used = new Set(words.map(w => w.t[0]));
    let w = pool[rnd(pool.length)];
    for(let i = 0; i < 12 && used.has(w[0]); i++) w = pool[rnd(pool.length)];
    c.font = FONT; const wd = c.measureText(w).width;
    const sp = Math.min(115, 26 + t * 0.9) * (0.85 + Math.random() * 0.3);
    words.push({t: w, x: 10 + Math.random() * (W - wd - 20), y: -4, sp, typed: 0, wd});
  }
  function complete(w){
    words = words.filter(x => x !== w); target = null; score += w.t.length; count++; sync(); sfx.pop();
    for(let i = 0; i < w.t.length; i++) parts.push({ch: w.t[i], x: w.x + w.wd * (i + 0.5) / w.t.length, y: w.y, vx: (Math.random() - 0.5) * 160, vy: -80 - Math.random() * 120, life: 0.9});
    if(score >= 150) award("type150");
  }
  function onChar(ch){
    if(state !== "run" || !/^[a-z]$/.test(ch)) return;
    if(target){
      if(target.t[target.typed] === ch){ target.typed++; if(target.typed === target.t.length) complete(target); else sound.tone(700 + target.typed * 40, .03, "triangle", .03); }
      else { missFlash = 0.2; sound.tone(160, .06, "square", .03); }
    } else {
      const cand = words.filter(w => w.t[0] === ch).sort((a, b) => b.y - a.y)[0];
      if(cand){ target = cand; cand.typed = 1; if(cand.t.length === 1) complete(cand); else sound.tone(740, .03, "triangle", .03); }
      else { missFlash = 0.2; sound.tone(160, .06, "square", .03); }
    }
  }
  function update(dt){
    t += dt; spawnT -= dt; shake = Math.max(0, shake - dt); missFlash = Math.max(0, missFlash - dt);
    if(spawnT <= 0){ spawn(); spawnT = Math.max(0.7, 2.1 - t * 0.017); }
    for(const w of words){
      w.y += w.sp * dt;
      if(w.y > GROUND){
        w.dead = true; if(target === w) target = null;
        lives--; shake = 0.3; sfx.bad(); sync();
        if(lives <= 0){ state = "over"; if(score > best){ best = score; store.set("typing", best); } sync(); }
      }
    }
    words = words.filter(w => !w.dead);
  }
  function draw(dt){
    c.save();
    if(shake > 0) c.translate((Math.random() - 0.5) * 10 * shake / 0.3, 0);
    const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, "#0b1030"); g.addColorStop(1, "#1a1036");
    c.fillStyle = g; c.fillRect(-10, 0, W + 20, H);
    c.fillStyle = "#3b0d1f"; c.fillRect(-10, GROUND, W + 20, H - GROUND);
    c.strokeStyle = "#ef4444"; c.shadowColor = "#ef4444"; c.shadowBlur = 12; c.lineWidth = 2; c.beginPath(); c.moveTo(0, GROUND); c.lineTo(W, GROUND); c.stroke(); c.shadowBlur = 0;
    c.font = FONT; c.textAlign = "left"; c.textBaseline = "middle";
    for(const w of words){
      if(w === target){ c.fillStyle = "rgba(124,92,255,.35)"; rrect(c, w.x - 6, w.y - 15, w.wd + 12, 30, 7); c.fill(); }
      const done = w.t.slice(0, w.typed), rest = w.t.slice(w.typed), dw = c.measureText(done).width;
      c.fillStyle = "#4ade80"; c.fillText(done, w.x, w.y);
      const danger = w.y / GROUND;
      c.fillStyle = danger > 0.75 ? "#fca5a5" : "#e9ebf7"; c.fillText(rest, w.x + dw, w.y);
    }
    for(const p of parts){ p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 400 * dt; p.life -= dt; c.globalAlpha = Math.max(0, p.life); c.fillStyle = "#4ade80"; c.fillText(p.ch, p.x, p.y); }
    c.globalAlpha = 1; parts = parts.filter(p => p.life > 0);
    if(missFlash > 0){ c.fillStyle = `rgba(239,68,68,${missFlash})`; c.fillRect(0, 0, W, H); }
    c.textBaseline = "alphabetic"; c.restore();
    if(state === "ready") overlay(c, W, H, "⌨️ Typing Rush", "Press Space, Enter or click to start");
    if(state === "over") overlay(c, W, H, "The words broke through!", `Score ${score} · ${count} words · Enter to try again`);
  }
  k.on(window, "keydown", e => {
    if(e.ctrlKey || e.metaKey || e.altKey) return;
    if(state !== "run" && (e.key === "Enter" || e.key === " ")){ e.preventDefault(); newGame(); return; }
    if(e.key === "Escape"){ if(target){ target.typed = 0; target = null; } return; }
    if(e.target === ti) return;
    if(e.key.length === 1 && /[a-z]/i.test(e.key)){ e.preventDefault(); onChar(e.key.toLowerCase()); }
  });
  k.on(ti, "input", () => { const v = ti.value.toLowerCase(); ti.value = ""; for(const ch of v) onChar(ch); });
  k.on(cv, "click", () => { if(state !== "run") newGame(); });
  sync();
  k.loop(dt => { if(state === "run") update(dt); draw(dt); });
}});
