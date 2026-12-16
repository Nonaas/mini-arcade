"use strict";
/* Paddle Duel — table-tennis duel, simultaneous play on one keyboard (or vs the computer) */
games.push({ id:"paddle", name:"Paddle Duel", icon:"🏓", cat:"Action", isNew:true, twoPlayer:true,
desc:"A fast table-tennis duel — hit the ball with the edge of your paddle to angle it. 2 players on one keyboard, or vs the computer.",
best: v => `Record vs computer: ${v.w}W · ${v.l}L`,
start(root, k){
  const W = 640, H = 400, PW = 12, PH = 78, PX = 26, BR = 7, WIN = 7, KEYSPD = 560;
  const COL = ["#22d3ee", "#f472b6"], NAME = ["Cyan", "Pink"];
  // computer: max paddle speed, aiming error (px) and how far the ball must come before it reacts (share of the table)
  const AI = {easy: {sp: 250, err: 46, react: .5}, medium: {sp: 380, err: 22, react: .3}, hard: {sp: 560, err: 8, react: .1}};
  root.innerHTML = hud([["Cyan","s1"],["Pink","s2"],["Rally","ra"]]) +
    '<div class="row" style="margin:0 0 10px"><div class="seg" id="mode"><button data-d="2p">👥 2 Players</button><button data-d="cpu">🤖 vs Computer</button></div>' +
    '<div class="seg" id="diff"><button data-d="easy">Easy</button><button data-d="medium">Medium</button><button data-d="hard">Hard</button></div></div>' +
    `<canvas width="${W}" height="${H}"></canvas><div class="hint" id="hn"></div>`;
  const cv = root.querySelector("canvas"), c = cv.getContext("2d"), $ = id => root.querySelector("#" + id);
  let mode = store.get("paddleMode", "2p"), diff = store.get("paddleDiff", "medium"), rec = store.get("paddle", {w:0, l:0});
  let pads, ball, score = [0, 0], rally = 0, state = "ready", serveT = 0, msg = "", flashT = 0, trail = [], aiErr = 0;
  const keys = {}, aim = [null, null];   // aim: pointer / touch target y per paddle (null = not used)

  const sync = () => { $("s1").textContent = score[0]; $("s2").textContent = score[1]; $("ra").textContent = rally; };
  const hint = () => {
    $("hn").textContent = mode === "2p"
      ? "Cyan (left): W / S · Pink (right): ↑ / ↓ · Space to start · P to pause · first to 7 points · on touch screens each player drags on their half"
      : "You play cyan (left): W / S, ↑ / ↓ or the mouse · Space to start · P to pause · first to 7 points";
    $("diff").style.display = mode === "cpu" ? "" : "none";
  };
  function resetPads(){ pads = [{y: H / 2, vy: 0}, {y: H / 2, vy: 0}]; }
  function newMatch(){ score = [0, 0]; resetPads(); serve(Math.random() < .5 ? 1 : -1); state = "run"; msg = ""; sync(); }
  function serve(dir){ ball = {x: W / 2, y: H / 2, vx: 0, vy: 0, sp: 340, dir}; serveT = 0.9; trail = []; rally = 0; }

  function movePad(i, dt){
    const p = pads[i];
    const up = i === 0 ? keys.KeyW || (mode === "cpu" && keys.ArrowUp) : keys.ArrowUp;
    const dn = i === 0 ? keys.KeyS || (mode === "cpu" && keys.ArrowDown) : keys.ArrowDown;
    if(up || dn){ aim[i] = null; p.vy = ((dn ? 1 : 0) - (up ? 1 : 0)) * KEYSPD; p.y += p.vy * dt; }
    else if(aim[i] != null){ const st = clamp(aim[i] - p.y, -1300 * dt, 1300 * dt); p.y += st; p.vy = st / dt; }
    else p.vy = 0;
  }
  function moveAI(dt){
    const cfg = AI[diff], p = pads[1];
    let target = H / 2 + (ball.y - H / 2) * 0.3;
    if(ball.vx > 0 && ball.x > W * cfg.react){
      // predict where the ball reaches the paddle, folding the wall bounces
      const tt = (W - PX - PW / 2 - BR - ball.x) / ball.vx, span = H - 2 * BR;
      let y = ball.y + ball.vy * tt - BR; y = ((y % (2 * span)) + 2 * span) % (2 * span); if(y > span) y = 2 * span - y;
      target = y + BR + aiErr;
    }
    const st = clamp(target - p.y, -cfg.sp * dt, cfg.sp * dt);
    p.y += Math.abs(target - p.y) > 3 ? st : 0; p.vy = st / dt;
  }
  function hitPaddle(i){
    const p = pads[i], px = i === 0 ? PX : W - PX, dir = i === 0 ? 1 : -1;
    if(Math.sign(ball.vx) === dir) return;   // ball is already moving away from this paddle
    const face = px + dir * PW / 2;
    const reached = dir === 1 ? ball.x - BR <= face && ball.x > px - PW : ball.x + BR >= face && ball.x < px + PW;
    if(!reached || Math.abs(ball.y - p.y) > PH / 2 + BR) return;
    const rel = clamp((ball.y - p.y) / (PH / 2), -1, 1);       // -1 top edge … 1 bottom edge
    ball.sp = Math.min(ball.sp + 22, 920);
    ball.vx = dir * ball.sp * Math.cos(rel);
    ball.vy = ball.sp * Math.sin(rel) + p.vy * 0.15;
    ball.x = face + dir * BR;
    rally++; sync(); flashT = .12;
    sound.tone(i ? 520 : 440, .05, "square", .04);
    if(i === 0) aiErr = (Math.random() * 2 - 1) * AI[diff].err;
  }
  function point(w){
    score[w]++; sync();
    msg = mode === "cpu" ? (w === 0 ? "Your point!" : "Computer scores") : `${NAME[w]} scores!`;
    if(score[w] >= WIN){
      state = "over";
      msg = mode === "cpu" ? (w === 0 ? "You win the match! 🏆" : "The computer wins the match") : `${NAME[w]} wins the match! 🏆`;
      if(mode === "cpu"){ if(w === 0){ rec.w++; award("paddleWin"); } else rec.l++; store.set("paddle", rec); }
      if(mode === "2p" || w === 0) sfx.win(); else sfx.bad();
      return;
    }
    if(mode === "cpu" && w === 1) sfx.bad(); else sfx.eat();
    serve(w === 0 ? 1 : -1);   // serve toward the player who lost the point
  }
  function update(dt){
    if(dt <= 0) return;
    movePad(0, dt);
    if(mode === "cpu") moveAI(dt); else movePad(1, dt);
    pads.forEach(p => { p.y = clamp(p.y, PH / 2, H - PH / 2); });
    flashT = Math.max(0, flashT - dt);
    if(serveT > 0){
      serveT -= dt;
      if(serveT <= 0){ const a = (Math.random() * 2 - 1) * 0.45; ball.vx = ball.dir * ball.sp * Math.cos(a); ball.vy = ball.sp * Math.sin(a); msg = ""; }
      return;
    }
    const n = Math.max(1, Math.ceil(ball.sp * dt / 5)), h = dt / n;
    for(let i = 0; i < n; i++){
      ball.x += ball.vx * h; ball.y += ball.vy * h;
      if(ball.y < BR){ ball.y = BR; ball.vy = Math.abs(ball.vy); }
      if(ball.y > H - BR){ ball.y = H - BR; ball.vy = -Math.abs(ball.vy); }
      hitPaddle(0); hitPaddle(1);
      if(ball.x < -BR * 2){ point(1); return; }
      if(ball.x > W + BR * 2){ point(0); return; }
    }
    trail.push({x: ball.x, y: ball.y}); if(trail.length > 12) trail.shift();
  }
  function draw(){
    const g = c.createLinearGradient(0, 0, W, 0); g.addColorStop(0, "#0b1a33"); g.addColorStop(.5, "#0e1530"); g.addColorStop(1, "#24112e");
    c.fillStyle = g; c.fillRect(0, 0, W, H);
    c.strokeStyle = "rgba(255,255,255,.14)"; c.lineWidth = 3; c.setLineDash([10, 12]);
    c.beginPath(); c.moveTo(W / 2, 0); c.lineTo(W / 2, H); c.stroke(); c.setLineDash([]);
    c.font = "bold 110px system-ui,Segoe UI,sans-serif"; c.textAlign = "center"; c.fillStyle = "rgba(255,255,255,.06)";
    c.fillText(score[0], W / 4, H / 2 + 38); c.fillText(score[1], W * 3 / 4, H / 2 + 38);
    if(pads) pads.forEach((p, i) => {
      const x = i === 0 ? PX : W - PX;
      c.fillStyle = COL[i]; c.shadowColor = COL[i]; c.shadowBlur = flashT > 0 ? 26 : 14;
      rrect(c, x - PW / 2, p.y - PH / 2, PW, PH, 6); c.fill(); c.shadowBlur = 0;
    });
    if(ball && state !== "ready"){
      trail.forEach((p, i) => { c.fillStyle = `rgba(255,255,255,${i / trail.length * 0.2})`; c.beginPath(); c.arc(p.x, p.y, BR * i / trail.length, 0, 7); c.fill(); });
      if(serveT <= 0 || Math.floor(serveT * 8) % 2 === 0){ c.fillStyle = "#fff"; c.shadowColor = "#fff"; c.shadowBlur = 12; c.beginPath(); c.arc(ball.x, ball.y, BR, 0, 7); c.fill(); c.shadowBlur = 0; }
    }
    if(msg && state === "run"){ c.fillStyle = "#fff"; c.font = "bold 26px system-ui,Segoe UI,sans-serif"; c.fillText(msg, W / 2, 60); }
    if(state === "ready") overlay(c, W, H, "🏓 Paddle Duel", "Press Space or click to serve — first to 7");
    if(state === "pause") overlay(c, W, H, "Paused", "P, Space or click to continue");
    if(state === "over") overlay(c, W, H, msg, `${score[0]} – ${score[1]} · press Space or click for a rematch`);
  }
  function act(){ if(state === "ready" || state === "over") newMatch(); else if(state === "pause") state = "run"; }

  const GAME_KEYS = ["KeyW", "KeyS", "ArrowUp", "ArrowDown"];
  k.on(window, "keydown", e => {
    if(GAME_KEYS.includes(e.code)){ keys[e.code] = true; e.preventDefault(); }
    else if(e.key === " " || e.key === "Enter"){ e.preventDefault(); act(); }
    else if(e.key === "p" || e.key === "P"){ if(state === "run") state = "pause"; else if(state === "pause") state = "run"; }
  });
  k.on(window, "keyup", e => { keys[e.code] = false; });
  const autoPause = () => { for(const key in keys) keys[key] = false; if(state === "run") state = "pause"; };
  k.on(window, "blur", autoPause);
  k.on(document, "visibilitychange", () => { if(document.hidden) autoPause(); });
  // mouse steers your paddle vs the computer, tracked on the whole window so it keeps working off the table
  k.on(window, "mousemove", e => { if(mode === "cpu") aim[0] = canvasPos(cv, e).y; });
  // touch: each finger steers the paddle on its half (vs the computer, any finger steers yours)
  const touches = e => {
    e.preventDefault();
    const r = cv.getBoundingClientRect();
    for(const tp of e.touches){
      const x = (tp.clientX - r.left) * W / r.width, y = (tp.clientY - r.top) * H / r.height;
      aim[mode === "cpu" || x < W / 2 ? 0 : 1] = y;
    }
  };
  k.on(cv, "touchstart", e => { touches(e); if(state !== "run") act(); }, {passive:false});
  k.on(cv, "touchmove", touches, {passive:false});
  k.on(cv, "click", act);
  segment(root, "#mode", mode, d => { mode = d; store.set("paddleMode", d); aim[0] = aim[1] = null; hint(); state = "ready"; score = [0, 0]; resetPads(); sync(); document.activeElement.blur(); });
  segment(root, "#diff", diff, d => { diff = d; store.set("paddleDiff", d); document.activeElement.blur(); });
  resetPads(); hint(); sync();
  k.loop(dt => { if(state === "run") update(dt); draw(); });
}});
