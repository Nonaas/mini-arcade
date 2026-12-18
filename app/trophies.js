"use strict";
/* Trophy list, unlock logic and toasts. Games call award(id). */
const TROPHIES = [
  {id:"first", icon:"🎮", name:"Insert coin", desc:"Start your first game"},
  {id:"explorer", icon:"🧭", name:"Explorer", desc:"Try 5 different games"},
  {id:"globetrotter", icon:"🌍", name:"Completionist", desc:"Play every game in the arcade"},
  {id:"snake25", icon:"🐍", name:"Long boi", desc:"Score 25 in Snake"},
  {id:"bricks3", icon:"🧱", name:"Wrecking crew", desc:"Reach level 3 in Brick Breaker"},
  {id:"mem14", icon:"🃏", name:"Photographic", desc:"Solve Memory Match in 14 moves or fewer"},
  {id:"tttWin", icon:"❌", name:"Outsmarted", desc:"Beat the computer at Tic-Tac-Toe"},
  {id:"tttDraw", icon:"🤝", name:"Unbreakable", desc:"Draw against Hard Tic-Tac-Toe"},
  {id:"react250", icon:"⚡", name:"Lightning", desc:"Average under 250 ms in Reaction Test"},
  {id:"slide", icon:"🧩", name:"Tile tamer", desc:"Solve the Slide Puzzle"},
  {id:"math25", icon:"➗", name:"Human calculator", desc:"Score 25 in Math Sprint"},
  {id:"twins10", icon:"🧠", name:"Split mind", desc:"Unlock Twin Minds level 10"},
  {id:"mines", icon:"💣", name:"Sweeper", desc:"Clear a Minefield"},
  {id:"minesHard", icon:"🎖️", name:"Bomb squad", desc:"Clear a Hard Minefield"},
  {id:"fourHard", icon:"🔴", name:"Grandmaster", desc:"Beat Hard Four in a Row"},
  {id:"whack40", icon:"🔨", name:"Mallet master", desc:"Score 40 in Whack-a-Mole"},
  {id:"echo10", icon:"🎵", name:"Perfect pitch", desc:"Repeat a 10-step sequence in Echo Pads"},
  {id:"wave5", icon:"🚀", name:"Ace pilot", desc:"Reach wave 5 in Star Dodger"},
  {id:"hockey", icon:"🏒", name:"Rink champion", desc:"Win an Air Hockey match"},
  {id:"shutout", icon:"🥅", name:"Brick wall", desc:"Win Air Hockey 7–0"},
  {id:"word5", icon:"🎈", name:"Word nerd", desc:"Rescue 5 words in a row"},
  {id:"type150", icon:"⌨️", name:"Keyboard warrior", desc:"Score 150 in Typing Rush"},
  {id:"stack25", icon:"🏗️", name:"Skyscraper", desc:"Stack 25 floors"},
  {id:"perfect5", icon:"✨", name:"Pixel perfect", desc:"5 perfect drops in a row in Stack Tower"},
  {id:"flood", icon:"🌊", name:"Flood control", desc:"Win a game of Color Flood"},
  {id:"run1000", icon:"🌙", name:"Night owl", desc:"Run 1000 m in Night Runner"},
  {id:"critter10", icon:"🐾", name:"Critter collector", desc:"Catch 10 different critters in Critter Quest"},
  {id:"critterChamp", icon:"👑", name:"Grove champion", desc:"Defeat Warden Sylva in Critter Quest"},
  {id:"critter50", icon:"📘", name:"Field researcher", desc:"Catch 50 different critters in Critter Quest"},
  {id:"critterBadges", icon:"🏅", name:"Badge hunter", desc:"Earn all eight badges in Critter Quest"},
  {id:"critterGrand", icon:"🌟", name:"Grand Champion", desc:"Defeat Grand Warden Aurelia at Skyreach Summit"},
  {id:"chessWin", icon:"♟️", name:"Checkmate!", desc:"Beat the computer at Chess"},
  {id:"chessHard", icon:"🏰", name:"Grandmaster in the making", desc:"Beat the Hard computer at Chess"},
  {id:"trailsWin", icon:"🏍️", name:"Light speed", desc:"Win a Neon Trails match against the computer"},
  {id:"paddleWin", icon:"🏓", name:"Top spin", desc:"Win a Paddle Duel match against the computer"},
  {id:"quack1m", icon:"🦆", name:"Rubber baron", desc:"Make 1 million ducks in Quackonomics"},
  {id:"quackGoose", icon:"💨", name:"Shoo, goose!", desc:"Chase off 10 thieving geese in Quackonomics"},
  {id:"quackSouth", icon:"🧳", name:"Flying south", desc:"Migrate south in Quackonomics"},
  {id:"quackSiege", icon:"🏰", name:"Pond defender", desc:"Clear wave 25 of the Goose Siege in Quackonomics"},
  {id:"riftFling", icon:"🚀", name:"Human cannonball", desc:"Fly out of a rift faster than 12 m/s in Rift Lab"},
  {id:"metroCity", icon:"🏙️", name:"Mayor", desc:"Grow Pocket Metropolis to a City (3,000 citizens)"},
  {id:"metroMega", icon:"🌆", name:"Skyline", desc:"Grow Pocket Metropolis to a Metropolis (12,000 citizens)"},
  {id:"riftAll", icon:"🌀", name:"Rift graduate", desc:"Clear every test chamber in Rift Lab"},
  {id:"collector", icon:"🏆", name:"Trophy hunter", desc:"Unlock 15 trophies"}
];
let trophies = store.get("trophies", {});
// forget unlocks of trophies that were removed from the list, so the counts stay right
for(const id of Object.keys(trophies)) if(!TROPHIES.some(t => t.id === id)) delete trophies[id];
function toast(title, sub){
  const el = document.createElement("div"); el.className = "toast";
  el.innerHTML = "<b></b><span></span>"; el.firstChild.textContent = title; el.lastChild.textContent = sub || "";
  document.getElementById("toasts").appendChild(el);
  setTimeout(() => el.classList.add("out"), 3400); setTimeout(() => el.remove(), 3900);
}
function award(id){
  if(trophies[id]) return;
  const t = TROPHIES.find(x => x.id === id); if(!t) return;
  trophies[id] = Date.now(); store.set("trophies", trophies);
  if(prefs.toasts) toast(`${t.icon} Trophy unlocked: ${t.name}`, t.desc);
  sfx.win();
  if(Object.keys(trophies).length >= 15) award("collector");
}
