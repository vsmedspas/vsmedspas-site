/* VS Med Spa interactive treatment face - prototype.
   Everything swappable lives in zones.json (see README.md). */
(async function () {
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (id) => document.getElementById(id);
  const board = $('board'), stage = $('stage'), face = $('face'), canvas = $('canvas');
  const ctx = canvas.getContext('2d');
  const dotsSvg = $('faceDots'), linesSvg = $('calloutLines'), calloutsEl = $('callouts');
  const list = $('zoneList'), badge = $('viewBadge');

  const cfg = await (await fetch('zones.json', { cache: 'no-store' })).json();
  const imagePath = cfg.image || cfg.base;
  const layout = Object.assign({ leftGutter: 0.16, rightGutter: 0.24, topGutter: 0.06, bottomGutter: 0.16 }, cfg.layout || {});
  const LG = layout.leftGutter, RG = layout.rightGutter, TG = layout.topGutter, BG = layout.bottomGutter;

  const loadImg = (src) => new Promise((res) => {
    if (!src) return res(null);
    const i = new Image(); i.decoding = 'async';
    i.onload = () => res(i); i.onerror = () => { console.warn('Missing image, using fallback:', src); res(null); };
    i.src = src;
  });

  const base = await loadImg(imagePath);
  if (!base) {
    const lede = document.querySelector('.lede');
    if (lede) {
      lede.hidden = false;
      lede.textContent = 'The face image could not be loaded. Check the "base" path in zones.json.';
    }
    return;
  }
  const W = base.naturalWidth, H = base.naturalHeight;
  canvas.width = W; canvas.height = H;
  const faceAR = W / H;
  const boardAR = (1 + LG + RG) / ((1 / faceAR) * (1 + TG + BG));
  board.style.setProperty('--board-ar', `${boardAR}`);
  const stageLeft = LG / (1 + LG + RG);
  const stageTop = TG / (1 + TG + BG);
  const stageW = 1 / (1 + LG + RG);
  const stageH = 1 / (1 + TG + BG);
  board.style.setProperty('--stage-left', (stageLeft * 100).toFixed(3) + '%');
  board.style.setProperty('--stage-top', (stageTop * 100).toFixed(3) + '%');
  board.style.setProperty('--stage-w', (stageW * 100).toFixed(3) + '%');
  board.style.setProperty('--stage-h', (stageH * 100).toFixed(3) + '%');

  dotsSvg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  dotsSvg.setAttribute('preserveAspectRatio', 'xMidYMid slice');
  linesSvg.setAttribute('viewBox', `${-LG} ${-TG} ${1 + LG + RG} ${1 + TG + BG}`);
  linesSvg.setAttribute('preserveAspectRatio', 'none');

  const zones = (cfg.zones || []).map((z) => Object.assign({}, z));
  const calloutZones = zones.filter((z) => z.kind !== 'pill' && z.anchor && z.bubble);
  const glowZone = zones.find((z) => z.id === 'glow' || z.kind === 'pill') || null;
  const byId = (id) => zones.find((z) => z.id === id);
  const els = {};
  let selected = null;
  let revealTl = null;

  let showAfter = true;
  function render() { ctx.globalAlpha = 1; ctx.drawImage(base, 0, 0, W, H); }

  const isMobileLayout = () => window.matchMedia('(max-width:860px)').matches;
  function sizeBubbles() {
    const r = stage.getBoundingClientRect();
    if (!r.width) return;
    board.style.setProperty('--bubble-px', Math.round(r.width * 0.24) + 'px');
    if (typeof clampCallouts === 'function') clampCallouts();
  }
  sizeBubbles();
  window.addEventListener('resize', sizeBubbles);

  // ---- clip player ----
  const clipCfg = cfg.clips || {};
  const CROSS = (clipCfg.crossfadeMs || 250) / 1000;
  const clipLayer = $('clipLayer');
  const clipVideos = {};
  let currentVid = null;
  let clipMode = 'still';
  let restLoops = 0;
  let varietyIndex = 0;
  let hoverClipTimer = null;
  let clipsFrozen = false;
  let restFlip = false;

  const isiOS = /iP(ad|hone|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

  function makeClipVideo(id, src, webm, preload) {
    if (clipVideos[id]) return clipVideos[id];
    const v = document.createElement('video');
    // Attributes must be set before src/source so iOS treats this as muted inline autoplay.
    v.muted = true; v.defaultMuted = true;
    v.playsInline = true; v.webkitPlaysInline = true; v.loop = false;
    v.preload = preload || 'metadata';
    v.setAttribute('muted', '');
    v.setAttribute('playsinline', '');
    v.setAttribute('webkit-playsinline', '');
    v.setAttribute('preload', v.preload);
    // Only the opener (and the idle loop) may autoplay. Zone clips must wait for a tap
    // so iOS keeps the user-gesture and so they do not all start hidden in the background.
    const canAutoplay = (id === 'intro');
    v.autoplay = canAutoplay;
    if (canAutoplay) v.setAttribute('autoplay', '');
    v.setAttribute('data-clip', id);
    if (id === 'intro' && clipCfg.intro && clipCfg.intro.poster) v.setAttribute('poster', clipCfg.intro.poster);
    // MP4 first: iOS cannot play WebM and may stall if it is the first source.
    if (src) {
      const sMp4 = document.createElement('source'); sMp4.src = src; sMp4.type = 'video/mp4';
      v.appendChild(sMp4);
    }
    if (webm && !isiOS) {
      const sWebm = document.createElement('source'); sWebm.src = webm; sWebm.type = 'video/webm';
      v.appendChild(sWebm);
    }
    if (!src && webm) v.src = webm;
    gsap.set(v, { opacity: 0 });
    if (clipLayer) clipLayer.appendChild(v);
    clipVideos[id] = v;
    return v;
  }

  const idleCfg = clipCfg.idle || null;
  const varietyClips = [];
  if (idleCfg && clipLayer && !reduceMotion) {
    makeClipVideo('resting-a', idleCfg.src, idleCfg.webm, 'auto');
    makeClipVideo('resting-b', idleCfg.src, idleCfg.webm, 'metadata');
    for (const c of (idleCfg.variety || [])) varietyClips.push(makeClipVideo(c.id, c.src, c.webm, 'metadata'));
  }
  for (const z of zones) {
    if (z.clip && clipLayer && !reduceMotion) makeClipVideo('zone-' + z.id, z.clip, z.clipWebm, 'metadata');
  }

  function fadeToClip(vid, { onEnded, duration } = {}) {
    if (!vid || reduceMotion || clipsFrozen) return;
    const dur = duration != null ? duration : CROSS;
    const prev = currentVid;
    currentVid = vid;
    try { if (vid.readyState >= 1 && vid.currentTime > 0.05) vid.currentTime = 0; } catch (e) {}
    // Call play() now so a tap's user-gesture is still valid on iOS (do not wait for loadeddata).
    const p = vid.play();
    if (p && p.catch) p.catch(() => {});
    gsap.to(vid, { opacity: 1, duration: dur, ease: 'sine.inOut', overwrite: true });
    if (prev && prev !== vid) {
      gsap.to(prev, { opacity: 0, duration: dur, ease: 'sine.inOut', overwrite: true, onComplete() {
        prev.pause();
        try { prev.currentTime = 0; } catch (e) {}
      }});
    }
    armClipEnded(vid, onEnded);
  }

  function clearEndedWatch(vid) {
    if (!vid) return;
    if (vid._endedCleanup) { vid._endedCleanup(); vid._endedCleanup = null; }
    vid.onended = null;
  }
  function armClipEnded(vid, fn) {
    clearEndedWatch(vid);
    if (!fn) return;
    let done = false;
    const go = () => {
      if (done || currentVid !== vid) return;
      done = true;
      clearEndedWatch(vid);
      fn();
    };
    vid.onended = go;
    const onEnd = () => go();
    const onTime = () => {
      const d = vid.duration;
      if (d && isFinite(d) && vid.currentTime >= d - 0.08) go();
    };
    let safety = null;
    const armSafety = () => {
      if (safety) clearTimeout(safety);
      const d = vid.duration;
      if (!(d && isFinite(d))) return;
      safety = setTimeout(() => { if (currentVid === vid && !vid.paused) go(); }, Math.max(0, (d - vid.currentTime) * 1000) + 280);
    };
    vid.addEventListener('ended', onEnd);
    vid.addEventListener('timeupdate', onTime);
    vid.addEventListener('loadedmetadata', armSafety);
    if (vid.readyState >= 1) armSafety();
    vid._endedCleanup = () => {
      vid.removeEventListener('ended', onEnd);
      vid.removeEventListener('timeupdate', onTime);
      vid.removeEventListener('loadedmetadata', armSafety);
      if (safety) clearTimeout(safety);
      vid.onended = null;
    };
  }

  function playResting(duration) {
    if (!idleCfg || reduceMotion || clipsFrozen || !introDone) return;
    clipMode = 'idle';
    const vid = clipVideos[restFlip ? 'resting-b' : 'resting-a'];
    if (!vid) return;
    fadeToClip(vid, { duration, onEnded() {
      if (clipMode !== 'idle' || clipsFrozen) return;
      restLoops += 1;
      if (restLoops >= 2 && varietyClips.length) {
        restLoops = 0;
        const vv = varietyClips[varietyIndex++ % varietyClips.length];
        fadeToClip(vv, { onEnded() {
          if (clipMode !== 'idle' || clipsFrozen) return;
          restFlip = !restFlip; playResting();
        }});
      } else { restFlip = !restFlip; playResting(); }
    }});
  }
  function startIdleClips(duration) {
    if (reduceMotion || clipsFrozen || !idleCfg || !introDone) return;
    restLoops = 0; playResting(duration);
  }
  function playZoneClip(z) {
    if (reduceMotion || clipsFrozen || !introDone || !z || !z.clip) return;
    const vid = clipVideos['zone-' + z.id];
    if (!vid) return;
    if (clipMode === 'zone' && currentVid === vid && !vid.paused && !vid.ended) return;
    clipMode = 'zone';
    fadeToClip(vid, { onEnded() { if (!clipsFrozen) startIdleClips(); } });
  }
  function freezeClips() {
    clipsFrozen = true; clearTimeout(hoverClipTimer);
    for (const v of Object.values(clipVideos)) {
      v.pause(); gsap.to(v, { opacity: 0, duration: CROSS, overwrite: true });
    }
    currentVid = null; clipMode = 'still';
  }
  function unfreezeClips() {
    if (reduceMotion) return;
    clipsFrozen = false;
    if (!introDone) return;
    startIdleClips();
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { for (const v of Object.values(clipVideos)) v.pause(); }
    else if (!clipsFrozen && !reduceMotion && currentVid) currentVid.play().catch(() => {});
  });

  // ---- marble opener ----
  const introCfg = window.TF_EMBED ? null : (clipCfg.intro || null);
  const INTRO_CROSS = ((introCfg && introCfg.crossfadeMs) || 300) / 1000;
  let introDone = !introCfg || reduceMotion;
  let introPlaying = false;
  const introPoster = $('introPoster');
  if (introPoster && (reduceMotion || !introCfg)) introPoster.hidden = true;

  let waitingForGesture = false;
  let introFallbackTimer = null;
  function clearIntroFallback() {
    if (introFallbackTimer) { clearTimeout(introFallbackTimer); introFallbackTimer = null; }
  }
  function armIntroFallback(ms) {
    clearIntroFallback();
    introFallbackTimer = window.setTimeout(() => {
      if (!introDone) finishIntro();
    }, ms);
  }
  function setIntroLock(on) {
    document.body.classList.toggle('intro-lock', on);
    for (const z of zones) { if (els[z.id] && els[z.id].btn) els[z.id].btn.disabled = !!on; }
    const tv = $('toggleView'), rs = $('reset'), rp = $('replayIntro'), gp = $('glowPill');
    if (tv) tv.disabled = !!on;
    if (rs) rs.disabled = !!on;
    if (rp) rp.hidden = !!(on || !introCfg || reduceMotion);
    if (gp) gp.disabled = !!on;
  }
  function hideIntroHint() { const hint = $('introHint'); if (hint) hint.hidden = true; }
  function awaitIntroGesture() {
    // play() was blocked. Let the hint be tappable by clearing introPlaying,
    // and arm a short fallback so zone buttons never stay dead.
    waitingForGesture = true;
    introPlaying = false;
    armIntroFallback(2500);
    if (introPoster) gsap.set(introPoster, { opacity: 1 });
    const vid = clipVideos['intro'];
    if (vid) gsap.set(vid, { opacity: 0 });
    let hint = $('introHint');
    if (!hint) {
      hint = document.createElement('button');
      hint.id = 'introHint'; hint.type = 'button'; hint.className = 'intro-hint';
      hint.textContent = 'Tap to open';
      hint.addEventListener('click', (e) => { e.stopPropagation(); playIntro(); });
      stage.appendChild(hint);
    }
    hint.hidden = false;
  }
  let onIntroFinished = null;
  function finishIntro() {
    if (!introPlaying && introDone) return;
    clearIntroFallback();
    waitingForGesture = false;
    introPlaying = false; introDone = true;
    document.body.classList.remove('intro-playing');
    document.documentElement.classList.remove('intro-pending', 'intro-started');
    hideIntroHint();
    const introVid = clipVideos['intro'];
    if (introVid && !introVid.paused) { try { introVid.pause(); } catch (e) {} }
    startIdleClips(INTRO_CROSS);
    if (introPoster) gsap.to(introPoster, { opacity: 0, duration: INTRO_CROSS, ease: 'sine.inOut', overwrite: true });
    revealIdle();
    setIntroLock(false);
    if (typeof onIntroFinished === 'function') onIntroFinished();
  }
  function playIntro() {
    if (reduceMotion || !introCfg) return;
    if (introPlaying && !waitingForGesture) return;
    waitingForGesture = false;
    clearTimeout(hoverClipTimer);
    clipMode = 'intro'; introPlaying = true; introDone = false;
    setIntroLock(true);
    armIntroFallback(8000);
    document.body.classList.add('intro-playing');
    hideIntroHint();
    selected = null;
    showInfo(null);
    setActive(null);
    hideCalloutsForReplay();
    const vid = clipVideos['intro'];
    if (!vid) { finishIntro(); return; }
    const prev = currentVid; currentVid = vid;
    const revealOpener = () => {
      if (!introPlaying || introDone) return;
      document.documentElement.classList.add('intro-started');
      gsap.to(vid, { opacity: 1, duration: 0.18, ease: 'sine.out', overwrite: true });
      if (prev && prev !== vid) {
        gsap.to(prev, { opacity: 0, duration: 0.2, ease: 'sine.out', overwrite: true, onComplete() { prev.pause(); } });
      }
      // Fade the marble poster only after the opener is actually painting frame 0.
      if (introPoster) gsap.to(introPoster, { opacity: 0, duration: 0.3, delay: 0.12, ease: 'sine.out', overwrite: true });
    };
    vid.addEventListener('playing', revealOpener, { once: true });
    const start = () => {
      if (!introPlaying || introDone) return;
      try { if (vid.readyState >= 1 && vid.currentTime > 0.04) vid.currentTime = 0; } catch (e) {}
      let p;
      try { p = vid.play(); } catch (err) { awaitIntroGesture(); return; }
      if (p && p.catch) p.catch(() => { if (!introDone) awaitIntroGesture(); });
    };
    // Play immediately to keep any user-gesture; also retry on canplay if needed.
    start();
    if (vid.readyState < 2) {
      vid.addEventListener('canplay', () => { if (introPlaying && vid.paused) start(); }, { once: true });
    }
    vid.onended = () => { if (currentVid === vid) finishIntro(); };
    vid.onerror = () => { if (!introDone) finishIntro(); };
    // If playback never actually starts, degrade instead of leaving buttons locked.
    window.setTimeout(() => {
      if (!introDone && (waitingForGesture || (vid.paused && vid.currentTime < 0.1))) {
        finishIntro();
      }
    }, 2500);
  }
  if (introCfg && clipLayer && !reduceMotion) {
    if (introPoster && introCfg.poster && !introPoster.getAttribute('src')) introPoster.src = introCfg.poster;
    makeClipVideo('intro', introCfg.src, introCfg.webm, 'auto');
    setIntroLock(true);
    armIntroFallback(8000);
    const startIfNeeded = () => { if (!introDone && !introPlaying && !waitingForGesture) playIntro(); };
    const ioTarget = document.querySelector('.stage-wrap') || board;
    const io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) { io.disconnect(); startIfNeeded(); }
    }, { threshold: 0.1, rootMargin: '80px' });
    io.observe(ioTarget);
    const r = ioTarget.getBoundingClientRect();
    if (r.bottom > 0 && r.top < (window.innerHeight || 1)) startIfNeeded();
    window.setTimeout(() => { io.disconnect(); startIfNeeded(); }, 1200);
  } else {
    setIntroLock(false);
  }

  // ---- callouts: dot, gold line, circular detail, live label ----
  const NS = 'http://www.w3.org/2000/svg';
  function leaderPoints(z) {
    const ax = z.anchor[0], ay = z.anchor[1];
    const bx = z.bubble[0], by = z.bubble[1];
    const r = z.bubbleR || 0.095;
    const dx = ax - bx, dy = ay - by;
    const len = Math.hypot(dx, dy) || 1;
    const attx = bx + (dx / len) * r, atty = by + (dy / len) * r;
    if (z.side === 'bottom' || Math.abs(ay - atty) < 0.02) return [[ax, ay], [attx, atty]];
    const midX = ax + (attx - ax) * 0.45;
    return [[ax, ay], [midX, atty], [attx, atty]];
  }
  function ptsToD(pts) {
    return pts.map((p, i) => `${i ? 'L' : 'M'} ${p[0].toFixed(4)} ${p[1].toFixed(4)}`).join(' ');
  }
  // Use SVG presentation attributes (not CSS px) so pathLength=1 dash math actually hides the stroke.
  function setLineOffset(path, offset, { opacity, duration, ease } = {}) {
    if (!path) return;
    path.setAttribute('pathLength', '1');
    path.setAttribute('stroke-dasharray', '1');
    const inst = !duration || reduceMotion;
    if (inst) {
      gsap.killTweensOf(path);
      path.setAttribute('stroke-dashoffset', String(offset));
      if (opacity != null) gsap.set(path, { opacity });
      return;
    }
    const tween = { attr: { 'stroke-dashoffset': offset }, duration, ease: ease || 'power2.inOut', overwrite: true };
    if (opacity != null) tween.opacity = opacity;
    gsap.to(path, tween);
  }

  function syncLeaders() {
    if (!isMobileLayout()) {
      linesSvg.setAttribute('viewBox', `${-LG} ${-TG} ${1 + LG + RG} ${1 + TG + BG}`);
      linesSvg.setAttribute('preserveAspectRatio', 'none');
      for (const z of calloutZones) {
        if (!els[z.id] || !els[z.id].path) continue;
        const d = ptsToD(leaderPoints(z));
        els[z.id].path.setAttribute('d', d);
        if (els[z.id].hitPath) els[z.id].hitPath.setAttribute('d', d);
      }
      return;
    }
    const br = board.getBoundingClientRect();
    if (!br.width || !br.height) return;
    linesSvg.setAttribute('viewBox', `0 0 ${br.width} ${br.height}`);
    linesSvg.setAttribute('preserveAspectRatio', 'none');
    const sr = stage.getBoundingClientRect();
    for (const z of calloutZones) {
      const e = els[z.id]; if (!e || !e.path) continue;
      const ax = (sr.left - br.left) + z.anchor[0] * sr.width;
      const ay = (sr.top - br.top) + z.anchor[1] * sr.height;
      let pts = [[ax, ay], [ax, ay]];
      if (e.callout && e.callout.classList.contains('is-revealed') && e.img) {
        const ir = e.img.getBoundingClientRect();
        if (ir.width) {
          const cx = ir.left + ir.width / 2 - br.left;
          const cy = ir.top + 1 - br.top;
          const midY = ay + (cy - ay) * 0.55;
          pts = [[ax, ay], [ax, midY], [cx, cy]];
        }
      }
      const d = ptsToD(pts);
      e.path.setAttribute('d', d);
      if (e.hitPath) e.hitPath.setAttribute('d', d);
    }
  }

  function placeCallout(btn, z) {
    btn.style.left = ((LG + z.bubble[0]) / (1 + LG + RG) * 100).toFixed(3) + '%';
    btn.style.top = ((TG + z.bubble[1]) / (1 + TG + BG) * 100).toFixed(3) + '%';
  }

  function clampCallouts() {
    if (window.TF_EMBED && !isMobileLayout() && window.tfPlaceCallouts) {
      window.tfPlaceCallouts();
      return;
    }
    if (isMobileLayout()) {
      for (const z of calloutZones) {
        const e = els[z.id];
        if (e && e.callout) placeCallout(e.callout, z);
      }
      return;
    }
    const stageR = stage.getBoundingClientRect();
    const boardR = board.getBoundingClientRect();
    if (!stageR.width || !boardR.width) return;
    const pad = 6;
    // Keep every detail bubble + label inside the viewport and not below the face image.
    const maxBottom = Math.min(stageR.bottom, window.innerHeight - pad, boardR.bottom - pad);
    const minTop = Math.max(pad, boardR.top + pad);
    const minLeft = Math.max(pad, boardR.left + pad);
    const maxRight = Math.min(window.innerWidth - pad, boardR.right - pad);
    for (const z of calloutZones) {
      const e = els[z.id];
      if (!e || !e.callout) continue;
      placeCallout(e.callout, z);
    }
    for (const z of calloutZones) {
      const e = els[z.id];
      if (!e || !e.callout) continue;
      const imgR = (e.img || e.callout).getBoundingClientRect();
      const labR = e.lab ? e.lab.getBoundingClientRect() : imgR;
      if (!imgR.width && !labR.width) continue;
      const top = Math.min(imgR.top, labR.top);
      const bottom = Math.max(imgR.bottom, labR.bottom);
      const left = Math.min(imgR.left, labR.left);
      const right = Math.max(imgR.right, labR.right);
      let dx = 0, dy = 0;
      if (bottom > maxBottom) dy = maxBottom - bottom;
      if (top + dy < minTop) dy = minTop - top;
      if (left < minLeft) dx = minLeft - left;
      if (right + dx > maxRight) dx = maxRight - right;
      if (left + dx < minLeft) dx = minLeft - left;
      if (!dx && !dy) continue;
      const cx = (parseFloat(e.callout.style.left) / 100) * boardR.width + dx;
      const cy = (parseFloat(e.callout.style.top) / 100) * boardR.height + dy;
      e.callout.style.left = (cx / boardR.width * 100).toFixed(3) + '%';
      e.callout.style.top = (cy / boardR.height * 100).toFixed(3) + '%';
    }
  }

  const HIT_R = Math.max(22, W * 0.028);
  for (const z of calloutZones) {
    const g = document.createElementNS(NS, 'g');
    g.setAttribute('data-id', z.id);
    g.setAttribute('class', 'anchor-g');
    const cx = z.anchor[0] * W, cy = z.anchor[1] * H;
    const hit = document.createElementNS(NS, 'circle');
    hit.setAttribute('class', 'anchor-hit');
    hit.setAttribute('cx', cx.toFixed(1)); hit.setAttribute('cy', cy.toFixed(1));
    hit.setAttribute('r', HIT_R.toFixed(1));
    const ring = document.createElementNS(NS, 'circle');
    ring.setAttribute('class', 'anchor-ring');
    ring.setAttribute('cx', cx.toFixed(1)); ring.setAttribute('cy', cy.toFixed(1));
    ring.setAttribute('r', Math.max(7, W * 0.0095).toFixed(1));
    const core = document.createElementNS(NS, 'circle');
    core.setAttribute('class', 'anchor-core');
    core.setAttribute('cx', cx.toFixed(1)); core.setAttribute('cy', cy.toFixed(1));
    core.setAttribute('r', Math.max(3.2, W * 0.0038).toFixed(1));
    const halo = document.createElementNS(NS, 'circle');
    halo.setAttribute('class', 'anchor-halo');
    halo.setAttribute('cx', cx.toFixed(1)); halo.setAttribute('cy', cy.toFixed(1));
    const haloR0 = Math.max(8, W * 0.010);
    const haloR1 = Math.max(26, W * 0.034);
    halo.setAttribute('r', haloR0.toFixed(1));
    halo.dataset.r0 = haloR0.toFixed(1);
    halo.dataset.r1 = haloR1.toFixed(1);
    g.append(hit, halo, ring, core);
    dotsSvg.appendChild(g);

    const dStr = ptsToD(leaderPoints(z));
    const hitPath = document.createElementNS(NS, 'path');
    hitPath.setAttribute('data-id', z.id);
    hitPath.setAttribute('d', dStr);
    hitPath.setAttribute('class', 'leader-hit');
    const path = document.createElementNS(NS, 'path');
    path.setAttribute('data-id', z.id);
    path.setAttribute('d', dStr);
    path.setAttribute('class', 'leader');
    path.setAttribute('pathLength', '1');
    path.setAttribute('stroke-dasharray', '1');
    path.setAttribute('stroke-dashoffset', '1');
    gsap.set(path, { opacity: 0 });
    hitPath.style.pointerEvents = 'none';
    linesSvg.appendChild(hitPath);
    linesSvg.appendChild(path);

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'callout';
    btn.dataset.id = z.id;
    btn.dataset.labelPos = z.labelPos || 'below';
    placeCallout(btn, z);
    if ((z.bubbleR || 0.095) < 0.09) btn.classList.add('is-sm');
    btn.setAttribute('aria-label', z.label);
    const img = document.createElement('img');
    img.className = 'callout-img';
    img.src = z.circle; img.alt = ''; img.width = 256; img.height = 256;
    img.decoding = 'async'; img.loading = 'eager';
    const lab = document.createElement('span');
    lab.className = 'callout-label';
    const lines = z.labelLines || [z.label];
    lab.innerHTML = lines.map((t) => escapeHtml(t)).join('<br>');
    btn.append(img, lab);
    calloutsEl.appendChild(btn);

    els[z.id] = { g, path, hitPath, callout: btn, ring, core, halo, img, lab };
  }
  function escapeHtml(s) {
    return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
  }

  // CSS for slightly smaller lip circles
  const sm = document.createElement('style');
  sm.textContent = '.callout.is-sm{--bubble-scale:.86}.callout.is-sm .callout-img{width:calc(var(--bubble-px,108px) * .86);height:calc(var(--bubble-px,108px) * .86)}';
  document.head.appendChild(sm);

  for (const z of zones) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'zone-btn'; b.dataset.id = z.id; b.textContent = z.label;
    b.setAttribute('aria-pressed', 'false');
    if (z.inactive) { b.classList.add('is-inactive'); b.setAttribute('aria-disabled', 'true'); }
    b.addEventListener('click', () => selectZone(z));
    list.appendChild(b);
    els[z.id] = Object.assign(els[z.id] || {}, { btn: b });
  }
  const glowPill = $('glowPill');
  if (glowZone && glowPill) {
    glowPill.hidden = false;
    glowPill.textContent = glowZone.label;
    glowPill.addEventListener('click', () => selectZone(glowZone));
    els[glowZone.id] = Object.assign(els[glowZone.id] || {}, { pill: glowPill });
  }
  if (!introDone) setIntroLock(true);

  function placeZoneList() {
    const slot = $('zoneSlot');
    const panel = $('zoneSlotPanel');
    if (!slot || !panel || !list) return;
    if (isMobileLayout()) {
      if (list.parentElement !== slot) slot.appendChild(list);
    } else if (list.parentElement !== panel) {
      panel.appendChild(list);
    }
    if (window.TF_EMBED && slot) {
      // homepage embed on phones: area buttons sit directly under the face, the close up circle goes below them
      const cwrap = board.querySelector(':scope > .callouts');
      if (isMobileLayout() && cwrap) board.insertBefore(slot, cwrap);
      else if (!isMobileLayout() && slot.previousElementSibling !== board) board.parentElement.insertBefore(slot, board.nextSibling);
    }
  }
  placeZoneList();
  syncLeaders();
  const mqMobile = window.matchMedia('(max-width:860px)');
  const onLayoutChange = () => { placeZoneList(); syncLeaders(); sizeBubbles(); clampCallouts(); };
  if (mqMobile.addEventListener) mqMobile.addEventListener('change', onLayoutChange);
  else if (mqMobile.addListener) mqMobile.addListener(onLayoutChange);
  window.addEventListener('resize', onLayoutChange);

  function setActive(z) {
    for (const o of zones) {
      const e = els[o.id] || {};
      const on = !!(z && o === z);
      if (e.btn) { e.btn.classList.toggle('is-on', on); e.btn.classList.toggle('hover', on); }
      if (e.pill) e.pill.classList.toggle('is-on', on);
    }
  }

  function showInfo(z) {
    $('infoKicker').textContent = z ? (z.service || z.label) : 'VS Med Spa';
    $('infoTitle').textContent = z ? z.label : 'Select an area';
    const meta = $('infoMeta');
    if (z && z.kind === 'pill') {
      meta.hidden = false; meta.textContent = 'Whole face pass';
    } else {
      meta.hidden = true; meta.textContent = '';
    }
    $('infoText').textContent = z ? z.description : 'Choose an area to see its close up and a short description of the treatment VS Med Spa offers there.';
    const a = $('infoBook'); a.hidden = !z; a.href = z?.bookUrl || cfg.bookUrl || '#';
    const box = $('info');
    const fig = $('infoBa');
    const img = $('infoBaImg');
    const hasBa = !!(z && z.ba);
    if (box) box.classList.toggle('has-ba', hasBa);
    if (fig && img) {
      if (hasBa) {
        img.src = z.ba;
        img.alt = z.baAlt || (z.label + ' before and after, a real VS Med Spas patient');
        fig.hidden = false;
      } else {
        img.removeAttribute('src');
        img.alt = '';
        fig.hidden = true;
      }
    }
    scheduleTextOverflowHint();
  }

  function updateTextOverflowHint() {
    const text = $('infoText');
    const copy = document.querySelector('.info-copy');
    if (!text || !copy) return;
    const overflowing = text.scrollHeight > text.clientHeight + 1;
    const atEnd = !overflowing || (text.scrollTop + text.clientHeight >= text.scrollHeight - 2);
    const atStart = text.scrollTop <= 1;
    copy.classList.toggle('is-overflowing', overflowing);
    copy.classList.toggle('is-at-end', atEnd);
    copy.classList.toggle('is-at-start', atStart);
  }
  function scheduleTextOverflowHint() {
    requestAnimationFrame(() => {
      updateTextOverflowHint();
      requestAnimationFrame(updateTextOverflowHint);
    });
  }

  function idleDotOp() {
    return 0; // no permanent dots on the face
  }

  function hideFaceDetail(exceptId, { instant } = {}) {
    const dur = (instant || reduceMotion) ? 0 : 0.26;
    for (const z of calloutZones) {
      if (exceptId && z.id === exceptId) continue;
      const e = els[z.id]; if (!e) continue;
      if (e.callout) e.callout.classList.remove('is-on');
      if (e.path) e.path.classList.remove('is-on');
      if (e.g) { e.g.classList.remove('is-on'); e.g.classList.remove('is-hover'); }
      if (e.hitPath) e.hitPath.style.pointerEvents = 'none';
      const targets = [e.callout, e.path, e.halo, e.ring, e.core, e.img, e.lab].filter(Boolean);
      gsap.killTweensOf(targets);
      const op = idleDotOp();
      if (dur === 0) {
        if (e.callout) { gsap.set(e.callout, { opacity: 0 }); e.callout.classList.remove('is-revealed'); }
        if (e.img) gsap.set(e.img, { opacity: 0, scale: 1 });
        if (e.lab) gsap.set(e.lab, { opacity: 0, scale: 1 });
        if (e.path) setLineOffset(e.path, 1, { opacity: 0 });
        if (e.halo) gsap.set(e.halo, { opacity: 0 });
        if (e.ring) gsap.set(e.ring, { opacity: op * 0.85 });
        if (e.core) gsap.set(e.core, { opacity: op });
      } else {
        gsap.to(e.callout, { opacity: 0, duration: dur, ease: 'sine.in', onComplete: () => e.callout && e.callout.classList.remove('is-revealed') });
        if (e.img) gsap.to(e.img, { opacity: 0, duration: dur, ease: 'sine.in' });
        if (e.lab) gsap.to(e.lab, { opacity: 0, duration: dur, ease: 'sine.in' });
        if (e.path) setLineOffset(e.path, 1, { opacity: 0, duration: dur, ease: 'power2.in' });
        if (e.halo) gsap.to(e.halo, { opacity: 0, duration: dur * 0.7 });
        if (e.ring) gsap.to(e.ring, { opacity: op * 0.85, duration: dur });
        if (e.core) gsap.to(e.core, { opacity: op, duration: dur });
      }
    }
  }

  function playReveal(z, prev) {
    if (revealTl) { revealTl.kill(); revealTl = null; }
    const switching = !!(prev && prev !== z);
    hideFaceDetail(z && z.kind !== 'pill' ? z.id : null, { instant: reduceMotion || !switching });

    if (!z || z.kind === 'pill' || !z.anchor || !els[z.id] || !els[z.id].callout) {
      showInfo(z || null);
      return;
    }

    const e = els[z.id];
    if (reduceMotion) {
      e.callout.classList.add('is-revealed');
      gsap.set(e.callout, { opacity: 1 });
      if (e.img) gsap.set(e.img, { opacity: 1, scale: 1 });
      if (e.lab) gsap.set(e.lab, { opacity: 1, scale: 1 });
      syncLeaders();
      if (e.path) {
        e.path.classList.add('is-on');
        setLineOffset(e.path, 0, { opacity: 1 });
      }
      if (e.hitPath) e.hitPath.style.pointerEvents = 'stroke';
      if (e.g) e.g.classList.add('is-on');
      if (e.ring) gsap.set(e.ring, { opacity: 1 });
      if (e.core) gsap.set(e.core, { opacity: 1 });
      showInfo(z);
      return;
    }

    const hideWait = switching ? 0.22 : 0;
    const tl = gsap.timeline({ defaults: { ease: 'sine.out' } });
    revealTl = tl;
    tl.addLabel('start', hideWait);

    // Reserve layout space for the bubble (opacity 0) so a mobile line can aim at it.
    tl.add(() => {
      e.callout.classList.add('is-revealed');
      gsap.set(e.callout, { opacity: 0 });
      if (e.img) gsap.set(e.img, { opacity: 0, scale: 0.88 });
      if (e.lab) gsap.set(e.lab, { opacity: 0, scale: 0.94 });
      syncLeaders();
    }, 'start');

    // 1) Anchor glows (gold pulse)
    tl.add(() => { if (e.g) e.g.classList.add('is-on'); }, 'start');
    if (e.ring) tl.fromTo(e.ring, { opacity: Math.max(idleDotOp() * 0.85, 0.35) }, { opacity: 1, duration: 0.22 }, 'start');
    if (e.core) tl.fromTo(e.core, { opacity: Math.max(idleDotOp(), 0.4) }, { opacity: 1, duration: 0.22 }, 'start');
    if (e.halo) {
      const r0 = parseFloat(e.halo.dataset.r0);
      const r1 = parseFloat(e.halo.dataset.r1);
      tl.fromTo(e.halo, { attr: { r: r0 }, opacity: 0.9 }, { attr: { r: r1 }, opacity: 0, duration: 0.7, ease: 'power2.out' }, 'start');
      tl.fromTo(e.halo, { attr: { r: r0 }, opacity: 0.5 }, { attr: { r: r1 }, opacity: 0, duration: 0.62, ease: 'power2.out' }, 'start+=0.28');
    }

    // 2) Gold line glows and draws outward from the face
    if (e.path) {
      tl.add(() => {
        syncLeaders();
        e.path.classList.add('is-on');
        e.path.setAttribute('pathLength', '1');
        e.path.setAttribute('stroke-dasharray', '1');
        e.path.setAttribute('stroke-dashoffset', '1');
        gsap.set(e.path, { opacity: 1 });
        if (e.hitPath) e.hitPath.style.pointerEvents = 'stroke';
      }, 'start+=0.18');
      tl.fromTo(e.path, { attr: { 'stroke-dashoffset': 1 } }, { attr: { 'stroke-dashoffset': 0 }, duration: 0.58, ease: 'power2.inOut' }, 'start+=0.18');
    }

    // 3) Detail bubble (circle + label) last, with the area's name + description
    tl.add(() => {
      e.callout.classList.add('is-revealed');
      showInfo(z);
    }, 'start+=0.72');
    tl.fromTo(e.callout, { opacity: 0 }, { opacity: 1, duration: 0.4 }, 'start+=0.72');
    if (e.img) tl.fromTo(e.img, { opacity: 0, scale: 0.88 }, { opacity: 1, scale: 1, duration: 0.42, ease: 'power2.out', transformOrigin: '50% 50%' }, 'start+=0.72');
    if (e.lab) tl.fromTo(e.lab, { opacity: 0, scale: 0.94 }, { opacity: 1, scale: 1, duration: 0.38, ease: 'power2.out', transformOrigin: '50% 50%' }, 'start+=0.78');
  }

  const DEFAULT_ZONE_ID = 'forehead_wrinkles';
  const LOAD_DEFAULT_ZONE_ID = 'glow'; // default selected tab on load
  function selectZone(z, opts) {
    const playClip = !opts || opts.playClip !== false;
    const allowToggle = !opts || opts.allowToggle !== false;
    if (z && z.inactive) return; // inactive zone: tapping does nothing and keeps the current selection
    if (!introDone || introPlaying || waitingForGesture) finishIntro();
    if (!introDone) return;
    if (allowToggle && z && selected === z) z = null; // toggle off
    // Keep the detail panel filled: falling back to Forehead Wrinkles does not auto-play its clip.
    let useClip = playClip;
    if (!z) {
      z = byId(DEFAULT_ZONE_ID) || null;
      useClip = false;
    }
    const prev = selected;
    selected = z || null;
    setActive(selected);
    for (const o of zones) {
      if (els[o.id] && els[o.id].btn) els[o.id].btn.setAttribute('aria-pressed', String(o === selected));
    }
    clearTimeout(hoverClipTimer);
    showInfo(selected);
    if (selected && useClip && !selected.clip && clipMode === 'zone') startIdleClips(); // zone without a clip: stop the previous tab's clip
    else if (selected && useClip) playZoneClip(selected);
    else startIdleClips();
    playReveal(selected, prev);
  }
  function applyDefaultZone() {
    const z = byId(LOAD_DEFAULT_ZONE_ID) || byId(DEFAULT_ZONE_ID);
    if (!z || !introDone) return;
    selectZone(z, { playClip: false, allowToggle: false });
  }

  function bindCallout(el, z) {
    if (!el) return;
    el.addEventListener('click', (ev) => { ev.preventDefault(); selectZone(z); });
  }
  // Inactive tabs stay tappable targets even when a selected zone's leader hit line lies over the tab row:
  // a tap inside an inactive tab does nothing and keeps the current selection.
  document.addEventListener('click', (ev) => {
    for (const z of zones) {
      const b = z.inactive && els[z.id] && els[z.id].btn;
      if (!b || !b.getClientRects().length) continue;
      const r = b.getBoundingClientRect();
      if (ev.clientX >= r.left && ev.clientX <= r.right && ev.clientY >= r.top && ev.clientY <= r.bottom) {
        ev.preventDefault(); ev.stopPropagation(); return;
      }
    }
  }, true);
  for (const z of calloutZones) {
    const e = els[z.id];
    bindCallout(e.callout, z);
    bindCallout(e.path, z);
    bindCallout(e.hitPath, z);
    bindCallout(e.g, z);
    if (e.g) {
      e.g.addEventListener('mouseenter', () => {
        if (!introDone || introPlaying) return;
        e.g.classList.add('is-hover');
      });
      e.g.addEventListener('mouseleave', () => e.g.classList.remove('is-hover'));
    }
  }

  function hideCalloutsForReplay() {
    if (revealTl) { revealTl.kill(); revealTl = null; }
    selected = null;
    setActive(null);
    showInfo(null);
    for (const z of zones) {
      if (els[z.id] && els[z.id].btn) els[z.id].btn.setAttribute('aria-pressed', 'false');
    }
    gsap.killTweensOf('.callout, .glow-pill, .anchor-ring, .anchor-core, .anchor-halo, .callout-img, .callout-label, #calloutLines path.leader');
    gsap.set('.callout, .glow-pill, .anchor-ring, .anchor-core, .anchor-halo', { opacity: 0 });
    document.querySelectorAll('.callout').forEach((c) => c.classList.remove('is-revealed', 'is-on'));
    document.querySelectorAll('.anchor-g').forEach((g) => g.classList.remove('is-on', 'is-hover'));
    linesSvg.querySelectorAll('path.leader').forEach((p) => {
      p.classList.remove('is-on');
      setLineOffset(p, 1, { opacity: 0 });
    });
    linesSvg.querySelectorAll('path.leader-hit').forEach((p) => { p.style.pointerEvents = 'none'; });
  }

  function revealIdle() {
    // After the opener: subtle dots + Skin Glow pill only. No lines, circles, or labels.
    const op = 0; // no resting dots; anchor only shows when an area is selected
    if (reduceMotion) {
      gsap.set('.glow-pill', { opacity: 1 });
      gsap.set('.anchor-core', { opacity: op });
      gsap.set('.anchor-ring', { opacity: op * 0.85 });
      return;
    }
    gsap.to('.anchor-core', { opacity: op, duration: 0.35, stagger: 0.03, ease: 'sine.out', overwrite: true });
    gsap.to('.anchor-ring', { opacity: op * 0.85, duration: 0.35, stagger: 0.03, ease: 'sine.out', overwrite: true });
    gsap.to('.glow-pill', { opacity: 1, duration: 0.4, delay: 0.15, ease: 'sine.out', overwrite: true });
  }
  const revealCallouts = revealIdle;
  if (introDone) revealIdle();

  function setView(after) {
    showAfter = after; render();
    const badgeEl = $('viewBadge');
    if (badgeEl) badgeEl.textContent = after ? 'After' : 'Before';
    const tgl = $('toggleView');
    if (tgl) { tgl.textContent = after ? 'Show Before' : 'Show After'; tgl.setAttribute('aria-pressed', String(!after)); }
    if (after) unfreezeClips(); else freezeClips();
  }
  const toggleViewBtn = $('toggleView');
  if (toggleViewBtn) toggleViewBtn.addEventListener('click', () => setView(!showAfter));

  const replayBtn = $('replayIntro');
  if (replayBtn) replayBtn.addEventListener('click', () => playIntro());

  $('reset').addEventListener('click', () => {
    if (!introDone || introPlaying || waitingForGesture) finishIntro();
    if (!introDone) return;
    clearTimeout(hoverClipTimer);
    setView(true);
    applyDefaultZone();
  });

  function alignPanelToFace() {
    const panel = document.querySelector('.panel');
    const hero = document.querySelector('.hero');
    const wrap = document.querySelector('.stage-wrap');
    if (!panel || !hero || !stage || !wrap) return;
    if (isMobileLayout()) {
      panel.style.marginTop = '';
      panel.style.height = '';
      panel.style.alignSelf = '';
      hero.style.removeProperty('--face-top');
      hero.style.removeProperty('--face-height');
      hero.style.removeProperty('--ba-size');
      return;
    }
    // stage-wrap and the panel are sibling grid cells, so wrap.top is the panel's
    // natural top. Offset by the face (stage) inset inside the board — not hero.top,
    // which would double-count hero padding.
    const stageR = stage.getBoundingClientRect();
    const wrapR = wrap.getBoundingClientRect();
    const top = Math.max(0, Math.round(stageR.top - wrapR.top));
    const height = Math.max(0, Math.round(stageR.height));
    hero.style.setProperty('--face-top', top + 'px');
    hero.style.setProperty('--face-height', height + 'px');
    panel.style.marginTop = top + 'px';
    panel.style.height = height + 'px';
    panel.style.alignSelf = 'start';
    const info = document.getElementById('info');
    const infoH = info ? Math.floor(info.getBoundingClientRect().height) : 0;
    const target = Math.round(stageR.height * 0.65);
    const ba = Math.max(72, infoH > 8 ? Math.min(target, infoH) : target);
    hero.style.setProperty('--ba-size', ba + 'px');
    clampCallouts();
    scheduleTextOverflowHint();
  }
  const infoTextEl = $('infoText');
  if (infoTextEl) infoTextEl.addEventListener('scroll', updateTextOverflowHint, { passive: true });
  sizeBubbles();
  alignPanelToFace();
  window.addEventListener('resize', () => { alignPanelToFace(); scheduleTextOverflowHint(); });
  if (window.ResizeObserver) {
    const ro = new ResizeObserver(() => alignPanelToFace());
    ro.observe(board);
    ro.observe(stage);
  }
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { alignPanelToFace(); scheduleTextOverflowHint(); });

  render(); setView(true);
  onIntroFinished = applyDefaultZone;
  if (introDone) applyDefaultZone();
  requestAnimationFrame(alignPanelToFace);
  window.__treatFace = {
    zones, select: (id) => selectZone(byId(id)), setView, cfg, imagePath,
    playClip: (id) => playZoneClip(byId(id)), startIdle: startIdleClips,
    playIntro, finishIntro, revealCallouts, revealIdle, playReveal: (id) => selectZone(byId(id)),
    introState: () => ({ done: introDone, playing: introPlaying, waitingForGesture, locked: document.body.classList.contains('intro-lock') }),
    introVid: () => clipVideos['intro'],
    anchors: Object.fromEntries(calloutZones.map((z) => [z.id, z.anchor])),
    applyDefaultZone, alignPanelToFace, updateTextOverflowHint, clampCallouts
  };
})();

/* Dec 19: every Muse clip stays muted. If anything turns the sound on, it is muted again right away. */
(function () {
  function lock(v) {
    if (!v || v.tagName !== 'VIDEO') return;
    if (!v.muted) v.muted = true;
    if (!v.defaultMuted) v.defaultMuted = true;
    if (!v.hasAttribute('muted')) v.setAttribute('muted', '');
    if (v.volume !== 0) v.volume = 0;
  }
  function lockAll() { document.querySelectorAll('video').forEach(lock); }
  document.addEventListener('volumechange', function (e) { lock(e.target); }, true);
  document.addEventListener('play', function (e) { lock(e.target); }, true);
  document.addEventListener('playing', function (e) { lock(e.target); }, true);
  if (window.MutationObserver) {
    new MutationObserver(function (ms) {
      ms.forEach(function (m) {
        [].slice.call(m.addedNodes).forEach(function (n) {
          if (n.nodeType !== 1) return;
          if (n.tagName === 'VIDEO') lock(n);
          else if (n.querySelectorAll) n.querySelectorAll('video').forEach(lock);
        });
      });
    }).observe(document.documentElement, { childList: true, subtree: true });
  }
  lockAll();
  window.addEventListener('load', lockAll);
})();
