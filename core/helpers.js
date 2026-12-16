"use strict";
/* Shared helpers available to every game (loaded as classic scripts, so these are globals). */
const store = {
  get(k, d){ try{ const v = localStorage.getItem("miniArcade." + k); return v == null ? d : JSON.parse(v); }catch(e){ return d; } },
  set(k, v){ try{ localStorage.setItem("miniArcade." + k, JSON.stringify(v)); }catch(e){} }
};
const rnd = n => Math.floor(Math.random() * n);
const shuffle = a => { for(let i = a.length - 1; i > 0; i--){ const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const hud = items => '<div class="hud">' + items.map(([l, id]) => `<span>${l}<b id="${id}">0</b></span>`).join("") + "</div>";
const fmtTime = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

/* A kit tracks everything a game sets up so switching games cleans up fully. */
function makeKit(){
  const offs = []; let alive = true;
  return {
    on(t, ev, fn, opt){ t.addEventListener(ev, fn, opt); offs.push(() => t.removeEventListener(ev, fn, opt)); },
    timeout(fn, ms){ const id = setTimeout(() => alive && fn(), ms); offs.push(() => clearTimeout(id)); return id; },
    interval(fn, ms){ const id = setInterval(() => alive && fn(), ms); offs.push(() => clearInterval(id)); return id; },
    loop(fn){
      let last = performance.now();
      const step = t => { if(!alive) return; const dt = Math.min(0.05, (t - last) / 1000); last = t; fn(dt); requestAnimationFrame(step); };
      requestAnimationFrame(step);
    },
    cleanup(fn){ offs.push(fn); },
    dispose(){ alive = false; offs.forEach(f => { try{ f(); }catch(e){} }); }
  };
}
function canvasPos(cv, e){
  const r = cv.getBoundingClientRect(), p = e.touches ? e.touches[0] : e;
  return { x: (p.clientX - r.left) * cv.width / r.width, y: (p.clientY - r.top) * cv.height / r.height };
}
function overlay(c, W, H, title, sub){
  c.fillStyle = "rgba(8,10,20,.72)"; c.fillRect(0, 0, W, H);
  c.textAlign = "center"; c.fillStyle = "#fff"; c.font = "bold 30px system-ui,Segoe UI,sans-serif";
  c.fillText(title, W / 2, H / 2 - 6);
  if(sub){ c.font = "15px system-ui,Segoe UI,sans-serif"; c.fillStyle = "#b8bde0"; c.fillText(sub, W / 2, H / 2 + 24); }
}

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
function rrect(c, x, y, w, h, r){ c.beginPath(); if(c.roundRect) c.roundRect(x, y, w, h, r); else c.rect(x, y, w, h); }
/* wires up a .seg button group: buttons carry data-d, the active one gets .on */
function segment(root, sel, value, onChange){
  const bs = root.querySelectorAll(sel + " button");
  bs.forEach(b => {
    b.classList.toggle("on", b.dataset.d === value);
    b.onclick = () => { bs.forEach(x => x.classList.toggle("on", x === b)); onChange(b.dataset.d); };
  });
}
