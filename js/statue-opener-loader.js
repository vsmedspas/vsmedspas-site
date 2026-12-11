/* Loader for the VS Med Spa statue break-out opener (v4, 20 s clip). Classic script, goes in <head>.
   Decides BEFORE first paint whether the opener plays, hides the real page, builds the overlay (#sop), then loads the
   three.js module js/statue-opener.js. Once per session (sessionStorage vs-statue-played); ?preloader=force replays;
   ?preloader=skip, #hash links and prefers-reduced-motion skip it. */
(function () {
  'use strict';
  var d = document.documentElement, q = new URLSearchParams(location.search);
  var KEY = 'vs-statue-played';
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var force = q.get('preloader') === 'force';
  var played = false; try { played = sessionStorage.getItem(KEY) === '1'; } catch (e) {}
  if (reduce || q.get('preloader') === 'skip' || (played && !force) || location.hash.length > 1) return;
  var self = document.currentScript.src;
  d.classList.add('sop-on', 'vslock');                 // vslock: the site's own join popup waits
  try { history.scrollRestoration = 'manual'; } catch (e) {}
  function release() {
    d.classList.remove('sop-on', 'vslock');
    var o = document.getElementById('sop'); if (o) o.remove();
  }
  function build() {
    if (document.getElementById('sop')) return;
    var o = document.createElement('div'); o.id = 'sop'; o.setAttribute('aria-hidden', 'true');
    var portrait = window.innerWidth / window.innerHeight < 0.9;   // same choice as js/statue-opener.js
    var still = new URL('../assets/statue-opener/' + (portrait ? 'statue-tall.webp' : 'statue-wide.webp'), self).href;
    var clip = new URL('../assets/statue-opener/' + (portrait ? 'reveal-tall.mp4' : 'reveal-wide.mp4'), self).href;
    var pre = document.createElement('link'); pre.rel = 'preload'; pre.as = 'image'; pre.href = still; document.head.appendChild(pre);
    o.innerHTML = '<video id="reveal" class="reveal on" poster="' + still + '" src="' + clip + '" muted playsinline preload="auto" disablepictureinpicture></video>' +
      '<div id="veil" class="veil"></div><div id="scrimB" class="scrim-b"></div><canvas id="gl"></canvas>' +
      '<div id="pre" class="pre"><div class="pre-hud"><div class="pre-count"><span id="count">00</span></div>' +
      '<div class="pre-load"><span class="pre-load-word" id="loadWord" data-text="Loading">Loading</span><span class="pre-load-line"><i id="loadBar"></i></span></div></div>' +
      '<button type="button" class="pre-skip" id="skip">Skip</button></div>' +
      '<p class="sop-tagline"><span>Discover</span> <span>a new</span> <span>you</span></p><div id="sopWhite"></div>';
    document.body.appendChild(o);
    var im = document.createElement('script'); im.type = 'importmap';
    im.textContent = JSON.stringify({ imports: { three: new URL('vendor/three.module.min.js', self).href } });
    document.head.appendChild(im);
    var g = document.createElement('script'); g.src = new URL('vendor/gsap.min.js', self).href;
    g.onload = function () {
      var m = document.createElement('script'); m.type = 'module';
      m.src = new URL('statue-opener.js', self).href;
      m.onerror = release;
      document.head.appendChild(m);
    };
    g.onerror = release;
    document.head.appendChild(g);
    return;
    var m = document.createElement('script'); m.type = 'module';
    m.src = new URL('statue-opener.js', self).href;
    m.onerror = release;
    document.head.appendChild(m);
    setTimeout(function () { if (document.getElementById('sop') && !window.__intro) release(); }, 12000);   // failsafe
  }
  if (document.body) build(); else document.addEventListener('DOMContentLoaded', build);
})();
