"use strict";
/* Global settings (the Settings page). They apply to the whole arcade, not to one game, and are saved under
 * the "prefs" key, so they travel with an exported save file / cloud sync. The tiny inline script in
 * index.html's <head> applies theme, accent and text size before the first paint; applyPrefs() does the rest.
 *
 *   theme      colour scheme of menus and panels: indigo | midnight | slate | forest | plum
 *   accent     accent colour (buttons, highlights), any CSS colour
 *   text       base text size in % (90 | 100 | 112 | 125)
 *   motion     animations: "system" (follow the device setting) | "reduce" | "full"
 *   vol        master volume 0–100 (sound on/off stays under the old "sound" key)
 *   startPage  what opens when the arcade starts without a #link: "home" | "last" | "trophies"
 *   showNew    NEW badges on the home page and in the sidebar
 *   showPlays  play counters on the home cards
 *   toasts     "Trophy unlocked" pop-ups
 *   wake       keep the screen on while a game is open (Screen Wake Lock API, where supported)
 */
const PREF_DEFAULTS = {theme:"indigo", accent:"#7c5cff", text:100, motion:"system", vol:100, startPage:"home",
  showNew:true, showPlays:true, toasts:true, wake:false};
const prefs = Object.assign({}, PREF_DEFAULTS, store.get("prefs", {}));
const reducedMotionMq = window.matchMedia ? matchMedia("(prefers-reduced-motion: reduce)") : null;
function applyPrefs(){
  const r = document.documentElement;
  r.dataset.theme = prefs.theme;
  r.style.setProperty("--accent", prefs.accent);
  r.style.fontSize = prefs.text === 100 ? "" : prefs.text + "%";
  r.classList.toggle("calm", prefs.motion === "reduce" || (prefs.motion === "system" && !!reducedMotionMq && reducedMotionMq.matches));
  const meta = document.querySelector('meta[name="theme-color"]');
  if(meta) meta.content = getComputedStyle(r).getPropertyValue("--bg").trim() || "#0e1120";
}
function setPref(key, value){
  prefs[key] = value; store.set("prefs", prefs); applyPrefs();
}
if(reducedMotionMq && reducedMotionMq.addEventListener) reducedMotionMq.addEventListener("change", applyPrefs);
applyPrefs();
