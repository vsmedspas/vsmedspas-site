/* VS Med Spas sitewide depth parallax (v1). Transform-only (individual `translate`/`scale`
   properties, so existing reveal transforms keep working). No libraries, no scroll hijack.
   Off entirely under prefers-reduced-motion. */
(function(){
'use strict';
if(!window.requestAnimationFrame||!window.CSS||!CSS.supports||!CSS.supports('translate','1px 1px'))return;
var mq=matchMedia('(prefers-reduced-motion: reduce)');
if(mq.matches)return;
var H=document.documentElement,SCALE=1.12;
var fine=matchMedia('(hover:hover) and (pointer:fine)').matches;
var touch=!fine;
var st=document.createElement('style');
st.textContent='.px{will-change:translate}.px-i{scale:'+SCALE+'}';
document.head.appendChild(st);

/* what moves: sel = elements, t = type, a = scroll amplitude (px at the edge of the viewport),
   mx/my = pointer amplitude (px). img = moves inside its clipped frame; fg = text layer (moves
   faster than the page); bg = decorative layer (lags the page). */
var MAP=[
 {sel:'.pic img:not(.hero-stamp), .card .ph img',t:'img'},
 {sel:'main h1',t:'fg',a:12,mx:6,my:3},
 {sel:'main h2',t:'fg',a:20,mx:6,my:3},
 {sel:'main .eyebrow',t:'fg',a:10,mx:3,my:2},
 {sel:'.hero .copy > p:not(.eyebrow)',t:'fg',a:8,mx:3,my:2},
 {sel:'.statement .word',t:'fg',a:28,mx:10,my:5},
 {sel:'.laurel',t:'bg',a:26,mx:12,my:8},
 {sel:'.keyline',t:'bg',a:14,mx:8,my:0}
];
var SKIP='.vsj,.mnav,.hdr,.tf-sec,.lb,[data-no-parallax]';
var items=[],seen=new Set(),vis=new Set();
var vw=innerWidth,vh=innerHeight,ss=scrollY,tx=0,ty=0,mx=0,my=0,raf=0,tiltOn=false,live=true;

function build(){
  MAP.forEach(function(m){
    document.querySelectorAll(m.sel).forEach(function(el){
      if(seen.has(el)||el.closest(SKIP))return;
      var it={el:el,t:m.t,a:m.a||0,mx:m.mx||0,my:m.my||0,top:0,h:0,mX:0,mY:0,k:0,ph:items.length*1.7,lx:'',idx:items.length};
      if(m.t==='img'){
        var p=el.parentElement,cs=p&&getComputedStyle(p);
        if(!cs||(cs.overflow!=='hidden'&&cs.overflow!=='clip'))return;
        el.classList.add('px-i');
      }
      seen.add(el);el.classList.add('px');items.push(it);io.observe(el);
    });
  });
}
var io=new IntersectionObserver(function(es){
  es.forEach(function(e){
    var it=null;for(var i=0;i<items.length;i++){if(items[i].el===e.target){it=items[i];break}}
    if(!it)return;
    if(e.isIntersecting)vis.add(it);else vis.delete(it);
  });schedule();
},{rootMargin:'15% 0px'});

function measure(){
  vw=innerWidth;vh=innerHeight;
  var sy=scrollY,small=vw<=820,f=small?.55:1;
  items.forEach(function(it){it.el.style.translate='none'});
  items.forEach(function(it){
    var r=it.el.getBoundingClientRect();it.top=r.top+sy;it.h=r.height;
    if(it.t==='img'){
      var w=it.el.offsetWidth,h=it.el.offsetHeight;
      it.mX=(SCALE-1)/2*w*.9;it.mY=(SCALE-1)/2*h*.9;
      it.k=it.mY*.8*f;                 /* scroll travel, kept inside the frame margin */
      it.px=Math.min(it.mX*.55,14)*(small?.6:1);it.py=Math.min(it.mY*.3,9)*(small?.6:1);
    }else{it.k=it.a*f}
    it.lx='';
  });
  schedule();
}
function clamp(v,a,b){return v<a?a:v>b?b:v}
function frame(t){
  raf=0;if(!live)return;
  var sy=scrollY;ss+=(sy-ss)*.16;if(Math.abs(sy-ss)<.1)ss=sy;
  mx+=(tx-mx)*.08;my+=(ty-my)*.08;
  var moving=Math.abs(sy-ss)>.1||Math.abs(tx-mx)>.002||Math.abs(ty-my)>.002;
  var idle=touch&&!tiltOn;
  var dx0=mx,dy0=my;
  vis.forEach(function(it){
    var n=clamp(((it.top+it.h/2-ss)-vh/2)/vh,-.75,.75),x=0,y=0;
    if(it.t==='img'){
      y=-n*it.k*1.1;x=-dx0*it.px;y+=-dy0*it.py;
      if(idle){x+=Math.sin(t*.00035+it.ph)*it.px*.45;y+=Math.cos(t*.0003+it.ph)*it.py*.45}
    }else if(it.t==='fg'){
      y=n*it.k*1.25;x=dx0*it.mx*(touch?.5:1);y+=dy0*it.my*(touch?.5:1);
    }else{
      y=-n*it.k*1.25;x=-dx0*it.mx*(touch?.5:1);y+=-dy0*it.my*(touch?.5:1);
      if(idle){x+=Math.sin(t*.0003+it.ph)*it.mx*.3;y+=Math.cos(t*.00026+it.ph)*it.my*.3}
    }
    var v=x.toFixed(1)+'px '+y.toFixed(1)+'px';
    if(v!==it.lx){it.lx=v;it.el.style.translate=v}
  });
  if(moving||idle)raf=requestAnimationFrame(frame);
}
function schedule(){if(!raf&&live)raf=requestAnimationFrame(frame)}

function reset(){live=false;if(raf)cancelAnimationFrame(raf);raf=0;
  items.forEach(function(it){it.el.style.translate='';it.el.classList.remove('px','px-i')})}
mq.addEventListener&&mq.addEventListener('change',function(e){if(e.matches)reset()});

addEventListener('scroll',schedule,{passive:true});
if(fine){
  addEventListener('mousemove',function(e){tx=(e.clientX/vw-.5)*2;ty=(e.clientY/vh-.5)*2;schedule()},{passive:true});
  document.addEventListener('mouseleave',function(){tx=0;ty=0;schedule()});
}else if('DeviceOrientationEvent' in window&&typeof DeviceOrientationEvent.requestPermission!=='function'){
  /* Android and others: light tilt. iOS needs a permission prompt, so it gets the idle drift instead. */
  addEventListener('deviceorientation',function(e){
    if(e.gamma==null)return;tiltOn=true;
    tx=clamp((e.gamma||0)/30,-1,1);ty=clamp(((e.beta||0)-45)/30,-1,1);schedule();
  },{passive:true});
}
var rt;function later(){clearTimeout(rt);rt=setTimeout(measure,200)}
addEventListener('resize',later);
addEventListener('orientationchange',later);
addEventListener('load',function(){measure();setTimeout(measure,1500)});
if(window.ResizeObserver){new ResizeObserver(later).observe(document.body)}
document.addEventListener('visibilitychange',function(){live=!document.hidden;if(live)schedule()});
if(document.fonts&&document.fonts.ready)document.fonts.ready.then(later);
build();measure();
})();
