"use strict";
/* Snake */
games.push({ id:"snake", cat:"Action", name:"Snake", icon:"🐍", desc:"Eat the apples, grow longer, don't hit walls or yourself.",
start(root, k){
  root.innerHTML = hud([["Score","sc"],["Best","bs"]]) + '<canvas width="400" height="400"></canvas>' +
    '<div class="hint">Arrow keys / WASD to steer · Space to start / pause · swipe on touch screens</div>';
  const cv = root.querySelector("canvas"), c = cv.getContext("2d"), N = 20, S = 20;
  const $sc = root.querySelector("#sc"), $bs = root.querySelector("#bs");
  let best = store.get("snake", 0); $bs.textContent = best;
  let body, dir, queue, food, score, state, acc, speed;

  function reset(){
    body = [{x:9,y:10},{x:8,y:10},{x:7,y:10}]; dir = {x:1,y:0}; queue = [];
    score = 0; speed = 7; acc = 0; $sc.textContent = 0; state = "ready"; placeFood();
  }
  function placeFood(){ do{ food = {x:rnd(N), y:rnd(N)}; }while(body.some(p => p.x === food.x && p.y === food.y)); }
  function turn(x, y){
    if(state === "over") return;
    const last = queue.length ? queue[queue.length - 1] : dir;
    if((last.x === -x && last.y === -y) || (last.x === x && last.y === y)){ if(state === "ready") state = "run"; return; }
    if(queue.length < 3) queue.push({x, y});
    if(state === "ready") state = "run";
  }
  function step(){
    if(queue.length) dir = queue.shift();
    const h = {x: body[0].x + dir.x, y: body[0].y + dir.y};
    const hitSelf = body.some((p, i) => i < body.length - 1 && p.x === h.x && p.y === h.y);
    if(h.x < 0 || h.y < 0 || h.x >= N || h.y >= N || hitSelf){
      state = "over"; sfx.bad();
      if(score > best){ best = score; store.set("snake", best); $bs.textContent = best; }
      return;
    }
    body.unshift(h);
    if(h.x === food.x && h.y === food.y){ score++; $sc.textContent = score; speed = Math.min(18, 7 + score * 0.35); placeFood(); sfx.eat(); if(score >= 25) award("snake25"); }
    else body.pop();
  }
  function draw(){
    c.fillStyle = "#0a0d19"; c.fillRect(0, 0, 400, 400);
    for(let y = 0; y < N; y++) for(let x = 0; x < N; x++) if((x + y) % 2){ c.fillStyle = "#0f1324"; c.fillRect(x*S, y*S, S, S); }
    c.fillStyle = "#ef4444"; c.beginPath(); c.arc(food.x*S + S/2, food.y*S + S/2, S/2 - 3, 0, Math.PI*2); c.fill();
    c.fillStyle = "#22c55e"; c.fillRect(food.x*S + S/2, food.y*S + 1, 3, 5);
    body.forEach((p, i) => {
      const t = i / Math.max(1, body.length - 1);
      c.fillStyle = `hsl(${150 + t*40},70%,${55 - t*20}%)`;
      c.beginPath(); c.roundRect ? c.roundRect(p.x*S + 1, p.y*S + 1, S - 2, S - 2, 5) : c.rect(p.x*S + 1, p.y*S + 1, S - 2, S - 2); c.fill();
    });
    const hd = body[0]; c.fillStyle = "#0a0d19";
    c.beginPath(); c.arc(hd.x*S + S/2 + dir.x*4 - dir.y*4, hd.y*S + S/2 + dir.y*4 - dir.x*4, 2.2, 0, 7); c.fill();
    c.beginPath(); c.arc(hd.x*S + S/2 + dir.x*4 + dir.y*4, hd.y*S + S/2 + dir.y*4 + dir.x*4, 2.2, 0, 7); c.fill();
    if(state === "ready") overlay(c, 400, 400, "Snake", "Press an arrow key or Space to start");
    if(state === "pause") overlay(c, 400, 400, "Paused", "Space to continue");
    if(state === "over") overlay(c, 400, 400, "Game over", `Score ${score} · Space or click to play again`);
  }
  function toggle(){
    if(state === "ready" || state === "pause") state = "run";
    else if(state === "run") state = "pause";
    else if(state === "over") reset();
  }
  const map = {ArrowUp:[0,-1],w:[0,-1],W:[0,-1],ArrowDown:[0,1],s:[0,1],S:[0,1],ArrowLeft:[-1,0],a:[-1,0],A:[-1,0],ArrowRight:[1,0],d:[1,0],D:[1,0]};
  k.on(window, "keydown", e => {
    if(map[e.key]){ e.preventDefault(); if(state === "pause") state = "run"; turn(...map[e.key]); }
    else if(e.key === " " || e.key === "Enter"){ e.preventDefault(); toggle(); }
  });
  k.on(cv, "click", toggle);
  let ts = null;
  k.on(cv, "touchstart", e => { ts = canvasPos(cv, e); e.preventDefault(); }, {passive:false});
  k.on(cv, "touchend", e => {
    if(!ts) return; const t = e.changedTouches[0], r = cv.getBoundingClientRect();
    const dx = (t.clientX - r.left) * 400 / r.width - ts.x, dy = (t.clientY - r.top) * 400 / r.height - ts.y; ts = null;
    if(Math.max(Math.abs(dx), Math.abs(dy)) < 20){ toggle(); return; }
    if(Math.abs(dx) > Math.abs(dy)) turn(Math.sign(dx), 0); else turn(0, Math.sign(dy));
  });
  reset();
  k.loop(dt => {
    if(state === "run"){ acc += dt; const iv = 1 / speed; while(acc >= iv && state === "run"){ acc -= iv; step(); } }
    draw();
  });
}});
