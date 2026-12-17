# Mini Arcade

A browser arcade with 25 small games (some for two players on one computer), trophies and saved high scores. It uses no build step and no dependencies:
open `index.html` in a browser (double-clicking it works too).

## Installing it as an app (PWA)

Mini Arcade is a progressive web app: served over `http(s)` it can be installed (the "📲 Install app" button
in the header, or the browser's own install menu; on iPhone: Share → Add to Home Screen) and it works offline.
Browsers only allow this for pages that come from a server, not for `file://`, so serve the folder, e.g.

```
python -m http.server 8000        # then open http://localhost:8000
```

or put it on any static host with HTTPS (GitHub Pages, Netlify, …). Opened from disk everything still works,
just without install and offline caching.

Saves live in the browser's storage for the address the arcade was opened from, so progress made from
`file://` does not show up at `http://localhost:8000` (or on a website) and the other way round.

## Layout

```
index.html              page markup + the list of <link>/<script> tags (load order matters, see below)
manifest.webmanifest    PWA manifest: name, colors, icons, shortcuts to some games (#id links)
sw.js                   service worker: caches index.html and every file it links on install; network first,
                        cache when offline (new files in index.html are picked up automatically)
favicon.svg             the icon; icons/ holds the PNG versions for installed apps (icon-maskable.svg is the
                        full-bleed source of icon-maskable-512.png and apple-touch-icon.png)
styles/
  base.css              theme variables (colors), page layout, header, sidebar nav, mobile layout
  components.css        shared UI: .hud, canvas, .btn, .seg, .status, .hint, .row
  home.css              home page cards + search toolbar
  trophies.css          trophies & stats page
  toasts.css            "Trophy unlocked" pop-ups
core/
  helpers.js            store (localStorage), rnd, shuffle, clamp, hud(), makeKit(), canvasPos, overlay, rrect, segment
  sound.js              sound.tone() WebAudio synth + sfx presets
  words.js              WORDS / SHORT_WORDS, shared by Word Rescue and Typing Rush
  registry.js           `games` array + documentation of the game contract
games/
  <game>.js             one file per game, each calls games.push({...})
  <game>.css            styles of that game, if it has any
  quackonomics.js       idle clicker; saves its whole state under the "quack" key and earns while away;
                        a canvas "duck world" strip on top draws every owned building with a strolling duck;
                        on phones (≤760px) the screens sit behind a bottom tab bar (setMTab)
  quackonomics-siege.js Goose Siege, the tower defense half of Quackonomics (quackSiege(api), loaded before
                        quackonomics.js); state in S.td of the same save, towers tied to the buildings
  quackonomics-siege.css styles of the siege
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
  shell.js              nav, home page, trophies page, open(id), canvas sizing, sound/zoom buttons,
                        service worker registration + install button
```

The files are classic `<script>` tags, not ES modules, because modules don't load from `file://`.
Top-level `const`/`function` declarations are therefore shared between files, so every name must be unique
across all scripts. A game keeps its own state inside its `start()` function.

Load order in `index.html`: `core/*`, then the games (their order is the sidebar order), then
`app/trophies.js` and last `app/shell.js`, which renders the first page.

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
`sound`, `zoom`, `crittersSave`). Nothing is loaded from the internet; the service worker only caches the arcade's own files.
