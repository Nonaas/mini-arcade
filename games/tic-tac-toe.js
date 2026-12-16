"use strict";
/* Tic-Tac-Toe */
games.push({ id:"ttt", cat:"Classic", name:"Tic-Tac-Toe", icon:"❌", desc:"Three in a row against the computer. Can you beat Hard mode?",
best: v => `Record: ${v.w}W · ${v.l}L · ${v.d}D`,
start(root, k){
  root.innerHTML = hud([["You","w"],["Computer","l"],["Draws","d"]]) +
    '<div class="row" style="margin:0 0 6px"><div class="seg" id="diff"><button data-d="easy">Easy</button><button data-d="medium">Medium</button><button data-d="hard">Hard</button></div></div>' +
    '<div class="status" id="st"></div><div class="ttt"></div><div class="row"><button class="btn" id="nr">New round</button><button class="btn ghost" id="rs">Reset score</button></div>';
  const $ = id => root.querySelector("#" + id), boardEl = root.querySelector(".ttt");
  const LINES = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
  let score = store.get("ttt", {w:0, l:0, d:0}), diff = store.get("tttDiff", "medium");
  let board, over, playerStarts = true, thinking;
  const cells = [];
  for(let i = 0; i < 9; i++){ const b = document.createElement("button"); b.onclick = () => play(i); boardEl.appendChild(b); cells.push(b); }
  root.querySelectorAll("#diff button").forEach(b => {
    b.classList.toggle("on", b.dataset.d === diff);
    b.onclick = () => { diff = b.dataset.d; store.set("tttDiff", diff); root.querySelectorAll("#diff button").forEach(x => x.classList.toggle("on", x === b)); };
  });

  const winner = b => { for(const l of LINES) if(b[l[0]] && b[l[0]] === b[l[1]] && b[l[1]] === b[l[2]]) return {p: b[l[0]], line: l}; return b.every(Boolean) ? {p: "draw"} : null; };
  function minimax(b, turn, depth){
    const w = winner(b);
    if(w) return w.p === "O" ? 10 - depth : w.p === "X" ? depth - 10 : 0;
    let bestV = turn === "O" ? -Infinity : Infinity;
    for(let i = 0; i < 9; i++) if(!b[i]){
      b[i] = turn; const v = minimax(b, turn === "O" ? "X" : "O", depth + 1); b[i] = null;
      bestV = turn === "O" ? Math.max(bestV, v) : Math.min(bestV, v);
    }
    return bestV;
  }
  function aiPick(){
    const free = board.map((v, i) => v ? -1 : i).filter(i => i >= 0);
    const smart = diff === "hard" || (diff === "medium" && Math.random() < 0.6);
    if(!smart) return free[rnd(free.length)];
    let bestI = free[0], bestV = -Infinity;
    for(const i of shuffle(free.slice())){ board[i] = "O"; const v = minimax(board, "X", 1); board[i] = null; if(v > bestV){ bestV = v; bestI = i; } }
    return bestI;
  }
  function render(){
    cells.forEach((c, i) => { c.textContent = board[i] || ""; c.className = board[i] ? board[i].toLowerCase() : ""; c.disabled = over || !!board[i] || thinking; });
    $("w").textContent = score.w; $("l").textContent = score.l; $("d").textContent = score.d;
  }
  function check(){
    const w = winner(board);
    if(!w) return false;
    over = true;
    if(w.p === "X"){ score.w++; $("st").textContent = "🎉 You win!"; sfx.win(); award("tttWin"); }
    else if(w.p === "O"){ score.l++; $("st").textContent = "🤖 Computer wins."; sfx.bad(); }
    else { score.d++; $("st").textContent = "🤝 Draw."; if(diff === "hard") award("tttDraw"); }
    store.set("ttt", score); render();
    if(w.line) w.line.forEach(i => cells[i].classList.add("win"));
    return true;
  }
  function aiTurn(){
    thinking = true; $("st").textContent = "Computer is thinking…"; render();
    k.timeout(() => { board[aiPick()] = "O"; thinking = false; if(!check()){ $("st").textContent = "Your turn (X)"; render(); } }, 380);
  }
  function play(i){
    if(over || board[i] || thinking) return;
    board[i] = "X"; sfx.click(); render();
    if(!check()) aiTurn();
  }
  function newRound(){
    board = Array(9).fill(null); over = false; thinking = false;
    $("st").textContent = playerStarts ? "Your turn (X)" : ""; render();
    if(!playerStarts) aiTurn();
    playerStarts = !playerStarts;
  }
  $("nr").onclick = () => { if(!thinking) newRound(); };
  $("rs").onclick = () => { score = {w:0, l:0, d:0}; store.set("ttt", score); render(); };
  newRound();
}});
