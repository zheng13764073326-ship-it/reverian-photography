export function makeLens(root, scene, panel, canvas, reduced) {
  let gl,
    pr,
    loc = {},
    raf = 0,
    ox = 0.24,
    oy = 0.11,
    tx = 0.24,
    ty = 0.11;
  let waves = [],
    layers = [],
    w = 0,
    h = 0,
    visible = true,
    fade = 1,
    ok = false;
  const clock = () => performance.now() * 0.001;
  const F = `#version 300 es
 precision highp float;
 uniform sampler2D srcA,srcB;
 uniform vec4 view,second,ring0,ring1;
 uniform vec2 size,light;
 uniform float corner,ratio,mixAmt,paper;
 out vec4 color;
 // Local light scattered back from the print, sampled in its original colour space.
 vec3 radiance(vec2 px, float width){
   vec2 a=view.xy+px*view.zw;
   float lod=log2(max(1.,width*view.z*float(textureSize(srcA,0).x)));
   vec3 tex=textureLod(srcA,a,lod).rgb;
   if(mixAmt>0.)tex=mix(tex,textureLod(srcB,second.xy+px*second.zw,lod).rgb,mixAmt);
   return tex;
 }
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
   float width=clamp(size.y*.105,8.,15.);
   // Rounded, polished edge. Snell refraction from air into clear crown glass.
   float slope=pow(clamp(1.-d/width,0.,1.),1.82)*.992;
   vec3 normal=vec3(n*slope,sqrt(1.-slope*slope));
   vec3 ray=refract(vec3(0.,0.,-1.),normal,1./1.51);
   vec4 wave=ripple(p,ring0)+ripple(p,ring1);
   vec2 shift=ray.xy/max(.4,-ray.z)*(width*2.25)+wave.xy;
   vec2 tap=p+shift-rel*.014;
   float blur=mix(2.1,mix(16.,13.,paper),smoothstep(0.,width*1.8,d))*(1.-.54*wave.w);
   vec2 o=vec2(.58,.22)*blur, t=vec2(-o.y,o.x)*.82;
   vec3 lightField=radiance(tap,blur)*.28+.18*(radiance(tap+o,blur)+radiance(tap-o,blur)+radiance(tap+t,blur)+radiance(tap-t,blur));
   if(d<width){
     lightField.r=mix(lightField.r,radiance(tap-.034*shift,blur).r,slope);
     lightField.b=mix(lightField.b,radiance(tap+.045*shift,blur).b,slope);
   }
   float luma=dot(lightField,vec3(.25,.61,.14));
   vec3 reflected=lightField+(.31*(lightField-luma));
   vec3 film=vec3(.965,.953,.921);
   vec3 deep=vec3(.06,.08,.089)+vec3(.048,.05,.054)*sq(1.-uv.y);
   vec3 smoked=deep+reflected*(.73-.32*smoothstep(.035,.42,luma))*(1.-.28*uv.y);
   vec3 clear=mix(film,reflected,.25-.12*uv.y)+.042;
   vec3 col=mix(smoked,clear,paper);
   // Broad overhead reflection, narrow glints and a dark band inside the rolled lip.
   vec2 spot=light*.46+vec2(.11,-.19);
   float gleam=exp(-sq((uv.x-spot.x+.18*uv.y)/.27)-sq((uv.y-spot.y)/.95));
   float reverse=exp(-sq((uv.x-.85-.1*light.x+.1*uv.y)/.19)-sq((uv.y-1.)/.82));
   col+=vec3(1.,.975,.914)*gleam*mix(.078,.064,paper)+vec3(.044,.061,.07)*reverse;
   vec2 sun=normalize(vec2(-.69,-.82)+(light-.38)*.73);
   float nl=dot(n,sun);
   float fresnel=.041*slope+.959*pow(1.-normal.z,5.);
   float glint=pow(abs(nl),9.);
   float sliver=exp(-sq((d-1.)/1.08));
   float inside=exp(-sq((d-width*.49)/(.22*width)));
   float band=exp(-sq((d-width*.35)/(.23*width)));
   float window=.4+.6*abs(cos(uv.x*6.8+uv.y*1.9-1.7*light.x));
   float key=clamp(.22+.53*nl+1.23*glint,0.,1.)*window;
   col=mix(col,lightField,(.19+.135*paper)*slope);
   col*=1.-band*(.08+.26*(1.-paper))*(.68-.35*nl);
   col+=vec3(1.,.99,.963)*((sliver*.52+fresnel*.65)*key+.1*sliver);
   col+=vec3(.95,.99,1.)*(.018+.25*glint+.065*max(0.,-nl))*inside*window;
   col+=vec3(1.,.98,.90)*(.045+.19*key)*exp(-d*.13)*max(0.,-nl);
   float arc=exp(-sq((d-2.3)/1.25))*pow(max(0.,-nl),4.)*(.18+.82*uv.x);
   col+=arc*vec3(.29,.323,.32);
   col+=wave.z*mix(vec3(.18,.195,.21),vec3(.192,.184,.175),paper)+wave.w*vec3(.016,.018,.02);
   float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))))-.5;
   color=vec4(col+grain*.006,1.);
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
    for (const l of [
      'srcA',
      'srcB',
      'view',
      'second',
      'ring0',
      'ring1',
      'size',
      'light',
      'corner',
      'ratio',
      'mixAmt',
      'paper',
    ])
      loc[l] = gl.getUniformLocation(pr, l);
    gl.uniform1i(loc.srcA, 0);
    gl.uniform1i(loc.srcB, 1);
    ok = true;
  }
  function fallback() {
    ok = false;
    canvas.hidden = true;
    panel.classList.remove('gpu');
  }
  function use(img) {
    const old = layers.find((l) => l.url === img.currentSrc);
    if (old) return old;
    let tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    for (let n of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, n, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    gl.generateMipmap(gl.TEXTURE_2D);
    if (gl.getError() !== gl.NO_ERROR) {
      gl.deleteTexture(tex);
      throw Error('Texture unavailable');
    }
    return {tex, url: img.currentSrc};
  }
  function offset() {
    // Mirror the lower half of the print onto the supporting surface.
    const coverage = Math.min(0.62, Math.max(0.32, (h * 2.4) / w));
    return [0.008, 0.52 + coverage * 0.5, 0.984 / w, -coverage / h];
  }
  function refresh() {
    if (!ok || !layers.length) return;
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
    gl.uniform1f(loc.paper, parseFloat(getComputedStyle(scene).getPropertyValue('--paper')));
    gl.uniform1f(loc.corner, parseFloat(getComputedStyle(panel).borderRadius));
    for (let i = 0; i < 2; i++) {
      let l = layers[i] || layers[0];
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.bindTexture(gl.TEXTURE_2D, l.tex);
      gl.uniform4fv(i === 0 ? loc.view : loc.second, offset());
    }
    request();
  }
  function request() {
    if (!raf && visible && ok && layers.length) raf = requestAnimationFrame(draw);
  }
  function draw() {
    raf = 0;
    if (!ok || !w || !visible || !layers.length) return;
    const t = clock();
    waves = waves.filter((a) => t - a.start < 1.19);
    for (let i = 0; i < 2; i++) {
      let k = waves[i];
      gl.uniform4fv(loc['ring' + i], k ? [k.x, k.y, (t - k.start) / 1.19, k.power] : [0, 0, 0, 0]);
    }
    ox += (tx - ox) * 0.19;
    oy += (ty - oy) * 0.19;
    gl.uniform2f(loc.light, ox, oy);
    gl.uniform1f(loc.mixAmt, fade);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (!panel.classList.contains('gpu')) {
      canvas.hidden = false;
      panel.classList.add('gpu');
    }
    if (waves.length || Math.abs(ox - tx) + Math.abs(oy - ty) > 0.002) request();
  }
  function point(x, y, strength = 1) {
    if (reduced.matches || !visible) return;
    if (ok && layers.length) {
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
  let last = [];
  function photos(imgs) {
    last = imgs;
    if (ok)
      try {
        const a = imgs.map(use);
        for (const t of layers) if (!a.includes(t)) gl.deleteTexture(t.tex);
        layers = a;
        fade = 0;
        refresh();
      } catch {
        fallback();
      }
  }
  function setup() {
    try {
      init();
      if (!ok) fallback();
      else if (last.length) photos(last);
    } catch {
      fallback();
    }
  }
  setup();
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    layers = [];
    fallback();
  });
  canvas.addEventListener('webglcontextrestored', setup);
  let ro = new ResizeObserver(refresh);
  ro.observe(panel);
  ro.observe(scene);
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
    photos,
    refresh,
    point,
    transition(t) {
      fade = t;
      request();
    },
    destroy() {
      io.disconnect();
      ro.disconnect();
      if (raf) cancelAnimationFrame(raf);
      if (gl) {
        layers.forEach((l) => gl.deleteTexture(l.tex));
        if (pr) gl.deleteProgram(pr);
      }
      layers = [];
      ok = false;
      last = [];
    },
  };
}
