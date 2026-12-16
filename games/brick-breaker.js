"use strict";
/* Brick Breaker */
games.push({ id:"bricks", cat:"Action", name:"Brick Breaker", icon:"🧱", desc:"Bounce the ball, smash every brick, don't let it fall.",
start(root, k){
  const W = 480, H = 400;
  root.innerHTML = hud([["Score","sc"],["Lives","lv"],["Level","lvl"],["Best","bs"]]) + `<canvas width="${W}" height="${H}"></canvas>` +
    '<div class="hint">Move with the mouse / finger or ← → · Click or Space to launch · P to pause</div>';
  const cv = root.querySelector("canvas"), c = cv.getContext("2d");
  const $ = id => root.querySelector("#" + id);
  let best = store.get("bricks", 0); $("bs").textContent = best;
  const colors = ["#f43f5e","#f97316","#eab308","#22c55e","#06b6d4","#6366f1","#a855f7","#ec4899"];
  const pad = {w:86, h:12, x:W/2, y:H - 30};
  let ball, stuck, bricks, score, lives, level, state, keys = {l:false, r:false};

  const speedFor = () => 290 + (level - 1) * 35;
  function newGame(){ score = 0; lives = 3; level = 1; state = "run"; build(); resetBall(); sync(); }
  function sync(){ $("sc").textContent = score; $("lv").textContent = lives; $("lvl").textContent = level; }
  function build(){
    bricks = [];
    const cols = 10, gap = 4, bw = (W - 24 - gap * (cols - 1)) / cols, bh = 16, rows = Math.min(8, 4 + level);
    for(let r = 0; r < rows; r++) for(let col = 0; col < cols; col++){
      if(level % 3 === 2 && (r + col) % 2 === 1) continue;
      if(level % 3 === 0 && (col === 4 || col === 5) && r % 2 === 0) continue;
      const hp = (level >= 2 && r < Math.min(3, level - 1)) ? 2 : 1;
      bricks.push({x: 12 + col * (bw + gap), y: 50 + r * (bh + gap), w: bw, h: bh, hp, color: colors[r % colors.length]});
    }
  }
  function resetBall(){ ball = {x: pad.x, y: pad.y - 8, r: 7, vx: 0, vy: 0}; stuck = true; }
  function launch(){
    if(state === "over"){ newGame(); return; }
    if(state === "pause"){ state = "run"; return; }
    if(!stuck) return;
    const a = Math.random() * 0.8 - 0.4, sp = speedFor();
    ball.vx = sp * Math.sin(a); ball.vy = -sp * Math.cos(a); stuck = false;
  }
  function hitBrick(axis){
    for(const b of bricks){
      if(b.hp <= 0) continue;
      if(ball.x + ball.r > b.x && ball.x - ball.r < b.x + b.w && ball.y + ball.r > b.y && ball.y - ball.r < b.y + b.h){
        if(axis === "x"){ ball.vx = -ball.vx; ball.x += ball.vx > 0 ? 1 : -1; }
        else { ball.vy = -ball.vy; ball.y += ball.vy > 0 ? 1 : -1; }
        b.hp--; score += b.hp ? 5 : 10; sync(); sfx.hit(); return;
      }
    }
  }
  function update(dt){
    const mv = (keys.r ? 1 : 0) - (keys.l ? 1 : 0);
    pad.x = Math.max(pad.w/2, Math.min(W - pad.w/2, pad.x + mv * 520 * dt));
    if(stuck){ ball.x = pad.x; ball.y = pad.y - ball.r - 1; return; }
    const n = Math.ceil(Math.hypot(ball.vx, ball.vy) * dt / 3), h = dt / n;
    for(let i = 0; i < n; i++){
      ball.x += ball.vx * h;
      if(ball.x < ball.r){ ball.x = ball.r; ball.vx = Math.abs(ball.vx); }
      if(ball.x > W - ball.r){ ball.x = W - ball.r; ball.vx = -Math.abs(ball.vx); }
      hitBrick("x");
      ball.y += ball.vy * h;
      if(ball.y < ball.r){ ball.y = ball.r; ball.vy = Math.abs(ball.vy); }
      hitBrick("y");
      if(ball.vy > 0 && ball.y + ball.r >= pad.y && ball.y - ball.r <= pad.y + pad.h &&
         ball.x >= pad.x - pad.w/2 - ball.r && ball.x <= pad.x + pad.w/2 + ball.r){
        const hit = Math.max(-1, Math.min(1, (ball.x - pad.x) / (pad.w / 2)));
        const sp = Math.min(speedFor() * 1.4, Math.hypot(ball.vx, ball.vy) * 1.01), ang = hit * 1.05;
        ball.vx = sp * Math.sin(ang); ball.vy = -sp * Math.cos(ang); ball.y = pad.y - ball.r;
      }
      if(ball.y - ball.r > H){
        lives--; sync(); sfx.bad();
        if(lives <= 0){
          state = "over";
          if(score > best){ best = score; store.set("bricks", best); $("bs").textContent = best; }
        } else resetBall();
        return;
      }
    }
    if(bricks.every(b => b.hp <= 0)){ level++; score += 100; sync(); build(); resetBall(); sfx.win(); if(level >= 3) award("bricks3"); }
  }
  function draw(){
    const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, "#0d1124"); g.addColorStop(1, "#090b16");
    c.fillStyle = g; c.fillRect(0, 0, W, H);
    for(const b of bricks){
      if(b.hp <= 0) continue;
      c.fillStyle = b.color; c.globalAlpha = b.hp > 1 ? 1 : 0.85;
      c.beginPath(); c.roundRect ? c.roundRect(b.x, b.y, b.w, b.h, 4) : c.rect(b.x, b.y, b.w, b.h); c.fill();
      if(b.hp > 1){ c.strokeStyle = "#fff"; c.lineWidth = 2; c.stroke(); }
      c.globalAlpha = 1;
    }
    c.fillStyle = "#e9ebf7";
    c.beginPath(); c.roundRect ? c.roundRect(pad.x - pad.w/2, pad.y, pad.w, pad.h, 6) : c.rect(pad.x - pad.w/2, pad.y, pad.w, pad.h); c.fill();
    c.fillStyle = "#22d3ee"; c.shadowColor = "#22d3ee"; c.shadowBlur = 12;
    c.beginPath(); c.arc(ball.x, ball.y, ball.r, 0, Math.PI * 2); c.fill(); c.shadowBlur = 0;
    if(state === "run" && stuck){ c.fillStyle = "#8b91b4"; c.font = "14px system-ui,sans-serif"; c.textAlign = "center"; c.fillText("Click or press Space to launch", W/2, H/2 + 60); }
    if(state === "pause") overlay(c, W, H, "Paused", "P or click to continue");
    if(state === "over") overlay(c, W, H, "Game over", `Score ${score} · click or Space to play again`);
  }
  k.on(window, "keydown", e => {
    if(e.key === "ArrowLeft" || e.key === "a"){ keys.l = true; e.preventDefault(); }
    else if(e.key === "ArrowRight" || e.key === "d"){ keys.r = true; e.preventDefault(); }
    else if(e.key === " "){ e.preventDefault(); launch(); }
    else if(e.key === "p" || e.key === "P"){ if(state === "run") state = "pause"; else if(state === "pause") state = "run"; }
  });
  k.on(window, "keyup", e => {
    if(e.key === "ArrowLeft" || e.key === "a") keys.l = false;
    if(e.key === "ArrowRight" || e.key === "d") keys.r = false;
  });
  const follow = e => { if(state === "run") pad.x = Math.max(pad.w/2, Math.min(W - pad.w/2, canvasPos(cv, e).x)); };
  k.on(cv, "mousemove", follow);
  k.on(cv, "touchmove", e => { e.preventDefault(); follow(e); }, {passive:false});
  k.on(cv, "touchstart", e => { e.preventDefault(); follow(e); launch(); }, {passive:false});
  k.on(cv, "click", launch);
  newGame();
  k.loop(dt => { if(state === "run") update(dt); draw(); });
}});
