"use strict";
/* Save data of the whole arcade: one save file with the progress of EVERY game, and cloud-folder sync.
 *
 * Everything the arcade remembers lives in localStorage under "miniArcade.<key>" (scores, trophies, the big
 * saves of Quackonomics / Critter Quest / Pocket Metropolis, settings, …). A save file is plain JSON:
 *   {format:"mini-arcade-save", version:1, app:"Mini Arcade", savedAt:"<ISO time>", savedAtMs, device,
 *    data:{<key>: <value>, …}}
 * Keys in LOCAL_KEYS describe only this device (screen size, sidebar, sync bookkeeping) and are never exported.
 *
 * Cloud sync: browsers cannot write to a typed-in path, but Chrome / Edge (desktop) can keep a handle to a
 * file the player picked once (File System Access API). Pick a file inside a OneDrive / Dropbox / Google
 * Drive / iCloud folder and the desktop client of that service carries it to the other devices. The handle is
 * kept in IndexedDB. After a browser restart the browser may want the permission confirmed with one click
 * (state "paused"); Chrome / Edge also offer "Allow on every visit".
 *
 * Sync rules (meta in "syncMeta": hash of the last synced data, savedAtMs of the file version we know,
 * the file's lastModified, time of the last good sync):
 *   - local changes (any store.set) are written to the file a few seconds later and when the tab is hidden;
 *   - the file is checked at start-up, every minute, and when the tab comes back; if another device wrote it
 *     and nothing changed here, its save is loaded (at once on menus / at start-up, after asking inside a game);
 *   - if both sides changed, the player decides (state "conflict").
 */
const saves = (() => {
  const PREFIX = "miniArcade.", FORMAT = "mini-arcade-save";
  const LOCAL_KEYS = new Set(["zoom", "sideFold", "navFold", "syncMeta", "device", "lastPage"]);
  let locked = false;   // set while a save is being loaded: nothing may write over it before the reload

  const allKeys = () => { try{ return Object.keys(localStorage).filter(k => k.startsWith(PREFIX)).map(k => k.slice(PREFIX.length)); }catch(e){ return []; } };
  function snapshot(){
    const data = {};
    allKeys().filter(k => !LOCAL_KEYS.has(k)).sort().forEach(k => {
      const raw = localStorage.getItem(PREFIX + k);
      try{ data[k] = JSON.parse(raw); }catch(e){ data[k] = raw; }
    });
    return data;
  }
  function hashOf(data){   // FNV-1a of the JSON, plus its length: enough to see "something changed"
    const s = JSON.stringify(data); let h = 0x811c9dc5;
    for(let i = 0; i < s.length; i++){ h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return (h >>> 0).toString(36) + "." + s.length;
  }
  function guessDevice(){
    const ua = navigator.userAgent;
    const os = /iPhone/.test(ua) ? "iPhone" : /iPad|Macintosh.*Mobile/.test(ua) ? "iPad" : /Android/.test(ua) ? (/Mobile/.test(ua) ? "Android phone" : "Android tablet")
      : /Windows/.test(ua) ? "Windows PC" : /Mac/.test(ua) ? "Mac" : /CrOS/.test(ua) ? "Chromebook" : /Linux/.test(ua) ? "Linux PC" : "Device";
    const br = /Edg\//.test(ua) ? "Edge" : /Firefox\//.test(ua) ? "Firefox" : /Chrome\//.test(ua) ? "Chrome" : /Safari\//.test(ua) ? "Safari" : "";
    return br ? `${os} (${br})` : os;
  }
  const device = () => store.get("device", "") || guessDevice();

  function makeFile(data){
    const ms = Date.now();
    return {format: FORMAT, version: 1, app: "Mini Arcade", savedAt: new Date(ms).toISOString(), savedAtMs: ms, device: device(), data: data || snapshot()};
  }
  function parse(text){
    let o;
    try{ o = JSON.parse(text); }catch(e){ throw new Error("This file is not a Mini Arcade save file (it is not valid JSON)."); }
    if(!o || o.format !== FORMAT || !o.data || typeof o.data !== "object" || Array.isArray(o.data))
      throw new Error("This file is not a Mini Arcade save file.");
    if(typeof o.savedAtMs !== "number") o.savedAtMs = Date.parse(o.savedAt) || 0;
    return o;
  }
  /* numbers for the "what is in this save" summaries */
  function describe(data){
    const plays = data.plays && typeof data.plays === "object" ? data.plays : {};
    const ids = new Set(games.map(g => g.id));
    const withSave = games.filter(g => data[g.id] != null || plays[g.id]).length;
    return {
      trophies: data.trophies && typeof data.trophies === "object" ? Object.keys(data.trophies).length : 0,
      games: withSave, plays: Object.entries(plays).filter(([id]) => ids.has(id)).reduce((a, [, n]) => a + (+n || 0), 0),
      keys: Object.keys(data).length, size: JSON.stringify(data).length
    };
  }
  const count = (n, one, many) => `${n} ${n === 1 ? one : many || one + "s"}`;
  const kb = n => n < 1024 ? n + " B" : n < 1048576 ? (n / 1024).toFixed(n < 10240 ? 1 : 0) + " KB" : (n / 1048576).toFixed(1) + " MB";
  function when(ms){
    if(!ms) return "unknown time";
    const d = new Date(ms), now = new Date();
    const time = d.toLocaleTimeString([], {hour: "2-digit", minute: "2-digit"});
    if(d.toDateString() === now.toDateString()) return "today " + time;
    if(new Date(now - 864e5).toDateString() === d.toDateString()) return "yesterday " + time;
    return d.toLocaleDateString() + " " + time;
  }
  function ago(ms){
    const s = Math.round((Date.now() - ms) / 1000);
    return s < 45 ? "just now" : s < 3600 ? Math.round(s / 60) + " min ago" : s < 86400 ? Math.round(s / 3600) + " h ago" : when(ms);
  }

  /* replaces every (non-local) key with the file's data. The caller reloads the page right after. */
  function apply(file){
    if(api.beforeApply) try{ api.beforeApply(); }catch(e){}   // the shell closes the open game first (it saves on close)
    const backup = snapshot();
    locked = true;
    const write = data => {
      allKeys().filter(k => !LOCAL_KEYS.has(k)).forEach(k => localStorage.removeItem(PREFIX + k));
      for(const [k, v] of Object.entries(data)) if(!LOCAL_KEYS.has(k)) localStorage.setItem(PREFIX + k, JSON.stringify(v));
    };
    try{ write(file.data); }
    catch(e){
      try{ write(backup); }catch(e2){}
      locked = false;
      throw new Error("The save could not be stored in this browser (" + (e.name === "QuotaExceededError" ? "storage is full" : e.message) + "). Nothing was changed.");
    }
  }
  function reloadWith(note){
    try{ sessionStorage.setItem("miniArcade.note", JSON.stringify(note)); }catch(e){}
    location.reload();
  }

  /* ---------- export / import ---------- */
  const fileName = () => `mini-arcade-save-${new Date().toISOString().slice(0, 10)}.json`;
  const fileBlob = () => new Blob([JSON.stringify(makeFile())], {type: "application/json"});
  function download(){
    const a = document.createElement("a");
    a.href = URL.createObjectURL(fileBlob()); a.download = fileName();
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }
  function canShare(){
    try{ return !!(navigator.canShare && navigator.canShare({files: [new File(["{}"], "x.json", {type: "application/json"})]})); }catch(e){ return false; }
  }
  async function share(){
    const f = new File([fileBlob()], fileName(), {type: "application/json"});
    await navigator.share({files: [f], title: "Mini Arcade save"});
  }
  function importFile(file){   // after the player confirmed: load it, then reload
    apply(file);
    // with cloud sync on, the loaded save becomes the new cloud save on the next start
    setMeta({hash: "", syncedAt: meta.syncedAt, fileMod: meta.fileMod});
    reloadWith({icon: "📥", title: "Save file loaded", sub: `Saved ${when(file.savedAtMs)} on ${file.device || "another device"}`});
  }
  function resetAll(){
    if(api.beforeApply) try{ api.beforeApply(); }catch(e){}
    locked = true;
    allKeys().filter(k => !LOCAL_KEYS.has(k) && k !== "prefs").forEach(k => localStorage.removeItem(PREFIX + k));
    setMeta({hash: "", syncedAt: meta.syncedAt, fileMod: meta.fileMod});
    reloadWith({icon: "🧹", title: "Progress reset", sub: "Every score, trophy and game save was erased."});
  }

  /* ---------- cloud sync ---------- */
  const SYNC_NAME = "mini-arcade-sync.json", ANDROID = /Android/.test(navigator.userAgent);
  const supported = typeof window.showSaveFilePicker === "function" && typeof window.showOpenFilePicker === "function" && "indexedDB" in window;
  const cloud = {state: "off", name: "", error: "", remote: null};
  let handle = null, meta = store.get("syncMeta", {}), timer = 0, firstDirtyAt = 0, chain = Promise.resolve();
  const listeners = new Set();
  function setMeta(m){ meta = Object.assign({}, meta, m); try{ localStorage.setItem(PREFIX + "syncMeta", JSON.stringify(meta)); }catch(e){} }
  function setState(s, extra){
    Object.assign(cloud, {state: s, error: ""}, extra || {});
    listeners.forEach(fn => { try{ fn(cloud); }catch(e){} });
  }

  function idb(mode, fn){
    return new Promise((res, rej) => {
      const rq = indexedDB.open("miniArcade", 1);
      rq.onupgradeneeded = () => rq.result.createObjectStore("kv");
      rq.onerror = () => rej(rq.error);
      rq.onsuccess = () => {
        const db = rq.result, tx = db.transaction("kv", mode), r = fn(tx.objectStore("kv"));
        tx.oncomplete = () => { db.close(); res(r && r.result); };
        tx.onerror = tx.onabort = () => { db.close(); rej(tx.error); };
      };
    });
  }
  const idbGet = k => idb("readonly", s => s.get(k)), idbSet = (k, v) => idb("readwrite", s => s.put(v, k)), idbDel = k => idb("readwrite", s => s.delete(k));

  async function permitted(h, ask){
    const o = {mode: "readwrite"};
    try{
      if(await h.queryPermission(o) === "granted") return true;
      return ask ? await h.requestPermission(o) === "granted" : false;
    }catch(e){ return false; }
  }
  async function writeFile(file){
    const w = await handle.createWritable();
    await w.write(JSON.stringify(file)); await w.close();
    return (await handle.getFile()).lastModified;
  }
  async function pushLocal(data){
    data = data || snapshot();
    const file = makeFile(data), mod = await writeFile(file);
    setMeta({hash: hashOf(data), syncedAt: file.savedAtMs, fileMod: mod, lastSync: Date.now()});
    firstDirtyAt = 0;
  }
  function loadRemote(file, mod){
    apply(file);
    setMeta({hash: hashOf(snapshot()), syncedAt: file.savedAtMs, fileMod: mod, lastSync: Date.now()});
    reloadWith({icon: "☁️", title: "Loaded the newer cloud save", sub: `From ${file.device || "another device"}, ${when(file.savedAtMs)}`});
  }
  function errText(e){
    if(!e) return "Unknown problem";
    if(e.name === "NotFoundError") return "The sync file was moved, renamed or deleted. Choose it again.";
    if(e.name === "NotAllowedError" || e.name === "SecurityError") return "The browser did not allow access to the sync file.";
    if(e.name === "NoModificationAllowedError" || e.name === "InvalidStateError") return "The sync file is busy (maybe the cloud app is updating it). Trying again soon.";
    return e.message || String(e);
  }

  /* one sync pass; o.startup: may load a newer save right away; o.ask: may show the permission prompt (needs a click) */
  function sync(o = {}){
    chain = chain.then(() => syncNow(o)).catch(() => {});
    return chain;
  }
  async function syncNow(o){
    if(!handle || locked) return;
    if(cloud.state === "conflict" && !o.force) return;   // waits for the player's decision
    if(!await permitted(handle, !!o.ask)){ setState("paused"); return; }
    setState("busy");
    try{
      const f = await handle.getFile();
      let empty = false;
      if(f.lastModified !== meta.fileMod){
        const text = await f.text();
        empty = !text.trim();
        if(!empty){
          const remote = parse(text);
          if(remote.savedAtMs !== meta.syncedAt){   // another device wrote a new save
            const dirty = !meta.hash || hashOf(snapshot()) !== meta.hash;
            if(!dirty && (o.startup || !(api.inGame && api.inGame()))) return loadRemote(remote, f.lastModified);
            setState("conflict", {remote, remoteMod: f.lastModified, localChanged: dirty});
            return;
          }
        }
        setMeta({fileMod: f.lastModified});
      }
      const data = snapshot();
      if(empty || hashOf(data) !== meta.hash) await pushLocal(data);
      firstDirtyAt = 0;
      setMeta({lastSync: Date.now()});
      setState("idle");
    }catch(e){
      if(e.name === "NotAllowedError"){ setState("paused"); return; }
      setState("error", {error: errText(e)});
    }
  }
  /* the player chose in a conflict (or for a pending newer cloud save) */
  async function useCloud(){
    if(!cloud.remote) return;
    try{ loadRemote(cloud.remote, cloud.remoteMod); }catch(e){ setState("error", {error: errText(e)}); }
  }
  async function useLocal(){
    if(!handle) return;
    try{ await pushLocal(); setState("idle", {remote: null}); }
    catch(e){ setState("error", {error: errText(e)}); }
  }
  /* called whenever the arcade saves something */
  let statusTimer = 0;
  function touch(){
    if(meta.manual && !locked){ clearTimeout(statusTimer); statusTimer = setTimeout(() => setState("manual"), 1500); return; }
    if(!handle || locked || cloud.state === "paused" || cloud.state === "conflict") return;   // those wait for the player
    const now = Date.now();
    if(!firstDirtyAt) firstDirtyAt = now;
    clearTimeout(timer);
    // a few seconds after the last change, but at least every 30 s while a game keeps saving
    timer = setTimeout(() => sync(), now - firstDirtyAt > 30000 ? 0 : 5000);
  }

  async function connect(kind){   // kind: "new" (create / overwrite) or "open" (an existing sync file)
    // Android hands the pickers to the system file chooser: a type filter there can hide files that cloud apps
    // label differently, so it gets none
    const types = ANDROID ? {} : {types: [{description: "Mini Arcade save", accept: {"application/json": [".json"]}}], id: "miniArcadeSync"};
    let h;
    try{
      h = kind === "new"
        ? await window.showSaveFilePicker(Object.assign({suggestedName: SYNC_NAME}, types))
        : (await window.showOpenFilePicker(Object.assign({multiple: false}, types)))[0];
    }catch(e){
      if(e.name !== "AbortError") await modal({icon: "📁", title: "The file picker didn't work", html: `<p>${esc(errText(e))}</p>` +
        (kind === "new" ? "<p>Some phones can only pick files that already exist. Use <b>⬇ Export</b> to save a save file into the folder you want, then choose <b>📂 Use existing file</b> and pick it.</p>" : ""),
        buttons: [{label: "OK", value: 1}]});
      return false;   // cancelled or failed
    }
    if(!await permitted(h, true)){ toast("☁️ No access", "The browser did not allow writing to that file."); return false; }
    let remote = null;
    try{
      const f = await h.getFile(), text = await f.text();
      if(text.trim()){
        try{ remote = parse(text); }
        catch(e){
          if(kind === "open"){ await modal({icon: "⚠️", title: "Not a save file", html: `<p>${esc(e.message)}</p><p>Pick the <b>.json</b> sync file that Mini Arcade created on your other device.</p>`, buttons: [{label: "OK", value: 1}]}); return false; }
        }
      }
    }catch(e){ toast("☁️ Can't read the file", errText(e)); return false; }
    let pick = "local";
    if(remote){
      const r = describe(remote.data), l = describe(snapshot());
      pick = await modal({icon: "☁️", title: "This file already holds a save",
        html: `<p>Which progress should Mini Arcade keep? The other one is replaced.</p>` + compareHtml(remote, r, l),
        buttons: [{label: "Cancel", value: null, kind: "ghost"}, {label: "Keep this device's", value: "local", kind: "ghost"}, {label: "Load the file's save", value: "remote"}]});
      if(!pick) return false;
    }
    handle = h;
    await idbSet("syncHandle", h).catch(() => {});
    meta = {}; setMeta({name: h.name});
    cloud.name = h.name;
    try{
      if(pick === "remote") loadRemote(remote, (await h.getFile()).lastModified);
      else{ await pushLocal(); setState("idle"); toast("☁️ Cloud sync is on", `Saving to ${h.name}`); }
    }catch(e){ setState("error", {error: errText(e)}); }
    return true;
  }
  function compareHtml(remote, r, l){
    return `<div class="cmp"><div><b>☁️ In the file</b><span>${esc(remote.device || "Unknown device")}</span><span>${when(remote.savedAtMs)}</span>` +
      `<span>🏆 ${count(r.trophies, "trophy", "trophies")} · 🎮 ${count(r.games, "game")}</span></div>` +
      `<div><b>💻 This device</b><span>${esc(device())}</span><span>${meta.lastSync ? "last synced " + when(meta.lastSync) : "not synced yet"}</span>` +
      `<span>🏆 ${count(l.trophies, "trophy", "trophies")} · 🎮 ${count(l.games, "game")}</span></div></div>`;
  }
  async function disconnect(){
    handle = null; clearTimeout(timer);
    await idbDel("syncHandle").catch(() => {});
    meta = {}; try{ localStorage.removeItem(PREFIX + "syncMeta"); }catch(e){}
    setState("off", {name: "", remote: null});
  }
  async function init(){
    if(meta.manual){ setState("manual", {name: meta.name || SYNC_NAME}); return; }
    if(!supported) return;
    try{ handle = await idbGet("syncHandle"); }catch(e){ handle = null; }
    if(!handle) return;
    cloud.name = handle.name;
    await syncNow({startup: true});
  }

  /* ---------- sync file by hand: iPhone / iPad, Firefox and other browsers without the File System Access API.
   * No web page may keep write access to a file there, so the player saves and loads with one tap each:
   * Save hands the file to the share sheet ("Save to Files" → any folder: iCloud Drive, OneDrive, Google Drive,
   * on the device…) or, without a share sheet, downloads it; Load opens the system file picker.
   * meta.manual marks this mode; meta.hash tells whether there is progress the file doesn't have yet. ---------- */
  const manualDirty = () => !!meta.manual && hashOf(snapshot()) !== meta.hash;
  let picker = null;
  function pickFile(){   // must be called straight from a click
    return new Promise(res => {
      if(!picker){ picker = document.createElement("input"); picker.type = "file"; picker.hidden = true; document.body.appendChild(picker); }
      picker.value = "";
      picker.onchange = () => res(picker.files[0] || null);
      picker.click();
    });
  }
  const markAsked = () => { try{ sessionStorage.setItem("miniArcade.loadAsked", "1"); }catch(e){} };   // no "load the latest?" reminder this session
  function manualSetup(){ meta = {}; setMeta({manual: true, name: SYNC_NAME, hash: ""}); setState("manual", {name: SYNC_NAME}); }
  /* which browser is this, and what can it do with files? (for the advice in Settings and after a download) */
  function browserInfo(){
    const ua = navigator.userAgent, chrome = +((ua.match(/Chrome\/(\d+)/) || [])[1] || 0);
    const name = /SamsungBrowser/.test(ua) ? "Samsung Internet" : /Firefox|FxiOS/.test(ua) ? "Firefox" : /EdgA|EdgiOS|Edg\//.test(ua) ? "Edge"
      : /OPR\/|OPT\//.test(ua) ? "Opera" : navigator.brave ? "Brave" : /CriOS/.test(ua) ? "Chrome" : chrome ? "Chrome" : /Safari/.test(ua) ? "Safari" : "This browser";
    return {name, chrome, android: ANDROID, ios: /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)};
  }
  /* advice for browsers that can't keep write access to a file (HTML; empty where nothing better exists) */
  function adviceHtml(){
    const b = browserInfo();
    if(!b.android) return "";
    if(b.name === "Chrome") return "<p><b>Update Chrome</b> (version 132 or newer, this is " + (b.chrome || "older") + "): then the sync file is saved automatically to any folder you pick, cloud folders included.</p>";
    if(b.name === "Brave") return "<p><b>Brave</b> switches file access off. Turn it on at <code>brave://flags/#file-system-access-api</code> (Enabled, then restart Brave) or open the arcade in <b>Chrome</b>: then the sync file is saved automatically to any folder you pick.</p>";
    return `<p><b>${esc(b.name)}</b> can't let web pages save to a folder you choose. Open the arcade in <b>Chrome</b> (version 132 or newer) to have the sync file saved automatically to any folder you pick, cloud folders included.</p>`;
  }
  async function manualSave(){   // must be called straight from a click (the share sheet needs it)
    const data = snapshot(), file = makeFile(data), json = JSON.stringify(file);
    const f = new File([json], SYNC_NAME, {type: "application/json"});
    let how = "";
    // 1. a real "save as" dialog, if the browser has one (choose any folder, overwrite the old file)
    if(typeof window.showSaveFilePicker === "function"){
      try{
        const h = await window.showSaveFilePicker({suggestedName: SYNC_NAME});
        const w = await h.createWritable(); await w.write(json); await w.close();
        how = "picker";
      }catch(e){ if(e.name === "AbortError") return false; }
    }
    // 2. the share sheet (iPhone / iPad: "Save to Files" → any folder)
    if(!how && canShare()){
      try{ await navigator.share({files: [f]}); how = "share"; }
      catch(e){ if(e.name === "AbortError") return false; }   // closed the share sheet: nothing was saved
    }
    // 3. a plain download: the browser decides where it goes
    if(!how){
      const a = document.createElement("a");
      a.href = URL.createObjectURL(f); a.download = SYNC_NAME;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
      how = "download";
    }
    setMeta({manual: true, name: SYNC_NAME, hash: hashOf(data), syncedAt: file.savedAtMs, lastSync: Date.now(), how});
    markAsked(); setState("manual");
    if(how === "download" && !meta.downloadExplained){
      setMeta({downloadExplained: true});
      const b = browserInfo();
      modal({icon: "📥", title: "Saved to your Downloads",
        html: `<p>${esc(b.name)} doesn't let a web page ask where to save, so <b>${SYNC_NAME}</b> went to your <b>Downloads</b> folder. ` +
          "To keep it in a cloud folder, move it there with your Files app (or upload it with the OneDrive / Drive app). If a copy is already there, replace it.</p>" +
          (b.name === "Chrome" || b.name === "Samsung Internet" || b.name === "Edge" || b.name === "Opera" || b.name === "Brave"
            ? "<p>Tip: in the browser's settings under <b>Downloads</b>, turn on <b>“Ask where to save files”</b> to pick the folder each time.</p>" : "") +
          adviceHtml(),
        buttons: [{label: "Got it", value: 1}]});
    }else toast("☁️ Sync file saved", how === "share" ? "If the folder already had it, choose Replace." : how === "picker" ? "Saved where you chose." : "Downloaded as " + SYNC_NAME);
    return true;
  }
  async function manualLoad(f){
    if(!f) return false;
    let file;
    try{
      if(f.size > 50 * 1048576) throw new Error("That file is far too big to be a Mini Arcade save.");
      file = parse(await f.text());
    }catch(e){
      await modal({icon: "⚠️", title: "Not a save file", html: `<p>${esc(e.message)}</p><p>Pick <b>${SYNC_NAME}</b> (or another save file from Mini Arcade).</p>`, buttons: [{label: "OK", value: 1}]});
      return false;
    }
    const dirty = manualDirty() && !!meta.hash;
    if(file.savedAtMs === meta.syncedAt && !dirty){ toast("☁️ Already up to date", "This device already has that save."); return false; }
    const older = meta.syncedAt && file.savedAtMs < meta.syncedAt;
    const ok = await modal({icon: "☁️", title: dirty ? "Replace the progress on this device?" : "Load this save?",
      html: (older ? "<p>⚠️ This file is <b>older</b> than the save this device last synced. Did you pick the right file?</p>" : "") +
        (dirty ? "<p>This device has progress that was never saved to the sync file. Loading replaces it.</p>" : "<p>The progress on this device is replaced by the file's save.</p>") +
        compareHtml(file, describe(file.data), describe(snapshot())),
      buttons: [{label: "Cancel", value: false, kind: "ghost"}, {label: "Load the file's save", value: true}]});
    if(!ok) return false;
    try{ apply(file); }
    catch(e){ await modal({icon: "⚠️", title: "Loading failed", html: `<p>${esc(e.message)}</p>`, buttons: [{label: "OK", value: 1}]}); return false; }
    setMeta({manual: true, name: SYNC_NAME, hash: hashOf(snapshot()), syncedAt: file.savedAtMs, lastSync: Date.now()});
    markAsked(); reloadWith({icon: "☁️", title: "Loaded the save from your sync file", sub: `From ${file.device || "another device"}, ${when(file.savedAtMs)}`});
    return true;
  }

  // every save of every game goes through store.set: mark the cloud copy as out of date
  const rawSet = store.set;
  store.set = function(k, v){
    if(locked) return;
    rawSet.call(store, k, v);
    if(!LOCAL_KEYS.has(k)) touch();
  };
  document.addEventListener("visibilitychange", () => {
    if(!handle) return;
    // hidden: let the open game save first (its listener runs after this one), then write
    if(document.hidden){ if(firstDirtyAt) setTimeout(() => sync(), 0); }
    else sync();
  });
  setInterval(() => { if(handle && !document.hidden) sync(); }, 60000);

  const api = {
    LOCAL_KEYS, supported, cloud, snapshot, makeFile, parse, describe, kb, when, ago, device, hashOf,
    download, share, canShare, importFile, resetAll, compareHtml,
    connect, disconnect, useCloud, useLocal, SYNC_NAME, ANDROID,
    manualSetup, manualSave, manualDirty, browserInfo, adviceHtml, manualPick: () => pickFile().then(manualLoad),
    get manual(){ return !!meta.manual; },
    syncNow: () => sync({ask: true, force: false}),
    reconnect: () => sync({ask: true}),
    onChange(fn){ listeners.add(fn); return () => listeners.delete(fn); },
    get meta(){ return meta; },
    beforeApply: null,   // set by the shell: closes the open game
    inGame: null,        // set by the shell: is a game open right now?
    ready: null
  };
  api.ready = init().catch(() => {});
  return api;
})();
