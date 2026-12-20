(function(){
  // reveal on scroll — replays every time an element re-enters the viewport
  var els=[].slice.call(document.querySelectorAll('.rv,.rvi'));
  if('IntersectionObserver' in window){
    var io=new IntersectionObserver(function(es){es.forEach(function(e){
      if(e.isIntersecting){e.target.classList.add('in')}
    })},{threshold:0.12,rootMargin:'0px 0px -6% 0px'});
    els.forEach(function(el){io.observe(el)});
  } else els.forEach(function(el){el.classList.add('in')});

  // mobile nav
  var mn=document.querySelector('.mnav');
  document.querySelectorAll('[data-menu]').forEach(function(b){b.addEventListener('click',function(){
    var o=mn.classList.toggle('open');document.body.style.overflow=o?'hidden':'';b.setAttribute('aria-expanded',o)})});
  if(mn) mn.querySelectorAll('a').forEach(function(a){a.addEventListener('click',function(){mn.classList.remove('open');document.body.style.overflow=''})});

  // open top header Treatments menu for all /treatments links (Explore Treatments, View all treatments, etc.)
  var dd=document.querySelector('.nav .dd');
  function openHeaderTreatments(e){
    if(e){e.preventDefault();e.stopPropagation();}
    if(dd && dd.offsetParent!==null){
      dd.classList.add('open');
      var btn=dd.querySelector('button');
      if(btn){
        btn.setAttribute('aria-expanded','true');
        try{btn.focus({preventScroll:true})}catch(_){btn.focus()}
      }
    } else if(mn){
      mn.classList.add('open');
      document.body.style.overflow='hidden';
      var mt=mn.querySelector('.mtog'), ms=mn.querySelector('.msub');
      if(ms) ms.classList.add('open');
      if(mt) mt.setAttribute('aria-expanded','true');
    }
  }
  if(dd){
    var ddBtn=dd.querySelector('button');
    if(ddBtn){
      ddBtn.addEventListener('click',function(e){
        e.stopPropagation();
        var o=dd.classList.toggle('open');
        ddBtn.setAttribute('aria-expanded',String(o));
      });
    }
    document.addEventListener('click',function(e){
      if(dd.classList.contains('open') && !dd.contains(e.target)){
        dd.classList.remove('open');
        if(ddBtn) ddBtn.setAttribute('aria-expanded','false');
      }
    });
    document.addEventListener('keydown',function(e){
      if(e.key==='Escape' && dd.classList.contains('open')){
        dd.classList.remove('open');
        if(ddBtn) ddBtn.setAttribute('aria-expanded','false');
      }
    });
  }
  document.querySelectorAll('a[href="/treatments"],a[href="/treatments.html"],a[href="treatments.html"]').forEach(function(a){
    a.addEventListener('click',openHeaderTreatments);
  });


  // areas selector
  var stage=document.querySelector('.areas-stage');
  if(stage){
    var chips=[].slice.call(document.querySelectorAll('.chip')), selN=document.querySelector('[data-sel-n]'), selT=document.querySelector('[data-sel-t]'), selL=document.querySelector('[data-sel-l]');
    var imgs=stage.querySelectorAll('img');
    chips.forEach(function(c,i){c.addEventListener('click',function(){
      chips.forEach(function(x){x.classList.remove('on')});c.classList.add('on');
      stage.classList.add('swap');
      setTimeout(function(){var a=c.dataset.a.split('|');imgs[0].src=a[0];imgs[1].src=a[1];imgs[0].alt=c.dataset.t+' before and after';imgs[1].alt=c.dataset.t+' before and after';
        var rf=imgs[1].parentElement;if(c.dataset.v){rf.classList.add('vid');rf.setAttribute('data-video',c.dataset.v);rf.setAttribute('aria-label',c.dataset.t+' video, tap to play')}else{rf.classList.remove('vid');rf.removeAttribute('data-video');rf.removeAttribute('aria-label')}
        var lf=imgs[0].parentElement,lv=lf.querySelector('video');if(lv){if(c.dataset.vl){lf.classList.add('vid');lf.setAttribute('data-video',c.dataset.vl);lf.setAttribute('aria-label',c.dataset.t+' video, tap to play');lv.muted=true;lv.defaultMuted=true;lv.setAttribute('muted','');var lp=lv.play();if(lp&&lp.catch)lp.catch(function(){})}else{lf.classList.remove('vid');lf.removeAttribute('data-video');lf.removeAttribute('aria-label');lv.pause()}}
        selN.textContent=('0'+(i+1)).slice(-2);selT.textContent=c.dataset.t;selL.href=c.dataset.h;
        var done=0;[].forEach.call(imgs,function(im){if(im.complete){done++}else im.onload=function(){stage.classList.remove('swap')}});if(done===2)stage.classList.remove('swap');
        setTimeout(function(){stage.classList.remove('swap')},600)},300);
    })});
  }

  // results slider arrows
  document.querySelectorAll('.slider').forEach(function(s){
    var tr=s.querySelector('.slides');
    s.querySelectorAll('[data-dir]').forEach(function(b){b.addEventListener('click',function(){
      var w=tr.querySelector('.slide').getBoundingClientRect().width+24; tr.scrollBy({left:w*(+b.dataset.dir),behavior:'smooth'})})});
  });

  // experience videos: play only while visible
  var vids=document.querySelectorAll('video[data-auto]');
  if('IntersectionObserver' in window){var vo=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){var p=e.target.play();if(p&&p.catch)p.catch(function(){})}else e.target.pause()})},{threshold:.25});vids.forEach(function(v){vo.observe(v)})}

  // gallery filters
  var fb=document.querySelectorAll('.filters button');
  fb.forEach(function(b){b.addEventListener('click',function(){
    fb.forEach(function(x){x.classList.remove('on')});b.classList.add('on');
    var k=b.dataset.f;document.querySelectorAll('.gal [data-k]').forEach(function(f){f.classList.toggle('hide',k!=='all'&&f.dataset.k!==k)});
    var vh=window.innerHeight;
    document.querySelectorAll('.gal figure').forEach(function(f){
      if(f.classList.contains('hide')) return;
      var r=f.getBoundingClientRect();
      if(r.bottom>0&&r.top<vh) f.classList.add('in');
    });
    try{window.dispatchEvent(new Event('resize'));}catch(e){}
  })});
  document.querySelectorAll('[data-more]').forEach(function(b){b.addEventListener('click',function(){var g=document.getElementById(b.dataset.more);g.classList.remove('more');b.remove()})});

  // lightbox (images + videos)
  var lb=document.createElement('div');lb.className='lb';lb.innerHTML='<button class="x" aria-label="Close">Close ✕</button><button class="nv pv" aria-label="Previous">←</button><div class="lbc"></div><button class="nv nx" aria-label="Next">→</button>';
  document.body.appendChild(lb);var lbc=lb.querySelector('.lbc'),list=[],idx=0;
  function show(i){idx=(i+list.length)%list.length;var f=list[idx];lbc.innerHTML='';
    if(f.dataset.video){var v=document.createElement('video');v.src=f.dataset.video;v.controls=true;v.autoplay=true;v.playsInline=true;v.poster=f.querySelector('img').src;lbc.appendChild(v)}
    else{var img=f.querySelector('img'),im=document.createElement('img');im.src=img.getAttribute('data-full')||img.src;im.alt=img.alt;lbc.appendChild(im)}
    lb.classList.add('open');document.body.style.overflow='hidden'}
  function close(){lb.classList.remove('open');lbc.innerHTML='';document.body.style.overflow=''}
  document.addEventListener('click',function(e){var f=e.target.closest('[data-lb]');if(!f)return;var scope=f.closest('[data-lb-group]')||document;
    list=[].slice.call(scope.querySelectorAll('[data-lb]')).filter(function(x){return !x.classList.contains('hide')&&x.offsetParent!==null});show(list.indexOf(f))});
  lb.querySelector('.x').onclick=close;lb.querySelector('.pv').onclick=function(){show(idx-1)};lb.querySelector('.nx').onclick=function(){show(idx+1)};
  lb.addEventListener('click',function(e){if(e.target===lb)close()});
  document.addEventListener('keydown',function(e){if(!lb.classList.contains('open'))return;if(e.key==='Escape')close();if(e.key==='ArrowLeft')show(idx-1);if(e.key==='ArrowRight')show(idx+1)});

  // forms -> thank-you state (front-end only; connect to a form service before launch)
  document.querySelectorAll('form.f').forEach(function(f){f.addEventListener('submit',function(e){e.preventDefault();
    if(!f.checkValidity()){f.reportValidity();return}
    var box=f.closest('.formbox');var n=(f.querySelector('[name=name]')||{}).value||'';
    var fd=new FormData(f);if(!fd.get('form-name'))fd.set('form-name',f.getAttribute('name')||'vs-consultation');
    fetch('/',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams(fd).toString()}).catch(function(){}).finally(function(){
      var t=box.querySelector('[data-thanks-name]');if(t)t.textContent=n?(', '+n.split(' ')[0]):'';
      box.classList.add('sent');box.scrollIntoView({behavior:'smooth',block:'center'})});})});
  document.querySelectorAll('[data-reset]').forEach(function(b){b.addEventListener('click',function(){var box=b.closest('.formbox');box.classList.remove('sent');box.querySelector('form').reset()})});

  // header shadow
  var h=document.querySelector('.hdr');window.addEventListener('scroll',function(){h.style.boxShadow=window.scrollY>10?'0 10px 30px -24px rgba(34,30,26,.35)':'none'},{passive:true});
})();

/* Email capture pop-up: shows once per visitor, after the preview gate */
(function(){var m=document.getElementById('vsjoin');if(!m)return;
var force=/[?&]join(=|&|$)/.test(location.search);try{if(force){localStorage.removeItem('vsJoin');sessionStorage.removeItem('vsJoinS')}else if(localStorage.getItem('vsJoin')==='joined'||sessionStorage.getItem('vsJoinS'))return;}catch(e){}
function done(v){try{if(v==='joined')localStorage.setItem('vsJoin',v);else sessionStorage.setItem('vsJoinS',v)}catch(e){}}
function close(){m.classList.remove('on');setTimeout(function(){m.hidden=true},450);done('closed');document.removeEventListener('keydown',esc)}
function esc(e){if(e.key==='Escape')close()}
function open(){if(document.documentElement.classList.contains('vslock')){return setTimeout(open,800)}m.hidden=false;requestAnimationFrame(function(){m.classList.add('on')});document.addEventListener('keydown',esc);var i=m.querySelector('input[name=email]');setTimeout(function(){i&&i.focus({preventScroll:true})},500)}
m.querySelectorAll('[data-vsj-close]').forEach(function(b){b.addEventListener('click',close)});
var f=m.querySelector('form');f.addEventListener('submit',function(e){e.preventDefault();var d=new URLSearchParams(new FormData(f)).toString();
fetch('/',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:d}).catch(function(){}).finally(function(){f.hidden=true;m.querySelector('.vsj-ok').hidden=false;m.querySelector('.vsj-no').textContent='Close';done('joined');});});
setTimeout(open,1200);})();

/* ===== Motion layer: things falling into place ===== */
(function(){
  var H=document.documentElement;
  var reduce=window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;
  if(reduce||!('IntersectionObserver' in window)){
    H.classList.remove('mo');
    document.querySelectorAll('.rv,.rvi').forEach(function(e){e.classList.add('in')});
    return;
  }
  H.classList.add('mo');
  function $$(s,r){return [].slice.call((r||document).querySelectorAll(s))}
  function isSkippable(el){
    return !el || !!el.closest('.hdr,.vsj,#vsgate,.mnav,.lb,.menu');
  }
  function boxOf(el){
    var cs=getComputedStyle(el);
    if(cs.display==='none'||cs.visibility==='hidden') return null;
    var r=el.getBoundingClientRect();
    if(!r.width||!r.height) return null;
    return r;
  }
  function isFullyOff(r,vh,vw){
    // Hysteresis: only reset once clearly off-screen so edge peekers
    // don't flicker, snap back to the start pose, and restart mid-view.
    var m=48;
    return r.bottom<-m || r.top>vh+m || r.right<-m || r.left>vw+m;
  }
  function snapOut(el){
    el.style.transition='none';
    el.classList.remove('in');
    void el.offsetWidth;
    el.style.removeProperty('transition');
  }
  function revealAll(){
    // Safety only: unstick currently visible motion elements so they complete.
    var H=window.innerHeight, W=window.innerWidth;
    document.querySelectorAll('.rv,.rvi,.mx-wipe,.mx-words,.mx-eye,.mx-laurel,.mx-key,.mx-item,.mx-3d').forEach(function(e){
      if(isSkippable(e)) return;
      var r=boxOf(e);
      if(r && r.bottom>0 && r.top<H) {
        e.classList.add('in');
        if(e.classList.contains('mx-3d')) e.classList.add('mx-land');
      }
    });
  }

  // 1. Image unveils — clip-path wipe + scale settle (Dr. Freeman frame as the model)
  $$('.card .ph,.slide figure,.gal figure,.igrid a,.areas-stage figure,.exp .tall,.exp .v,.wideimg,.pic').forEach(function(el){
    if(el.closest('.hero,.vsj,#vsgate'))return;
    el.classList.add('mx-wipe');
  });

  // 2. Headings rise word by word (whole words only)
  $$('main h1, main h2, .cta h2, p.word').forEach(function(h){
    if(h.closest('.vsj,#vsgate')||h.dataset.split)return;
    h.dataset.split='1';
    var n=0;
    (function walk(node){
      [].slice.call(node.childNodes).forEach(function(c){
        if(c.nodeType===3){
          var parts=c.textContent.split(/(\s+)/);
          var f=document.createDocumentFragment();
          parts.forEach(function(p){
            if(!p)return;
            if(/^\s+$/.test(p)){f.appendChild(document.createTextNode(p));return}
            var s=document.createElement('span');
            s.className='mw';
            s.style.setProperty('--w',Math.min(n,4));n++;
            s.textContent=p;
            f.appendChild(s);
          });
          node.replaceChild(f,c);
        } else if(c.nodeType===1&&c.tagName!=='BR'&&c.tagName!=='SCRIPT') walk(c);
      });
    })(h);
    h.classList.add('mx-words');
  });

  // 3. Eyebrows, laurels, Greek-key lines
  $$('.eyebrow,.crumbs').forEach(function(e){
    if(!e.closest('.mnav,.menu,.ftr,.vrows,.vsj,#vsgate,.areas-sel,.thanks')) e.classList.add('mx-eye');
  });
  $$('.laurel').forEach(function(e){e.classList.add('mx-laurel')});
  $$('.keyline,.phero,.ftr,.steps > div,.rows .r,.hero-key').forEach(function(e){e.classList.add('mx-key')});

  // 4. Staggered groups — reviews, cards, galleries, chips
  $$('.grid,.qgrid,.igrid,.gal,.slides,.chips,.steps,.brands,.related,.faq').forEach(function(g){
    [].slice.call(g.children).forEach(function(c,i){
      c.style.setProperty('--i', Math.min(i, 3));
      c.classList.add('mx-item');
    });
  });

  var all=$$('.mx-wipe,.mx-words,.mx-eye,.mx-laurel,.mx-key,.mx-item,.rv,.rvi');

  // 5. 3D frames — IO-triggered CSS transition to transform:none. Doctor stays wipe-only.
  var frames3=[];
  function isDoctorFrame(el){
    if(!el) return false;
    var imgs=el.tagName==='IMG'?[el]:(el.querySelectorAll?[].slice.call(el.querySelectorAll('img')):[]);
    return imgs.some(function(img){ return /team\/barry|\/barry\.jpg/i.test(img.getAttribute('src')||''); });
  }
  function add3(el){
    if(!el||el.nodeType!==1||el.classList.contains('mx-3d'))return;
    if(isDoctorFrame(el))return;
    if(el.closest('.vsj,#vsgate,.brand,.marquee,.brands,.lb,.ftr,.hdr,.mnav'))return;
    el.classList.add('mx-3d');
    var host=el.parentNode;
    if(host&&host.nodeType===1) host.classList.add('mx-3d-host');
    frames3.push(el);
  }
  $$('.pic-out,.hero .media,.card .ph,.slide,.igrid a,.areas-stage,.exp .tall,.exp .v,.wideimg').forEach(add3);
  $$('.pic').forEach(function(el){ if(!el.closest('.pic-out')) add3(el); });
  $$('main img, main video').forEach(function(media){
    if(media.classList.contains('hero-stamp'))return;
    var src=media.getAttribute('src')||media.getAttribute('poster')||'';
    if(/logo|\/brands\//i.test(src))return;
    if(media.closest('.vsj,#vsgate,.brand,.marquee,.brands,.lb,.ftr,.hdr,.mnav'))return;
    if(isDoctorFrame(media)||(media.closest('.pic-out,.pic')&&isDoctorFrame(media.closest('.pic-out,.pic'))))return;
    if(media.closest('.mx-3d'))return;
    if(media.closest('.hero .media-fit, .hero .media'))return;
    var frame=media.closest('.pic-out,.pic,.ph,.slide,figure,.igrid a,.areas-stage,.wideimg,.exp .tall,.exp .v');
    add3(frame||media.parentNode||media);
  });
  function setSign(el){
    var r=el.getBoundingClientRect();
    if(!r.width)return;
    var left=(r.left+r.width/2)<(window.innerWidth/2);
    el.style.setProperty('--mx3ry',(left?-3.5:3.5)+'deg');
  }
  frames3.forEach(setSign);

  // 6. Land when reasonably in view; reset only when fully off-screen.
  // Uses window.innerHeight (not 100vh) so iOS/Safari toolbars don't stall progress.
  function land(el){
    if(isSkippable(el))return;
    el.classList.add('in');
    if(el.classList.contains('mx-3d')) el.classList.add('mx-land');
  }
  function reset(el){
    if(isSkippable(el))return;
    if(!el.classList.contains('in')&&!el.classList.contains('mx-land'))return;
    el.classList.add('mx-snap');
    el.classList.remove('in','mx-land','is-rested');
    void el.offsetWidth;
    el.classList.remove('mx-snap');
  }
  function shouldLand(r,H,W){
    // Any on-screen overlap starts the 1.1s land so visible elements always finish at rest.
    // Tall frames and page-edge photos therefore rest even when they can never be fully inside.
    var oy=Math.min(r.bottom,H)-Math.max(r.top,0);
    var ox=Math.min(r.right,W)-Math.max(r.left,0);
    return oy>0 && ox>0;
  }
  function scan(){
    var H=window.innerHeight, W=window.innerWidth;
    all.forEach(function(el){
      var r=boxOf(el);
      if(!r)return;
      if(isFullyOff(r,H,W)) reset(el);
      else if(shouldLand(r,H,W)) land(el);
    });
    frames3.forEach(function(el){
      var r=boxOf(el);
      if(!r)return;
      if(isFullyOff(r,H,W)) reset(el);
      else if(shouldLand(r,H,W)) land(el);
    });
  }
  var io=new IntersectionObserver(function(es){
    var H=window.innerHeight, W=window.innerWidth;
    es.forEach(function(e){
      var el=e.target, r=boxOf(el);
      if(!r)return;
      if(isFullyOff(r,H,W)) reset(el);
      else if(shouldLand(r,H,W) || e.intersectionRatio>=0.25) land(el);
    });
  },{threshold:[0,0.1,0.25,0.5,1], rootMargin:'0px'});
  var seen={};
  all.concat(frames3).forEach(function(el){
    if(seen[el])return; seen[el]=1;
    io.observe(el);
    var cs=getComputedStyle(el);
    if(cs.display==='none'||cs.visibility==='hidden') land(el);
  });
  var scanTick=false, later, later2;
  function onScan(){
    if(!scanTick){ scanTick=true; requestAnimationFrame(function(){ scanTick=false; scan(); }); }
    clearTimeout(later); later=setTimeout(scan, 180);
    clearTimeout(later2); later2=setTimeout(scan, 700);
  }
  window.addEventListener('scroll',onScan,{passive:true});
  window.addEventListener('resize',function(){ frames3.forEach(setSign); onScan(); },{passive:true});
  window.addEventListener('orientationchange',function(){ setTimeout(function(){ frames3.forEach(setSign); scan(); },150); });
  window.addEventListener('load',scan);
  if(document.fonts&&document.fonts.ready) document.fonts.ready.then(scan);
  $$('main img, main video').forEach(function(media){
    media.addEventListener('load',onScan);
    media.addEventListener('loadeddata',onScan);
    if(media.decode) media.decode().then(onScan).catch(function(){});
  });
  $$('.slides').forEach(function(s){ s.addEventListener('scroll',onScan,{passive:true}); });
  if(window.ResizeObserver){
    var ro=new ResizeObserver(onScan);
    try{ ro.observe(document.documentElement); }catch(e){}
    all.concat(frames3).forEach(function(el){ try{ ro.observe(el); }catch(e){} });
  }
  if(window.visualViewport){
    visualViewport.addEventListener('resize',onScan,{passive:true});
    visualViewport.addEventListener('scroll',onScan,{passive:true});
  }
  requestAnimationFrame(function(){ scan(); requestAnimationFrame(scan); });
  setTimeout(function(){ revealAll(); frames3.forEach(function(el){ var r=boxOf(el); if(r&&shouldLand(r,window.innerHeight,window.innerWidth)) land(el); }); }, 5000);

})();

/* ===== Floating logo layer: scroll-scrubbed float-in, lands exactly on the baked spot ===== */
(function(){
  var H=document.documentElement;
  var logos=[].slice.call(document.querySelectorAll('img.lf-logo'));
  if(!logos.length)return;
  var mq=window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)');
  if((mq&&mq.matches)||!H.classList.contains('mo')||!window.requestAnimationFrame){H.classList.add('lfr');return}
  function clamp(v){return v<0?0:v>1?1:v}
  function easeOut(t){return 1-Math.pow(1-t,3)}
  function easeIO(t){return t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2}
  var items=logos.map(function(l){
    var left=l.classList.contains('lf-g');
    return {logo:l, drv:l.closest('.media')||l.closest('.lf')||l.parentNode,
      // drift in from below and toward the photo's outer edge, smaller and slightly turned
      dx:left?-38:14, dy:62, rot:left?-9:7, s0:.74,
      cy:left?.1972:.6201,   // logo center as a fraction of photo height (baked spot)
      shown:-1, off:true, intro:0};
  });
  function targetOf(it,vh,sY,maxS){
    var r=it.drv.getBoundingClientRect(), h=r.height||1, docTop=r.top+sY;
    var sEnd=Math.min(docTop-(vh-h)/2,      // photo centered in the viewport, or (tall photos)
                      docTop+it.cy*h-vh*.5); // the logo's own spot at mid-screen, whichever comes first
    if(sEnd<=vh*.2) return {p:1,r:r};        // already in place on arrival (page-top photos): intro only
    if(sEnd>maxS) sEnd=maxS;                 // page bottom: land by the last scroll position
    var sStart=Math.min(docTop-vh*.95, sEnd-vh*.35);
    return {p:clamp((sY-sStart)/(sEnd-sStart)), r:r};
  }
  function paint(it,p){
    var l=it.logo;
    if(p>=.999){ if(it.painted!==1){l.style.transform='';l.style.opacity='';it.painted=1} return }
    var e=easeOut(p), q=1-e;
    var o=clamp(p/.55); o=o*o*(3-2*o);
    l.style.transform='translate3d('+(it.dx*q).toFixed(2)+'%,'+(it.dy*q).toFixed(2)+'%,0) rotate('+(it.rot*q).toFixed(2)+'deg) scale('+(it.s0+(1-it.s0)*e).toFixed(4)+')';
    l.style.opacity=o.toFixed(3);
    it.painted=p;
  }
  var raf=0, last=0, TAU=210, INTRO=1500, DELAY=350;
  function frame(now){
    raf=0;
    var dt=last?Math.min(64,now-last):16; last=now;
    var vh=window.innerHeight, sY=window.pageYOffset||H.scrollTop||0;
    var maxS=Math.max(0,(document.scrollingElement||H).scrollHeight-vh);
    var busy=false, k=1-Math.exp(-dt/TAU);
    items.forEach(function(it){
      var t=targetOf(it,vh,sY,maxS), r=t.r;
      var fullyOff=r.bottom<-48||r.top>vh+48||!r.width;
      if(fullyOff){ if(!it.off){it.off=true;it.intro=0} it.shown=0; paint(it,0); return }
      if(it.off){ // (re)entering: from below it scrubs; already past its mark (first paint / from above) it floats in on its own
        it.off=false;
        if(it.shown<0) it.shown=0;
        if(t.p>.35){ it.intro=now; it.introFrom=0 }
      }
      var p;
      if(it.intro){
        var u=clamp((now-it.intro-DELAY)/INTRO);
        p=Math.min(t.p, easeIO(u));
        it.shown=p;
        if(u>=1) it.intro=0; else busy=true;
      } else {
        it.shown+= (t.p-it.shown)*k;
        if(Math.abs(t.p-it.shown)<.0008) it.shown=t.p; else busy=true;
        p=it.shown;
      }
      paint(it,p);
    });
    if(busy) kick(); else last=0;
  }
  function kick(){ if(!raf) raf=requestAnimationFrame(frame) }
  items.forEach(function(it){ paint(it,0) });
  H.classList.add('lfr');
  window.addEventListener('scroll',kick,{passive:true});
  window.addEventListener('resize',kick,{passive:true});
  window.addEventListener('orientationchange',function(){setTimeout(kick,150)});
  window.addEventListener('load',kick);
  if(window.visualViewport){visualViewport.addEventListener('resize',kick,{passive:true});visualViewport.addEventListener('scroll',kick,{passive:true})}
  items.forEach(function(it){ var img=it.drv.querySelector('img:not(.lf-logo)'); if(img) img.addEventListener('load',kick) });
  if(mq&&mq.addEventListener) mq.addEventListener('change',function(e){ if(e.matches) items.forEach(function(it){it.logo.style.transform='';it.logo.style.opacity=''}) });
  kick();
})();
