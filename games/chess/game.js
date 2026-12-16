"use strict";
/* Chess — board UI, game flow, draws and the move list. Rules and the computer player are in engine.js. */
games.push({ id:"chess", name:"Chess", icon:"♟️", cat:"Classic", isNew:true, twoPlayer:true,
desc:"The game of kings. Play the computer at three strengths, or a friend on the same screen.",
best: v => `Record vs computer: ${v.w}W · ${v.l}L · ${v.d}D`,
start(root, k){
  const GLYPH = {k:"♚", q:"♛", r:"♜", b:"♝", n:"♞", p:"♟"};
  const glyph = p => GLYPH[p.toLowerCase()] + "︎";   // ︎: draw as text, not as an emoji
  root.innerHTML = '<div id="hudW">' + hud([["You","w"],["Computer","l"],["Draws","d"]]) + "</div>" +
    '<div class="row" style="margin:0 0 10px">' +
      '<div class="seg" id="mode"><button data-d="cpu">🤖 vs Computer</button><button data-d="2p">👥 2 Players</button></div>' +
      '<div class="seg" id="diff"><button data-d="easy">Easy</button><button data-d="medium">Medium</button><button data-d="hard">Hard</button></div>' +
      '<div class="seg" id="side"><button data-d="w">Play White</button><button data-d="b">Play Black</button></div>' +
    "</div>" +
    '<div class="status" id="st"></div>' +
    '<div class="chess"><div class="cwrap"><div class="cboard" id="bd"></div><div class="cpromo" id="pr" hidden></div></div>' +
    '<div class="cside"><div class="caps" id="capT"></div><ol class="cmoves" id="mv"></ol><div class="caps" id="capB"></div></div></div>' +
    '<div class="row"><button class="btn" id="ng">New game</button><button class="btn ghost" id="un">↶ Undo</button><button class="btn ghost" id="fl">⇅ Flip board</button></div>' +
    '<div class="hint">Click a piece, then a highlighted square · castle by moving the king two squares · Esc cancels a selection</div>';
  const $ = id => root.querySelector("#" + id), bd = $("bd");
  const E = ChessEngine.create(), S = ChessEngine.sq;
  let rec = store.get("chess", {w:0, l:0, d:0});
  let mode = store.get("chessMode", "cpu"), diff = store.get("chessDiff", "medium"), human = store.get("chessSide", "w");
  let moves = [], played = [], keys = [], sel = -1, over = null, thinking = false, flip = false, promo = null, gen = 0;
  const other = s => s === "w" ? "b" : "w", colorName = s => s === "w" ? "White" : "Black";
  const isOwn = p => p !== "." && (E.side === "w" ? p < "a" : p >= "a");

  const squares = [];
  for(let i = 0; i < 64; i++){
    const d = document.createElement("button"); d.className = "csq"; d.onclick = () => click(i);
    bd.appendChild(d); squares.push(d);
  }
  const rc = i => { const r = (i / 8) | 0, c = i % 8; return flip ? [7 - r, 7 - c] : [r, c]; };   // screen square -> board row/col

  function newGame(){
    gen++; E.load(ChessEngine.START);
    played = []; keys = [E.key()]; sel = -1; over = null; thinking = false; promo = null;
    flip = mode === "cpu" && human === "b";
    moves = E.legal(); render(); maybeAI();
  }
  function commit(m){
    const san = E.san(m), capture = m.cap !== ".";
    E.make(m); keys.push(E.key());
    moves = E.legal();
    const check = E.inCheck();
    played.push({m, san: san + (check ? (moves.length ? "+" : "#") : "")});
    sel = -1; promo = null;
    if(!moves.length) over = check ? {win: other(E.side), why: "Checkmate"} : {win: null, why: "Stalemate"};
    else if(E.half >= 100) over = {win: null, why: "Draw by the fifty-move rule"};
    else if(keys.filter(x => x === keys[keys.length - 1]).length >= 3) over = {win: null, why: "Draw by threefold repetition"};
    else if(E.insufficient()) over = {win: null, why: "Draw — not enough pieces left to mate"};
    if(over) finish();
    else if(check) sound.tone(880, .12, "triangle", .06);
    else if(capture) sfx.hit(); else sfx.click();
    render(); maybeAI();
  }
  function finish(){
    if(mode !== "cpu"){ if(over.win) sfx.win(); return; }
    if(over.win === human){ rec.w++; sfx.win(); award("chessWin"); if(diff === "hard") award("chessHard"); }
    else if(over.win){ rec.l++; sfx.bad(); }
    else rec.d++;
    store.set("chess", rec);
  }
  function maybeAI(){
    if(mode !== "cpu" || over || E.side === human) return;
    thinking = true; render();
    const g = gen;   // ignore the answer if a new game was started meanwhile
    k.timeout(() => { if(g !== gen) return; const m = E.think(diff); thinking = false; if(m) commit(m); else render(); }, 280);
  }
  // vs computer, undo takes back the computer's reply and your move, so it is your turn again
  const undoCount = () => mode === "cpu" ? (E.side === human ? 2 : 1) : 1;
  function undo(){
    const n = undoCount();
    if(thinking || played.length < n) return;
    for(let i = 0; i < n; i++){ E.unmake(); played.pop(); keys.pop(); }
    over = null; sel = -1; promo = null; moves = E.legal(); sfx.click(); render();
  }
  function click(i){
    if(over || thinking || promo) return;
    if(mode === "cpu" && E.side !== human) return;
    const [r, c] = rc(i), s = S(r, c);
    if(sel >= 0){
      const ms = moves.filter(m => m.from === sel && m.to === s);
      if(ms.length > 1){ promo = ms; render(); return; }   // a promotion: let the player pick the piece
      if(ms.length === 1){ commit(ms[0]); return; }
    }
    sel = isOwn(E.at(r, c)) && sel !== s && moves.some(m => m.from === s) ? s : -1;
    render();
  }

  function render(){
    const last = played.length ? played[played.length - 1].m : null, checkSq = E.inCheck() ? E.kingSq() : -1;
    const targets = new Map(); if(sel >= 0) for(const m of moves) if(m.from === sel) targets.set(m.to, m.cap !== ".");
    squares.forEach((d, i) => {
      const [r, c] = rc(i), s = S(r, c), p = E.at(r, c);
      d.className = "csq" + ((r + c) % 2 ? " d" : "") + (last && (s === last.from || s === last.to) ? " last" : "") +
        (s === sel ? " sel" : "") + (s === checkSq ? " chk" : "") + (targets.has(s) ? (targets.get(s) ? " cap" : " tgt") : "");
      d.innerHTML = (p !== "." ? `<span class="pc ${p < "a" ? "w" : "b"}">${glyph(p)}</span>` : "") +
        (i % 8 === 0 ? `<i class="rk">${8 - r}</i>` : "") + (i >= 56 ? `<i class="fl">${"abcdefgh"[c]}</i>` : "");
    });

    let st;
    if(over) st = over.why + (over.win ? (mode === "cpu" ? (over.win === human ? " — you win! 🎉" : " — the computer wins.") : ` — ${colorName(over.win)} wins! 🎉`) : "");
    else if(thinking) st = "🤖 Computer is thinking…";
    else st = (mode === "cpu" ? "Your move" : `${E.side === "w" ? "⚪" : "⚫"} ${colorName(E.side)} to move`) + (E.inCheck() ? " — check!" : "");
    $("st").textContent = st;

    let html = "";
    for(let i = 0; i < played.length; i += 2) html += `<li><span>${played[i].san}</span><span>${played[i + 1] ? played[i + 1].san : ""}</span></li>`;
    $("mv").innerHTML = html || '<li class="none">No moves yet</li>'; $("mv").scrollTop = 1e6;

    // captured pieces and material balance; the top line belongs to the player at the top of the board
    const count = {}, FULL = {q:1, r:2, b:2, n:2, p:8}, MAT = {p:1, n:3, b:3, r:5, q:9};
    let bal = 0;
    for(let r = 0; r < 8; r++) for(let c = 0; c < 8; c++){
      const p = E.at(r, c); if(p === ".") continue;
      count[p] = (count[p] || 0) + 1; const t = p.toLowerCase(); if(MAT[t]) bal += (p < "a" ? 1 : -1) * MAT[t];
    }
    const taken = by => Object.entries(FULL).map(([t, n]) => { const p = by === "w" ? t : t.toUpperCase(); return glyph(p).repeat(Math.max(0, n - (count[p] || 0))); }).join("");
    const capLine = col => { const lead = col === "w" ? bal : -bal;
      return `<small>${colorName(col)}</small><span class="pcs ${other(col)}">${taken(col)}</span>${lead > 0 ? `<b>+${lead}</b>` : ""}`; };
    const top = flip ? "w" : "b";
    $("capT").innerHTML = capLine(top); $("capB").innerHTML = capLine(other(top));

    const pr = $("pr"); pr.hidden = !promo;
    if(promo){
      pr.innerHTML = "<div>" + ["q", "r", "b", "n"].map(t => `<button data-t="${t}" class="${E.side}">${glyph(t)}</button>`).join("") +
        '<button data-t="x" class="x" title="Cancel">✕</button></div>';
      pr.querySelectorAll("button").forEach(b => b.onclick = () => {
        if(b.dataset.t === "x"){ promo = null; render(); } else commit(promo.find(m => m.promo.toLowerCase() === b.dataset.t));
      });
    }

    $("hudW").style.display = $("diff").style.display = $("side").style.display = mode === "cpu" ? "" : "none";
    $("w").textContent = rec.w; $("l").textContent = rec.l; $("d").textContent = rec.d;
    $("un").disabled = thinking || played.length < undoCount();
  }

  segment(root, "#mode", mode, d => { mode = d; store.set("chessMode", d); newGame(); });
  segment(root, "#diff", diff, d => { diff = d; store.set("chessDiff", d); });
  segment(root, "#side", human, d => { human = d; store.set("chessSide", d); newGame(); });
  $("ng").onclick = newGame;
  $("un").onclick = undo;
  $("fl").onclick = () => { flip = !flip; render(); };
  k.on(window, "keydown", e => { if(e.key === "Escape" && (sel >= 0 || promo)){ sel = -1; promo = null; render(); } });
  newGame();
}});
