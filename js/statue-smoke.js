/* VS Med Spas opener: sculpted cumulus bank (own code, free tech only: one small WebGL fragment shader, no images, no libraries).
   - Three depth layers (near = bigger, sharper, faster; far = smaller, softer, slower, hazier) drift smoothly with real time.
   - The bank is a LOW strip along the bottom edge. Its top is hard capped (TOP_CAP) well below her collarbone, which sits about 8.5% of the
     screen height above the bottom edge in the clip (measured on the wide and tall clips: clavicle ridge at ~0.915 to 0.935 of frame height).
   - s.bank 0 -> 1 : the bank rises from the bottom edge (driven by the clip time, after the statue has broken apart) and stops at the cap
   - s.cover 0 -> 1 : end of the opener, the same clouds billow up over the whole screen (the cap is lifted)
   - s.clear 0 -> 1 : the clouds open from the centre outward and leave, revealing the homepage
   The canvas is only the bottom strip while the bank is showing (cheap, so it can run at 60 fps and higher resolution); it becomes full screen for the end. */
const VS = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
const FS = `precision highp float;
uniform vec2 uRes,uBox,uScr,uPar;uniform float uM,uT,uBank,uCover,uClear;
float h(vec2 i){return fract(sin(dot(i,vec2(127.1,311.7)))*43758.5453);}
float vn(vec2 x){vec2 i=floor(x),f=fract(x);f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 x){float a=.5,s=0.;for(int i=0;i<3;i++){s+=a*vn(x);x=mat2(.8,.6,-.6,.8)*x*2.03+vec2(17.3,9.1);a*=.5;}return s/.875;}
/* cumulus field: smooth big puffs plus a little billow along their edges */
float F(vec2 x){float b=abs(2.*vn(x*2.6+4.)-1.);return fbm(x)*.96+.04*b;}
/* one cloud layer. sc = puff size (bigger = smaller puffs), top0/amp = bank top height and bumpiness in screen-height units */
vec4 cloud(vec2 uv,float asp,float sc,float mv,float par,float seed,float top0,float amp,float soft,float opMax,float tone,float cap){
                 /* while covering the whole screen the puffs grow big and soft (no small crinkly texture) */
  vec2 p=vec2(uv.x*asp,uv.y)*sc*mix(1.,.17,smoothstep(.0,.45,uCover))+vec2(mv+par,seed);
  float f0=F(p);
  vec2 L=vec2(-.6,.8);
  float dF=F(p+L*mix(.05,.09,smoothstep(.0,.45,uCover)))-f0;
  float top=(top0+amp*(f0-.5)*2.)*uBank*mix(.92,1.,smoothstep(.0,.45,uCover));
  vec2 c=(uv-.5)*vec2(asp,1.);
  /* end of the opener: the same clouds billow up over everything */
  float topC=uCover*1.45+(f0-.5)*.40*smoothstep(.0,.15,uCover)-.05;
  float cm=smoothstep(.0,.03,uCover);
  top=max(min(top,mix(cap,9.,cm)),topC);
  float D=top-uv.y;
  float a=smoothstep(.0,soft,D);
  float cc=uClear*1.95;
  float x=length(c*vec2(.8,1.))+(f0-.5)*.5+.22;
  a*=smoothstep(cc-.34,cc,x);
  /* light and shadow sculpt each puff: bright upper left rims, soft warm shadow in the creases and toward the base */
  float tau=clamp(D/(soft*3.),0.,1.);
  float lit=clamp(.60-dF*mix(10.,6.,smoothstep(.0,.45,uCover))+(1.-tau)*.16-(.05-min(uv.y,.05))*3.4*(1.-cm),0.,1.);
  vec3 sh=vec3(.82,.765,.70),mid=vec3(.962,.938,.902),hi=vec3(1.,.998,.992);
  vec3 col=lit<.55?mix(sh,mid,lit/.55):mix(mid,hi,(lit-.55)/.45);
  col=mix(col,mix(col,mid,.55),tone);
  float o=a*mix(opMax,1.,cm);
  return vec4(col*o,o);
}
void main(){
  float cs=smoothstep(.0,.45,uCover);   /* 0 while the bank sits at the bottom, 1 once the end cover is under way */
  vec2 px=vec2(gl_FragCoord.x/uRes.x*uBox.x-uM,gl_FragCoord.y/uRes.y*uBox.y-uM);
  vec2 uv=px/uScr;float asp=uScr.x/uScr.y;
  float tall=step(asp,.9);
  float k=mix(1.,1.18,tall);                         /* phones: puffs a touch smaller so a narrow screen still shows several */
  float CAP=.062;                                     /* hard ceiling for any cloud top, as a fraction of screen height from the bottom edge */
  vec4 f=cloud(uv,asp,17.*k,uT*.010,uPar.x*.04,31.,.040,.022,.014,mix(.70,.82,cs),.55,CAP);
  vec4 m=cloud(uv,asp,12.*k,uT*.016,uPar.x*.09,7.,.034,.024,.010,mix(.78,.92,cs),.3,CAP);
  vec4 n=cloud(uv,asp,8.5*k,uT*.024,uPar.x*.16,19.,.028,.026,.006,mix(.84,.98,cs),.0,CAP);
  gl_FragColor=n+(1.-n.a)*(m+(1.-m.a)*f);
}`;
export function createSmoke(host) {
  const cv = document.createElement('canvas');
  cv.id = 'sopSmoke'; cv.setAttribute('aria-hidden', 'true');
  host.appendChild(cv);
  const gl = cv.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' });
  if (!gl) { cv.remove(); return null; }
  function sh(t, s) { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); return gl.getShaderParameter(o, gl.COMPILE_STATUS) ? o : null; }
  const vs = sh(gl.VERTEX_SHADER, VS), fs = sh(gl.FRAGMENT_SHADER, FS);
  if (!vs || !fs) { cv.remove(); return null; }
  const pr = gl.createProgram(); gl.attachShader(pr, vs); gl.attachShader(pr, fs); gl.linkProgram(pr);
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) { cv.remove(); return null; }
  gl.useProgram(pr);
  const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const U = {}; ['uRes', 'uBox', 'uScr', 'uPar', 'uM', 'uT', 'uBank', 'uCover', 'uClear'].forEach((k) => { U[k] = gl.getUniformLocation(pr, k); });
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  const s = { bank: 0, cover: 0, clear: 0, on: true };
  const par = { x: 0, y: 0 };
  const M = 30, STRIP = 0.17;                                 // canvas margin (room for the parallax slide); strip height as a fraction of the screen
  let w = 0, h = 0, full = false, lw = 0, lh = 0, t0 = performance.now();
  function layout() {
    const W = window.innerWidth, H = window.innerHeight;
    const bw = W + M * 2, bh = full ? H + M * 2 : Math.round(H * STRIP) + M;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let sc = full ? 0.4 : Math.min(dpr, 2) * 0.85;           // strip: crisp (about retina); full screen: soft clouds need far fewer pixels
    while (bw * bh * sc * sc > 900000) sc *= 0.9;           // keep the pixel count reasonable (mobile friendly)
    const nw = Math.max(2, Math.round(bw * sc)), nh = Math.max(2, Math.round(bh * sc));
    if (nw !== w || nh !== h || bw !== lw || bh !== lh) {
      w = nw; h = nh; lw = bw; lh = bh; cv.width = nw; cv.height = nh; gl.viewport(0, 0, nw, nh);
      cv.style.left = -M + 'px'; cv.style.bottom = -M + 'px'; cv.style.top = 'auto';
      cv.style.width = bw + 'px'; cv.style.height = bh + 'px';
    }
  }
  layout();
  window.addEventListener('resize', layout);
  function render(now) {
    if (!s.on) return;
    const wantFull = s.cover > 0.001;
    if (wantFull !== full) { full = wantFull; layout(); }
    const idle = s.bank <= 0.001 && s.cover <= 0.001;
    if (idle) { if (!s.cleared) { gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); s.cleared = true; } return; }
    s.cleared = false;
    gl.uniform2f(U.uRes, w, h); gl.uniform2f(U.uBox, lw, lh); gl.uniform2f(U.uScr, window.innerWidth, window.innerHeight);
    gl.uniform1f(U.uM, M); gl.uniform2f(U.uPar, par.x, par.y); gl.uniform1f(U.uT, (now - t0) / 1000);
    gl.uniform1f(U.uBank, s.bank); gl.uniform1f(U.uCover, s.cover); gl.uniform1f(U.uClear, s.clear);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  function dispose() { s.on = false; window.removeEventListener('resize', layout); try { const e = gl.getExtension('WEBGL_lose_context'); if (e) e.loseContext(); } catch (e) {} cv.remove(); }
  return { el: cv, s, par, render, dispose };
}
