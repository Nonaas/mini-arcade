"use strict";
/* Slide Puzzle */
games.push({ id:"slide", cat:"Puzzle", name:"Slide Puzzle", icon:"🧩", desc:"Slide the tiles back into order 1–15.",
best: v => `Best: ${v} moves`,
start(root, k){
  root.innerHTML = hud([["Moves","mv"],["Time","tm"],["Best","bs"]]) +
    '<div class="slide"></div><div class="status" id="st" style="margin-top:14px"></div><div class="row"><button class="btn" id="ng">Shuffle</button></div>' +
    '<div class="hint">Click a tile in the same row/column as the gap · or use the arrow keys</div>';
  const grid = root.querySelector(".slide"), $ = id => root.querySelector("#" + id);
  let best = store.get("slide", null), tiles, moves, secs, timer, solved;
  const showBest = () => $("bs").textContent = best == null ? "–" : best;

  function newGame(){
    if(timer) clearInterval(timer); timer = null;
    tiles = [...Array(15).keys()].map(i => i + 1).concat(0);
    let prev = -1;
    for(let n = 0; n < 250; n++){
      const z = tiles.indexOf(0), opts = neighbors(z).filter(i => i !== prev);
      const pick = opts[rnd(opts.length)]; [tiles[z], tiles[pick]] = [tiles[pick], tiles[z]]; prev = z;
    }
    if(isSolved()) return newGame();
    moves = 0; secs = 0; solved = false;
    $("mv").textContent = 0; $("tm").textContent = "0:00"; $("st").textContent = ""; showBest(); render();
  }
  function neighbors(i){ const r = Math.floor(i / 4), c = i % 4, o = []; if(r > 0) o.push(i - 4); if(r < 3) o.push(i + 4); if(c > 0) o.push(i - 1); if(c < 3) o.push(i + 1); return o; }
  const isSolved = () => tiles.every((v, i) => i === 15 ? v === 0 : v === i + 1);
  function render(){
    grid.innerHTML = "";
    tiles.forEach((v, i) => {
      const b = document.createElement("button");
      if(v === 0) b.className = "blank"; else { b.textContent = v; if(v === i + 1) b.className = "ok"; }
      b.onclick = () => clickTile(i);
      grid.appendChild(b);
    });
  }
  function clickTile(i){
    if(solved) return;
    const z = tiles.indexOf(0), zr = Math.floor(z / 4), zc = z % 4, r = Math.floor(i / 4), c = i % 4;
    if(i === z || (r !== zr && c !== zc)) return;
    const stepIdx = r === zr ? (c > zc ? 1 : -1) : (r > zr ? 4 : -4);
    let gap = z;
    while(gap !== i){ const nxt = gap + stepIdx; tiles[gap] = tiles[nxt]; tiles[nxt] = 0; gap = nxt; moves++; }
    if(!timer) timer = k.interval(() => { secs++; $("tm").textContent = fmtTime(secs); }, 1000);
    $("mv").textContent = moves; render();
    if(isSolved()){
      solved = true; clearInterval(timer);
      const rec = best == null || moves < best;
      if(rec){ best = moves; store.set("slide", best); showBest(); }
      sfx.win(); award("slide");
      $("st").textContent = `🎉 Solved in ${moves} moves and ${fmtTime(secs)}${rec ? " — new best!" : ""}`;
    }
  }
  k.on(window, "keydown", e => {
    const z = tiles.indexOf(0), zr = Math.floor(z / 4), zc = z % 4;
    const m = {ArrowLeft: zc < 3 ? z + 1 : -1, ArrowRight: zc > 0 ? z - 1 : -1, ArrowUp: zr < 3 ? z + 4 : -1, ArrowDown: zr > 0 ? z - 4 : -1};
    if(e.key in m){ e.preventDefault(); if(m[e.key] >= 0) clickTile(m[e.key]); }
  });
  $("ng").onclick = newGame;
  newGame();
}});
