# Mini Arcade

A browser arcade with 24 small games (some for two players on one computer), trophies and saved high scores. It uses no build step and no dependencies:
open `index.html` in a browser (double-clicking it works too).

## Layout

```
index.html              page markup + the list of <link>/<script> tags (load order matters, see below)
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
                        a canvas "duck world" strip draws every owned building with a strolling duck
                        a canvas "duck world" strip draws every owned building with a strolling duck
  chess/
    engine.js           rules, move generation and the computer player (no DOM, testable on its own)
    game.js             board UI, game flow, move list
  critter-quest/
    data.js             12 types, moves, 127 species, items, the hand-made Verdant Vale map (CRITTER_DATA)
    world.js            builds the 3×3-region world (8 generated biomes around the Vale), towns, trainers,
                        leaders, legends and every building interior (CRITTER_WORLD; same world on every load)
    game.js             the engine: areas, interiors, bike, town map, menus, battles, rendering, input
app/
  trophies.js           TROPHIES list, award(id), toast()
  shell.js              nav, home page, trophies page, open(id), canvas sizing, sound/zoom buttons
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
`sound`, `zoom`, `crittersSave`). Nothing is loaded from the internet.
