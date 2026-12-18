"use strict";
/* modal({icon, title, html, buttons, dismiss}) → Promise of the value of the button that was pressed.
 *   html      body markup (trusted: built by the arcade itself; escape user text with esc())
 *   buttons   [{label, value, kind}] — kind "primary" (default for the last one), "ghost" or "danger"
 *   dismiss   value returned for Escape / a click outside the box (default null)
 * Only one dialog shows at a time; a newer one waits for the open one to close. */
const esc = s => String(s).replace(/[&<>"']/g, ch => ({"&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;"})[ch]);
let modalChain = Promise.resolve();
function modal(o){
  const run = () => new Promise(resolve => {
    const host = document.getElementById("modals") || document.body;
    const wrap = document.createElement("div"); wrap.className = "modal";
    const btns = o.buttons || [{label:"OK", value:true}];
    wrap.innerHTML = `<div class="mbox" role="dialog" aria-modal="true" aria-labelledby="mTitle">` +
      (o.icon ? `<div class="mic">${o.icon}</div>` : "") + `<h3 id="mTitle">${esc(o.title || "")}</h3>` +
      `<div class="mbody">${o.html || ""}</div><div class="mbtns">` +
      btns.map((b, i) => `<button class="btn ${b.kind === "ghost" ? "ghost" : b.kind === "danger" ? "danger" : ""}" data-i="${i}">${esc(b.label)}</button>`).join("") +
      "</div></div>";
    const prev = document.activeElement;
    const done = v => {
      document.removeEventListener("keydown", onKey, true);
      wrap.classList.add("out"); setTimeout(() => wrap.remove(), 180);
      if(prev && prev.focus && document.contains(prev)) try{ prev.focus({preventScroll: true}); }catch(e){}
      resolve(v);
    };
    const onKey = e => {
      if(e.key === "Escape"){ e.preventDefault(); e.stopPropagation(); done(o.dismiss ?? null); }
      else if(e.key === "Tab"){   // keep the focus inside the dialog
        const f = [...wrap.querySelectorAll("button,input,select,textarea,a[href]")].filter(x => !x.disabled);
        if(!f.length) return;
        const i = f.indexOf(document.activeElement);
        if(e.shiftKey && i <= 0){ e.preventDefault(); f[f.length - 1].focus(); }
        else if(!e.shiftKey && i === f.length - 1){ e.preventDefault(); f[0].focus(); }
      }
      else e.stopPropagation();   // games must not react to keys while a dialog is open
    };
    wrap.addEventListener("click", e => {
      const b = e.target.closest(".mbtns button");
      if(b) done(btns[+b.dataset.i].value);
      else if(e.target === wrap) done(o.dismiss ?? null);
    });
    document.addEventListener("keydown", onKey, true);
    host.appendChild(wrap);
    const first = wrap.querySelector(".mbtns button:last-child");
    if(first) first.focus({preventScroll: true});
    if(o.onOpen) o.onOpen(wrap);
  });
  const p = modalChain.then(run);
  modalChain = p.catch(() => {});
  return p;
}
