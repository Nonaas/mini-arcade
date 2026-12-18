"use strict";
/* Tiny WebAudio synth, no sound files. */
const sound = {
  ctx: null, on: store.get("sound", true), vol: prefs.vol / 100,   // vol: master volume from the Settings page
  tone(f, d = 0.09, type = "square", v = 0.04, f2){
    if(!this.on || this.vol <= 0) return;
    try{
      this.ctx = this.ctx || new (window.AudioContext || window.webkitAudioContext)();
      if(this.ctx.state === "suspended") this.ctx.resume();
      const t = this.ctx.currentTime, o = this.ctx.createOscillator(), g = this.ctx.createGain();
      o.type = type; o.frequency.setValueAtTime(f, t);
      if(f2) o.frequency.exponentialRampToValueAtTime(f2, t + d);
      g.gain.setValueAtTime(v * this.vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      o.connect(g).connect(this.ctx.destination); o.start(t); o.stop(t + d + 0.02);
    }catch(e){}
  }
};
const sfx = {
  click: () => sound.tone(660, .05, "triangle", .05),
  eat:   () => sound.tone(520, .08, "square", .035, 880),
  hit:   () => sound.tone(300, .05, "square", .035),
  pop:   () => sound.tone(900, .08, "triangle", .06, 420),
  bad:   () => sound.tone(220, .28, "sawtooth", .045, 70),
  boom:  () => sound.tone(150, .4, "sawtooth", .06, 35),
  win:   () => [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => sound.tone(f, .14, "triangle", .055), i * 85))
};
