"use strict";
/* Rift Lab: first-person puzzles with two linked rifts, drawn with plain WebGL (no libraries).
 * The chambers live in games/rift-lab/levels.js (RIFT_LEVELS).
 * - World: a height map of 1 m cells (walls, floors at any height, goo pits). solid() answers "is this point inside
 *   something?", and the space just behind an open rift counts as empty, so bodies can pass into the wall.
 * - A body whose centre crosses a rift's plane is moved to the other rift: position, velocity and view are turned
 *   from one rift's frame (r, u, n) into the other's, so speed is kept (that is the fling).
 * - Looking through a rift: the scene is drawn a second time from the matching camera behind the other rift
 *   into a texture (one per rift), clipped at that rift's wall, and the rift's oval shows that texture. */
games.push({ id:"riftlab", name:"Rift Lab", icon:"🌀", cat:"Puzzle", isNew:true,
desc:"3D first-person puzzles for mouse & keyboard: open two linked rifts, walk through walls and fling yourself across test chambers.",
best: v => `Chambers cleared: ${v}/${RIFT_LEVELS.length}`,
start(root, k){
  const W = 960, H = 540, PR = 0.28, PH = 1.7, EYE = 1.56, CH = 0.85, GRAV = 15, WALK = 4.5, JUMP = 6, RW = 1.2, RH = 2.0, BOX = 0.25;
  const COLS = [[0.1, 0.95, 0.85], [1, 0.3, 0.75]], CNAME = ["teal", "magenta"];
  let cleared = store.get("riftlab", 0), sens = store.get("riftSens", 1), invert = store.get("riftInv", 0);
  root.innerHTML = hud([["Chamber","lv"],["Rifts opened","ct"],["Cleared","bs"]]) +
    `<div class="rl-wrap"><canvas class="rl-gl" width="${W}" height="${H}"></canvas><canvas class="rl-ui" width="${W}" height="${H}"></canvas></div>` +
    `<div class="row rl-opts"><span>Chamber</span><div class="seg" id="rlPick">${RIFT_LEVELS.map((L, i) => `<button data-d="${i}" title="${L.name}">${i + 1}</button>`).join("")}</div></div>` +
    '<div class="row rl-opts"><span>Mouse speed</span><div class="seg" id="rlSens"><button data-d="0.5">Slow</button><button data-d="1">Normal</button><button data-d="1.7">Fast</button></div>' +
    '<span>Invert look</span><div class="seg" id="rlInv"><button data-d="0">Off</button><button data-d="1">On</button></div></div>' +
    '<div class="hint">Made for PC · click the screen to play · WASD move · mouse look · Space jump · <b>left click</b> teal rift · <b>right click</b> magenta rift · E grab / drop · R restart · Esc pause<br>' +
    'No mouse? Arrow keys turn and move, Z and X open the rifts.</div>';
  const cv = root.querySelector(".rl-gl"), ui = root.querySelector(".rl-ui"), c = ui.getContext("2d"), $ = id => root.querySelector("#" + id);
  const gl = cv.getContext("webgl", {antialias: true}) || cv.getContext("experimental-webgl");
  if(!gl){ overlay(c, W, H, "3D graphics are not available", "This browser or device has WebGL turned off."); return; }
  k.cleanup(() => {
    if(document.pointerLockElement === cv) document.exitPointerLock();
    const ext = gl.getExtension("WEBGL_lose_context"); if(ext) ext.loseContext();   // free the GPU context right away
  });

  /* ---------- vectors ---------- */
  const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const scl = (a, s) => [a[0] * s, a[1] * s, a[2] * s], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const norm = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

  /* ---------- shaders ---------- */
  const VS = `attribute vec3 aPos, aNor, aCol; attribute float aPat;
    uniform mat4 uVP, uM; varying vec3 vW, vN, vC; varying float vP;
    void main(){ vec4 w = uM * vec4(aPos, 1.0); vW = w.xyz; vN = mat3(uM) * aNor; vC = aCol; vP = aPat; gl_Position = uVP * w; }`;
  const FS = `precision mediump float;
    varying vec3 vW, vN, vC; varying float vP;
    uniform vec3 uEye, uTint; uniform float uEmis, uTime, uClipOn; uniform vec4 uClip;
    uniform vec3 uLP[6]; uniform vec3 uLC[6]; uniform int uLN;
    float h21(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    float seams(vec2 p, float s, float w){ vec2 g = fract(p / s); return step(w, g.x) * step(w, g.y); }
    void main(){
      if(uClipOn > 0.5 && dot(vW, uClip.xyz) < uClip.w) discard;
      vec3 n = normalize(vN), col = vC * uTint; float glow = uEmis;
      vec2 fp = abs(n.y) > 0.5 ? vW.xz : vec2(abs(n.x) > 0.5 ? vW.z : vW.x, vW.y);
      if(vP > 0.5 && vP < 1.5){ col *= mix(0.62, 1.0, seams(fp, 1.0, 0.025)) * (0.93 + 0.07 * h21(floor(fp))); }       /* white panels */
      else if(vP > 1.5 && vP < 2.5){ col *= mix(1.35, 1.0, seams(fp, 0.5, 0.04)) * (0.85 + 0.15 * h21(floor(fp * 2.0))); } /* dark metal */
      else if(vP > 2.5 && vP < 3.5){ col *= mix(0.6, 1.0, seams(fp, 1.0, 0.03)); }                                       /* white floor */
      else if(vP > 3.5 && vP < 4.5){ col *= mix(1.3, 1.0, seams(fp, 1.0, 0.05)) * (0.9 + 0.1 * h21(floor(fp))); }       /* dark floor */
      else if(vP > 4.5 && vP < 5.5){ col *= mix(0.7, 1.0, seams(fp, 2.0, 0.03)); if(fract(fp.x / 4.0) < 0.12 && fract(fp.y / 2.0) > 0.3) { col = vec3(1.0); glow = 0.9; } } /* ceiling + lamps */
      else if(vP > 5.5){ float r = sin(vW.x * 3.1 + uTime * 1.9) * sin(vW.z * 2.6 - uTime * 1.4); col = vec3(0.32, 0.85, 0.12) * (0.75 + 0.3 * r); glow = 0.85; } /* goo */
      vec3 L = uEye - vW; float d = length(L) + 0.001;
      float lit = 0.4 + 0.42 * max(dot(n, normalize(vec3(0.35, 1.0, 0.25))), 0.0) + 0.2 * max(dot(n, normalize(vec3(-0.5, 0.2, -0.7))), 0.0)
                + 0.25 * max(dot(n, L / d), 0.0) / (1.0 + 0.04 * d * d);
      vec3 light = vec3(lit);
      for(int i = 0; i < 6; i++){
        if(i >= uLN) break;
        vec3 l = uLP[i] - vW; float dl = length(l) + 0.001;
        light += uLC[i] * (0.3 + 0.7 * max(dot(n, l / dl), 0.0)) / (1.0 + 0.7 * dl * dl);
      }
      vec3 c = col * mix(light, vec3(1.0), glow);
      gl_FragColor = vec4(mix(c, vec3(0.62, 0.66, 0.72), (1.0 - exp(-d * 0.018)) * (1.0 - glow * 0.6)), 1.0);
    }`;
  const PVS = `attribute vec3 aPos; uniform mat4 uVP, uM; varying vec2 vQ;
    void main(){ vQ = aPos.xy * 2.0; gl_Position = uVP * uM * vec4(aPos.xy, 0.0, 1.0); }`;
  const PFS = `precision mediump float; varying vec2 vQ;
    uniform sampler2D uTex; uniform vec2 uRes; uniform vec3 uCol; uniform float uView, uTime, uOpen;
    void main(){
      float e = length(vQ) / max(uOpen, 0.02); if(e > 1.0) discard;
      float a = atan(vQ.y, vQ.x), sw = 0.5 + 0.5 * sin(a * 5.0 + uTime * 5.0 - e * 9.0);
      vec3 inside = uView > 0.5 ? texture2D(uTex, gl_FragCoord.xy / uRes).rgb : uCol * (0.22 + 0.3 * sw);
      float rim = smoothstep(0.8, 0.96, e);
      gl_FragColor = vec4(mix(inside, uCol * (1.15 + 0.5 * sw), rim), 1.0);
    }`;
  function program(vs, fs){
    const p = gl.createProgram();
    for(const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]){
      const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
      if(!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      gl.attachShader(p, s);
    }
    gl.linkProgram(p); return p;
  }
  const prog = program(VS, FS), pprog = program(PVS, PFS), A = {}, U = {}, PU = {};
  ["aPos","aNor","aCol","aPat"].forEach(n => A[n] = gl.getAttribLocation(prog, n));
  ["uVP","uM","uEye","uTint","uEmis","uTime","uClipOn","uClip","uLP","uLC","uLN"].forEach(n => U[n] = gl.getUniformLocation(prog, n));
  ["uVP","uM","uTex","uRes","uCol","uView","uTime","uOpen"].forEach(n => PU[n] = gl.getUniformLocation(pprog, n));
  const PA = gl.getAttribLocation(pprog, "aPos");
  gl.enable(gl.DEPTH_TEST);
  function useMain(){ gl.useProgram(prog); for(let i = 0; i < 8; i++) gl.disableVertexAttribArray(i); for(const n in A) gl.enableVertexAttribArray(A[n]); }
  function usePortal(){ gl.useProgram(pprog); for(let i = 0; i < 8; i++) gl.disableVertexAttribArray(i); gl.enableVertexAttribArray(PA); }

  /* ---------- meshes: 10 floats per vertex (pos, normal, color, pattern) ---------- */
  function mesh(arr){ const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(arr), gl.STATIC_DRAW); return {buf, n: arr.length / 10}; }
  function quad(a, p0, p1, p2, p3, n, col, pat){ for(const p of [p0, p1, p2, p0, p2, p3]) a.push(p[0], p[1], p[2], n[0], n[1], n[2], col[0], col[1], col[2], pat); }
  const WHITE = [1, 1, 1];
  const cube = (() => {
    const a = [];
    for(const ax of [0, 1, 2]) for(const sg of [-1, 1]){
      const n = [0, 0, 0]; n[ax] = sg;
      const u = (ax + 1) % 3, v = (ax + 2) % 3, pt = (su, sv) => { const p = [0, 0, 0]; p[ax] = sg * 0.5; p[u] = su * 0.5; p[v] = sv * 0.5; return p; };
      quad(a, pt(-1, -1), pt(1, -1), pt(1, 1), pt(-1, 1), n, WHITE, 0);
    }
    return mesh(a);
  })();
  const octa = (() => {
    const a = [];
    for(const sx of [-1, 1]) for(const sy of [-1, 1]) for(const sz of [-1, 1]){
      const n = [sx, sy, sz].map(v => v / Math.sqrt(3));
      for(const q of [[sx, 0, 0], [0, sy, 0], [0, 0, sz]]) a.push(q[0], q[1], q[2], n[0], n[1], n[2], 1, 1, 1, 0);
    }
    return mesh(a);
  })();
  const pquad = (() => { const a = []; quad(a, [-0.5, -0.5, 0], [0.5, -0.5, 0], [0.5, 0.5, 0], [-0.5, 0.5, 0], [0, 0, 1], WHITE, 0); return mesh(a); })();

  /* ---------- matrices (column-major) ---------- */
  const PROJ = (() => { const t = 1 / Math.tan(70 * Math.PI / 360), n = 0.04, f = 120; return new Float32Array([t / (W / H),0,0,0, 0,t,0,0, 0,0,(f + n) / (n - f),-1, 0,0,2 * f * n / (n - f),0]); })();
  function lookAt(e, f, up){
    const z = scl(f, -1), x = norm(cross(up, z)), y = cross(z, x);
    return new Float32Array([x[0],y[0],z[0],0, x[1],y[1],z[1],0, x[2],y[2],z[2],0, -dot(x, e),-dot(y, e),-dot(z, e),1]);
  }
  function mul(a, b){ const o = new Float32Array(16); for(let i = 0; i < 4; i++) for(let j = 0; j < 4; j++){ let s = 0; for(let q = 0; q < 4; q++) s += a[q * 4 + j] * b[i * 4 + q]; o[i * 4 + j] = s; } return o; }
  const MM = new Float32Array(16), ID = new Float32Array([1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1]);
  function model(tx, ty, tz, ry, sx, sy, sz, rx = 0){   // translate * rotY * rotX * scale
    const c = Math.cos(ry), s = Math.sin(ry), cb = Math.cos(rx), sb = Math.sin(rx);
    MM[0] = c * sx; MM[1] = 0; MM[2] = -s * sx; MM[3] = 0;
    MM[4] = s * sb * sy; MM[5] = cb * sy; MM[6] = c * sb * sy; MM[7] = 0;
    MM[8] = s * cb * sz; MM[9] = -sb * sz; MM[10] = c * cb * sz; MM[11] = 0;
    MM[12] = tx; MM[13] = ty; MM[14] = tz; MM[15] = 1;
    return MM;
  }
  function basis(P, s){   // a rift's own frame: x = r, y = u, z = n, lifted a hair off its wall
    const o = add(P.c, scl(P.n, 0.012));
    return new Float32Array([P.r[0] * P.w * s, P.r[1] * P.w * s, P.r[2] * P.w * s, 0, P.u[0] * P.h * s, P.u[1] * P.h * s, P.u[2] * P.h * s, 0, P.n[0], P.n[1], P.n[2], 0, o[0], o[1], o[2], 1]);
  }
  function draw(m, M, tint, emis){
    gl.bindBuffer(gl.ARRAY_BUFFER, m.buf);
    gl.vertexAttribPointer(A.aPos, 3, gl.FLOAT, false, 40, 0);
    gl.vertexAttribPointer(A.aNor, 3, gl.FLOAT, false, 40, 12);
    gl.vertexAttribPointer(A.aCol, 3, gl.FLOAT, false, 40, 24);
    gl.vertexAttribPointer(A.aPat, 1, gl.FLOAT, false, 40, 36);
    gl.uniformMatrix4fv(U.uM, false, M); gl.uniform3fv(U.uTint, tint); gl.uniform1f(U.uEmis, emis);
    gl.drawArrays(gl.TRIANGLES, 0, m.n);
  }

  /* ---------- render targets for the views through the rifts ---------- */
  function makeTarget(){
    const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, W, H, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    for(const [p, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, p, v);
    const rb = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, rb); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, W, H);
    const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, rb);
    const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return {fb, tex, ok};
  }
  const targets = [makeTarget(), makeTarget()];
  const blank = gl.createTexture();   // bound while drawing into a rift's own texture (a texture may not be read and written at once)
  gl.bindTexture(gl.TEXTURE_2D, blank); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255]));

  /* ---------- level ---------- */
  let li = Math.min(cleared, RIFT_LEVELS.length - 1), L, MW, MH, CEIL, T, FH, doorAt, levelMesh = null;
  let doors, buttons, cubes, exit, portals, shots, parts, opened = 0;
  let px = 0, py = 0, pz = 0, vx = 0, vy = 0, vz = 0, yaw = 0, pitch = 0, grounded = false, jumpQ = false;
  let state = "ready", time = 0, stateT = 0, msg = "", msgT = 0, locked = false, lockFailed = false, keys = {}, lastCol = 0, recoil = 0, held = null;

  function load(i){
    li = i; L = RIFT_LEVELS[i]; MH = L.map.length; MW = L.map[0].length; CEIL = L.ceil;
    T = new Int8Array(MW * MH); FH = new Float32Array(MW * MH); doorAt = new Array(MW * MH).fill(null);
    for(let z = 0; z < MH; z++) for(let x = 0; x < MW; x++){
      const ch = L.map[z][x], j = z * MW + x;
      if(ch === "#") T[j] = 2; else if(ch === "X") T[j] = 3; else if(ch === "~"){ T[j] = 4; FH[j] = -1.5; }
      else if(ch >= "0" && ch <= "9"){ T[j] = 0; FH[j] = +ch; } else { T[j] = 1; FH[j] = ch.charCodeAt(0) - 97; }
    }
    doors = []; buttons = []; cubes = []; portals = [null, null]; shots = []; parts = []; held = null; opened = 0;
    for(const [ch, x, z] of L.ents){
      const y = FH[z * MW + x];
      if(ch === "S"){ px = x + 0.5; py = y; pz = z + 0.5; }
      else if(ch === "E") exit = {x: x + 0.5, y, z: z + 0.5, tx: x, tz: z};
      else if(ch === "C") cubes.push({sx: x + 0.5, sy: y + BOX + 0.01, sz: z + 0.5, x: x + 0.5, y: y + BOX + 0.01, z: z + 0.5, vx: 0, vy: 0, vz: 0, yaw: 0});
      else if(ch >= "A" && ch <= "D") buttons.push({x: x + 0.5, y, z: z + 0.5, g: ch.charCodeAt(0) - 65, down: false});
      else if(ch >= "a" && ch <= "d"){ const d = {tx: x, tz: z, y, g: ch.charCodeAt(0) - 97, open: 0}; doors.push(d); doorAt[z * MW + x] = d; }
    }
    for(const [ci, x, z, side] of L.fixed || []){
      const y = FH[z * MW + x], N = {N: [0, 0, 1], S: [0, 0, -1], W: [1, 0, 0], E: [-1, 0, 0]}[side];
      const cc = [x + 0.5 - N[0] * 0.5, y + RH / 2 + 0.01, z + 0.5 - N[2] * 0.5];
      portals[ci] = makeRift(cc, N, [0, 1, 0], true);
    }
    vx = vy = vz = 0; pitch = 0; yaw = (L.yaw || 0) * Math.PI / 180; grounded = false;
    buildMesh(); say(`Chamber ${i + 1}: ${L.name}`, 3.2);
    k.timeout(() => { if(li === i && state === "play") say(L.hint, 6); }, 2600);
    markPick();
  }
  function makeRift(cc, n, u, fixed){ return {c: cc, n, u, r: cross(u, n), w: RW, h: RH, open: fixed ? 1 : 0, fixed: !!fixed}; }
  const cell = (x, z) => (x < 0 || z < 0 || x >= MW || z >= MH) ? -1 : z * MW + x;
  const isWall = j => j < 0 || T[j] === 2 || T[j] === 3;
  const topOf = j => isWall(j) ? CEIL : FH[j];

  function buildMesh(){
    const a = [], WC = [0.86, 0.87, 0.89], DC = [0.22, 0.24, 0.27];
    for(let z = 0; z < MH; z++) for(let x = 0; x < MW; x++){
      const j = z * MW + x; if(isWall(j)) continue;
      const f = FH[j], t = T[j];
      if(t === 4){
        quad(a, [x, -1, z], [x + 1, -1, z], [x + 1, -1, z + 1], [x, -1, z + 1], [0, 1, 0], WHITE, 6);
      } else quad(a, [x, f, z], [x + 1, f, z], [x + 1, f, z + 1], [x, f, z + 1], [0, 1, 0], t === 0 ? WC : DC, t === 0 ? 3 : 4);
      quad(a, [x, CEIL, z], [x + 1, CEIL, z], [x + 1, CEIL, z + 1], [x, CEIL, z + 1], [0, -1, 0], L.ceilWhite ? WC : [0.5, 0.52, 0.56], 5);
      for(const [dx, dz] of [[0, -1], [0, 1], [-1, 0], [1, 0]]){
        const nj = cell(x + dx, z + dz), top = Math.min(topOf(nj), CEIL);
        if(top <= f) continue;
        const white = nj >= 0 && (T[nj] === 2 || T[nj] === 0), col = white ? WC : DC, pat = white ? 1 : 2, n = [-dx, 0, -dz];
        if(dz === -1) quad(a, [x, f, z], [x + 1, f, z], [x + 1, top, z], [x, top, z], n, col, pat);
        if(dz === 1) quad(a, [x, f, z + 1], [x + 1, f, z + 1], [x + 1, top, z + 1], [x, top, z + 1], n, col, pat);
        if(dx === -1) quad(a, [x, f, z], [x, f, z + 1], [x, top, z + 1], [x, top, z], n, col, pat);
        if(dx === 1) quad(a, [x + 1, f, z], [x + 1, f, z + 1], [x + 1, top, z + 1], [x + 1, top, z], n, col, pat);
      }
    }
    if(levelMesh) gl.deleteBuffer(levelMesh.buf);
    levelMesh = mesh(a);
  }

  /* ---------- world queries ---------- */
  function inTunnel(x, y, z){   // the space just behind an open rift is empty while both rifts exist
    if(!portals[0] || !portals[1]) return false;
    for(const P of portals){
      const d = [x - P.c[0], y - P.c[1], z - P.c[2]], lz = dot(d, P.n);
      if(lz < 0.06 && lz > -0.95 && Math.abs(dot(d, P.r)) < P.w / 2 && Math.abs(dot(d, P.u)) < P.h / 2) return true;
    }
    return false;
  }
  function solid(x, y, z, noTunnel){
    const j = cell(Math.floor(x), Math.floor(z));
    if(j < 0) return true;
    if(!noTunnel && inTunnel(x, y, z)) return false;
    if(T[j] === 2 || T[j] === 3 || y > CEIL || y < FH[j]) return true;
    const d = doorAt[j]; return !!(d && d.open < 0.9);
  }
  function white(x, y, z){   // can a rift stick to the solid stuff at this point?
    const j = cell(Math.floor(x), Math.floor(z));
    if(j < 0 || doorAt[j]) return false;
    if(T[j] === 2) return true;
    if(T[j] === 3) return false;
    if(y >= CEIL - 0.001) return !!L.ceilWhite;
    return y < FH[j] && T[j] === 0;
  }

  /* ---------- rifts ---------- */
  const mapPoint = (P, Q, p) => { const d = sub(p, P.c); return add(Q.c, mapLocal(Q, -dot(d, P.r), dot(d, P.u), -dot(d, P.n))); };
  const mapDir = (P, Q, v) => mapLocal(Q, -dot(v, P.r), dot(v, P.u), -dot(v, P.n));
  const mapLocal = (Q, x, y, z) => add(add(scl(Q.r, x), scl(Q.u, y)), scl(Q.n, z));
  function fits(R, other){
    for(const lx of [-R.w / 2 + 0.02, 0, R.w / 2 - 0.02]) for(const ly of [-R.h / 2 + 0.02, 0, R.h / 2 - 0.02]){
      const p = add(add(R.c, scl(R.r, lx)), scl(R.u, ly)), b = sub(p, scl(R.n, 0.05)), f = add(p, scl(R.n, 0.05));
      if(!solid(b[0], b[1], b[2], true) || !white(b[0], b[1], b[2]) || solid(f[0], f[1], f[2], true)) return false;
    }
    if(other && dot(other.n, R.n) > 0.99 && Math.abs(dot(sub(R.c, other.c), R.n)) < 0.05){
      const d = sub(R.c, other.c);
      if(Math.abs(dot(d, R.r)) < (R.w + other.w) / 2 && Math.abs(dot(d, R.u)) < (R.h + other.h) / 2) return false;
    }
    return true;
  }
  function eyePos(){ return [px, py + EYE, pz]; }
  function fwd(){ const cp = Math.cos(pitch); return [Math.sin(yaw) * cp, Math.sin(pitch), -Math.cos(yaw) * cp]; }
  function camUp(){ const sp = Math.sin(pitch); return [-Math.sin(yaw) * sp, Math.cos(pitch), Math.cos(yaw) * sp]; }
  function shoot(ci){
    if(state !== "play") return;
    if(L.guns === 0){ say("Your rift device is not switched on yet: walk through the open rifts.", 2.5); sfx.bad(); return; }
    if(ci === 1 && L.guns === 1){ say("Only the teal rift works in this chamber (left click).", 2.2); sfx.bad(); return; }
    if(portals[ci] && portals[ci].fixed){ sfx.bad(); return; }
    lastCol = ci; recoil = 1;
    const e = eyePos(), f = fwd();
    let q = e, hit = null;
    for(let t = 0.03; t < 90; t += 0.03){
      const p = add(e, scl(f, t));
      if(solid(p[0], p[1], p[2], true)){ hit = p; break; }
      q = p;
    }
    if(!hit){ sfx.bad(); return; }
    shots.push({a: add(e, add(scl(f, 0.4), [0, -0.18, 0])), b: hit, col: COLS[ci], t: 0.18});
    let n, pc;
    if(solid(hit[0], q[1], q[2], true)){ n = [Math.sign(q[0] - hit[0]), 0, 0]; pc = [Math.round((q[0] + hit[0]) / 2), q[1], q[2]]; }
    else if(solid(q[0], hit[1], q[2], true)){
      const j = cell(Math.floor(q[0]), Math.floor(q[2]));
      n = [0, q[1] > hit[1] ? 1 : -1, 0]; pc = [q[0], n[1] > 0 ? FH[j] : CEIL, q[2]];
    } else { n = [0, 0, Math.sign(q[2] - hit[2])]; pc = [q[0], q[1], Math.round((q[2] + hit[2]) / 2)]; }
    let u = [0, 1, 0];
    if(n[1] !== 0) u = Math.abs(f[0]) > Math.abs(f[2]) ? [Math.sign(f[0]), 0, 0] : [0, 0, Math.sign(f[2]) || 1];   // floor/ceiling rifts point the way you look
    const R = makeRift(pc, n, u, false), other = portals[1 - ci], base = R.c;
    // find the nearest spot around the hit where the whole rift fits on white panels
    const offs = [];
    for(let a = -12; a <= 12; a++) for(let b = -12; b <= 12; b++) offs.push([a * 0.1, b * 0.1]);
    offs.sort((p, q2) => (p[0] * p[0] + p[1] * p[1]) - (q2[0] * q2[0] + q2[1] * q2[1]));
    let ok = false;
    for(const [a, b] of offs){ R.c = add(add(base, scl(R.r, a)), scl(R.u, b)); if(fits(R, other)){ ok = true; break; } }
    if(!ok){ burst(add(hit, scl(n, 0.05)), [0.6, 0.6, 0.65], 10, 2); sound.tone(160, .12, "square", .03, 90); return; }
    if(n[1] === 0){   // on a wall close above a floor, slide down so the rift can be walked into
      const keep = R.c; let low = keep, s = 0;
      for(; s < 30; s++){ R.c = sub(low, [0, 0.05, 0]); if(!fits(R, other)) break; low = R.c; }
      R.c = s < 30 ? low : keep;
    }
    portals[ci] = R; opened++;
    sound.tone(ci ? 620 : 520, .12, "sine", .05, ci ? 1240 : 1040);
    burst(add(R.c, scl(R.n, 0.1)), COLS[ci], 14, 2.5);
  }
  function viewFrom(f, up){   // yaw/pitch that look along f (up only matters when looking straight up or down)
    const h = [f[0] - up[0] * f[1], f[2] - up[2] * f[1]];
    yaw = Math.atan2(h[0], -h[1]); pitch = clamp(Math.asin(clamp(f[1], -1, 1)), -1.5, 1.5);
  }
  function crossing(cx, cy, cz, v){   // is a body centre passing into a rift? returns [P, Q, lx, ly, lz]
    if(!portals[0] || !portals[1]) return null;
    for(let i = 0; i < 2; i++){
      const P = portals[i], d = [cx - P.c[0], cy - P.c[1], cz - P.c[2]], lz = dot(d, P.n);
      if(lz < 0.05 && lz > -0.9 && dot(v, P.n) < 0){
        const lx = dot(d, P.r), ly = dot(d, P.u);
        if(Math.abs(lx) < P.w / 2 && Math.abs(ly) < P.h / 2) return [P, portals[1 - i], lx, ly, lz];
      }
    }
    return null;
  }
  function exitPoint(Q, lx, ly, lz, halfW, halfUp){
    const qx = clamp(-lx, -(Q.w / 2 - halfW), Q.w / 2 - halfW), qy = clamp(ly, -(Q.h / 2 - halfUp), Q.h / 2 - halfUp);
    return add(Q.c, mapLocal(Q, qx, qy, Math.max(-lz, 0) + 0.06));
  }
  function exitVel(Q, v){   // out of a floor rift: at least fast enough to clear the floor
    const s = dot(v, Q.n), min = Q.n[1] > 0.5 ? 5.6 : 1;
    return s < min ? add(v, scl(Q.n, min - s)) : v;
  }

  /* ---------- physics ---------- */
  const CORN = [[-PR, -PR], [PR, -PR], [-PR, PR], [PR, PR]];
  const SIDE = [0.12, CH, PH - 0.02], DOWN = [0.02, CH, PH - 0.02];   // moving sideways the feet test sits a bit higher, so the lip under a wall rift doesn't block
  function hitsPlayer(x, y, z, hs = DOWN){
    for(const hy of hs) for(const [ox, oz] of CORN) if(solid(x + ox, y + hy, z + oz)) return true;
    for(const b of cubes) if(b !== held && Math.abs(x - b.x) < PR + BOX && Math.abs(z - b.z) < PR + BOX && y < b.y + BOX && y + PH > b.y - BOX) return b;
    return false;
  }
  function hitsBox(b, x, y, z){
    for(const oy of [-BOX + 0.01, 0, BOX - 0.01]) for(const ox of [-BOX + 0.01, BOX - 0.01]) for(const oz of [-BOX + 0.01, BOX - 0.01]) if(solid(x + ox, y + oy, z + oz)) return true;
    return false;
  }
  function pushBox(b, dx, dz){ if(!hitsBox(b, b.x + dx, b.y, b.z)) b.x += dx; if(!hitsBox(b, b.x, b.y, b.z + dz)) b.z += dz; }
  function settle(test, y, ny){   // binary search between a free y and a blocked ny
    let free = y, bad = ny;
    for(let i = 0; i < 12; i++){ const m = (free + bad) / 2; if(test(m)) bad = m; else free = m; }
    return free;
  }
  function stepPlayer(h){
    const f = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0), s = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0);
    let wx = Math.sin(yaw) * f + Math.cos(yaw) * s, wz = -Math.cos(yaw) * f + Math.sin(yaw) * s; const wl = Math.hypot(wx, wz);
    if(wl > 0){ wx /= wl; wz /= wl; }
    if(grounded){
      const a = Math.min(1, 16 * h); vx += (wx * WALK - vx) * a; vz += (wz * WALK - vz) * a;
      if(jumpQ){ vy = JUMP; grounded = false; sound.tone(330, .08, "triangle", .03, 520); }
    } else {
      const s0 = Math.hypot(vx, vz); vx += wx * 9 * h; vz += wz * 9 * h;
      const s1 = Math.hypot(vx, vz), cap = Math.max(s0, WALK); if(s1 > cap){ vx *= cap / s1; vz *= cap / s1; }
    }
    jumpQ = false;
    vy = Math.max(vy - GRAV * h, -34);
    let hit = hitsPlayer(px + vx * h, py, pz, SIDE);
    if(hit && hit !== true){ pushBox(hit, vx * h, 0); hit = hitsPlayer(px + vx * h, py, pz, SIDE); }
    if(hit) vx = 0; else px += vx * h;
    hit = hitsPlayer(px, py, pz + vz * h, SIDE);
    if(hit && hit !== true){ pushBox(hit, 0, vz * h); hit = hitsPlayer(px, py, pz + vz * h, SIDE); }
    if(hit) vz = 0; else pz += vz * h;
    const ny = py + vy * h;
    if(hitsPlayer(px, ny, pz)){ py = settle(y => !!hitsPlayer(px, y, pz), py, ny); vy = 0; }
    else py = ny;
    grounded = vy <= 0 && !!hitsPlayer(px, py - 0.03, pz);
    // rift crossing
    const cr = crossing(px, py + CH, pz, [vx, vy, vz]);
    if(cr){
      const [P, Q, lx, ly, lz] = cr, cen = exitPoint(Q, lx, ly, lz, PR + 0.02, Q.n[1] === 0 ? CH + 0.01 : PR + 0.02), v = exitVel(Q, mapDir(P, Q, [vx, vy, vz]));
      viewFrom(mapDir(P, Q, fwd()), mapDir(P, Q, camUp()));
      px = cen[0]; py = cen[1] - CH; pz = cen[2]; [vx, vy, vz] = v; grounded = false;
      sound.tone(260, .2, "sine", .05, 760);
      const speed = Math.hypot(vx, vy, vz);
      if(speed > 12){ award("riftFling"); say("Wheee!", 1); }
    }
  }
  function stepBox(b, h){
    if(b === held){
      const e = eyePos(), f = fwd(), ox = b.x, oy = b.y, oz = b.z;
      for(let t = 1.15; t >= 0.45; t -= 0.1){
        const p = add(e, scl(f, t));
        if(!hitsBox(b, p[0], p[1], p[2])){ b.x = p[0]; b.y = p[1]; b.z = p[2]; break; }
      }
      b.vx = (b.x - ox) / h; b.vy = (b.y - oy) / h; b.vz = (b.z - oz) / h; b.yaw = yaw;
      return;
    }
    b.vy = Math.max(b.vy - GRAV * h, -34);
    if(hitsBox(b, b.x + b.vx * h, b.y, b.z)) b.vx = 0; else b.x += b.vx * h;
    if(hitsBox(b, b.x, b.y, b.z + b.vz * h)) b.vz = 0; else b.z += b.vz * h;
    const ny = b.y + b.vy * h;
    if(hitsBox(b, b.x, ny, b.z)){
      b.y = settle(y => hitsBox(b, b.x, y, b.z), b.y, ny);
      if(b.vy < -4) sound.tone(120, .06, "square", .03);
      b.vy = 0; const fr = Math.max(0, 1 - 10 * h); b.vx *= fr; b.vz *= fr;
    } else b.y = ny;
    const cr = crossing(b.x, b.y, b.z, [b.vx, b.vy, b.vz]);
    if(cr){
      const [P, Q, lx, ly, lz] = cr, cen = exitPoint(Q, lx, ly, lz, BOX + 0.02, BOX + 0.02), v = exitVel(Q, mapDir(P, Q, [b.vx, b.vy, b.vz]));
      b.x = cen[0]; b.y = cen[1]; b.z = cen[2]; [b.vx, b.vy, b.vz] = v;
    }
    if(b.y < -0.8 || b.y < -6){
      burst([b.x, -0.9, b.z], [0.4, 0.9, 0.2], 18, 3);
      b.x = b.sx; b.y = b.sy; b.z = b.sz; b.vx = b.vy = b.vz = 0; say("The box dissolved. A new one is waiting where it started.", 2.5);
      sound.tone(200, .3, "sawtooth", .03, 80);
    }
  }
  function grab(){
    if(state !== "play") return;
    if(held){ held = null; sound.tone(300, .06, "triangle", .04); return; }
    const e = eyePos(), f = fwd(); let bestB = null, bestD = 2.4;
    for(const b of cubes){
      const d = sub([b.x, b.y, b.z], e), dist = Math.hypot(d[0], d[1], d[2]);
      if(dist < bestD && dot(d, f) / dist > 0.75){ bestB = b; bestD = dist; }
    }
    if(bestB){ held = bestB; sound.tone(520, .06, "triangle", .04, 700); }
  }

  function burst(p, col, n, spd){
    for(let i = 0; i < n; i++){
      const a = Math.random() * 6.283, b = Math.random() * 3.14 - 1.57, s = spd * (0.3 + Math.random() * 0.7);
      parts.push({x: p[0], y: p[1], z: p[2], vx: Math.cos(a) * Math.cos(b) * s, vy: Math.sin(b) * s + spd * 0.3, vz: Math.sin(a) * Math.cos(b) * s, life: 0.4 + Math.random() * 0.5, col, sz: 0.04 + Math.random() * 0.05});
    }
  }
  function say(t, s = 2.4){ msg = t; msgT = s; }

  function update(dt){
    const sp = Math.max(Math.hypot(vx, vy, vz), ...cubes.map(b => Math.hypot(b.vx, b.vy, b.vz))), n = Math.max(1, Math.ceil(sp * dt / 0.15));
    for(let i = 0; i < n; i++){ stepPlayer(dt / n); for(const b of cubes) stepBox(b, dt / n); }
    for(const P of portals) if(P && P.open < 1) P.open = Math.min(1, P.open + dt * 5);
    // buttons and doors
    for(const B of buttons){
      const down = cubes.some(b => b !== held && Math.abs(b.x - B.x) < 0.6 && Math.abs(b.z - B.z) < 0.6 && Math.abs(b.y - BOX - B.y) < 0.35) ||
        (Math.abs(px - B.x) < 0.6 && Math.abs(pz - B.z) < 0.6 && Math.abs(py - B.y) < 0.35);
      if(down !== B.down) sound.tone(down ? 700 : 380, .1, "square", .03, down ? 900 : 260);
      B.down = down;
    }
    for(const D of doors){
      const want = buttons.filter(B => B.g === D.g).every(B => B.down), inside = Math.floor(px) === D.tx && Math.floor(pz) === D.tz;
      const o = D.open; D.open = clamp(D.open + (want || (inside && D.open > 0.5) ? 1 : -1) * dt * 1.8, 0, 1);
      if(o === 0 && D.open > 0) sound.tone(240, .25, "triangle", .03, 480);
    }
    // goo, falling out, exit
    const j = cell(Math.floor(px), Math.floor(pz));
    if((j >= 0 && T[j] === 4 && py < -0.85) || py < -6){
      state = "dead"; stateT = 0; sfx.bad(); held = null; burst([px, -0.9, pz], [0.4, 0.9, 0.2], 24, 3.5);
      if(locked) document.exitPointerLock();
      return;
    }
    if(Math.floor(px) === exit.tx && Math.floor(pz) === exit.tz && Math.abs(py - exit.y) < 0.4){
      state = "clear"; stateT = 0; sfx.win(); held = null;
      if(li + 1 > cleared){ cleared = li + 1; store.set("riftlab", cleared); }
      if(cleared >= RIFT_LEVELS.length) award("riftAll");
    }
  }

  /* ---------- rendering ---------- */
  const LP = new Float32Array(18), LC = new Float32Array(18);
  function drawWorld(VP, eye, clipQ, virtual){
    useMain();
    gl.uniformMatrix4fv(U.uVP, false, VP); gl.uniform3fv(U.uEye, eye); gl.uniform1f(U.uTime, time);
    gl.uniform1f(U.uClipOn, clipQ ? 1 : 0);
    if(clipQ) gl.uniform4f(U.uClip, clipQ.n[0], clipQ.n[1], clipQ.n[2], dot(clipQ.n, clipQ.c) + 0.01);
    const lights = [];
    portals.forEach((P, i) => { if(P) lights.push([...add(P.c, scl(P.n, 0.5)), ...scl(COLS[i], 1.4 * P.open)]); });
    lights.push([exit.x, exit.y + 0.6, exit.z, 0.5, 1.4, 0.7]);
    for(const D of doors) lights.push([D.tx + 0.5, D.y + 1.2, D.tz + 0.5, ...(D.open > 0 ? [0.2, 0.7, 0.3] : [0.7, 0.2, 0.15])]);
    const nl = Math.min(6, lights.length);
    lights.sort((a, b) => Math.hypot(a[0] - eye[0], a[2] - eye[2]) - Math.hypot(b[0] - eye[0], b[2] - eye[2]));
    for(let i = 0; i < nl; i++) for(let q = 0; q < 3; q++){ LP[i * 3 + q] = lights[i][q]; LC[i * 3 + q] = lights[i][q + 3]; }
    gl.uniform3fv(U.uLP, LP); gl.uniform3fv(U.uLC, LC); gl.uniform1i(U.uLN, nl);

    draw(levelMesh, ID, WHITE, 0);
    // exit pad with a light cage
    const eg = [0.45, 1, 0.6];
    draw(cube, model(exit.x, exit.y + 0.03, exit.z, 0, 0.9, 0.06, 0.9), eg, 0.8);
    for(const [ox, oz] of [[-0.42, -0.42], [0.42, -0.42], [-0.42, 0.42], [0.42, 0.42]]) draw(cube, model(exit.x + ox, exit.y + 1.2, exit.z + oz, 0, 0.05, 2.4, 0.05), eg, 0.9);
    draw(octa, model(exit.x, exit.y + 1.3 + Math.sin(time * 2) * 0.1, exit.z, time * 1.5, 0.18, 0.3, 0.18), eg, 1);
    for(const B of buttons){
      draw(cube, model(B.x, B.y + 0.05, B.z, 0, 1, 0.1, 1), [0.3, 0.32, 0.36], 0);
      draw(cube, model(B.x, B.y + (B.down ? 0.08 : 0.14), B.z, 0, 0.74, 0.1, 0.74), B.down ? [0.3, 1, 0.45] : [1, 0.35, 0.3], 0.75);
    }
    for(const D of doors){
      const hgt = CEIL - D.y, lift = D.open * hgt, on = D.open > 0 ? [0.3, 1, 0.45] : [1, 0.35, 0.3];
      draw(cube, model(D.tx + 0.5, D.y + hgt / 2 + lift, D.tz + 0.5, 0, 0.98, hgt, 0.98), [0.34, 0.36, 0.4], 0);
      draw(cube, model(D.tx + 0.5, D.y + 1.3 + lift, D.tz + 0.5, 0, 1.0, 0.1, 1.0), on, 0.9);
      draw(cube, model(D.tx + 0.5, D.y + 2.3 + lift, D.tz + 0.5, 0, 1.0, 0.06, 1.0), on, 0.9);
    }
    for(const b of cubes){
      draw(cube, model(b.x, b.y, b.z, b.yaw, BOX * 2, BOX * 2, BOX * 2), [0.72, 0.74, 0.78], 0);
      const g = [1, 0.78, 0.3], o = BOX + 0.004;
      for(const [dx, dy, dz, sx, sy, sz] of [[o,0,0,.01,.24,.24], [-o,0,0,.01,.24,.24], [0,o,0,.24,.01,.24], [0,-o,0,.24,.01,.24], [0,0,o,.24,.24,.01], [0,0,-o,.24,.24,.01]]){
        const c2 = Math.cos(b.yaw), s2 = Math.sin(b.yaw);
        draw(cube, model(b.x + c2 * dx + s2 * dz, b.y + dy, b.z - s2 * dx + c2 * dz, b.yaw, sx, sy, sz), g, 0.85);
      }
    }
    if(virtual){   // you only see yourself through a rift
      const suit = [0.9, 0.9, 0.92], fx = Math.sin(yaw), fz = -Math.cos(yaw);
      draw(cube, model(px, py + 0.45, pz, -yaw, 0.36, 0.9, 0.24), [0.3, 0.32, 0.36], 0);
      draw(cube, model(px, py + 1.15, pz, -yaw, 0.5, 0.6, 0.3), suit, 0);
      draw(cube, model(px, py + 1.6, pz, -yaw, 0.3, 0.3, 0.3), [0.95, 0.8, 0.65], 0);
      draw(cube, model(px + fx * 0.16, py + 1.63, pz + fz * 0.16, -yaw, 0.26, 0.08, 0.04), [0.2, 0.9, 1], 0.9);
      draw(cube, model(px + fx * 0.3, py + 1.15, pz + fz * 0.3, -yaw, 0.12, 0.12, 0.4), COLS[lastCol], 0.7);
    }
    for(const s of shots) for(let i = 0; i <= 10; i++){
      const p = add(s.a, scl(sub(s.b, s.a), i / 10)); draw(cube, model(p[0], p[1], p[2], 0, 0.05, 0.05, 0.05), s.col, 1);
    }
    for(const p of parts) draw(cube, model(p.x, p.y, p.z, p.life * 8, p.sz, p.sz, p.sz, p.life * 5), p.col, 1);
    // rifts last: through-views in the main pass, flat swirls inside a rift's own view
    usePortal();
    gl.uniformMatrix4fv(PU.uVP, false, VP); gl.uniform2f(PU.uRes, W, H); gl.uniform1f(PU.uTime, time); gl.uniform1i(PU.uTex, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, pquad.buf); gl.vertexAttribPointer(PA, 3, gl.FLOAT, false, 40, 0);
    portals.forEach((P, i) => {
      if(!P || P === clipQ) return;   // a rift's own view is seen from just behind the other rift: leave that one out
      const view = !virtual && portals[1 - i] && targets[i].ok && P.open >= 1;
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, view ? targets[i].tex : blank);
      gl.uniformMatrix4fv(PU.uM, false, basis(P, 1)); gl.uniform3fv(PU.uCol, COLS[i]); gl.uniform1f(PU.uView, view ? 1 : 0); gl.uniform1f(PU.uOpen, P.open);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
    });
  }
  function render(){
    const eye = eyePos(), f = fwd(), up = camUp();
    if(portals[0] && portals[1]) for(let i = 0; i < 2; i++){
      const P = portals[i], Q = portals[1 - i];
      if(!targets[i].ok || dot(sub(eye, P.c), P.n) <= 0) continue;   // only when we are in front of it
      const e2 = mapPoint(P, Q, eye);
      gl.bindFramebuffer(gl.FRAMEBUFFER, targets[i].fb); gl.viewport(0, 0, W, H);
      gl.clearColor(0.62, 0.66, 0.72, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      drawWorld(mul(PROJ, lookAt(e2, mapDir(P, Q, f), mapDir(P, Q, up))), e2, Q, true);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H);
    gl.clearColor(0.62, 0.66, 0.72, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    drawWorld(mul(PROJ, lookAt(eye, f, up)), eye, null, false);
  }

  function drawUI(){
    c.clearRect(0, 0, W, H);
    const F = s => `bold ${s}px system-ui,Segoe UI,sans-serif`, cx = W / 2, cy = H / 2;
    if(state === "play" || state === "paused" || state === "clear"){
      // crosshair: left half = teal rift, right half = magenta rift (filled when open)
      for(let i = 0; i < 2; i++){
        const col = `rgb(${COLS[i].map(v => v * 255 | 0)})`, on = !!portals[i];
        c.strokeStyle = col; c.lineWidth = on ? 3.5 : 1.5; c.globalAlpha = (i === 1 && L.guns < 2 && !portals[1]) || (L.guns === 0 && !on) ? 0.3 : 0.95;
        c.beginPath(); c.arc(cx, cy, 11, i ? -1.1 : Math.PI - 1.1, i ? 1.1 : Math.PI + 1.1); c.stroke();
      }
      c.globalAlpha = 1; c.fillStyle = "#fff"; c.fillRect(cx - 1, cy - 1, 2, 2);
      // rift device in the corner
      const rc = recoil * 10, gx = W - 150 + rc, gy = H - 40 + rc, col = COLS[lastCol];
      c.fillStyle = "#d9dde5"; rrect(c, gx, gy - 40, 120, 52, 14); c.fill();
      c.fillStyle = "#3a3f4a"; rrect(c, gx - 26, gy - 28, 40, 26, 8); c.fill();
      c.fillStyle = `rgb(${col.map(v => v * 255 | 0)})`; c.shadowColor = c.fillStyle; c.shadowBlur = 18;
      c.beginPath(); c.arc(gx - 26, gy - 15, 8, 0, 7); c.fill(); c.shadowBlur = 0;
      if(held){ c.fillStyle = "rgba(255,200,80,.9)"; c.font = F(13); c.textAlign = "center"; c.fillText("holding box · E to drop", cx, cy + 34); }
      c.fillStyle = "rgba(8,10,20,.55)"; rrect(c, 16, H - 42, 300, 26, 8); c.fill();
      c.fillStyle = "#fff"; c.font = F(13); c.textAlign = "left"; c.fillText(`Chamber ${li + 1}/${RIFT_LEVELS.length} · ${L.name} · R restarts`, 26, H - 24);
      if(msgT > 0){
        c.globalAlpha = Math.min(1, msgT); c.font = F(19); c.textAlign = "center";
        const w = c.measureText(msg).width + 34;
        c.fillStyle = "rgba(8,10,20,.6)"; rrect(c, cx - w / 2, 24, w, 36, 10); c.fill();
        c.fillStyle = "#fff"; c.fillText(msg, cx, 49); c.globalAlpha = 1;
      }
    }
    if(state === "ready") overlay(c, W, H, "🌀 Rift Lab", `Chamber ${li + 1}: ${L.name} · click to start (mouse + keyboard)`);
    if(state === "paused") overlay(c, W, H, "Paused", "Click to carry on");
    if(state === "dead"){ c.fillStyle = `rgba(60,160,30,${Math.min(0.6, stateT)})`; c.fillRect(0, 0, W, H); overlay(c, W, H, "Dissolved!", "Back to the start of the chamber…"); }
    if(state === "clear") overlay(c, W, H, "Chamber cleared!", li + 1 < RIFT_LEVELS.length ? `On to chamber ${li + 2}: ${RIFT_LEVELS[li + 1].name}` : "That was the last one…");
    if(state === "done") overlay(c, W, H, "🎉 All chambers cleared!", "Pick any chamber below to play it again");
  }

  /* ---------- input ---------- */
  function lock(){
    if(lockFailed || !cv.requestPointerLock) return;
    try{ const p = cv.requestPointerLock(); if(p && p.catch) p.catch(() => { lockFailed = true; }); }catch(e){ lockFailed = true; }
  }
  function begin(){ if(state === "done") li = 0; load(li); state = "play"; }
  k.on(cv, "mousedown", e => {
    e.preventDefault();
    if(state === "ready" || state === "done"){ begin(); lock(); return; }
    if(state === "paused"){ state = "play"; lock(); return; }
    if(state !== "play") return;
    if(!locked && !lockFailed){ lock(); return; }
    if(e.button === 0) shoot(0); else if(e.button === 2) shoot(1);
  });
  k.on(cv, "contextmenu", e => e.preventDefault());
  k.on(document, "pointerlockchange", () => {
    const was = locked; locked = document.pointerLockElement === cv;
    if(was && !locked && state === "play"){ state = "paused"; keys = {}; }
  });
  k.on(document, "mousemove", e => {
    if(state !== "play" || !locked) return;
    if(Math.abs(e.movementX) > 400 || Math.abs(e.movementY) > 400) return;   // some browsers send one huge jump when locking
    yaw += e.movementX * 0.0022 * sens;
    pitch = clamp(pitch - e.movementY * 0.0022 * sens * (invert ? -1 : 1), -1.5, 1.5);
  });
  const GAME_KEYS = ["KeyW","KeyA","KeyS","KeyD","Space","ArrowUp","ArrowDown","ArrowLeft","ArrowRight","KeyE","KeyR","KeyZ","KeyX"];
  k.on(window, "keydown", e => {
    if(e.target && /INPUT|TEXTAREA/.test(e.target.tagName)) return;
    if(state === "play" && GAME_KEYS.includes(e.code)) e.preventDefault();
    if((state === "ready" || state === "done") && (e.code === "Enter" || e.code === "Space")){ e.preventDefault(); begin(); return; }
    if(state === "paused" && (e.code === "Enter" || e.code === "Space" || e.code === "KeyP")){ e.preventDefault(); state = "play"; return; }
    if(state !== "play") return;
    if(e.repeat){ keys[e.code] = true; return; }
    if(e.code === "Space") jumpQ = true;
    if(e.code === "KeyE") grab();
    if(e.code === "KeyR"){ load(li); return; }
    if(e.code === "KeyZ") shoot(0);
    if(e.code === "KeyX") shoot(1);
    if(e.code === "KeyP"){ state = "paused"; keys = {}; if(locked) document.exitPointerLock(); return; }
    keys[e.code] = true;
  });
  k.on(window, "keyup", e => { keys[e.code] = false; });
  k.on(window, "blur", () => { keys = {}; if(state === "play") state = "paused"; });
  const blurAfter = fn => d => { fn(d); if(document.activeElement) document.activeElement.blur(); };
  segment(root, "#rlSens", String(sens), blurAfter(d => { sens = +d; store.set("riftSens", sens); }));
  segment(root, "#rlInv", String(invert), blurAfter(d => { invert = +d; store.set("riftInv", invert); }));
  function markPick(){
    root.querySelectorAll("#rlPick button").forEach((b, i) => {
      b.disabled = i > cleared; b.classList.toggle("on", i === li);
      b.title = i > cleared ? "Clear the chamber before it first" : RIFT_LEVELS[i].name;
    });
  }
  root.querySelectorAll("#rlPick button").forEach((b, i) => b.onclick = () => {
    b.blur(); if(i > cleared) return;
    load(i); state = "ready";
  });

  /* ---------- main loop ---------- */
  load(li); msgT = 0;
  k.loop(step => {
    const dt = clamp(step, 0, 0.05);   // the first step can come out slightly negative (rAF time vs performance.now)
    time += dt; msgT -= dt; stateT += dt; recoil = Math.max(0, recoil - dt * 6);
    if(state === "play"){
      if(keys.ArrowLeft) yaw -= 2.4 * dt;
      if(keys.ArrowRight) yaw += 2.4 * dt;
      update(dt);
    } else if(state === "ready") yaw += dt * 0.2;
    else if(state === "dead" && stateT > 1.4){ load(li); state = "play"; }
    else if(state === "clear" && stateT > 2.4){
      if(li + 1 < RIFT_LEVELS.length){ load(li + 1); state = "play"; } else { state = "done"; markPick(); if(locked) document.exitPointerLock(); }
    }
    for(let i = shots.length - 1; i >= 0; i--) if((shots[i].t -= dt) <= 0) shots.splice(i, 1);
    for(let i = parts.length - 1; i >= 0; i--){
      const p = parts[i]; p.vy -= 7 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      if((p.life -= dt) <= 0) parts.splice(i, 1);
    }
    render(); drawUI();
    $("lv").textContent = `${li + 1}/${RIFT_LEVELS.length}`; $("ct").textContent = opened; $("bs").textContent = cleared;
  });
}});
