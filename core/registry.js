"use strict";
/*
 * Game registry. Every file in games/ calls games.push({...}) once.
 * The order the <script> tags appear in index.html is the order games appear in the sidebar.
 *
 * A game is an object with:
 *   id       unique key; also used for the URL hash (#snake) and as the localStorage key for its best score
 *   name     display name
 *   icon     emoji shown in the nav and on the home card
 *   cat      "Action" | "Adventure" | "Puzzle" | "Brain" | "Classic" (home page filter)
 *   desc     one-line description
 *   isNew    optional, shows a NEW badge on the home card
 *   twoPlayer optional, two people can play on one computer; adds a "2 players" badge and the home filter
 *   best     optional v => string, formats the stored best value for the home card
 *            (default: "Best score: <v>")
 *   start(root, k)
 *            builds the game inside the `root` element. `k` is a kit from makeKit() (core/helpers.js):
 *            register every listener / timer / loop through it (k.on, k.timeout, k.interval, k.loop,
 *            k.cleanup) so everything is torn down when the player switches games.
 *
 * Globals a game can use: store, rnd, shuffle, clamp, hud, fmtTime, canvasPos, overlay, rrect,
 * segment (core/helpers.js), sound, sfx (core/sound.js), WORDS, SHORT_WORDS (core/words.js)
 * and award(trophyId) (app/trophies.js).
 */
const games = [];
