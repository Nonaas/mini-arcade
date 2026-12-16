"use strict";
/*
 * Chess engine: board, full move generation (castling, en passant, promotion), evaluation and an
 * alpha-beta search with quiescence and iterative deepening. No DOM, so it can be tested on its own.
 *
 * Board: 10x12 mailbox array. Square index = 21 + row * 10 + col, row 0 = rank 8 (top), col 0 = file a.
 * Pieces: "PNBRQK" white, "pnbrqk" black, "." empty, " " off the board.
 */
const ChessEngine = (() => {
  const START = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
  const VAL = {p:100, n:320, b:330, r:500, q:900, k:0};
  // piece-square tables from White's point of view, row 0 = rank 8
  const PST = {
    p:[ 0,  0,  0,  0,  0,  0,  0,  0, 50, 50, 50, 50, 50, 50, 50, 50, 10, 10, 20, 30, 30, 20, 10, 10,  5,  5, 10, 25, 25, 10,  5,  5,
        0,  0,  0, 20, 20,  0,  0,  0,  5, -5,-10,  0,  0,-10, -5,  5,  5, 10, 10,-20,-20, 10, 10,  5,  0,  0,  0,  0,  0,  0,  0,  0],
    n:[-50,-40,-30,-30,-30,-30,-40,-50,-40,-20,  0,  0,  0,  0,-20,-40,-30,  0, 10, 15, 15, 10,  0,-30,-30,  5, 15, 20, 20, 15,  5,-30,
       -30,  0, 15, 20, 20, 15,  0,-30,-30,  5, 10, 15, 15, 10,  5,-30,-40,-20,  0,  5,  5,  0,-20,-40,-50,-40,-30,-30,-30,-30,-40,-50],
    b:[-20,-10,-10,-10,-10,-10,-10,-20,-10,  0,  0,  0,  0,  0,  0,-10,-10,  0,  5, 10, 10,  5,  0,-10,-10,  5,  5, 10, 10,  5,  5,-10,
       -10,  0, 10, 10, 10, 10,  0,-10,-10, 10, 10, 10, 10, 10, 10,-10,-10,  5,  0,  0,  0,  0,  5,-10,-20,-10,-10,-10,-10,-10,-10,-20],
    r:[ 0,  0,  0,  0,  0,  0,  0,  0,  5, 10, 10, 10, 10, 10, 10,  5, -5,  0,  0,  0,  0,  0,  0, -5, -5,  0,  0,  0,  0,  0,  0, -5,
       -5,  0,  0,  0,  0,  0,  0, -5, -5,  0,  0,  0,  0,  0,  0, -5, -5,  0,  0,  0,  0,  0,  0, -5,  0,  0,  0,  5,  5,  0,  0,  0],
    q:[-20,-10,-10, -5, -5,-10,-10,-20,-10,  0,  0,  0,  0,  0,  0,-10,-10,  0,  5,  5,  5,  5,  0,-10, -5,  0,  5,  5,  5,  5,  0, -5,
        0,  0,  5,  5,  5,  5,  0, -5,-10,  5,  5,  5,  5,  5,  0,-10,-10,  0,  5,  0,  0,  0,  0,-10,-20,-10,-10, -5, -5,-10,-10,-20],
    k:[-30,-40,-40,-50,-50,-40,-40,-30,-30,-40,-40,-50,-50,-40,-40,-30,-30,-40,-40,-50,-50,-40,-40,-30,-30,-40,-40,-50,-50,-40,-40,-30,
       -20,-30,-30,-40,-40,-30,-30,-20,-10,-20,-20,-20,-20,-20,-20,-10, 20, 20,  0,  0,  0,  0, 20, 20, 20, 30, 10,  0,  0, 10, 30, 20],
    ke:[-50,-40,-30,-20,-20,-30,-40,-50,-30,-20,-10,  0,  0,-10,-20,-30,-30,-10, 20, 30, 30, 20,-10,-30,-30,-10, 30, 40, 40, 30,-10,-30,
        -30,-10, 30, 40, 40, 30,-10,-30,-30,-10, 20, 30, 30, 20,-10,-30,-30,-30,  0,  0,  0,  0,-30,-30,-50,-30,-30,-30,-30,-30,-30,-50]
  };
  const N_OFF = [-21, -19, -12, -8, 8, 12, 19, 21], B_OFF = [-11, -9, 9, 11], R_OFF = [-10, -1, 1, 10], Q_OFF = B_OFF.concat(R_OFF);
  // castling rights mask (1 = white O-O, 2 = white O-O-O, 4 = black O-O, 8 = black O-O-O), cleared when a king/rook square is touched
  const CR = new Array(120).fill(15); CR[95] = 12; CR[98] = 14; CR[91] = 13; CR[25] = 3; CR[28] = 11; CR[21] = 7;
  const LEVELS = {easy: {depth: 1, time: 400, noise: 90}, medium: {depth: 3, time: 900, noise: 12}, hard: {depth: 6, time: 1500, noise: 0}};
  const MATE = 100000;

  const sq = (r, c) => 21 + r * 10 + c, rowOf = s => ((s - 21) / 10) | 0, colOf = s => (s - 21) % 10;
  const name = s => "abcdefgh"[colOf(s)] + (8 - rowOf(s));
  const isWhite = p => p >= "A" && p <= "Z", isBlack = p => p >= "a" && p <= "z";
  const other = s => s === "w" ? "b" : "w";

  function create(fen){
    let b, side, castle, ep, half, kings;
    const hist = [];

    function load(f){
      const [board, s, c, e, h] = f.trim().split(/\s+/);
      b = new Array(120).fill(" ");
      board.split("/").forEach((row, r) => {
        let col = 0;
        for(const ch of row){ if(ch >= "1" && ch <= "8") for(let i = 0; i < +ch; i++) b[sq(r, col++)] = "."; else b[sq(r, col++)] = ch; }
      });
      side = s || "w";
      castle = (c || "-").split("").reduce((m, ch) => m | ({K:1, Q:2, k:4, q:8}[ch] || 0), 0);
      ep = e && e !== "-" ? sq(8 - +e[1], e.charCodeAt(0) - 97) : -1;
      half = +h || 0; hist.length = 0;
      kings = {w: b.indexOf("K"), b: b.indexOf("k")};
    }

    function attacked(s, by){
      const W = by === "w", P = W ? "P" : "p", N = W ? "N" : "n", K = W ? "K" : "k", Bi = W ? "B" : "b", R = W ? "R" : "r", Q = W ? "Q" : "q";
      const pd = W ? 10 : -10;   // a white pawn attacks from the row below, a black one from the row above
      if(b[s + pd - 1] === P || b[s + pd + 1] === P) return true;
      for(const o of N_OFF) if(b[s + o] === N) return true;
      for(const o of Q_OFF) if(b[s + o] === K) return true;
      for(const o of B_OFF){ let t = s + o; while(b[t] === ".") t += o; if(b[t] === Bi || b[t] === Q) return true; }
      for(const o of R_OFF){ let t = s + o; while(b[t] === ".") t += o; if(b[t] === R || b[t] === Q) return true; }
      return false;
    }
    const inCheck = (s = side) => attacked(kings[s], other(s));

    /* pseudo-legal moves (may leave the own king in check); capsOnly: captures + queen promotions, for quiescence */
    function gen(capsOnly){
      const W = side === "w", own = W ? isWhite : isBlack, enemy = W ? isBlack : isWhite, out = [];
      const add = (from, to, extra) => out.push(Object.assign({from, to, piece: b[from], cap: b[to]}, extra));
      for(let r = 0; r < 8; r++) for(let c = 0; c < 8; c++){
        const s = 21 + r * 10 + c, p = b[s]; if(!own(p)) continue;
        const t = p.toLowerCase();
        if(t === "p"){
          const d = W ? -10 : 10, lastRow = W ? 0 : 7, promos = capsOnly ? "q" : "qrbn";
          const push = (to, extra) => {
            if(rowOf(to) === lastRow) for(const pr of promos) add(s, to, Object.assign({promo: W ? pr.toUpperCase() : pr}, extra));
            else add(s, to, extra);
          };
          if(b[s + d] === "."){
            if(!capsOnly || rowOf(s + d) === lastRow) push(s + d);
            if(!capsOnly && r === (W ? 6 : 1) && b[s + 2 * d] === ".") add(s, s + 2 * d, {double: true});
          }
          for(const o of [d - 1, d + 1]){
            if(enemy(b[s + o])) push(s + o);
            else if(s + o === ep) add(s, s + o, {epCap: true, cap: W ? "p" : "P"});
          }
          continue;
        }
        const offs = t === "n" ? N_OFF : t === "b" ? B_OFF : t === "r" ? R_OFF : Q_OFF, slide = t === "b" || t === "r" || t === "q";
        for(const o of offs){
          let to = s + o;
          while(b[to] !== " "){
            if(b[to] === "."){ if(!capsOnly) add(s, to); }
            else { if(enemy(b[to])) add(s, to); break; }
            if(!slide) break;
            to += o;
          }
        }
      }
      if(!capsOnly){
        const opp = other(side);
        if(W && kings.w === 95 && !attacked(95, opp)){
          if(castle & 1 && b[96] === "." && b[97] === "." && b[98] === "R" && !attacked(96, opp) && !attacked(97, opp)) add(95, 97, {castle: [98, 96]});
          if(castle & 2 && b[94] === "." && b[93] === "." && b[92] === "." && b[91] === "R" && !attacked(94, opp) && !attacked(93, opp)) add(95, 93, {castle: [91, 94]});
        }
        if(!W && kings.b === 25 && !attacked(25, opp)){
          if(castle & 4 && b[26] === "." && b[27] === "." && b[28] === "r" && !attacked(26, opp) && !attacked(27, opp)) add(25, 27, {castle: [28, 26]});
          if(castle & 8 && b[24] === "." && b[23] === "." && b[22] === "." && b[21] === "r" && !attacked(24, opp) && !attacked(23, opp)) add(25, 23, {castle: [21, 24]});
        }
      }
      return out;
    }

    function make(m){
      hist.push({m, castle, ep, half, kw: kings.w, kb: kings.b});
      b[m.to] = m.promo || m.piece; b[m.from] = ".";
      if(m.epCap) b[m.to + (side === "w" ? 10 : -10)] = ".";
      if(m.castle){ b[m.castle[1]] = b[m.castle[0]]; b[m.castle[0]] = "."; }
      if(m.piece === "K") kings.w = m.to; else if(m.piece === "k") kings.b = m.to;
      castle &= CR[m.from] & CR[m.to];
      ep = m.double ? (m.from + m.to) / 2 : -1;
      half = m.piece === "P" || m.piece === "p" || m.cap !== "." ? 0 : half + 1;
      side = other(side);
    }
    function unmake(){
      const h = hist.pop(), m = h.m;
      side = other(side);
      b[m.from] = m.piece; b[m.to] = m.epCap ? "." : m.cap;
      if(m.epCap) b[m.to + (side === "w" ? 10 : -10)] = m.cap;
      if(m.castle){ b[m.castle[0]] = b[m.castle[1]]; b[m.castle[1]] = "."; }
      castle = h.castle; ep = h.ep; half = h.half; kings.w = h.kw; kings.b = h.kb;
    }
    /* make m and report whether it was legal; an illegal move is taken back again */
    function tryMake(m){
      const me = side; make(m);
      if(attacked(kings[me], side)){ unmake(); return false; }
      return true;
    }
    const legal = () => gen(false).filter(m => { if(!tryMake(m)) return false; unmake(); return true; });

    function perft(d){
      if(d === 0) return 1;
      let n = 0;
      for(const m of gen(false)) if(tryMake(m)){ n += perft(d - 1); unmake(); }
      return n;
    }

    /* standard algebraic notation; call before making the move (check marks are added by the caller) */
    function san(m){
      if(m.castle) return m.to > m.from ? "O-O" : "O-O-O";
      const t = m.piece.toLowerCase(), capture = m.cap !== ".";
      if(t === "p") return (capture ? "abcdefgh"[colOf(m.from)] + "x" : "") + name(m.to) + (m.promo ? "=" + m.promo.toUpperCase() : "");
      let s = t.toUpperCase();
      const rivals = legal().filter(o => o.piece === m.piece && o.to === m.to && o.from !== m.from);
      if(rivals.length){
        if(!rivals.some(o => colOf(o.from) === colOf(m.from))) s += "abcdefgh"[colOf(m.from)];
        else if(!rivals.some(o => rowOf(o.from) === rowOf(m.from))) s += 8 - rowOf(m.from);
        else s += name(m.from);
      }
      return s + (capture ? "x" : "") + name(m.to);
    }

    function insufficient(){
      const rest = [];
      for(let r = 0; r < 8; r++) for(let c = 0; c < 8; c++){ const p = b[sq(r, c)]; if(p !== "." && p !== "K" && p !== "k") rest.push(p.toLowerCase()); }
      return rest.length === 0 || (rest.length === 1 && (rest[0] === "n" || rest[0] === "b"));
    }

    /* ---------- search ---------- */
    let endgame = false, deadline = 0, aborted = false, nodes = 0;
    function evaluate(){
      let s = 0;
      for(let r = 0; r < 8; r++) for(let c = 0; c < 8; c++){
        const p = b[21 + r * 10 + c]; if(p === ".") continue;
        const t = p.toLowerCase(), w = p !== t;
        const v = VAL[t] + (t === "k" && endgame ? PST.ke : PST[t])[w ? r * 8 + c : (7 - r) * 8 + c];
        s += w ? v : -v;
      }
      return side === "w" ? s : -s;
    }
    const mvScore = m => (m.cap !== "." ? 10000 + 10 * VAL[m.cap.toLowerCase()] - VAL[m.piece.toLowerCase()] / 10 : 0) + (m.promo ? 9000 : 0);
    const order = ms => { for(const m of ms) m.o = mvScore(m); return ms.sort((x, y) => y.o - x.o); };
    const tick = () => { if((++nodes & 1023) === 0 && performance.now() > deadline) aborted = true; return aborted; };

    function quiesce(alpha, beta, depth){
      if(tick()) return 0;
      const stand = evaluate();
      if(stand >= beta) return stand;
      if(stand > alpha) alpha = stand;
      if(depth <= 0) return alpha;
      for(const m of order(gen(true))){
        if(!tryMake(m)) continue;
        const v = -quiesce(-beta, -alpha, depth - 1); unmake();
        if(aborted) return 0;
        if(v >= beta) return v;
        if(v > alpha) alpha = v;
      }
      return alpha;
    }
    function search(depth, alpha, beta, ply){
      if(tick()) return 0;
      if(half >= 100) return 0;
      if(depth <= 0) return quiesce(alpha, beta, 6);
      let any = false, best = -Infinity;
      for(const m of order(gen(false))){
        if(!tryMake(m)) continue;
        any = true;
        const v = -search(depth - 1, -beta, -alpha, ply + 1); unmake();
        if(aborted) return 0;
        if(v > best) best = v;
        if(v > alpha) alpha = v;
        if(alpha >= beta) break;
      }
      if(!any) return inCheck() ? -MATE + ply : 0;
      return best;
    }
    /* pick a move for the side to move; level: "easy" | "medium" | "hard" */
    function think(level){
      const cfg = LEVELS[level] || LEVELS.medium, root = order(legal());
      if(!root.length) return null;
      let heavy = 0;
      for(let r = 0; r < 8; r++) for(let c = 0; c < 8; c++){ const t = b[sq(r, c)].toLowerCase(); if(t === "n" || t === "b" || t === "r" || t === "q") heavy += VAL[t]; }
      endgame = heavy <= 2600;
      deadline = performance.now() + cfg.time; aborted = false; nodes = 0;
      let best = root[0];
      for(let d = 1; d <= cfg.depth; d++){
        let alpha = -Infinity, iterBest = null;
        for(const m of root){
          make(m);
          const v = -search(d - 1, -Infinity, -alpha, 1) + (cfg.noise ? (Math.random() - 0.5) * cfg.noise : 0);
          unmake();
          if(aborted) break;
          if(v > alpha){ alpha = v; iterBest = m; }
        }
        if(aborted || !iterBest) break;
        best = iterBest;
        root.splice(root.indexOf(best), 1); root.unshift(best);   // search the best move first next time
        if(alpha > MATE - 100) break;
      }
      return best;
    }

    load(fen || START);
    return {
      load, legal, make, unmake, inCheck, san, think, perft, insufficient,
      at: (r, c) => b[sq(r, c)],
      kingSq: (s = side) => kings[s],
      key: () => b.join("") + side + castle + ep,
      get side(){ return side; },
      get half(){ return half; }
    };
  }

  return {create, START, sq, rowOf, colOf, name};
})();
