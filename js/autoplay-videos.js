/* Dec 14: every video plays automatically, muted, on a loop. Gallery and strip videos
   that used a poster with a play button get an inline video. Videos play while on screen
   and pause when they leave. The Muse (treatment face) keeps its own clip player. */
(function(){
  var SEL='.gal figure.vid[data-video],.igrid a.vid[data-video]';
  function mute(v){v.muted=true;v.defaultMuted=true;v.setAttribute('muted','')}
  function play(v){mute(v);var p=v.play();if(p&&p.catch)p.catch(function(){})}
  document.querySelectorAll(SEL).forEach(function(f){
    if(f.querySelector('video'))return;
    var img=f.querySelector('img');
    var v=document.createElement('video');
    v.muted=true;v.defaultMuted=true;v.loop=true;v.playsInline=true;v.autoplay=true;
    v.setAttribute('muted','');v.setAttribute('loop','');v.setAttribute('playsinline','');v.setAttribute('webkit-playsinline','');v.setAttribute('autoplay','');
    v.setAttribute('preload','none');v.setAttribute('disablepictureinpicture','');
    v.setAttribute('data-ap','');
    if(img){v.poster=img.getAttribute('src');if(img.alt)v.setAttribute('aria-label',img.alt)}
    v.src=f.getAttribute('data-video');
    f.appendChild(v);
  });
  var vids=[].slice.call(document.querySelectorAll('video')).filter(function(v){return !v.closest('.lb')});
  vids.forEach(function(v){mute(v);if(!v.loop){v.loop=true;v.setAttribute('loop','')}});
  if('IntersectionObserver' in window){
    var io=new IntersectionObserver(function(es){es.forEach(function(e){
      var v=e.target;
      if(e.isIntersecting){if(v.offsetParent!==null||v.getClientRects().length)play(v)}
      else if(!v.paused)v.pause();
    })},{threshold:0.1});
    vids.forEach(function(v){io.observe(v)});
    // autoplay can start a video after the first check, so stop it again while it is off screen
    vids.forEach(function(v){v.addEventListener('playing',function(){if(!vis(v)&&!v.paused)v.pause()})});
    var settle=function(){vids.forEach(function(v){if(!vis(v)&&!v.paused)v.pause()})};
    window.addEventListener('load',function(){setTimeout(settle,300);setTimeout(settle,2500)});
    setTimeout(settle,4000);
    var vis=function(v){var r=v.getBoundingClientRect();return r.width>0&&r.height>0&&r.bottom>0&&r.top<innerHeight&&r.right>0&&r.left<innerWidth};
    var kick=function(){vids.forEach(function(v){if(vis(v)&&v.paused)play(v)})};
    document.addEventListener('click',function(e){if(e.target.closest('[data-more],.filters button,.chip'))setTimeout(kick,50)},true);
    document.addEventListener('visibilitychange',function(){if(!document.hidden)kick()});
  } else vids.forEach(play);
  // enlarged view: keep videos muted too
  if(window.MutationObserver){
    new MutationObserver(function(ms){ms.forEach(function(m){[].slice.call(m.addedNodes).forEach(function(n){
      if(n.nodeType!==1)return;
      if(n.tagName==='VIDEO'&&n.closest('.lb')){mute(n);n.loop=true}
      else if(n.querySelectorAll)n.querySelectorAll('.lb video').forEach(function(v){mute(v);v.loop=true});
    })})}).observe(document.body,{childList:true,subtree:true});
  }
})();

/* Dec 19: every video on the site stays muted, including the enlarged view.
   If anything turns the sound on, it is muted again right away. */
(function(){
  function lock(v){
    if(!v||v.tagName!=='VIDEO')return;
    if(!v.muted)v.muted=true;
    if(!v.defaultMuted)v.defaultMuted=true;
    if(!v.hasAttribute('muted'))v.setAttribute('muted','');
    if(v.volume!==0)v.volume=0;
  }
  function lockAll(root){(root||document).querySelectorAll('video').forEach(lock)}
  document.addEventListener('volumechange',function(e){lock(e.target)},true);
  document.addEventListener('play',function(e){lock(e.target)},true);
  document.addEventListener('playing',function(e){lock(e.target)},true);
  if(window.MutationObserver){
    new MutationObserver(function(ms){ms.forEach(function(m){[].slice.call(m.addedNodes).forEach(function(n){
      if(n.nodeType!==1)return;
      if(n.tagName==='VIDEO')lock(n);
      else if(n.querySelectorAll)lockAll(n);
    })})}).observe(document.documentElement,{childList:true,subtree:true});
  }
  lockAll(document);
  window.addEventListener('load',function(){lockAll(document)});
})();

/* Dec 19, item 13: iPhone and iPad allow only a small number of video players on one page.
   View Gallery has 79 videos, so on iOS many tiles stayed black with a crossed out play icon.
   On iOS the gallery wall now keeps real video players only on the tiles near the screen, and
   moves the same players to the next tiles as the visitor scrolls, so the page never holds
   more than a handful of players. Tiles without a player show their poster image. */
(function(){
  var ua=navigator.userAgent||'';
  var ios=/iP(hone|od|ad)/.test(ua)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
  if(!ios)return;
  var figs=[].slice.call(document.querySelectorAll('.gal.gw-wall figure.vid[data-video]'));
  var MAX=12, MARGIN=150;
  if(figs.length<=MAX)return;
  var pool=[], made=0, queued=false;
  function mute(v){v.muted=true;v.defaultMuted=true;v.setAttribute('muted','')}
  function play(v){mute(v);var p=v.play();if(p&&p.catch)p.catch(function(){})}
  function make(){
    var v=document.createElement('video');
    v.muted=true;v.defaultMuted=true;v.loop=true;v.playsInline=true;v.autoplay=true;
    v.setAttribute('muted','');v.setAttribute('loop','');v.setAttribute('playsinline','');v.setAttribute('webkit-playsinline','');v.setAttribute('autoplay','');
    v.setAttribute('preload','auto');v.setAttribute('disablepictureinpicture','');
    v.setAttribute('data-ap','');
    made++;
    return v;
  }
  function near(f){
    var r=f.getBoundingClientRect();
    return r.width>0&&r.height>0&&r.bottom>-MARGIN&&r.top<innerHeight+MARGIN&&r.right>0&&r.left<innerWidth;
  }
  function onScreen(v){var r=v.getBoundingClientRect();return r.width>0&&r.height>0&&r.bottom>0&&r.top<innerHeight&&r.right>0&&r.left<innerWidth}
  function dist(f){var r=f.getBoundingClientRect();return Math.abs((r.top+r.bottom)/2-innerHeight/2)}
  function release(f){
    var v=f.querySelector('video[data-ap]');
    if(!v)return;
    v.pause();
    f.removeChild(v);
    v.removeAttribute('src');
    v.removeAttribute('poster');
    try{v.load()}catch(e){}
    pool.push(v);
  }
  function attach(f){
    if(f.querySelector('video[data-ap]'))return true;
    var v=pool.pop();
    if(!v){
      if(made<MAX)v=make();
      else{
        // take a player from the loaded tile that is farthest from the screen
        var far=null,fd=-1;
        figs.forEach(function(g){if(g.querySelector('video[data-ap]')&&!near(g)){var d=dist(g);if(d>fd){fd=d;far=g}}});
        if(!far)return false;
        release(far);v=pool.pop();
      }
    }
    var img=f.querySelector('img');
    if(img){v.poster=img.getAttribute('src');if(img.alt)v.setAttribute('aria-label',img.alt)}
    v.src=f.getAttribute('data-video');
    f.appendChild(v);
    play(v);
    return true;
  }
  function update(){
    queued=false;
    var want=[],drop=[];
    figs.forEach(function(f){
      var has=!!f.querySelector('video[data-ap]');
      if(near(f)){if(!has)want.push(f)}
      else if(has)drop.push(f);
    });
    want.sort(function(a,b){return dist(a)-dist(b)});
    want.forEach(function(f){
      if(!attach(f)){
        // no free player: free one that is off screen
        var far=null,fd=-1;
        drop.forEach(function(g){if(g.querySelector('video[data-ap]')){var d=dist(g);if(d>fd){fd=d;far=g}}});
        if(far){release(far);attach(f)}
      }
    });
    figs.forEach(function(f){
      var v=f.querySelector('video[data-ap]');
      if(!v)return;
      if(onScreen(v)){if(v.paused)play(v)}
      else if(!v.paused)v.pause();
    });
  }
  function schedule(){if(!queued){queued=true;requestAnimationFrame(update)}}
  // drop the players the standard loader added, so iOS starts with none
  figs.forEach(function(f){[].slice.call(f.querySelectorAll('video[data-ap]')).forEach(function(v){v.pause();v.removeAttribute('src');try{v.load()}catch(e){}f.removeChild(v)})});
  window.addEventListener('scroll',schedule,{passive:true});
  window.addEventListener('resize',schedule);
  window.addEventListener('load',schedule);
  document.addEventListener('visibilitychange',function(){if(!document.hidden)schedule()});
  // keep trying for tiles that are on screen but not playing yet
  setInterval(function(){
    figs.forEach(function(f){
      var r=f.getBoundingClientRect();
      var vis=r.width>0&&r.height>0&&r.bottom>0&&r.top<innerHeight;
      if(!vis)return;
      var v=f.querySelector('video[data-ap]');
      if(!v){schedule();return}
      if(v.paused)play(v);
    });
  },1000);
  // first tap or scroll also starts playback if Low Power Mode held it back
  document.addEventListener('touchstart',schedule,{passive:true});
  update();
})();
