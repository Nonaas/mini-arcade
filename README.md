# Mini Arcade

A browser arcade with 26 small games (some for two players on one computer), trophies and saved high scores. It uses no build step and no dependencies:
open `index.html` in a browser (double-clicking it works too).

## Installing it as an app (PWA)

Mini Arcade is a progressive web app: served over `http(s)` it can be installed (the "📲 Install app" button
at the bottom of the sidebar or in Settings, or the browser's own install menu; on iPhone: Share → Add to Home Screen) and it works offline.
Browsers only allow this for pages that come from a server, not for `file://`, so serve the folder, e.g.

```
python -m http.server 8000        # then open http://localhost:8000
```

or put it on any static host with HTTPS (GitHub Pages, Netlify, …). Opened from disk everything still works,
just without install and offline caching.

Saves live in the browser's storage for the address the arcade was opened from, so progress made from
`file://` does not show up at `http://localhost:8000` (or on a website) and the other way round.
Use ⚙️ Settings → Save data → Export / Import to move it.

## Settings, save files and cloud sync

The ⚙️ Settings page holds the arcade-wide options (theme, accent colour, text size, animations, folded sidebar,
sound + volume, game screen size, start page, trophy pop-ups, NEW badges, play counters, keep the screen on) and
everything about save data:

- **Export** writes one JSON file with the progress of every game, the trophies and the settings
  (`mini-arcade-save-<date>.json`); on phones **Share…** hands it to the share sheet (e.g. the OneDrive app).
  **Import** loads such a file and replaces the progress on this device.
- **Sync file**: one save file anywhere the player likes: a folder on the device, or a OneDrive / Google Drive /
  Dropbox / iCloud folder (the cloud app carries it to the other devices). No account or sign-in is involved.
  - *Automatic* (browsers with the File System Access API: Chrome / Edge / Opera on computers, Chrome on Android 132+):
    the file is picked once with the system file dialog (web pages can't take a typed-in path). Every change is
    written to it a few seconds later and when the tab is hidden; it is read at start-up, every minute and when
    the tab comes back. A newer save from another device is loaded automatically if nothing changed here; if both
    changed, the player chooses. The handle lives in IndexedDB; after a restart the browser may ask once to allow
    access again. On Android the pickers get no type filter (cloud apps label JSON differently), and if the save
    dialog can't create a file the player is told to export one and use "Use existing file".
  - *One tap* (iPhone / iPad, Firefox, Safari on Mac: no API lets a page keep write access to a file): ⬆ Save uses a save
    dialog if the browser has one, else the share sheet ("Save to Files" → any folder, Replace), else a download
    (with advice per browser: Samsung Internet / Firefox / Brave / old Chrome on Android can't ask where); ⬇ Load
    opens the file picker. The arcade tracks whether there is progress the file doesn't have (☁️ status in the menu,
    a reminder bar on the menu pages) and offers loading the latest save once per session.

Save file format: `{format:"mini-arcade-save", version:1, app, savedAt, savedAtMs, device, data:{<key>: <value>}}`
where the keys are the `localStorage` keys without the `miniArcade.` prefix. Device-only keys (`zoom`, `sideFold`,
`navFold`, `syncMeta`, `device`, `lastPage`) are never exported.

## Layout

```
index.html              page markup + the list of <link>/<script> tags (load order matters, see below)
manifest.webmanifest    PWA manifest: name, colors, icons, shortcuts to some games (#id links)
sw.js                   service worker: caches index.html and every file it links on install; network first,
                        cache when offline (new files in index.html are picked up automatically)
favicon.svg             the icon; icons/ holds the PNG versions for installed apps (icon-maskable.svg is the
                        full-bleed source of icon-maskable-512.png and apple-touch-icon.png)
styles/
  base.css              theme variables + the 6 themes, page layout, sidebar (full / folded icon rail on computers,
                        slide-out drawer with a top bar at ≤900px), cloud status dots
  components.css        shared UI: .hud, canvas, .btn, .seg, .status, .hint, .row, dialogs (.modal)
  home.css              home page: stats, "continue playing", cards with favourite stars, search toolbar
  settings.css          settings page: cards, switches, theme / accent pickers, the cloud sync box
  trophies.css          trophies & stats page
  toasts.css            "Trophy unlocked" pop-ups
core/
  helpers.js            store (localStorage), rnd, shuffle, clamp, hud(), makeKit(), canvasPos, overlay, rrect, segment
  prefs.js              arcade-wide settings: prefs, setPref(), applyPrefs() (theme, accent, text size, motion, …)
  sound.js              sound.tone() WebAudio synth + sfx presets
  words.js              WORDS / SHORT_WORDS, shared by Word Rescue and Typing Rush
  registry.js           `games` array + documentation of the game contract
games/
  <game>.js             one file per game, each calls games.push({...})
  <game>.css            styles of that game, if it has any
  quackonomics.js       idle clicker; saves its whole state under the "quack" key and earns while away;
                        a canvas "duck world" strip on top draws every owned building with a strolling duck;
                        on phones (≤760px) the screens sit behind a bottom tab bar (setMTab);
                        contracts (S.jobs), auto-buyers (S.auto), and a feather shop of perks, levelled
                        plumage (S.plum) and flight paths = challenge migrations (S.route / S.routes).
                        Its class names all start with qk-: other games' CSS is global too (chess.css styles .pc)
  quackonomics-siege.js Goose Siege, the tower defense half of Quackonomics (quackSiege(api), loaded before
                        quackonomics.js); state in S.td of the same save, towers tied to the buildings
  quackonomics-siege.css styles of the siege
  pocket-metropolis.js  isometric city builder: roads, zones, power/water carried along roads, services, traffic
                        (commutes routed over the road graph), budget, milestones; save under "metroSave"
  pocket-metropolis.css its top bar, tool palette, info panels
  chess/
    engine.js           rules, move generation and the computer player (no DOM, testable on its own)
    game.js             board UI, game flow, move list
  rift-lab/
    levels.js           the test chambers (RIFT_LEVELS): height-map rows, entities, pre-opened rifts; format in its header
    game.js             first-person rift (linked portal) puzzles in plain WebGL: own shaders and matrix math, no library.
                        Views through a rift are rendered into a texture from the mirrored camera; bodies keep their
                        speed through a rift; a second canvas on top draws the HUD; mouse look via pointer lock
    rift-lab.css        styles of the canvas stack and chamber picker
  critter-quest/
    data.js             12 types, moves, 127 species, items, the hand-made Verdant Vale map (CRITTER_DATA)
    world.js            builds the 3×3-region world (8 generated biomes around the Vale), towns, trainers,
                        leaders, legends and every building interior (CRITTER_WORLD; same world on every load)
    game.js             the engine: areas, interiors, bike, town map, menus, battles, rendering, input;
                        on touch screens it opens in a fullscreen landscape "play mode" with a D-pad and A/B buttons
    critter-quest.css   styles of that play mode
app/
  trophies.js           TROPHIES list, award(id), toast()
  dialog.js             modal({title, html, buttons}) → Promise, esc()
  saves.js              save files (export / import / reset) and cloud sync through a picked file (File System
                        Access API); wraps store.set so every save marks the cloud copy out of date
  shell.js              sidebar (favourites, recent, folding categories, search), drawer + top bar on phones,
                        home / trophies / settings pages, open(id), canvas sizing, sound, wake lock,
                        service worker registration + install button
```

The files are classic `<script>` tags, not ES modules, because modules don't load from `file://`.
Top-level `const`/`function` declarations are therefore shared between files, so every name must be unique
across all scripts. A game keeps its own state inside its `start()` function.

Load order in `index.html`: `core/*`, then the games (their order is the order inside each sidebar category), then
`app/trophies.js`, `app/dialog.js`, `app/saves.js` and last `app/shell.js`, which renders the first page
(after waiting up to 2.5 s for the cloud check, so a newer save is loaded before any game starts).

## Adding a game

1. Create `games/my-game.js`:

   ```js
   "use strict";
   /* My Game */
   games.push({ id:"mygame", cat:"Action", name:"My Game", icon:"🎯", isNew:true, desc:"One-line pitch.",
   start(root, k){
     root.innerHTML = hud([["Score","sc"],["Best","bs"]]) + '<canvas width="400" height="400"></canvas>';
     const c = root.querySelector("canvas").getContext("2d");
     k.on(document, "keydown", e => { /* ... */ });   // always use the kit, so switching games cleans up
     k.loop(dt => { /* update + draw */ });
   }});
   ```

   See the comment in `core/registry.js` for every field (`best` formats the score shown on the home card).
2. Add `<script src="games/my-game.js"></script>` to `index.html` where it belongs in the sidebar, and a
   `<link>` for `games/my-game.css` if the game has its own styles.
3. Optional: add trophies to `TROPHIES` in `app/trophies.js` and call `award("id")` from the game.
   Save the best score with `store.set("mygame", value)`.

## Saved data

Everything is kept in `localStorage` under the `miniArcade.` prefix (scores per game id, `trophies`, `plays`,
`favs`, `recent`, `prefs`, `sound`, `zoom`, the big game saves such as `quack`, `metroSave`, `crittersSave`, …).
Always save through `store.set`: that is how export and cloud sync see a change. Nothing is loaded from the
internet; the service worker only caches the arcade's own files, and the only file written outside the browser is
the sync file the player picked.
