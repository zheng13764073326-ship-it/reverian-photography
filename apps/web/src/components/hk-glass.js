export function makeLens(root, panel, canvas, reduced) {
  let gl,
    pr,
    loc = {},
    raf = 0,
    ox = 0.24,
    oy = 0.11,
    tx = 0.24,
    ty = 0.11;
  let waves = [],
    w = 0,
    h = 0,
    visible = true,
    ok = false;
  const clock = () => performance.now() * 0.001;
  const F = `#version 300 es
 precision highp float;
 uniform vec4 ring0,ring1;
 uniform vec2 size,light;
 uniform float corner,ratio;
 out vec4 color;
 // An outgoing crest followed by a shallower, slower wake.
 vec4 ripple(vec2 p,vec4 k){
   if(k.w<=0.)return vec4(0.);
   vec2 v=p-k.xy;
   float r=length(v),t=clamp(k.z,0.,1.);
   float radius=(min(460.,length(size)*.77))*(1.-pow(1.-t,1.6));
   float u=(r-radius)/(9.+t*12.);
   float j=u+2.10+t;
   float front=exp(-u*u*.85),wake=exp(-j*j*1.22);
   float w=k.w*(1.-smoothstep(.04,1.,t))*smoothstep(0.,.055,t)*smoothstep(1.,9.,r);
   float slope=u*front-.38*j*wake;
   return vec4(w*v/max(1.,r)*(slope*38.+front*5.),w*slope,w*(front+.32*wake));
 }
 float sq(float x){return x*x;}
 void main(){
   vec2 p=vec2(gl_FragCoord.x/ratio,size.y-gl_FragCoord.y/ratio),uv=p/size;
   vec2 rel=p-size*.5, q=abs(rel)-size*.5+corner;
   float d=max(0.,corner-length(max(q,0.))-min(max(q.x,q.y),0.));
   vec2 n=sign(rel)*(max(q.x,q.y)>0.?normalize(max(q,0.)):q.x>q.y?vec2(1.,0.):vec2(0.,1.));
   float width=clamp(size.y*.115,9.,16.);
   // Rounded, polished edge on uniform warm paper (#f4f1e9) with no cover color spill.
   float slope=pow(clamp(1.-d/width,0.,1.),1.82)*.992;
   vec3 normal=vec3(n*slope,sqrt(1.-slope*slope));
   vec4 wave=ripple(p,ring0)+ripple(p,ring1);
   vec3 paperBase=vec3(.9569,.9451,.9137);
   vec3 col=mix(paperBase,vec3(.985,.979,.962),.14*(1.-uv.y));
   // Subtle neutral overhead sheen, crisp bevel glints and a gentle inner rim band.
   vec2 spot=light*.46+vec2(.11,-.19);
   float gleam=exp(-sq((uv.x-spot.x+.18*uv.y)/.27)-sq((uv.y-spot.y)/.95));
   float reverse=exp(-sq((uv.x-.85-.1*light.x+.1*uv.y)/.19)-sq((uv.y-1.)/.82));
   col+=vec3(1.,.992,.975)*gleam*.052-vec3(.018,.018,.016)*reverse;
   vec2 sun=normalize(vec2(-.69,-.82)+(light-.38)*.73);
   float nl=dot(n,sun);
   float fresnel=.045*slope+.955*pow(1.-normal.z,5.);
   float glint=pow(abs(nl),9.);
   float sliver=exp(-sq((d-1.)/1.08));
   float inside=exp(-sq((d-width*.49)/(.22*width)));
   float band=exp(-sq((d-width*.36)/(.24*width)));
   float window=.42+.58*abs(cos(uv.x*6.8+uv.y*1.9-1.7*light.x));
   float key=clamp(.24+.53*nl+1.2*glint,0.,1.)*window;
   col*=1.-band*.115*(.72-.35*nl);
   col+=vec3(1.,.996,.986)*((sliver*.58+fresnel*.72)*key+.14*sliver);
   col+=vec3(.99,.995,1.)*(.022+.24*glint+.06*max(0.,-nl))*inside*window;
   col+=vec3(1.,.992,.97)*(.038+.16*key)*exp(-d*.13)*max(0.,-nl);
   float arc=exp(-sq((d-2.3)/1.25))*pow(max(0.,-nl),4.)*(.2+.8*uv.x);
   col+=arc*vec3(.16,.16,.155);
   col+=wave.z*vec3(.16,.156,.148)+wave.w*vec3(.015,.015,.014);
   float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))))-.5;
   color=vec4(clamp(col+grain*.005,0.,1.),1.);
 }`;
  function init() {
    const V = `#version 300 es
   void main(){vec2 v=vec2(float(gl_VertexID==1),float(gl_VertexID==2));gl_Position=vec4(v*4.-1.,0.,1.);}`;
    gl = canvas.getContext('webgl2', {
      alpha: false,
      antialias: false,
      preserveDrawingBuffer: true,
      depth: false,
      stencil: false,
      powerPreference: 'low-power',
    });
    if (!gl) return;
    function shader(type, s) {
      let k = gl.createShader(type);
      gl.shaderSource(k, s);
      gl.compileShader(k);
      if (!gl.getShaderParameter(k, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(k));
      return k;
    }
    pr = gl.createProgram();
    for (let k of [shader(gl.VERTEX_SHADER, V), shader(gl.FRAGMENT_SHADER, F)]) {
      gl.attachShader(pr, k);
      gl.deleteShader(k);
    }
    gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(pr));
    gl.useProgram(pr);
    for (const l of ['ring0', 'ring1', 'size', 'light', 'corner', 'ratio'])
      loc[l] = gl.getUniformLocation(pr, l);
    ok = true;
  }
  function fallback() {
    ok = false;
    canvas.hidden = true;
    panel.classList.remove('gpu');
  }
  function refresh() {
    if (!ok) return;
    const r = panel.getBoundingClientRect();
    w = r.width;
    h = r.height;
    if (w * h <= 0) return;
    const dpi = Math.min(2, devicePixelRatio || 1);
    const cw = Math.round(w * dpi),
      ch = Math.round(h * dpi);
    if (canvas.width !== cw || canvas.height !== ch) {
      canvas.width = cw;
      canvas.height = ch;
    }
    gl.viewport(0, 0, cw, ch);
    gl.uniform1f(loc.ratio, dpi);
    gl.uniform2f(loc.size, w, h);
    gl.uniform1f(loc.corner, parseFloat(getComputedStyle(panel).borderRadius));
    request();
  }
  function request() {
    if (!raf && visible && ok) raf = requestAnimationFrame(draw);
  }
  function draw() {
    raf = 0;
    if (!ok || !w || !visible) return;
    const t = clock();
    waves = waves.filter((a) => t - a.start < 1.19);
    for (let i = 0; i < 2; i++) {
      let k = waves[i];
      gl.uniform4fv(loc['ring' + i], k ? [k.x, k.y, (t - k.start) / 1.19, k.power] : [0, 0, 0, 0]);
    }
    ox += (tx - ox) * 0.19;
    oy += (ty - oy) * 0.19;
    gl.uniform2f(loc.light, ox, oy);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (!panel.classList.contains('gpu')) {
      canvas.hidden = false;
      panel.classList.add('gpu');
    }
    if (waves.length || Math.abs(ox - tx) + Math.abs(oy - ty) > 0.002) request();
  }
  function point(x, y, strength = 1) {
    if (reduced.matches || !visible) return;
    if (ok) {
      waves.unshift({x, y, start: clock(), power: strength});
      waves.length = Math.min(2, waves.length);
      request();
    } else {
      let el = document.createElement('i');
      el.style.left = x + 'px';
      el.style.top = y + 'px';
      root.querySelector('.fake').append(el);
      el.addEventListener('animationend', () => el.remove(), {once: true});
    }
  }
  function setup() {
    try {
      init();
      if (!ok) fallback();
      else refresh();
    } catch {
      fallback();
    }
  }
  setup();
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    fallback();
  });
  canvas.addEventListener('webglcontextrestored', setup);
  let ro = new ResizeObserver(refresh);
  ro.observe(panel);
  let io = new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    if (visible) refresh();
    else waves = [];
  });
  io.observe(panel);
  panel.addEventListener(
    'pointermove',
    (e) => {
      if (e.pointerType !== 'mouse' || reduced.matches) return;
      const r = panel.getBoundingClientRect();
      tx = (e.clientX - r.left) / r.width;
      ty = (e.clientY - r.top) / r.height;
      request();
    },
    {passive: true}
  );
  panel.addEventListener('pointerleave', () => {
    tx = 0.24;
    ty = 0.11;
    request();
  });
  return {
    point,
    destroy() {
      io.disconnect();
      ro.disconnect();
      if (raf) cancelAnimationFrame(raf);
      if (gl && pr) gl.deleteProgram(pr);
      ok = false;
    },
  };
}
