"use strict";
/* Echo Pads */
games.push({ id:"echo", name:"Echo Pads", icon:"🎵", cat:"Brain", isNew:true, desc:"Watch and listen, then repeat the ever-growing sequence of lights.",
best: v => `Longest sequence: ${v}`,
start(root, k){
  root.innerHTML = hud([["Length","ln"],["Best","bs"]]) + '<div class="status" id="st">Press Start and watch closely.</div><div class="echo" id="ec"></div>' +
    '<div class="row"><button class="btn" id="go">Start</button></div><div class="hint">Click the pads or press 1 2 3 4 (or Q W A S) · sound makes it much easier</div>';
  const $ = id => root.querySelector("#" + id);
  const PADS = [{c:"#22c55e", f:330}, {c:"#ef4444", f:392}, {c:"#facc15", f:494}, {c:"#3b82f6", f:587}];
  let best = store.get("echo", 0), seq = [], pos = 0, busy = true, playing = false, gen = 0;
  $("bs").textContent = best; $("ln").textContent = 0;
  const pads = PADS.map((p, i) => {
    const b = document.createElement("button"); b.className = "epad"; b.style.background = p.c; b.style.color = p.c; b.setAttribute("aria-label", "pad " + (i + 1));
    k.on(b, "pointerdown", e => { e.preventDefault(); press(i); });
    $("ec").appendChild(b); return b;
  });
  function flash(i, ms){ pads[i].classList.add("lit"); sound.tone(PADS[i].f, ms / 1000 + .05, "triangle", .09); k.timeout(() => pads[i].classList.remove("lit"), ms); }
  function playBack(){
    busy = true; $("st").textContent = "👀 Watch…"; const g = gen;
    const stepT = Math.max(260, 640 - seq.length * 24);
    seq.forEach((p, i) => k.timeout(() => { if(g === gen) flash(p, stepT * 0.65); }, 650 + i * stepT));
    k.timeout(() => { if(g !== gen) return; busy = false; pos = 0; $("st").textContent = "🎹 Your turn!"; }, 650 + seq.length * stepT);
  }
  function extend(){ seq.push(rnd(4)); $("ln").textContent = seq.length; playBack(); }
  function press(i){
    if(!playing || busy) return;
    flash(i, 220);
    if(i !== seq[pos]){
      playing = false; busy = true; sfx.bad();
      k.timeout(() => flash(seq[pos], 500), 300);
      $("st").textContent = `❌ Wrong pad! You remembered ${seq.length - 1} step${seq.length === 2 ? "" : "s"}.`; $("go").textContent = "Play again";
      return;
    }
    pos++;
    if(pos === seq.length){
      busy = true;
      if(seq.length > best){ best = seq.length; store.set("echo", best); $("bs").textContent = best; }
      if(seq.length >= 10) award("echo10");
      $("st").textContent = "✔ Nice!"; k.timeout(extend, 750);
    }
  }
  function start(){ gen++; seq = []; playing = true; $("go").textContent = "Restart"; extend(); }
  k.on(window, "keydown", e => {
    const i = "1234".indexOf(e.key), j = "qwas".indexOf(e.key.toLowerCase());
    if(i >= 0 || j >= 0){ e.preventDefault(); press(i >= 0 ? i : j); }
    else if(!playing && (e.key === "Enter" || e.key === " ")){ e.preventDefault(); start(); }
  });
  $("go").onclick = start;
}});
