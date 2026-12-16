"use strict";
/* Math Sprint */
games.push({ id:"math", cat:"Brain", name:"Math Sprint", icon:"➗", desc:"Solve as many sums as you can in 60 seconds.",
start(root, k){
  root.innerHTML = hud([["Score","sc"],["Streak","sk"],["Time","tm"],["Best","bs"]]) +
    '<div class="bar"><i id="bar"></i></div><div class="q" id="q"></div><div class="ans" id="ans"></div>' +
    '<div class="status" id="st" style="margin-top:14px"></div><div class="row"><button class="btn" id="go">Start</button></div>' +
    '<div class="hint">Keys 1–4 pick an answer · wrong answers cost 3 seconds</div>';
  const $ = id => root.querySelector("#" + id), DUR = 60;
  let best = store.get("math", 0), score, streak, left, running, answer, timer, locked;
  $("bs").textContent = best;
  function question(){
    const lvl = Math.min(4, 1 + Math.floor(score / 5)), op = ["+","−","×"][rnd(lvl >= 2 ? 3 : 2)];
    let a, b, r;
    if(op === "+"){ a = 2 + rnd(10 * lvl + 8); b = 2 + rnd(10 * lvl + 8); r = a + b; }
    else if(op === "−"){ a = 5 + rnd(12 * lvl + 10); b = 1 + rnd(a); r = a - b; }
    else { a = 2 + rnd(3 + lvl * 2); b = 2 + rnd(8); r = a * b; }
    answer = r; $("q").textContent = `${a} ${op} ${b}`;
    const opts = new Set([r]);
    while(opts.size < 4){ const d = r + (rnd(2) ? 1 : -1) * (1 + rnd(Math.max(3, Math.round(r * 0.25)))); if(d >= 0) opts.add(d); }
    const list = shuffle([...opts]);
    $("ans").innerHTML = "";
    list.forEach(v => { const b = document.createElement("button"); b.textContent = v; b.onclick = () => pick(b, v); $("ans").appendChild(b); });
  }
  function pick(btn, v){
    if(!running || locked) return;
    locked = true;
    if(v === answer){ score++; streak++; btn.classList.add("r"); sfx.eat(); if(score >= 25) award("math25"); if(streak % 5 === 0){ left = Math.min(DUR, left + 2); $("st").textContent = "🔥 Streak bonus +2s"; } }
    else { streak = 0; left -= 3; btn.classList.add("w"); sfx.bad(); [...$("ans").children].forEach(b => { if(+b.textContent === answer) b.classList.add("r"); }); $("st").textContent = ""; }
    $("sc").textContent = score; $("sk").textContent = streak;
    k.timeout(() => { locked = false; if(running) question(); }, v === answer ? 180 : 650);
  }
  function tick(){
    left -= 0.1; $("tm").textContent = Math.max(0, Math.ceil(left)) + "s"; $("bar").style.width = Math.max(0, left / DUR * 100) + "%";
    if(left <= 0) end();
  }
  function start(){
    score = 0; streak = 0; left = DUR; running = true; locked = false;
    $("sc").textContent = 0; $("sk").textContent = 0; $("st").textContent = ""; $("go").textContent = "Restart";
    if(timer) clearInterval(timer); timer = k.interval(tick, 100); tick(); question();
  }
  function end(){
    running = false; clearInterval(timer);
    const rec = score > best; if(rec){ best = score; store.set("math", best); $("bs").textContent = best; }
    $("q").textContent = "⏱️ Time!"; $("ans").innerHTML = "";
    $("st").textContent = `You scored ${score}${rec ? " — new best! 🏆" : ""}`; $("go").textContent = "Play again";
  }
  k.on(window, "keydown", e => {
    if(!running) { if(e.key === "Enter"){ e.preventDefault(); start(); } return; }
    const i = "1234".indexOf(e.key); if(i >= 0){ const b = $("ans").children[i]; if(b) b.click(); }
  });
  $("go").onclick = start;
  $("q").textContent = "Ready?"; $("tm").textContent = DUR + "s";
}});
