"use strict";
/* Rift Lab test chambers (used by games/rift-lab/game.js).
 * map: one string per row (z grows downwards, x to the right), 1 cell = 1 m.
 *   #  wall, white panels (rifts stick)      X  wall, dark metal (rifts don't stick)
 *   0-9  white floor at that height (m)      a-j  dark floor at height 0-9
 *   ~  goo pit (deadly)
 * ents: [char, x, z] placed on the floor of that cell:
 *   S start · E exit pad · C box · A-D floor button of group A-D · a-d door, open while every button of its group is pressed
 * fixed: [rift 0=teal|1=magenta, x, z, side] a rift that is already open, on side N/S/E/W of that cell
 * guns: 0 = no rift device, 1 = teal only, 2 = both rifts. yaw: start facing in degrees (0 = up the map, 90 = right).
 * ceil: ceiling height (m); ceilWhite: rifts stick to the ceiling. */
const RIFT_LEVELS = [
  {name: "Step Through", hint: "Both rifts are already open. Walk into the teal one.", ceil: 4, guns: 0, yaw: 0,
   map: [
    "XXXXXXXXXXXX",
    "X0000X00000X",
    "X0000X00000X",
    "X0000X00000X",
    "X0000X00000X",
    "X0000X00000X",
    "XXXXXXXXXXXX"],
   ents: [["S", 2, 4], ["E", 8, 1]], fixed: [[0, 2, 1, "N"], [1, 8, 5, "S"]]},

  {name: "Half a Pair", hint: "Left click opens your teal rift on a white panel. It links to the magenta rift next door.", ceil: 4, guns: 1, yaw: 90,
   map: [
    "XXXXXXXXXXXXXX",
    "X000000#00000X",
    "X000000#00000X",
    "X000000#00000X",
    "X000000#00000X",
    "X000000#00000X",
    "XXXXXXXXXXXXXX"],
   ents: [["S", 3, 3], ["E", 9, 1]], fixed: [[1, 12, 3, "E"]]},

  {name: "High Road", hint: "Right click opens the magenta rift. One up on the far wall, one down here.", ceil: 7, guns: 2, yaw: 90,
   map: [
    "XXXXXXXXXXXXXXXX",
    "#0000000000eeee#",
    "#0000000000eeee#",
    "#0000000000eeee#",
    "#0000000000eeee#",
    "#0000000000eeee#",
    "XXXXXXXXXXXXXXXX"],
   ents: [["S", 2, 3], ["E", 13, 3]]},

  {name: "Weighted Box", hint: "E picks up the box. Something heavy belongs on that button.", ceil: 6, guns: 2, yaw: 0,
   map: [
    "X####XXXXXXXXXXXXX",
    "Xdddd00000X000000X",
    "Xdddd00000X000000X",
    "#000000000X000000X",
    "#0000000000000000X",
    "#000000000X000000X",
    "#000000000X000000X",
    "#000000000X000000X",
    "XXXXXXXXXXXXXXXXXX"],
   ents: [["S", 5, 6], ["C", 2, 1], ["A", 7, 6], ["a", 10, 4], ["E", 14, 4]]},

  {name: "Acid Bath", hint: "Don't touch the goo. Only white panels hold a rift.", ceil: 6, guns: 2, yaw: 90,
   map: [
    "XXXXXXXXXXXXXXX",
    "#aaa~~~~~~~aaa#",
    "#aaa~~~~~~~aaa#",
    "#aaa~~~~~~~aaa#",
    "#aaa~~~~~~~aaa#",
    "XXXXXXXXXXXXXXX"],
   ents: [["S", 2, 2], ["E", 12, 3]]},

  {name: "Leap of Faith", hint: "Speed comes out the way it went in. Rift on the floor below, rift high on the wall, then jump.", ceil: 12, guns: 2, yaw: 180,
   map: [
    "XXXXXXXXXXXXXXXX",
    "Xaaaa~~~~~iiiii#",
    "Xaaaa~~~~~iiiii#",
    "Xaaaa~~~~~00000#",
    "Xaaaa~~~~~00000#",
    "Xaaaa~~~~~00000#",
    "Xaaaa~~~~~00000#",
    "Xaaaa~~~~~00000#",
    "XXXXXXXXXXXXXXXX"],
   ents: [["S", 12, 1], ["E", 2, 4]]},

  {name: "Island Delivery", hint: "A rift carries whatever you are holding.", ceil: 6, guns: 2, yaw: 90,
   map: [
    "XXXXXXXXXXXXXXXXX",
    "XaaaaX~~~~~~~~~~X",
    "XaaaaX~~~~~~~~~~X",
    "XXaXX~~~~~aaa~~~X",
    "#aaaa~~~~~a#a~~~X",
    "#aaaa~~~~~a#a~~~X",
    "#aaaa~~~~~aaa~~~X",
    "#aaaa~~~~~aaa~~~X",
    "#aaaa~~~~~~~~~~~X",
    "#aaaa~~~~~~~~~~~X",
    "XXXXXXXXXXXXXXXXX"],
   ents: [["S", 2, 6], ["C", 3, 8], ["A", 10, 6], ["a", 2, 3], ["E", 2, 1]]},

  {name: "Final Exam", hint: "Get up there, grab the box, and fly it home. Aim the wall rift high.", ceil: 12, guns: 2, yaw: 0,
   map: [
    "XXXXXXXXXXXXX######",
    "XaaXaaaa~~~~~hhhhh#",
    "XaaXaaaa~~~~~hhhhh#",
    "XaaXaaaa~~~~~hhhhh#",
    "XaaXaaaa~~~~~00000#",
    "XaaXaaaa~~~~~00000#",
    "XaaXaaaa~~~~~00000#",
    "Xaaaaaaa~~~~~00000#",
    "XaaXaaaa~~~~~00000#",
    "XaaXaaaa~~~~~00000#",
    "XaaXaaaa~~~~~00000#",
    "XaaXaaaa~~~~~00000#",
    "XXXXXXXXXXXXXXXXXXX"],
   ents: [["S", 15, 10], ["C", 15, 2], ["A", 5, 7], ["a", 3, 7], ["E", 1, 7]]}
];
