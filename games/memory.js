"use strict";
/* Memory Match */
games.push({ id:"memory", cat:"Brain", name:"Memory Match", icon:"🃏", desc:"Flip cards two at a time and find all 8 pairs.",
best: v => `Best: ${v} moves`,
start(root, k){
  root.innerHTML = hud([["Moves","mv"],["Pairs","pr"],["Time","tm"],["Best","bs"]]) +
    '<div class="mem"></div><div class="status" id="st" style="margin-top:14px"></div><div class="row"><button class="btn" id="ng">New game</button></div>';
  const grid = root.querySelector(".mem"), $ = id => root.querySelector("#" + id);
  const pool = ["🍕","🚀","🐙","🌵","🎸","🦊","🍩","⚽","🌈","🐢","🍉","🎲","👾","🦄","🍄","⭐"];
  let best = store.get("memory", null);
  let open, moves, pairs, lock, secs, timer;
  const showBest = () => $("bs").textContent = best == null ? "–" : best;

  function newGame(){
    if(timer) clearInterval(timer); timer = null;
    open = []; moves = 0; pairs = 0; lock = false; secs = 0;
    $("mv").textContent = 0; $("pr").textContent = "0/8"; $("tm").textContent = "0:00"; $("st").textContent = ""; showBest();
    const pick = shuffle(pool.slice()).slice(0, 8);
    grid.innerHTML = "";
    shuffle([...pick, ...pick]).forEach(sym => {
      const b = document.createElement("button");
      b.className = "mcard"; b.dataset.sym = sym; b.setAttribute("aria-label", "card");
      b.innerHTML = `<div class="in"><div class="b"></div><div class="f">${sym}</div></div>`;
      b.onclick = () => flip(b);
      grid.appendChild(b);
    });
  }
  function flip(b){
    if(lock || b.classList.contains("up")) return;
    if(!timer) timer = k.interval(() => { secs++; $("tm").textContent = fmtTime(secs); }, 1000);
    b.classList.add("up"); open.push(b);
    if(open.length < 2) return;
    moves++; $("mv").textContent = moves;
    const [a, c] = open;
    if(a.dataset.sym === c.dataset.sym){
      a.classList.add("done"); c.classList.add("done"); open = []; pairs++; $("pr").textContent = pairs + "/8"; sfx.eat();
      if(pairs === 8){
        clearInterval(timer);
        const rec = best == null || moves < best;
        if(rec){ best = moves; store.set("memory", best); showBest(); }
        sfx.win(); if(moves <= 14) award("mem14");
        $("st").textContent = `🎉 Solved in ${moves} moves and ${fmtTime(secs)}${rec ? " — new best!" : ""}`;
      }
    } else {
      lock = true;
      k.timeout(() => { a.classList.remove("up"); c.classList.remove("up"); open = []; lock = false; }, 750);
    }
  }
  $("ng").onclick = newGame;
  newGame();
}});
