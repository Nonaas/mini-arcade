"use strict";
/* Reaction Test */
games.push({ id:"reaction", cat:"Brain", name:"Reaction Test", icon:"⚡", desc:"Wait for green, then click as fast as you can. 5 rounds.",
best: v => `Best average: ${v} ms`,
start(root, k){
  root.innerHTML = hud([["Round","rd"],["Average","av"],["Best avg","bs"]]) +
    '<div class="pad idle" id="pad"><h3></h3><p></p></div><div class="times" id="times"></div><div class="hint">Click / tap the box, or press Space</div>';
  const $ = id => root.querySelector("#" + id), pad = $("pad"), ROUNDS = 5;
  let best = store.get("reaction", null), state, times, t0, waitId;
  const showBest = () => $("bs").textContent = best == null ? "–" : best + " ms";
  function set(cls, h, p){ pad.className = "pad " + cls; pad.querySelector("h3").textContent = h; pad.querySelector("p").textContent = p || ""; }
  function renderTimes(){
    $("rd").textContent = `${Math.min(times.length + (state === "res" ? 0 : 1), ROUNDS)}/${ROUNDS}`;
    $("av").textContent = times.length ? Math.round(times.reduce((a, b) => a + b, 0) / times.length) + " ms" : "–";
    $("times").innerHTML = times.map((t, i) => `<span>#${i + 1}: ${t} ms</span>`).join("");
  }
  function reset(){ times = []; state = "idle"; set("idle", "Click to start", "Wait for green, then click as fast as you can"); renderTimes(); showBest(); }
  function arm(){
    state = "wait"; set("wait", "Wait for green…", ""); renderTimes();
    waitId = k.timeout(() => { state = "go"; t0 = performance.now(); set("go", "CLICK!", ""); }, 1200 + Math.random() * 2800);
  }
  function press(){
    if(state === "idle" || state === "early" || state === "shown") arm();
    else if(state === "wait"){ clearTimeout(waitId); state = "early"; sfx.bad(); set("early", "Too early! 😅", "Click to try this round again"); }
    else if(state === "go"){
      const ms = Math.round(performance.now() - t0); times.push(ms);
      if(times.length >= ROUNDS){
        state = "res";
        const avg = Math.round(times.reduce((a, b) => a + b, 0) / times.length);
        const rec = best == null || avg < best;
        if(rec){ best = avg; store.set("reaction", best); }
        if(avg < 250) award("react250"); sfx.win();
        set("res", `Average: ${avg} ms`, (rec ? "🏆 New best! " : "") + "Click to play again"); renderTimes(); showBest();
      } else { state = "shown"; set("idle", `${ms} ms`, "Click for the next round"); renderTimes(); }
    }
    else if(state === "res") reset();
  }
  k.on(pad, "pointerdown", e => { e.preventDefault(); press(); });
  k.on(window, "keydown", e => { if(e.key === " " && !e.repeat){ e.preventDefault(); press(); } });
  reset();
}});
