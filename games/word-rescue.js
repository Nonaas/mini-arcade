"use strict";
/* Word Rescue */
games.push({ id:"word", name:"Word Rescue", icon:"🎈", cat:"Brain", isNew:true, desc:"Guess the hidden word letter by letter before all seven balloons pop.",
best: v => `Best streak: ${v}`,
start(root, k){
  const MAX = 7;
  root.innerHTML = hud([["Streak","sk"],["Rescued","sv"],["Best streak","bs"]]) +
    '<div class="balloons" id="bl"></div><div class="status" id="cat" style="color:var(--accent2)"></div><div class="word" id="wd"></div><div class="status" id="st"></div>' +
    '<div class="keys" id="kb"></div><div class="row"><button class="btn ghost" id="hintB">💡 Hint (costs a balloon)</button><button class="btn" id="nx">Next word</button></div>' +
    '<div class="hint">Type letters on your keyboard or tap them below · Enter for the next word</div>';
  const $ = id => root.querySelector("#" + id);
  let best = store.get("word", 0), total = store.get("wordSolved", 0), streak = 0, word, cat, guessed, misses, over;
  const keyBtns = {};
  "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("").forEach(ch => { const b = document.createElement("button"); b.textContent = ch; b.onclick = () => guess(ch); $("kb").appendChild(b); keyBtns[ch] = b; });
  function next(){
    const cats = Object.keys(WORDS); cat = cats[rnd(cats.length)];
    word = WORDS[cat][rnd(WORDS[cat].length)].toUpperCase(); guessed = new Set(); misses = 0; over = false;
    $("st").textContent = ""; render();
  }
  function check(){
    if([...word].every(ch => guessed.has(ch))){
      over = true; streak++; total++; store.set("wordSolved", total);
      if(streak > best){ best = streak; store.set("word", best); }
      if(streak >= 5) award("word5");
      $("st").textContent = `🎉 Rescued with ${MAX - misses} balloon${MAX - misses === 1 ? "" : "s"} left!`; sfx.win();
    } else if(misses >= MAX){
      over = true; streak = 0; $("st").textContent = `💨 All balloons popped — the word was ${word}.`; sfx.bad();
    }
  }
  function guess(ch){
    if(over || guessed.has(ch)) return;
    guessed.add(ch);
    if(word.includes(ch)) sfx.eat(); else { misses++; sfx.pop(); }
    check(); render();
  }
  function hint(){
    if(over || MAX - misses < 2) return;
    const missing = [...new Set(word)].filter(ch => !guessed.has(ch));
    misses++; guessed.add(missing[rnd(missing.length)]); sfx.pop(); check(); render();
  }
  function render(){
    $("bl").innerHTML = Array.from({length: MAX}, (_, i) => `<span class="${i < misses ? "gone" : ""}">🎈</span>`).join("");
    $("cat").textContent = `Category: ${cat} · ${word.length} letters`;
    $("wd").innerHTML = [...word].map(ch => guessed.has(ch) ? `<span>${ch}</span>` : over ? `<span class="miss">${ch}</span>` : "<span></span>").join("");
    for(const ch in keyBtns){
      const b = keyBtns[ch]; b.className = guessed.has(ch) ? (word.includes(ch) ? "hit" : "no") : ""; b.disabled = over || guessed.has(ch);
    }
    $("sk").textContent = streak; $("sv").textContent = total; $("bs").textContent = best;
    $("hintB").disabled = over || MAX - misses < 2;
  }
  k.on(window, "keydown", e => {
    if(e.ctrlKey || e.metaKey || e.altKey) return;
    if(/^[a-z]$/i.test(e.key)){ e.preventDefault(); guess(e.key.toUpperCase()); }
    else if(e.key === "Enter" && over){ e.preventDefault(); next(); }
  });
  $("nx").onclick = () => { if(!over && guessed.size) { streak = 0; } next(); };
  $("hintB").onclick = hint;
  next();
}});
