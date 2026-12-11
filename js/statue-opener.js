/* VS Med Spa — 3D opener prototype v3 (preview only, not live).
   Our own code. Structure inspired by the 21st.dev "Old Masters" preloader
   (Kedhareswer Naidu, MIT), no code copied. Three.js r170 (MIT) + GSAP.
   Official logo layers are extruded and cut into real 3D shards (Voronoi cells,
   polygon-clipping at build time -> assets/shards.json). Shards sweep around the
   camera on curved paths and lock into the logo. She emerges from behind it,
   loading runs while her face breaks, and the clip hands off to the hero.
   No glow: crisp materials and lighting only.
   GOMI patterns: gsap.quickTo pointer smoothing, gyro on phones, layered depth,
   pause when hidden, reduced-motion path. */
import * as THREE from './vendor/three.module.min.js';
import { createSmoke } from './statue-smoke.js';

const d = document.documentElement;
const SELF = import.meta.url;
const AB = new URL('../assets/statue-opener/', SELF).href;
const q = new URLSearchParams(location.search);
const FREEZE = q.has('t') ? parseFloat(q.get('t')) : null;
const TRIM_START = 0.0;   // edits-8: no seconds cut; edits-6 cut 2 s and edits-7 cut 4 s, which skipped the logo assembly
const INTRO = true;   // the loader only loads this module when the opener should play
const $ = (s) => document.getElementById(s);
const canvas = $('gl'), video = $('reveal'), site = $('site'), pre = $('pre');
const countEl = $('count'), loadWord = $('loadWord'), loadBar = $('loadBar');
const W = () => window.innerWidth, H = () => window.innerHeight;
const portrait = W() / H() < 0.9;

const CLIP = portrait
  ? { src: AB + 'reveal-tall.mp4', still: AB + 'statue-tall.webp', aspect: 3 / 4 }
  : { src: AB + 'reveal-wide.mp4', still: AB + 'statue-wide.webp', aspect: 1280 / 720 };
const REVEAL_AT = 7.0;              // clip time (s) when the break has cleared -> counter hits 100, site unlocks
const LOOP_START = 216 / 24, LOOP_END = 481 / 24;   // hair-blowing tail loops here (20s clip (one blink near 12-13s): last 1s pre-crossfaded (smoothstep) back into the frames before LOOP_START; join diff < normal frame diff)
const RATE = Math.min(2, Math.max(0.6, parseFloat(q.get('rate')) || 1.0));
const REDUCE = d.classList.contains('sop-reduce');
video.poster = CLIP.still; video.src = CLIP.src;

start();

async function start() {
  // ---------- smoke / clouds (own free WebGL fog shader): surrounds the frame at the start, parts to a bank over her shoulders, rises to cover everything at the end
  let smoke = null;
  try { smoke = createSmoke($('sop')); } catch (e) { smoke = null; }
  // ---------- renderer (devicePixelRatio, capped at 2)
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(W(), H(), false);
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;

  const scene = new THREE.Scene();
  const FOV = 35, CAMZ = 12;
  const camera = new THREE.PerspectiveCamera(FOV, W() / H(), 0.1, 200);
  camera.position.set(0, 0, CAMZ);
  const logoCam = camera.clone();   // edits-5: straight-on copy of the main camera,
  logoCam.position.set(0, 0, CAMZ); logoCam.layers.set(1);
  const { RoomEnvironment } = await import('./vendor/RoomEnvironment.js');
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
  const key = new THREE.DirectionalLight(0xfff3dc, 2.4); key.position.set(3, 4, 7); scene.add(key);
  const fill = new THREE.DirectionalLight(0xdfe6ff, 0.9); fill.position.set(-5, -2, 5); scene.add(fill);

  const visH = (z) => 2 * (CAMZ - z) * Math.tan(THREE.MathUtils.degToRad(FOV / 2));
  const visW = (z) => visH(z) * camera.aspect;
  const P = (nx, ny, z) => new THREE.Vector3(nx * visW(z) / 2, ny * visH(z) / 2, z);

  // ---------- assets
  const statueTex = await new Promise((res) => new THREE.TextureLoader().load(CLIP.still, (t) => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; res(t); }, undefined, () => res(null)));
  const data = await (await fetch(AB + 'shards.json')).json();
  if (document.fonts) await document.fonts.ready;

  // ---------- logo shards: real extruded 3D pieces
  const gold = new THREE.MeshStandardMaterial({ color: 0xd9bb82, metalness: 1, roughness: 0.26, envMapIntensity: 1.3 });
  const goldSide = new THREE.MeshStandardMaterial({ color: 0xa8854c, metalness: 1, roughness: 0.38, envMapIntensity: 1.1 });
  const LAY = { vs: { d: 46, b: 6, z: 150 }, word: { d: 14, b: 0, z: 150 }, key: { d: 22, b: 0, z: 0 }, outer: { d: 16, b: 0, z: 0 } };
  const v2 = (f) => { const a = []; for (let i = 0; i < f.length; i += 2) a.push(new THREE.Vector2(f[i], f[i + 1])); return a; };
  // edits-5: once landed, the logo is drawn flat and front-on: unlit gold cut-outs, through a straight-on camera fixed at (0, 0, CAMZ) (no parallax or shake tilt, no side faces)
  const LOGO_LAYER = 1;
  const FLAT_GOLD = { outer: 0xA8804A, key: 0xA8804A, vs: 0xA8804A, word: 0xA8804A };
  const FLAT_MATS = Object.fromEntries(Object.entries(FLAT_GOLD).map(([n, c]) => [n, new THREE.ShaderMaterial({
      uniforms: { uCol: { value: new THREE.Color(c) }, uOp: { value: 0 } },
      transparent: true, depthWrite: false, side: THREE.DoubleSide,
      vertexShader: 'void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'uniform vec3 uCol; uniform float uOp; void main(){ gl_FragColor = vec4(uCol, uOp);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}'
    })]));
  const FRONT_Z = { vs: 150 + 23 + 6, word: 150 + 7, key: 11, outer: 8 };   // front face of each extruded layer (local z); flat cut-outs sit there so they project exactly like the 3D front faces
  const flatMeshes = [];
  const contentMeshes = [];   // edits-7: VS + MED SPAS meshes (3D pieces and flat copies)
  const logoRoot = new THREE.Group(); scene.add(logoRoot);
  const shards = [];
  for (const sd of data.shards) {
    const g = new THREE.Group(); const [cx, cy] = sd.c;
    for (const [name, polys] of Object.entries(sd.layers)) {
      const L = LAY[name];
      const shapes = polys.map((rings) => { const sh = new THREE.Shape(v2(rings[0])); for (let i = 1; i < rings.length; i++) sh.holes.push(new THREE.Path(v2(rings[i]))); return sh; });
      const geo = new THREE.ExtrudeGeometry(shapes, { depth: L.d, curveSegments: 4, bevelEnabled: L.b > 0, bevelThickness: L.b, bevelSize: L.b * 0.5, bevelSegments: 2 });
      geo.translate(0, 0, L.z - L.d / 2);
      const m = new THREE.Mesh(geo, [gold, goldSide]); m.userData.layer = name; g.add(m);
      // edits-5: flat, front-on copy of the same outline (no extrusion, no bevel), shown once the logo has landed
      const flat = new THREE.Mesh(new THREE.ShapeGeometry(shapes, 12), FLAT_MATS[name]);
      flat.position.z = FRONT_Z[name]; flat.userData.flat = true; flat.userData.layer = name; flat.layers.set(LOGO_LAYER); flat.renderOrder = 2;
      g.add(flat); flatMeshes.push(flat);
      if (name === 'vs' || name === 'word') contentMeshes.push(m, flat);   // edits-7
    }
    g.visible = false; logoRoot.add(g);
    shards.push({ g, cx, cy, r: Math.hypot(cx, cy), p: 0 });
  }

  // ---------- layout: the logo lands on a DOM anchor (nav on desktop, above the headline on phones)
  const anchorEl = document.querySelector('.brand img') || document.querySelector('header img') || document.body;
  const lk = { k: 0 };
  const anchorWorld = () => { const r = anchorEl.getBoundingClientRect(); const cx = r.left + r.width / 2, cy = r.top + r.height / 2; return { pos: P(cx / W() * 2 - 1, 1 - cy / H() * 2, 0.5), s: (r.width / H() * visH(0.5)) / 1000 }; };

  // ---------- website layers (parallax): each .lyr has a speed; scroll offset is relative to where it rests
  const layers = [];
  const D0 = portrait ? Math.min(0.82 * visW(0), 0.42 * visH(0)) : Math.min(0.7 * visH(0), 0.5 * visW(0));
  const LS = D0 / 1000;
  logoRoot.position.set(0, 0, 0); logoRoot.scale.setScalar(LS);

  // ---------- edits-4: only the circular outer ring (outer circles + Greek key) turns, very slowly and clockwise.
  // The ring pieces are moved into ringSpin once every shard has landed, so the assembling animation is untouched.
  const RING_TURN_S = 48;                                  // seconds for one full clockwise turn (linear, endless)
  const ringSpin = new THREE.Group(); logoRoot.add(ringSpin);
  const glowMat = new THREE.ShaderMaterial({
    uniforms: { uOp: { value: 0 }, uTime: { value: 0 }, uCol: { value: new THREE.Color(0xD8B36A) }, uWarm: { value: new THREE.Color(0xF6E3B0) } },
    transparent: true, depthWrite: false, depthTest: true, blending: THREE.NormalBlending,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float uOp, uTime; uniform vec3 uCol, uWarm; varying vec2 vUv;
      void main(){
        float r = length(vUv - 0.5) * 1300.0;                 // logo units from the centre
        float band = exp(-pow((r - 460.0) / 70.0, 2.0));       // soft halo hugging the ring (ring spans ~399 to 493)
        float halo = exp(-pow((r - 480.0) / 170.0, 2.0)) * smoothstep(330.0, 440.0, r);   // wider outer bloom, kept off the centre
        float a = (band * 0.42 + halo * 0.16) * uOp;
        float sh = 0.5 + 0.5 * sin(uTime * 0.30 - atan(vUv.y - 0.5, vUv.x - 0.5));   // very slow warm light drifting clockwise, continuous
        vec3 col = mix(uCol, uWarm, sh * 0.55);
        gl_FragColor = vec4(col, a);
#include <tonemapping_fragment>
#include <colorspace_fragment>
      }`
  });
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(1300, 1300), glowMat);
  glow.position.z = -40; glow.renderOrder = -1; ringSpin.add(glow);
  let ringMoved = false, ringT0 = 0, glowIn = 0;
  function moveRingPieces() {
    if (ringMoved) return; ringMoved = true;
    logoRoot.updateMatrixWorld(true);
    for (const sh of shards) {
      for (const m of sh.g.children.slice()) if (m.userData.layer === 'outer' || m.userData.layer === 'key') ringSpin.attach(m);
    }
  }
  // edits-3: big brand logo in the upper left while her face cracks and reveals.
  // Diameter about 10x the nav logo (desktop 46 px -> 460, phones 38 px -> 380), clamped so it stays fully on screen.
  const LOGO_UNITS = 986;                                  // outer ring diameter in logo units (from shards.json)
  const CORNER_MULT = 10, CORNER_PAD = portrait ? 12 : 28;
  const CORNER_SHRINK = 0.70;                              // landed corner logo at 70% of its previous size
  const cornerWorld = () => {
    const nav = (anchorEl.getBoundingClientRect().width) || (portrait ? 38 : 46);
    const maxPx = portrait ? Math.min(W() - 2 * CORNER_PAD, 0.48 * W()) : Math.min(H() * 0.6, W() * 0.4);
    const px = Math.min(CORNER_MULT * nav, maxPx) * CORNER_SHRINK;   // smaller landed corner logo so it clears her hair (top left margin unchanged)
    const cx = CORNER_PAD + px / 2, cy = CORNER_PAD + px / 2;
    return { pos: P(cx / W() * 2 - 1, 1 - cy / H() * 2, 0.5), s: (px / LOGO_UNITS) * visH(0.5) / H(), px };
  };

  // ---------- flight paths: curved, around the camera, with tumble
  let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const R = (a, b) => a + (b - a) * rnd();
  const order = shards.map((s, i) => i).sort((a, b) => shards[b].r - shards[a].r); // outer ring lands first, monogram last
  order.forEach((idx, rank) => { shards[idx].rank = rank; });
  const N = shards.length;
  const bez = (a, b, c, e, t) => { const u = 1 - t; return a * u * u * u + 3 * b * u * u * t + 3 * c * u * t * t + e * t * t * t; };
  for (const s of shards) {
    const side = rnd() < 0.5 ? -1 : 1;
    const E = new THREE.Vector3(s.cx * LS, s.cy * LS, 0);
    const behind = rnd() < 0.62;
    s.E = E;
    s.S = behind ? new THREE.Vector3(E.x + side * R(1, 5), E.y + R(-4, 4), R(15, 22)) : new THREE.Vector3(side * R(7, 13), R(-6, 6) , R(5, 9));
    s.C1 = new THREE.Vector3(side * R(0.5, 1.9), R(-1.2, 1.2), R(8.8, 10.2));
    s.C2 = new THREE.Vector3(E.x * 0.55 + side * R(0.2, 1.2), E.y * 0.55 + R(-0.6, 0.6), R(3, 5.5));
    s.swirl = side * R(1.4, 2.8);
    s.rot0 = new THREE.Vector3(R(-5, 5), R(-5, 5), R(-3, 3));
    s.delay = 0.05 + (s.rank / (N - 1)) * 0.72 + rnd() * 0.1; s.dur = 1.15 + rnd() * 0.2;
  }
  const centre = new THREE.Vector3(0, 0, 0);
  function placeShard(s) {
    const p = s.p;
    if (p <= 0.0001) { s.g.visible = false; return; }
    s.g.visible = true;
    const t = Math.min(1, p);
    let x = bez(s.S.x, s.C1.x, s.C2.x, s.E.x, t), y = bez(s.S.y, s.C1.y, s.C2.y, s.E.y, t), z = bez(s.S.z, s.C1.z, s.C2.z, s.E.z, t);
    const ang = s.swirl * (1 - t) * (1 - t), ca = Math.cos(ang), sa = Math.sin(ang);
    const rx = x - centre.x, ry = y - centre.y; x = centre.x + rx * ca - ry * sa; y = centre.y + rx * sa + ry * ca;
    const w = 1 - Math.pow(1 - t, 2.2), k = 1 - w;
    s.g.position.set(x / LS, y / LS, z / LS);        // logoRoot is unrotated at this point, so local = world / LS
    s.g.rotation.set(s.rot0.x * k, s.rot0.y * k, s.rot0.z * k);
  }

  // ---------- her: the clip's own first frame; feathered edge that closes as she grows
  const statueMat = new THREE.ShaderMaterial({
    uniforms: { map: { value: statueTex }, uOp: { value: 0 }, uFeather: { value: 0.3 } },
    transparent: true, depthWrite: false,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform sampler2D map; uniform float uOp, uFeather; varying vec2 vUv; void main(){ vec4 c = texture2D(map, vUv); float e = min(min(vUv.x, 1.0 - vUv.x), min(vUv.y, 1.0 - vUv.y)); float a = uFeather > 0.0001 ? smoothstep(0.0, uFeather, e) : 1.0; gl_FragColor = vec4(c.rgb, a * uOp);\n#include <colorspace_fragment>\n}'
  });
  const statue = new THREE.Mesh(new THREE.PlaneGeometry(CLIP.aspect, 1), statueMat); statue.renderOrder = -2; scene.add(statue);
  const SZ_END = -4;
  const cover = Math.max(visH(SZ_END), visW(SZ_END) / CLIP.aspect);
  const SZ0 = -16;
  statue.position.set(0, 0, SZ0); statue.scale.setScalar(0.34 * visH(SZ0));

  // ---------- parallax (GOMI: quickTo smoothing; pointer on desktop, gyro on phones)
  const par = { x: 0, y: 0, k: 0 }, shake = { y: 0, z: 0 };
  const qx = gsap.quickTo(par, 'x', { duration: 0.9, ease: 'power3.out' });
  const qy = gsap.quickTo(par, 'y', { duration: 0.9, ease: 'power3.out' });
  window.addEventListener('pointermove', (e) => { qx((e.clientX / W() - .5) * 2); qy((e.clientY / H() - .5) * 2); }, { passive: true });
  window.addEventListener('deviceorientation', (e) => { if (e.gamma == null) return; qx(THREE.MathUtils.clamp(e.gamma / 25, -1, 1)); qy(THREE.MathUtils.clamp((e.beta - 45) / 25, -1, 1)); }, { passive: true });

  // ---------- depth layers (v6): wall+her, logo, tagline and smoke each slide at their own rate, so the opener reads as a real 3D scene.
  // Pointer on desktop, tilt on phones, a gentle idle drift otherwise. Only translate/scale (compositor friendly), eased, ~60fps.
  const pl = { x: 0, y: 0, tx: 0, ty: 0, k: 0 };
  let ptrSeen = false, gyroSeen = false;
  const DEPTH = [   // [element, px at full tilt (x), px (y)]: far moves least, near moves most
    [video, 7, 5], [canvas, 14, 10], [document.querySelector('#sop .sop-tagline'), 18, 12], [smoke && smoke.el, 24, 9]
  ];
  window.addEventListener('pointermove', (e) => { if (e.pointerType === 'touch') return; ptrSeen = true; pl.tx = (e.clientX / W() - .5) * 2; pl.ty = (e.clientY / H() - .5) * 2; }, { passive: true });
  window.addEventListener('deviceorientation', (e) => { if (e.gamma == null) return; gyroSeen = true; pl.tx = THREE.MathUtils.clamp(e.gamma / 25, -1, 1); pl.ty = THREE.MathUtils.clamp((e.beta - 45) / 25, -1, 1); }, { passive: true });
  function updateDepth(now, dt) {
    if (REDUCE) return;
    if (!ptrSeen && !gyroSeen) { pl.tx = Math.sin(now / 2900) * .75; pl.ty = Math.cos(now / 3700) * .5; }   // idle drift
    const a = 1 - Math.exp(-dt * 3.2); pl.x += (pl.tx - pl.x) * a; pl.y += (pl.ty - pl.y) * a;
    const kt = swapped ? 1 : 0; pl.k += (kt - pl.k) * (1 - Math.exp(-dt * 1.6));
    for (const [el, ax, ay] of DEPTH) { if (el) el.style.translate = (-pl.x * ax * pl.k).toFixed(2) + 'px ' + (-pl.y * ay * pl.k).toFixed(2) + 'px'; }
    video.style.scale = (1 + 0.03 * pl.k).toFixed(4);          // a hair of extra size so the wall never shows an edge while it slides
  }

  // ---------- choreography (shards land ~2.4s, she emerges ~2.4-3.8s, loading + break overlap to ~8.8s)
  const st = { n: 0, sway: 0 };
  const tl = gsap.timeline({ paused: true, defaults: { ease: 'power3.inOut' } });
  shards.forEach((s) => tl.to(s, { p: 1, duration: s.dur, ease: 'power3.out' }, s.delay));
  const LAND = Math.max(...shards.map((s) => s.delay + s.dur));
  const hit = (t, a) => { tl.to(shake, { y: -a, duration: 0.07, ease: 'power2.out' }, t).to(shake, { y: 0, duration: 0.7, ease: 'elastic.out(1,0.35)' }, t + 0.07); };
  hit(0.95, 0.03); hit(1.6, 0.04); hit(LAND - 0.02, 0.11);
  tl.to(par, { k: 1, duration: 0.5 }, LAND);
  const TEM = LAND - 0.15, DEM = 1.2;                     // emergence from behind the logo
  tl.to(statueMat.uniforms.uOp, { value: 1, duration: 0.45, ease: 'none' }, TEM);
  tl.to(statue.position, { z: SZ_END, duration: DEM, ease: 'power3.inOut' }, TEM);
  tl.to(statue.scale, { x: cover, y: cover, duration: DEM, ease: 'power3.inOut' }, TEM);
  tl.to(statueMat.uniforms.uFeather, { value: 0, duration: DEM, ease: 'power2.in' }, TEM);
  tl.to(par, { k: 0, duration: 0.7 }, TEM + DEM - 0.8);
  tl.to(st, { sway: 0.35, duration: DEM }, TEM);
  // edits-3: no move during the emergence; the logo only travels to the big upper left corner once the reveal clip (the crack) is on screen
  const TE = TEM + DEM;                                  // she has emerged: loading starts now
  tl.fromTo('.pre-hud', { opacity: 0 }, { opacity: 1, duration: 0.4, ease: 'power2.out' }, TE - 0.3);
  // the website loads in while the face breaks: layers drift upward at different speeds, staggered
  const rise = (sel, t, from, dur, gap) => layers.filter((l) => l.el.matches(sel)).forEach((l, k) => {
    l.ry = typeof from === 'function' ? from(l) : from; l.op = 0;
    tl.to(l, { ry: 0, duration: dur, ease: 'power3.out' }, TE + t + k * (gap || 0));
    tl.to(l, { op: 1, duration: Math.min(1.1, dur * 0.6), ease: 'power1.out' }, TE + t + k * (gap || 0));
  });
  rise('.nav-links a', 0.0, 40, 1.5, 0.09); rise('.nav-book', 0.35, 40, 1.5);
  rise('.hero .eyebrow', 0.45, 70, 1.8); rise('.hero-logo', 0.5, 90, 1.8);
  rise('h1.lyr', 0.7, 110, 2.6);
  rise('.lni', 0.8, (l) => l.el.offsetHeight * 1.08, 1.7, 0.22);
  rise('.hero .lede', 1.5, 120, 2.2); rise('.hero .ctas', 1.8, 150, 2.3);
  rise('.rail li', 2.2, 200, 2.4, 0.18); rise('.options .opt', 2.9, 280, 2.6, 0.24); rise('.scroll-cue', 4.2, 120, 1.8);
  tl.fromTo('#scrimB', { opacity: 0 }, { opacity: 1, duration: 2.5, ease: 'power1.out' }, TE + 0.5);
  tl.call(swapToVideo, null, TE + 0.02);
  tl.call(() => playBreak(), null, TE + 0.25);                   // the face starts cracking right after loading starts
  tl.to(st, { n: 3, duration: 0.3, ease: 'none' }, TE);

  // ---------- smooth scroll (Lenis, GOMI) + per-layer parallax
  const lenis = null;   // the real site keeps its own scrolling
  if (lenis) lenis.stop();
  const veil = $('veil'); let sy = 0;
  function applyLayers() {
    sy = lenis ? lenis.scroll : window.scrollY;

    const mx = REDUCE ? 0 : par.x, my = REDUCE ? 0 : par.y;
    for (const l of layers) {
      const off = REDUCE ? 0 : (sy - l.ref) * (1 - l.speed);
      const dx = mx * (l.speed - 1) * 46, dy = my * (l.speed - 1) * 26;
      l.el.style.transform = `translate3d(${dx.toFixed(2)}px,${(off + l.ry + dy).toFixed(2)}px,0)`;
      l.el.style.opacity = l.op.toFixed(3);
    }
  }

  // ---------- state + render loop
  let swapped = false, playing = false, shown = false, ready = false, last = performance.now(), clock = 0;
  let ringClock = 0;   // edits-4: real elapsed seconds for the ring (not capped per frame), paused while the tab is hidden
  let flatK = 0;                                           // edits-5: 0 = 3D logo, 1 = flat logo
  const FLAT_DELAY = 0.75, FLAT_FADE = 0.4;                 // seconds after landing before the flat crossfade starts, and its length
  const FLAT_MATS_LIST = Object.values(FLAT_MATS);
  function frame(now) {
    const rawDt = Math.max(0, (now - last) / 1000);
    const dt = Math.min(0.05, rawDt); last = now; clock += dt;
    ringClock += rawDt;
    if (lenis) lenis.raf(now);
    for (const s of shards) placeShard(s);
    // edits-3: on the marble the logo stays in the exact center (lk only moves and grows it for the crack/reveal window)
    if (lk.k > 0) { const a = cornerWorld(); logoRoot.position.set(a.pos.x * lk.k, a.pos.y * lk.k, a.pos.z * lk.k); logoRoot.scale.setScalar(LS + (a.s - LS) * lk.k); }
    // edits-7: the VS + MED SPAS sit in front of the ring (local z 157 to 179 vs ring front 8), so once the logo glides
    // off the view axis into the corner, perspective pushes them further out (up and left) than the ring.
    // Shift them back in logoRoot space by exactly the amount that cancels this, per layer depth. Zero while centered.
    {
      const L = logoRoot.position, S = logoRoot.scale.x, zr = FRONT_Z.outer;
      const Dr = logoCam.position.z - L.z - S * zr;
      for (const cm of contentMeshes) {
        const k = (FRONT_Z[cm.userData.layer] - zr) / Dr;
        cm.position.x = -L.x * k; cm.position.y = -L.y * k;
      }
    }
    // edits-4: the logo itself is locked (no rocking, no tilt). Only ringSpin turns, clockwise, at a constant speed.
    if (!ringMoved && shards.every((q) => q.p >= 1)) { moveRingPieces(); ringT0 = ringClock; }
    const ringT = ringMoved ? ringClock - ringT0 : 0;          // starts at 0 when the ring is free, so there is no jump
    if (ringMoved && !REDUCE) ringSpin.rotation.z = -(ringT * 2 * Math.PI / RING_TURN_S);
    glowIn = ringMoved ? Math.min(1, ringT / 1.2) : 0; glowIn = glowIn * glowIn * (3 - 2 * glowIn);   // glow eases in, never pops
    glowMat.uniforms.uOp.value = glowIn;
    glowMat.uniforms.uTime.value = ringT;
    // edits-5: after landing (and the landing shake has settled) crossfade from the 3D pieces to the flat cut-outs
    const fk = ringMoved ? Math.min(1, Math.max(0, (ringT - FLAT_DELAY) / FLAT_FADE)) : 0;
    flatK = fk * fk * (3 - 2 * fk);
    camera.position.x = par.x * 0.4 * par.k;
    camera.position.y = -par.y * 0.25 * par.k + shake.y;
    camera.lookAt(0, 0, 0);
    applyLayers();
    if (playing) {
      if (!shown) {                                       // counter follows the break: 100 lands when the pieces have cleared
        st.n = Math.min(100, Math.max(st.n, (video.currentTime / REVEAL_AT) * 100));
        if (video.currentTime >= REVEAL_AT || video.ended) reveal();
      }
      if (video.currentTime >= EYES_OPEN) whiteOut();          // her eyes open: fade to white, then dissolve into the site hero
    }
    const n = Math.round(st.n);
    countEl.textContent = n < 10 ? '0' + n : String(n);
    loadWord.style.setProperty('--fill', st.n + '%');
    loadBar.style.transform = `scaleX(${st.n / 100})`;
    for (const fm of FLAT_MATS_LIST) fm.uniforms.uOp.value = flatK;
    if (flatK > 0 && !gold.transparent) { gold.transparent = true; goldSide.transparent = true; gold.needsUpdate = true; goldSide.needsUpdate = true; }
    gold.opacity = goldSide.opacity = 1 - flatK;
    if (flatK >= 1 && gold.visible) { gold.visible = false; goldSide.visible = false; }   // 3D pieces fully gone once flat
    updateDepth(now, dt);
    if (smoke) {
      if (playing && !landed) {         // the bank rises from the bottom edge after she breaks apart (clip 5.2s to 6.9s) and stops at the cap just below her collarbone
        const kb = Math.min(1, Math.max(0, (video.currentTime - 5.2) / 2.5)); smoke.s.bank = kb * kb * (3 - 2 * kb);
      }
      smoke.par.x = pl.x; smoke.par.y = pl.y;
      smoke.render(now);
    }
    renderer.render(scene, camera);
    // edits-5: second pass, flat logo only, straight-on perspective camera fixed at (0, 0, CAMZ)
    if (flatK > 0) {
      renderer.autoClear = false; renderer.clearDepth();
      renderer.render(scene, logoCam);
      renderer.autoClear = true;
          }
  }
  renderer.setAnimationLoop(frame);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { renderer.setAnimationLoop(null); if (!shown) tl.pause(); }
    else { last = performance.now(); renderer.setAnimationLoop(frame); if (FREEZE == null && !shown && !finalized) tl.resume(); }
  });

  function swapToVideo() {
    if (swapped) return; swapped = true;
    gsap.to(lk, { k: 1, duration: 1.3, ease: 'power3.inOut' });   // edits-3: logo travels to the big upper left corner
    const go = () => {
      try { video.currentTime = 0; } catch (e) {}
      video.classList.add('on');
      if (smoke) smoke.el.style.zIndex = '2';        // clouds now sit above the video and below the logo layer (canvas z 3)
      requestAnimationFrame(() => { statue.visible = false; canvas.classList.add('over'); gsap.to(par, { k: 0, duration: 0.8 }); });
    };
    if (video.readyState >= 2) go(); else video.addEventListener('loadeddata', go, { once: true });
  }
  function playBreak(fromStart) {
    if (playing || shown) return;
    try { sessionStorage.setItem('vs-opener-proto-played', '1'); } catch (e) {}
    video.playbackRate = RATE;
    const p = video.play(); playing = true;
    if (p && p.catch) p.catch(() => { playing = false; setTimeout(reveal, 700); document.addEventListener('pointerdown', () => { video.play().then(() => { playing = true; }).catch(() => {}); }, { once: true }); });
  }

  // ---------- ending: as her eyes open, fade the opener to white, then the white dissolves into the real homepage hero
  const EYES_OPEN = portrait ? 8.0 : 7.833; // edits-10: +2s clip playback on her open eyes (normal speed); edits-9 was 6.0 / 5.833.            // edits-9: clip time (s) when her eyes are fully open (frame by frame: wide 5.833 = frame 140, tall 6.000 = frame 144); was 5.3 / 5.6, which started the white fade while her eyes were still closed or half open
  const WHITE_IN = 700, WHITE_OUT = 800;                  // ms: opener -> white, white -> site hero
  let landed = false;
  function toTop() { window.scrollTo({ top: 0, left: 0, behavior: 'instant' }); d.scrollTop = 0; document.body.scrollTop = 0; }
  const ease = (k) => k * k * (3 - 2 * k);
  function land() { whiteOut(true); }                     // Skip / Esc: same white transition
  function whiteOut(immediate) {
    if (landed) return; landed = true;
    try { sessionStorage.setItem('vs-statue-played', '1'); } catch (e) {}
    const o = document.getElementById('sop');
    const w = document.getElementById('sopWhite');
    toTop();
    if (smoke) return smokeOut(o);
    const t0 = performance.now();
    (function fadeIn(now) {
      const k = Math.min(1, (now - t0) / WHITE_IN);
      if (w) w.style.opacity = ease(k).toFixed(3);
      if (k < 1) return requestAnimationFrame(fadeIn);
      // fully white: swap to the real page underneath, then dissolve the white
      toTop();
      d.classList.add('sop-landing');
      d.classList.remove('sop-on');
      if (o) { o.style.background = 'transparent'; [].slice.call(o.children).forEach((c) => { if (c.id !== 'sopWhite') c.style.visibility = 'hidden'; }); }
      try { video.pause(); } catch (e) {}
      const t1 = performance.now();
      (function fadeOut(n2) {
        const k2 = Math.min(1, (n2 - t1) / WHITE_OUT);
        if (w) w.style.opacity = (1 - ease(k2)).toFixed(3);
        if (window.scrollY !== 0) toTop();
        if (k2 < 1) return requestAnimationFrame(fadeOut);
        renderer.setAnimationLoop(null);
        try { renderer.dispose(); } catch (e) {}
        if (o) o.remove();
        d.classList.remove('sop-landing');
        setTimeout(() => d.classList.remove('vslock'), 2500);
        toTop();
      })(t1);
    })(t0);
  }

  // ending (v6): the smoke rises from the bottom and fills the screen, the real homepage is swapped in underneath, then the smoke opens from the centre and clears
  const COVER_MS = 1150, CLEAR_MS = 1250;
  function smokeOut(o) {
    const ss = smoke.s; smoke.el.style.zIndex = '15';
    const t0 = performance.now();
    (function up(now) {
      const k = Math.min(1, (now - t0) / COVER_MS);
      ss.cover = ease(k);
      if (k < 1) return requestAnimationFrame(up);
      ss.cover = 1;
      toTop();
      d.classList.add('sop-landing');
      d.classList.remove('sop-on');
      if (o) { o.style.background = 'transparent'; [].slice.call(o.children).forEach((c) => { if (c !== smoke.el) c.style.visibility = 'hidden'; }); }
      try { video.pause(); } catch (e) {}
      const t1 = performance.now();
      (function down(n2) {
        const k2 = Math.min(1, (n2 - t1) / CLEAR_MS);
        ss.clear = ease(k2);
        if (window.scrollY !== 0) toTop();
        if (k2 < 1) return requestAnimationFrame(down);
        renderer.setAnimationLoop(null);
        try { renderer.dispose(); } catch (e) {}
        smoke.dispose();
        if (o) o.remove();
        d.classList.remove('sop-landing');
        setTimeout(() => d.classList.remove('vslock'), 2500);
        toTop();
      })(t1);
    })(t0);
  }

  function enterSite() {
    if (ready) return; ready = true; d.classList.add('ready');
    if (lenis) lenis.start();
  }
  function reveal() {
    if (shown) return; shown = true; st.n = 100;
    gsap.to(pre, { opacity: 0, duration: 0.5, ease: 'power2.out', onComplete: () => { pre.style.display = 'none'; } });
    enterSite();
  }
  let finalized = false;
  function finalize() {                                   // skip, reduced motion, or return visit: land on the finished opening
    if (finalized) return; finalized = true;
    tl.progress(1, true); swapped = true; shown = true; st.n = 100; lk.k = 1; par.k = 0;
    statue.visible = false; canvas.classList.add('over'); pre.style.display = 'none';
    for (const l of layers) { l.ry = 0; l.op = 1; }
    if (smoke) { smoke.s.bank = 1; smoke.el.style.zIndex = '2'; }
    gsap.set('#scrimB', { opacity: 1 }); gsap.set('.pre-hud', { opacity: 0 });
    try { sessionStorage.setItem('vs-opener-proto-played', '1'); } catch (e) {}
    const go = () => { video.classList.add('on'); if (REDUCE) { try { video.currentTime = LOOP_START; } catch (e) {} return; } try { video.currentTime = LOOP_START; } catch (e) {} video.playbackRate = 1; video.play().then(() => { playing = true; }).catch(() => {}); };
    if (video.readyState >= 1) go(); else video.addEventListener('loadedmetadata', go, { once: true });
    enterSite();
  }
  $('skip').addEventListener('click', land);
  window.addEventListener('keydown', (e) => { if (e.key === 'Escape') land(); });
  window.addEventListener('resize', (() => { let tm; let w0 = W(), h0 = H(); return () => { clearTimeout(tm); tm = setTimeout(() => { if ((W() / H() < 0.9) !== portrait || Math.abs(W() - w0) > 120) location.reload(); }, 300); }; })());

  window.__intro = { tl, LAND, TE, seek: (t) => tl.pause(t), shards: N, tris: () => renderer.info.render.triangles, lenis, video };

  if (FREEZE != null) tl.pause(Math.min(FREEZE, TE - 0.01));
  else {
    // v9: no solid marble intro. We land straight on her face as the marble statue (the first frame / poster of the reveal clip, shown instantly by the loader),
    // and the break plays as before. The intro part of the timeline (logo assembly in the centre, statue emergence) is skipped.
    tl.pause(TE, false);
    lk.k = 1;                                   // the logo is already in its corner
    swapped = true; ringMoved = true; ringT0 = ringClock - 4; flatK = 1;   // logo assembled, flat and glowing, as it is once it has landed
    video.classList.add('on'); canvas.classList.add('over'); statue.visible = false;
    try { sessionStorage.setItem('vs-opener-proto-played', '1'); } catch (e) {}
    playBreak();                                // the clip starts from its first frame (the marble statue face)
    canvas.style.opacity = '0';
    gsap.to(canvas, { opacity: 1, duration: 1.3, ease: 'power2.out', delay: 0.15 });   // the corner logo fades in softly
  }
}
