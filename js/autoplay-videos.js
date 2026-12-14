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
