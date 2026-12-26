import {bindPhotoDownload} from '../lib/photo-download-control';
const $ = id => document.getElementById(id);
const editions = JSON.parse($("photos").textContent);
let {photos, palette:particleColors} = editions[0];
const shell = document.querySelector(".shell");
shell.style.setProperty("--lake-image","url("+editions[0].lake+")");
const large = document.createElement("img");
large.id = "large";
large.decoding = "async";
$("large-slot").replaceWith(large);
const viewer=$("viewer"), paper=viewer.querySelector(".print-wrap"), postcard=$("postcard");
const printFront=postcard.querySelector(".print-front"), printBack=postcard.querySelector(".print-back");
const postcardSerial=$("postcard-serial"), postcardYear=$("postcard-year");
const setDownload=bindPhotoDownload(viewer);
const pad=number=>String(number).padStart(2,"0");
const motionAllowed=()=>!matchMedia("(prefers-reduced-motion: reduce)").matches;
let scene, currentYear=editions[0].year, selected=0, desired=0, revision=0, movement=null, leaving=false;
let flipped=false, autoFlipTimer=0, flipGlintTimer=0, openedAt=0;
const seenYears=new Set();
function hasSeenPostcard(year){
  return seenYears.has(year);
}
function markSeenPostcard(year){
  seenYears.add(year);
}
function cancelAutoFlip(){
  clearTimeout(autoFlipTimer);autoFlipTimer=0;
}
function setFlipped(next,instant=false){
  cancelAutoFlip();
  if(next)markSeenPostcard(currentYear);
  const changed=flipped!==next;
  flipped=next;
  if(instant)postcard.classList.add("no-transition");
  postcard.classList.toggle("is-flipped",next);
  printFront.setAttribute("aria-hidden",String(next));
  printFront.inert=next;
  printBack.setAttribute("aria-hidden",String(!next));
  printBack.inert=!next;
  if(instant){
    void postcard.offsetHeight;
    postcard.classList.remove("no-transition");
  }else if(changed&&motionAllowed()){
    clearTimeout(flipGlintTimer);
    postcard.classList.remove("is-flipping");
    void postcard.offsetWidth;
    postcard.classList.add("is-flipping");
    flipGlintTimer=setTimeout(()=>postcard.classList.remove("is-flipping"),920);
  }
}
function scheduleFirstAutoFlip(token){
  cancelAutoFlip();
  if(hasSeenPostcard(currentYear))return;
  autoFlipTimer=setTimeout(()=>{
    autoFlipTimer=0;
    if(token!==revision||leaving||!viewer.open||flipped)return;
    setFlipped(true);
  },750);
}
function sizePostcard(p) {
  if(!p)return;
  const ratio=p.w/p.h;
  const small=window.innerWidth<=700, short=window.innerHeight<=580&&!small;
  const padPx=Math.round(Math.min(18,Math.max(10,window.innerWidth*0.0135)))*2+2;
  const maxW=Math.max(160,(small?Math.min(window.innerWidth*0.96,530):short?Math.min(window.innerWidth*0.94,750):Math.min(window.innerWidth*0.94,900))-padPx);
  const maxH=Math.max(160,Math.min(window.innerHeight*(small?0.65:short?0.55:0.70),780));
  const w=Math.round(Math.min(maxW,maxH*ratio));
  const h=Math.round(w/ratio);
  large.style.width=w+"px";
  large.style.height=h+"px";
}
function fillPhoto(i) {
  selected=i;desired=i;
  const p=photos[i];
  const serial=pad(i+1)+" / "+photos.length;
  $("pos").textContent=serial;
  if(postcardSerial)postcardSerial.textContent="No. "+serial;
  if(postcardYear)postcardYear.textContent=String(currentYear);
  const image=$("large"),thumbnail=$("film").children[i].querySelector("img");
  image.width=p.w;image.height=p.h;image.alt="REVERIAN "+pad(i+1);
  // Lock exact final display dimensions before loading so thumbnail -> full never jumps.
  image.style.aspectRatio=p.w+" / "+p.h;
  sizePostcard(p);
  if(thumbnail.complete&&thumbnail.naturalWidth){
    image.src=thumbnail.currentSrc;
    const full=new Image();full.fetchPriority="high";full.src=p.full;
    void full.decode().then(()=>{if(photos[selected]===p&&viewer.open)image.src=full.src;}).catch(()=>{});
  }else image.src=p.full;
  setDownload(p.full,p.downloadCode);
  paper.scrollTop=0;viewer.scrollTop=0;
}
window.addEventListener("resize",()=>{if(viewer.open)sizePostcard(photos[selected]);});
function interrupt() {
  revision++;
  cancelAutoFlip();
  if(movement){movement.cancel();movement=null;}
  return revision;
}
async function animatePaper(frames,duration,easing) {
  if(!motionAllowed()||typeof paper.animate!=="function")return;
  let anim;
  try{
    anim=paper.animate(frames,{duration,easing,fill:"both"});
  }catch{return;}
  movement=anim;
  try{await anim.finished;}catch{}
  if(movement===anim){anim.cancel();movement=null;}
}
function foldedFrame(origin) {
  const rect=paper.getBoundingClientRect();
  if(!origin||!rect.width||!rect.height||!Number.isFinite(origin.x)||!Number.isFinite(origin.y)){
    return {transform:"perspective(1000px) scale(.92)",clipPath:"inset(0%)",opacity:0};
  }
  const dx=origin.x-rect.left-rect.width/2,dy=origin.y-rect.top-rect.height/2;
  const scale=Math.min(.5,Math.max(.045,(origin.w||rect.width*.18)/rect.width));
  return {transform:"perspective(1000px) translate("+dx+"px,"+dy+"px) rotateZ("+(origin.rotation||0)+"rad) rotateY(-45deg) scale("+scale+")",clipPath:"inset(7% 13% 10% 13%)",opacity:.9};
}
const unfolded={transform:"perspective(1000px) translate(0,0) rotateZ(0) rotateY(0) scale(1)",clipPath:"inset(0%)",opacity:1};
async function presentPhoto(i) {
  const token=interrupt();leaving=false;
  const origin=scene.frame(i);
  setFlipped(false,true);
  fillPhoto(i);
  viewer.classList.remove("returning");
  const opening=!viewer.open;
  if(opening){
    openedAt=performance.now();
    viewer.showModal();
  }
  scene.markFocused(i);viewer.querySelector(".close").focus({preventScroll:true});
  if(opening&&motionAllowed()){
    await animatePaper([foldedFrame(origin),unfolded],600,"cubic-bezier(.22,.8,.25,1)");
    if(token!==revision||leaving||!viewer.open)return;
  }
  scheduleFirstAutoFlip(token);
}
async function switchPhoto(step) {
  if(leaving||!viewer.open)return;
  const token=interrupt(),next=(desired+step+photos.length)%photos.length;
  desired=next;
  if(flipped)setFlipped(false,true);
  const dir=Math.sign(step);
  await animatePaper([unfolded,{opacity:0,transform:"perspective(1200px) translateX("+(-dir*16)+"%) translateZ(-190px) rotateY("+(dir*13)+"deg)"}],215,"ease-in");
  if(token!==revision)return;
  fillPhoto(next);scene.markFocused(next);
  await animatePaper([{opacity:0,transform:"perspective(1200px) translateX("+(dir*22)+"%) translateZ(-230px) rotateY("+(-dir*18)+"deg)"},unfolded],425,"cubic-bezier(.18,.68,.27,1)");
}
async function leaveViewer(free=false) {
  if(!viewer.open||leaving)return;
  const token=interrupt();leaving=true;
  if(flipped)setFlipped(false,true);
  viewer.classList.add("returning");
  await animatePaper([unfolded,foldedFrame(scene.frame(selected))],540,"cubic-bezier(.43,.02,.68,.5)");
  if(token!==revision)return;
  viewer.close();scene.markFocused(null);leaving=false;
  if(free)scene.expand();else scene.gather();
  $("tree").focus({preventScroll:true});
}
const film=$("film"), indexButton=$("indexOpen");
let idleTimer;
function wake(){
  shell.classList.remove("idle");
  clearTimeout(idleTimer);
  if(film.inert && !viewer.open)idleTimer=setTimeout(()=>shell.classList.add("idle"),3500);
}
for(const name of ["pointermove","pointerdown","keydown","focusin"])window.addEventListener(name,wake,{passive:true});
viewer.addEventListener("close",wake);
function showFilm(open){
  film.inert=!open;
  shell.classList.toggle("film-open",open);
  indexButton.setAttribute("aria-expanded",String(open));
  wake();
}
indexButton.onclick=()=>{showFilm(film.inert);};
window.addEventListener("keydown",e=>{
  if(e.key==="Escape"&&!film.inert){showFilm(false);indexButton.focus();}
});
photos.forEach((p,i)=>{
  const item=document.createElement("button");item.className="frame";item.type="button";
  item.setAttribute("aria-label","REVERIAN "+pad(i+1));
  const img=new Image();img.decoding="async";img.fetchPriority="low";img.src=p.src;img.alt="";
  const label=document.createElement("small");label.textContent=pad(i+1);
  item.append(img,label);
  item.onclick=()=>{showFilm(false);scene.browse(i);};
  film.append(item);
});
wake();
viewer.querySelector(".close").onclick=()=>leaveViewer();
viewer.addEventListener("cancel",e=>{e.preventDefault();leaveViewer();});
viewer.addEventListener("click",e=>{if(e.target===viewer||e.target===viewer.querySelector(".viewer-layout"))leaveViewer();});
$("choose").onclick=()=>leaveViewer(true);
viewer.querySelector(".prev").onclick=()=>switchPhoto(-1);
viewer.querySelector(".next").onclick=()=>switchPhoto(1);
viewer.addEventListener("keydown",e=>{
  if(!["ArrowLeft","ArrowRight"].includes(e.key))return;
  e.preventDefault();switchPhoto(e.key==="ArrowLeft"?-1:1);
});
let touchStart,swiped=false;
postcard.addEventListener("touchstart",e=>{swiped=false;touchStart=e.touches.length===1?[e.touches[0].clientX,e.touches[0].clientY]:null;},{passive:true});
postcard.addEventListener("touchcancel",()=>{touchStart=null;});
postcard.addEventListener("touchend",e=>{
  if(!touchStart)return;
  const dx=e.changedTouches[0].clientX-touchStart[0],dy=e.changedTouches[0].clientY-touchStart[1];touchStart=null;
  if(Math.abs(dx)>44&&Math.abs(dx)>1.6*Math.abs(dy)){swiped=true;switchPhoto(dx<0?1:-1);}
},{passive:true});
for(const btn of postcard.querySelectorAll("[data-flip-postcard]")){
  btn.addEventListener("click",e=>{e.stopPropagation();if(!leaving&&viewer.open)setFlipped(!flipped);});
}
postcard.addEventListener("click",e=>{
  if(leaving||!viewer.open||swiped||performance.now()-openedAt<360||window.getSelection()?.toString())return;
  if(e.target.closest?.("button,a"))return;
  setFlipped(!flipped);
});

const soundtrack = (() => {
  const audio = document.getElementById("soundtrack");
  const buttons = [...document.querySelectorAll(".sound-toggle")];
  let wanted = true;
  let scenePaused = false;

  function updateButtons() {
    const failed = Boolean(audio.error);
    const label = failed ? "音乐不可用" : audio.ended ? "重播音乐" : audio.paused ? "播放音乐" : "暂停音乐";
    for (const button of buttons) {
      button.disabled = failed;
      button.title = "Flower In A Hurricane";
      button.setAttribute("aria-label", label);
      button.classList.toggle("is-playing", !audio.paused);
    }
  }

  function playIfWanted() {
    if (!wanted || scenePaused || document.hidden || !audio.paused || audio.error) return;
    audio.play().catch(updateButtons);
  }

  function setScenePaused(paused) {
    scenePaused = paused;
    if (paused) audio.pause();
    else playIfWanted();
  }

  for (const button of buttons) {
    button.addEventListener("click", () => {
      if (audio.paused) {
        wanted = true;
        scenePaused = false;
        if (audio.ended) audio.currentTime = 0;
        playIfWanted();
      } else {
        wanted = false;
        audio.pause();
      }
    });
  }
  // Browsers can defer audible playback until the visitor touches the exhibit.
  function startOnInteraction(event) {
    if (!event.isTrusted || event.target.closest?.("a[href],.site-header,.sound-toggle,#motion")) return;
    playIfWanted();
  }
  for (const event of ["pointerup", "click", "keydown"]) {
    document.addEventListener(event, startOnInteraction, true);
  }
  for (const event of ["play", "playing", "pause", "error"]) audio.addEventListener(event, updateButtons);
  audio.addEventListener("ended", () => { wanted = false; updateButtons(); });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) audio.pause();
    else playIfWanted();
  });
  window.addEventListener("pagehide", () => audio.pause());
  window.addEventListener("pageshow", playIfWanted);
  updateButtons();
  playIfWanted();
  return {setScenePaused};
})();

function makeParticleAtlas() {
  const tile=64, atlas=document.createElement("canvas");
  atlas.width=tile*8; atlas.height=tile*6;
  const g=atlas.getContext("2d");
  for(let row=0;row<6;row++) for(let col=0;col<8;col++){
    const color=particleColors[col];
    g.save();g.translate(col*tile+32,row*tile+32);
    function halo(radius,stops) {
      const gradient=g.createRadialGradient(0,0,0,0,0,radius);
      for(const [offset,value] of stops)gradient.addColorStop(offset,value);
      g.fillStyle=gradient;g.fillRect(-radius,-radius,radius*2,radius*2);
    }
    if(row===0){
      halo(27,[[0,color],[.18,color],[.34,color+"db"],[.59,color+"39"],[1,color+"00"]]);
    }else if(row===1){
      halo(31,[[0,"#ffffff"],[.08,"#fff9e8"],[.18,color],[.35,color+"88"],[.62,color+"22"],[1,color+"00"]]);
      g.fillStyle=color;g.beginPath();g.moveTo(0,-28);g.lineTo(1.6,-1.6);g.lineTo(23,0);g.lineTo(1.6,1.6);g.lineTo(0,28);g.lineTo(-1.6,1.6);g.lineTo(-23,0);g.lineTo(-1.6,-1.6);g.closePath();g.fill();
    }else if(row===2){
      halo(30,[[0,color+"aa"],[.52,color+"4a"],[1,color+"00"]]);
      const f=g.createRadialGradient(-6,-9,1,1,2,18);f.addColorStop(0,"#ffffe8");f.addColorStop(.23,color);f.addColorStop(.7,color+"e8");f.addColorStop(.85,"#293140");f.addColorStop(1,color);
      g.fillStyle=f;g.beginPath();g.arc(0,0,16.5,0,Math.PI*2);g.fill();
      g.fillStyle="#fff6dcb8";g.beginPath();g.ellipse(-6,-9,5.5,1.4,-.53,0,Math.PI*2);g.fill();
    }else if(row===3){
      const points=[[0,-21],[12,-7],[10,12],[-2,21],[-12,5],[-10,-11]];
      for(let i=0;i<points.length;i++){
        g.fillStyle=[color,"#f7e8cf",color+"c0",color+"91","#354554",color][i];
        g.beginPath();g.moveTo(-3,-3);g.lineTo(...points[i]);g.lineTo(...points[(i+1)%6]);g.closePath();g.fill();
      }
    }else if(row===4){
      g.strokeStyle=color;g.lineCap="round";g.lineWidth=1.7;
      for(let axis=0;axis<6;axis++){
        g.rotate(Math.PI/3);g.beginPath();g.moveTo(0,0);g.lineTo(0,-22);
        g.moveTo(-5,-16);g.lineTo(0,-11);g.lineTo(5,-16);g.stroke();
      }
    }else{
      // Diffuse, feathered ice crystals fill the gaps between the individual needles.
      g.scale(1,.64);
      halo(31,[[0,color+"a5"],[.27,color+"79"],[.54,color+"48"],[.77,color+"1f"],[1,color+"00"]]);
    }
    g.restore();
  }
  return atlas;
}
function createParticleRenderer(canvas) {
  let atlas=makeParticleAtlas();
  let gl;
  try {gl=canvas.getContext("webgl",{alpha:true,antialias:false,depth:false,premultipliedAlpha:true,powerPreference:"high-performance"});} catch {}
  const stride=6;
  if(gl){
    const vs='attribute vec2 aPos;attribute vec4 aLook;uniform vec2 uSize;uniform float uRatio;varying float vAlpha;varying float vTile;varying vec2 vRot;void main(){gl_Position=vec4(aPos.x/uSize.x*2.-1.,1.-aPos.y/uSize.y*2.,0.,1.);gl_PointSize=aLook.x*uRatio;vAlpha=aLook.y;vTile=aLook.z;vRot=vec2(cos(aLook.w),sin(aLook.w));}';
    const fs='precision mediump float;uniform sampler2D uAtlas;varying float vAlpha;varying float vTile;varying vec2 vRot;void main(){if(vTile<0.){vec2 uv=vec2((-1.-vTile+.58)/8.,.5/6.);gl_FragColor=texture2D(uAtlas,uv)*vAlpha;return;}vec2 d=gl_PointCoord-.5;vec2 q=vec2(d.x*vRot.x+d.y*vRot.y,-d.x*vRot.y+d.y*vRot.x)+.5;if(min(q.x,q.y)<0.||max(q.x,q.y)>1.)discard;vec2 uv=(vec2(mod(vTile,8.),floor(vTile/8.))+q)/vec2(8.,6.);gl_FragColor=texture2D(uAtlas,uv)*vAlpha;}';
    function shader(type,source){
      const s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);
      if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s;
    }
    try{
      const program=gl.createProgram();gl.attachShader(program,shader(gl.VERTEX_SHADER,vs));gl.attachShader(program,shader(gl.FRAGMENT_SHADER,fs));gl.linkProgram(program);
      if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
      gl.useProgram(program);
      const buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
      const pos=gl.getAttribLocation(program,"aPos"),look=gl.getAttribLocation(program,"aLook");
      gl.enableVertexAttribArray(pos);gl.enableVertexAttribArray(look);
      gl.vertexAttribPointer(pos,2,gl.FLOAT,false,24,0);gl.vertexAttribPointer(look,4,gl.FLOAT,false,24,8);
      const tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,atlas);
      for(const key of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,key,gl.LINEAR);
      for(const key of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,key,gl.CLAMP_TO_EDGE);
      const us=gl.getUniformLocation(program,"uSize"),ur=gl.getUniformLocation(program,"uRatio");
      gl.enable(gl.BLEND);gl.clearColor(0,0,0,0);
      return {canvas, accelerated:true, recolor(){gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,makeParticleAtlas());}, render(points,n,lines,l,w,h,ratio){
        gl.viewport(0,0,canvas.width,canvas.height);gl.uniform2f(us,w,h);gl.uniform1f(ur,ratio);gl.clear(gl.COLOR_BUFFER_BIT);
        gl.blendFuncSeparate(gl.ONE,gl.ONE,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
        if(l){gl.bufferData(gl.ARRAY_BUFFER,lines.subarray(0,l*stride),gl.DYNAMIC_DRAW);gl.drawArrays(gl.LINES,0,l);}
        gl.bufferData(gl.ARRAY_BUFFER,points.subarray(0,n*stride),gl.DYNAMIC_DRAW);gl.drawArrays(gl.POINTS,0,n);
      }};
    }catch{
      const next=canvas.cloneNode(false);canvas.replaceWith(next);canvas=next;
    }
  }
  const g=canvas.getContext("2d");
  return {canvas,accelerated:false,recolor(){atlas=makeParticleAtlas();},render(points,n,lines,l,w,h,ratio){
    g.setTransform(ratio,0,0,ratio,0,0);g.clearRect(0,0,w,h);g.globalCompositeOperation="lighter";
    g.lineWidth=.85;
    for(let k=0;k<l*stride;k+=stride*2){
      g.strokeStyle=particleColors[-1-lines[k+4]];g.globalAlpha=lines[k+stride+3]*.66;
      g.beginPath();g.moveTo(lines[k],lines[k+1]);g.lineTo(lines[k+stride],lines[k+stride+1]);g.stroke();
    }
    for(let k=0;k<n*stride;k+=stride){
      const s=points[k+2],tile=points[k+4],col=tile%8,row=Math.floor(tile/8),a=points[k+5];
      g.globalAlpha=Math.min(1,points[k+3]);
      if(row===3||row===4){g.save();g.translate(points[k],points[k+1]);g.rotate(a);g.drawImage(atlas,col*64,row*64,64,64,-s/2,-s/2,s,s);g.restore();}
      else g.drawImage(atlas,col*64,row*64,64,64,points[k]-s/2,points[k+1]-s/2,s,s);
    }
    g.globalAlpha=1;g.globalCompositeOperation="source-over";
  }};
}

// Guiding stars and firework shells stay in the exhibition's frame clock, so
// the replay, pause, reduced-motion and offscreen states all share one timeline.
function createWinterSky(canvas) {
  const g = canvas.getContext("2d");
  const tau = Math.PI * 2;
  const bound = n => Math.max(0, Math.min(1, n));
  let seed = 8023;
  const noise = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const shells = [
    { x:.82, mobileX:.83, y:.20, delay:0, scale:.95, tint:0 },
    { x:.17, mobileX:.18, y:.27, delay:6.2, scale:.69, tint:1 },
    { x:.91, mobileX:.75, y:.33, delay:13, scale:.57, tint:1 },
    { x:.25, mobileX:.21, y:.16, delay:20, scale:.81, tint:0 },
  ];
  const palettes = [["255,216,154","250,187,121","255,235,202"],["255,228,186","246,210,173","255,244,215"]];
  for (const shell of shells) {
    shell.embers = Array.from({length:142}, (_, i) => {
      const angle = tau * (i * .618033989 + noise() * .003);
      const z = noise() * 2 - 1;
      const speed = Math.sqrt(1-z*z) * (.78 + .22*noise()) * (i%5===0?.67:1);
      return {vx: Math.cos(angle)*speed, vy:Math.sin(angle)*speed, fade:.75+noise()*.40,
        phase:noise()*tau, color:palettes[shell.tint][i%3]};
    });
  }
  function flare(x,y,r,color) {
    const halo=g.createRadialGradient(x,y,0,x,y,r);
    halo.addColorStop(0,"rgba("+color+",.95)");halo.addColorStop(.1,"rgba("+color+",.70)");
    halo.addColorStop(.36,"rgba("+color+",.18)");halo.addColorStop(1,"rgba("+color+",0)");
    g.fillStyle=halo;g.fillRect(x-r,y-r,2*r,2*r);
  }
  function fireworks(s) {
    const top=s.small?Math.max(88,s.homeY-s.treeH*.68):0;
    for (const shell of shells) {
      const elapsed=s.time-s.impactTime-.05-shell.delay;
      if(elapsed<0)continue;
      const age=elapsed%27,flight=.62;
      if(age>3.85)continue;
      const x=s.w*(s.small?shell.mobileX:shell.x),y=top+(s.h-top)*shell.y;
      const radius=Math.min(s.treeH*(s.small?.17:.20),s.w*.13)*shell.scale;
      const intensity=.91*(1-s.spread)*(s.focused?.16:1);
      if(age<flight){
        const t=1-age/flight, px=x-t*radius*.17,py=y+t*radius*1.42;
        g.globalAlpha=intensity*Math.min(1,age*5);g.lineWidth=.8;g.strokeStyle="#ffdfb8";
        g.beginPath();g.moveTo(px,py);g.lineTo(px-1.4,py+radius*.13);g.stroke();flare(px,py,4,"255,206,146");
        continue;
      }
      const t=(age-flight)/3.16;
      if(t>=1)continue;
      g.globalAlpha=intensity*Math.max(0,1-t*7);flare(x,y,radius*.46,"255,223,173");
      const expansion=u=>1-Math.exp(-u*4.5);
      for(const e of shell.embers) {
        const life=bound((1-t/e.fade)*1.35);
        if(life<=0)continue;
        const tail=t*(.19+.27*t+.11*e.fade);
        const posX=u=>x+e.vx*radius*expansion(u)+radius*.055*u*u;
        const posY=u=>y+radius*(e.vy*expansion(u)+1.20*u*u);
        const px=posX(t),py=posY(t);
        const brightness=intensity*life*(.65+.20*Math.sin(t*37+e.phase));
        g.strokeStyle="rgb("+e.color+")";g.lineWidth=s.small?.75:.9;
        let from=tail;
        for(let j=1;j<=4;j++){
          const to=tail+(t-tail)*j/4,mid=(from+to)*.5;
          g.globalAlpha=brightness*[.11,.27,.53,.84][j-1];
          g.beginPath();g.moveTo(posX(from),posY(from));g.quadraticCurveTo(posX(mid),posY(mid),posX(to),posY(to));g.stroke();
          from=to;
        }
        g.fillStyle=g.strokeStyle;g.globalAlpha=intensity*life*(.65+.35*Math.sin(t*53+e.phase));g.fillRect(px,py,1.2,1.2);
      }
    }
  }
  function ground(s) {
    const y=s.homeY+s.treeH*.535;
    g.save();g.translate(s.homeX,y);g.scale(1,.135);
    g.globalAlpha=(.23+.42*s.arrival)*(1-s.spread);
    const rad=s.treeH*.52,halo=g.createRadialGradient(0,0,0,0,0,rad);
    halo.addColorStop(0,"#d7ffdeb0");halo.addColorStop(.33,"#85e9b66b");halo.addColorStop(.70,"#51b68d33");halo.addColorStop(1,"#36896500");
    g.fillStyle=halo;g.fillRect(-rad,-rad,2*rad,2*rad);g.restore();
    g.globalAlpha=.17*s.arrival*(1-s.spread);g.lineWidth=.65;
    for(let i=0;i<18;i++){
      const span=(.16+.13*Math.sin(i*8.51+s.time*.09))*s.treeH;
      const px=s.homeX+Math.sin(i*72.3+s.time*.17)*s.treeH*.15,py=y+i*.0024*s.treeH;
      g.strokeStyle=i%4?"#a5cfe8":"#f8e5ba";g.beginPath();g.moveTo(px-span/2,py);g.lineTo(px+span/2,py);g.stroke();
    }
  }
  function guidingStars(s) {
    // Two counterposed stars climb from the lake, cross, and meet at the crown.
    const entry=s.ascent<1,p=s.ascent;
    if(!entry&&s.orbitLight===0)return;
    for(let k=0;k<(entry?2:1);k++){
      const sparkColors=k?[1,7,6]:[2,3,4];
      const head=entry?p:((s.time*.125+.26)%1);
      const start=entry?Math.max(0,head-.34):head-.38;
      let last;
      for(let j=0;j<=90;j++){
        const u=start+(head-start)*j/90,level=entry?1-u:1-((u+1)%1);
        const rad=entry?.65*Math.pow(level,.86):.038+.429*Math.pow(level,.91);
        const angle=(entry?u*2.15:u*3.15)*tau+k*Math.PI+(entry?.35:s.time*.13);
        const pt=s.project(entry?level-.008:level,angle,rad),fade=j/90;
        const visibility=entry?1:s.orbitLight;
        const depth=bound(.63+pt.z*1.2);
        const alpha=fade*fade*depth*(1-s.spread)*visibility;
        if(last&&Math.abs(pt.y-last.y)<s.treeH*.07){
          g.globalAlpha=alpha*.91;g.strokeStyle=k?"#90ffc3":"#ffd398";g.lineWidth=entry?1.65:.87;
          g.beginPath();g.moveTo(last.x,last.y);g.lineTo(pt.x,pt.y);g.stroke();
          g.globalAlpha=alpha*.09;g.lineWidth=entry?5:3;g.stroke();
          if(j%3===0){g.globalAlpha=alpha*.73;g.fillStyle=k?"#bbffd6":particleColors[3];g.fillRect(pt.x+Math.sin(j*8.8)*2,pt.y+Math.cos(j*2.7)*2,1.45,1.45);}
          if(entry){
            for(let m=1;m<=3;m++){
              const swirl=(j*7.81+m*1.9+s.time*2+k), width=(1-fade+.16)*(14+6*m)*(1-p*.8);
              const px=pt.x+Math.cos(swirl)*width,py=pt.y+Math.sin(swirl*1.21)*width*.58;
              g.globalAlpha=alpha*(.45+.14*m);g.fillStyle=particleColors[sparkColors[m-1]];g.fillRect(px,py,1.8,1.8);
            }
          }
        }
        if(j===90&&alpha>0){
          g.globalAlpha=alpha;flare(pt.x,pt.y,entry?18:11,k?"151,255,189":"255,213,153");
          g.fillStyle="#fff9e6";g.fillRect(pt.x-1.25,pt.y-1.25,2.5,2.5);
        }
        last=pt;
      }
    }
  }
  return function draw(s){
    g.setTransform(s.ratio,0,0,s.ratio,0,0);g.clearRect(0,0,s.w,s.h);
    g.save();g.globalCompositeOperation="lighter";
    ground(s);guidingStars(s);fireworks(s);g.restore();
  };
}

(() => {
  "use strict";
  const stage=$("stage"), hero=stage.closest(".hero"), canvas=$("tree"), ink=canvas.getContext("2d");
  let renderer=createParticleRenderer($("field"));
  const paintWinter=createWinterSky($("weather")), greeting=$("greeting");
  const controls=stage.querySelector(".stage-tools");
  const lightingDuration=9.8;
  const ascentEnd=4.05, waveStart=5.68, waveTravel=2.90;
  const reduced=matchMedia("(prefers-reduced-motion: reduce)"), TAU=2*Math.PI;
  const {sin,cos,sqrt,abs,min,max,PI}=Math;
  const clamp=(x,a,b)=>max(a,min(b,x));
  const smooth=t=>t*t*(3-2*t);
  const mix=(a,b,k)=>a+(b-a)*k;
  let seed=41726;
  const random=()=> (seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
  const between=(a,b)=>mix(a,b,random());
  const pick=arr=>arr[Math.floor(random()*arr.length)];
  const snowColors=[2,3,3,6];
  const branchColors=[0,0,0,1,1,5,5,5,7];
  const shapeColors=[2,2,3,3,4,6,6,2,3,5];
  const waveSparkColors=[7,1,7,2,3,6,1,7,6];
  const stars=[], cards=[], hits=[];
  const compact=matchMedia("(max-width:700px)").matches;
  const density=(renderer.accelerated?1:.60)*(compact?.69:1);
  const treeRadius=y=>.012+.396*Math.pow(max(0,y),.92);
  function add(kind,t,a,r,color,tile,size){
    const ring=Math.pow(random(),.60)*1.08;
    const arm=Math.floor(random()*3);
    const galaxyAngle=arm*TAU/3+ring*3.8+(random()-.5)*(random()<.65?.85:4.6);
    const star={kind,t,a,r,color,tile,size,phase:random()*TAU,delay:random()*.21,
      cloudX:ring*cos(galaxyAngle),cloudY:ring*sin(galaxyAngle)*.75,
      cloudZ:between(-.83,.95)*(.25+.75*sqrt(ring)),spin:between(-1.2,1.3),
      luminous:between(.58,1),speed:between(.65,1.38),prevX:0,prevY:0,history:false};
    stars.push(star);return star;
  }
  // Seed discrete boughs, with more lights at each outer tip. The same lights
  // retain identities, colors and destinations throughout every transition.
  // Each tier overlaps the previous one. Raised ridges break the cone into a
  // sequence of swept, downward-facing fans when it turns in the light.
  for(let tier=0;tier<10;tier++){
    const level=(tier+.86)/10.1, count=Math.round((75+190*level)*density);
    const phase=.47*sin(tier*1.85);
    for(let i=0;i<count;i++){
      const a=random()*TAU,f=between(.43,1),crest=cos(a+phase);
      const radius=treeRadius(level)*f*(1+.036*sin(11*a+tier*2));
      const y=level-(.09+.034*level)*(1-f*f)-.074*level*crest*crest+.012*sin(6*a+tier)+between(-.008,.008);
      const mote=add("frost",y,a,radius,pick([0,0,0,1,5]),5,between(13,26)*(.55+.75*level));
      mote.luminous=between(.19,.36)*(.69+.31*f);
      if(i%2===0){
        const tip=add("needle",y+between(-.008,.012),a+between(-.015,.015),radius, pick([0,1,1,5,7]),0,between(2.2,4.5));
        tip.luminous=between(.57,.91);
      }
    }
  }
  for(let tier=0;tier<11;tier++){
    const t=(tier+.83)/11.15,limbs=Math.round(12+t*22),offset=tier*2.39996;
    const per=Math.round((19+17*t)*density);
    for(let branch=0;branch<limbs;branch++){
      const tip=treeRadius(t)*between(.91,1.07), drop=between(.074,.117),sweep=between(.12,.32);
      for(let j=0;j<per;j++){
        const f=Math.pow(random(),.65), needle=between(-1,1);
        const y=t-drop*(1-f*f)-.015*sin(f*PI)+needle*.008;
        const a=offset+TAU*branch/limbs+sweep*(1-f)+needle*(.12*(1-f)+.019);
        const r=tip*(.26+.74*f)+between(-.003,.003);
        const o=add("bough",y,a,r,pick(branchColors),j%32===0?1:0,between(2.0,5.7));
        o.luminous*=.75+.33*f;
      }
    }
  }
  for(let i=0;i<Math.round(1650*density);i++){
    const t=sqrt(random()),a=random()*TAU;
    const ripple=1+.033*sin(9*a+11*t)+.027*cos(4*a-22*t);
    const p=add("veil",t,a,treeRadius(t)*ripple*between(.92,1.035),pick(branchColors),0,between(1.7,4.0));
    p.luminous*=between(.54,.93);
  }
  for(let i=0;i<Math.round(1340*density);i++){
    const t=between(.023,1), strand=i%5===0?1:0;
    const a=t*TAU*(strand?3.12:4.12)+(strand?1.82:-.48)+between(-.10,.10);
    const y=t+.014*sin(a+1)+between(-.006,.006);
    const clr=strand?pick([0,1,5,6,7]):pick([2,2,2,3,3,6]);
    add("garland",y,a,treeRadius(t)*between(.972,1.045),clr,i%14===0?1:0,between(1.7,4.5));
  }
  for(let i=0;i<Math.round(560*density);i++){
    const t=.045+.946*sqrt(random()),type=random();
    add("jewel",t,random()*TAU,treeRadius(t)*between(.70,1.09),pick(shapeColors),
      type<.18?2:type<.83?0:1,between(5.3,type<.18?22:type<.83?12:18)*(.67+t*.4));
  }
  // Moving heads and tapering wakes share one spiral trajectory per comet.
  // Each wake dissolves into independent stars when the tree opens.
  for(let j=0;j<6;j++){
    const start=random(),base=random()*TAU,color=pick(j%2?[2,4,6]:[0,1,7]),rate=between(.075,.12);
    for(let k=0;k<31;k++){
      const tail=k/30,p=add("runner",start+k*.00125,base,between(-.003,.003),color,k===0?1:0,k===0?24:mix(6.4,1.3,tail));
      p.speed=rate;p.luminous=1-.87*tail;p.lead=j;
    }
  }
  for(let i=0;i<Math.round(560*density);i++){
    add("comet",random(),random()*TAU,between(.038,.18),pick(snowColors),i%9===0?1:0,between(1.6,5.4));
  }
  for(let i=0;i<Math.round(520*density);i++)add("ground",1.045,random()*TAU,sqrt(random())*.56,pick([0,1,2,3,7]),0,between(1.2,4.4));
  for(let i=0;i<Math.round(300*density);i++){
    const p=add("ambient",random(),random()*TAU,random(),pick(snowColors),0,i%15?between(2,5.5):between(7,12));
    p.cloudX=between(-1,1);p.cloudY=between(-1,1);p.color=i%5===0?1:7;
  }
  const positions=[[.43,-.76],[.61,.91],[.24,.35],[.79,-1.04],[.9,.42],[.62,-.33],[.39,-2.72],[.55,2.57],[.72,-2.23],[.78,1.85],[.93,3.02],[.96,-1.89],[.32,2.05],[.51,-1.65],[.75,.15],[.87,1.28]];
  const columns=Math.ceil(Math.sqrt(photos.length)),rows=Math.ceil(photos.length/columns);
  const cardFont = '9px ' + getComputedStyle(stage).getPropertyValue('--mono');
  for(let i=0;i<photos.length;i++){
    const [t,a]=positions[i],p=add("card",t,a,treeRadius(t)*1.055,3,0,0);
    stars.pop();
    p.cloudX=((i%columns+.5)/columns-.5)*1.74+between(-.035,.035);
    p.cloudY=((Math.floor(i/columns)+.5)/rows-.5)*1.40+between(-.035,.035);
    p.cloudZ=between(-.07,.07);p.i=i;p.tilt=between(-.15,.15);
    p.img=$("film").children[i].querySelector("img");p.card=null;
    const ready=()=>{
      const c=document.createElement("canvas");c.width=208;c.height=166;const g=c.getContext("2d");
      g.fillStyle="#fff8e8";g.fillRect(0,0,208,166);g.fillStyle="#fffdf7";g.fillRect(0,0,208,2);
      g.fillStyle="#71533118";
      for(let dot=0;dot<2300;dot++)g.fillRect(Math.random()*208,Math.random()*166,1,1);
      const sw=p.img.naturalWidth,sh=p.img.naturalHeight,sc=max(194/sw,137/sh);
      g.drawImage(p.img,(sw-194/sc)/2,(sh-137/sc)/2,194/sc,137/sc,7,7,194,137);
      g.fillStyle="#534b40";g.font=cardFont;g.fillText("REVERIAN",8,158);g.textAlign="right";g.fillText(pad(i+1),200,158);p.card=c;
      dirty=true;
    };
    p.img.addEventListener("load",ready);
    if(p.img.complete&&p.img.naturalWidth)queueMicrotask(ready);
    cards.push(p);
  }
  const vertices=new Float32Array(stars.length*6), trails=new Float32Array(stars.length*12);
  let signatureY=0,greetingSize=0;
  let w=1,h=1,ratio=1,treeH=1,homeX=0,homeY=0,cloudX=0,cloudY=0,galaxyW=1,galaxyH=1;
  let time=reduced.matches?lightingDuration:0,angle=-.08,drift=0,playing=!reduced.matches,dirty=true,visible=true,last=0,lastPaint=0;
  let spread=0,startSpread=0,target=0,morphTime=0,morphDuration=0;
  let arrival=reduced.matches?1:0, focusedPhoto=null, breath=1;
  hero.dataset.phase=arrival<1?"entry":"tree";
  let pointerId=null,drag=false,xDown=0,yDown=0,xLast=0,yLast=0,hover=-1,tilt=.095,tiltCos=1,tiltSin=.095;
  const pointer={x:0,y:0,strength:0,goal:0};
  let waveAge=-waveStart, waveLevel=-1;
  let holdUntil=0,co=1,si=0,cloudCos=1,cloudSin=0,cloudSpinCos=1,cloudSpinSin=0;
  const projected={x:0,y:0,z:0,scale:1,k:0,t:0};
  function projectOrbit(t,a,r){
    const x=sin(a)*r,z=cos(a)*r,dx=x*co+z*si,dz=-x*si+z*co;
    const depth=dz*tiltCos-(t-.51)*tiltSin,scale=treeH/(1-depth*.32);
    return {x:homeX+dx*scale,y:homeY+((t-.51)*tiltCos+dz*tiltSin)*scale,z:depth};
  }
  // The same front lights the needles, displaces them, and draws the falling shell.
  function updateWave(){
    waveAge=arrival*lightingDuration-waveStart;
    const progress=max(0,waveAge/waveTravel);
    waveLevel=waveAge<0?-1:1.035*progress*(.74+.26*progress);
  }
  function place(p){
    let t=p.t,a=p.a,r=p.r;
    if(p.kind==="runner"){
      t=(p.t+10-(time*p.speed)%10)%1;
      a+=t*TAU*(p.lead%3===0?-2.8:3.9)+time*.12;
      r=treeRadius(t)*(1.06+.055*sin(t*8+p.lead))+p.r;
    }else if(p.kind==="comet"){
      t=(p.t+10-(time*.05*p.speed)%10)%1;
      a+=time*(.32+p.speed*.13)+t*4.4;
      r=treeRadius(t)+p.r*(.72+.28*sin(time*.47+p.phase));
    }else if(p.kind==="garland")a+=.095*time;
    else if(p.kind==="veil"){a+=.026*sin(time*.69+p.t*12);t+=.008*cos(time*.61+p.a*3);}
    else if(p.kind==="ground")a+=.10*time;
    if(p.kind!=="ground")r*=breath;
    if(arrival<1&&p.kind!=="ambient"&&p.kind!=="ground"){
      const distance=waveLevel-t;
      if(distance>=0&&distance<.19){
        const push=sin(PI*distance/.19)*(1-distance/.19);
        r+=(.027+.08*t)*push;t+=.026*push;
      }
    }
    const x=sin(a)*r,y=p.kind==="ground"?1.033+.013*sin(a*3+p.phase):t,z=cos(a)*r;
    const hx=x*co+z*si,az=-x*si+z*co;
    const hz=az*tiltCos-(y-.51)*tiltSin;
    const hs=1/(1-hz*.32),homePX=hx*treeH*hs,homePY=((y-.51)*tiltCos+az*tiltSin)*hs*treeH;
    const k=smooth(clamp((spread-p.delay*.78)/(1-p.delay*.78),0,1));
    let gx=p.cloudX*cloudSpinCos-p.cloudY*cloudSpinSin,gy=p.cloudX*cloudSpinSin+p.cloudY*cloudSpinCos;
    // Cards move more slowly than the dust so a visitor can catch one.
    if(p.kind==="card"){
      gx=p.cloudX+.022*sin(time*.29+p.phase);gy=p.cloudY+.024*cos(time*.34+p.phase);
    }
    const yawSin=p.kind==="card"?cloudSin*.24:cloudSin,yawCos=p.kind==="card"?sqrt(1-yawSin*yawSin):cloudCos;
    const gz=-gx*yawSin+p.cloudZ*yawCos;
    gx=gx*yawCos+p.cloudZ*yawSin;
    const depth=1/(1-gz*.65),cx=gx*galaxyW*depth,cy=gy*galaxyH*depth;
    const wave=sin(k*PI),twist=wave*(.83+.31*p.spin+.79*(1-p.t));
    const dx=mix(homePX,cx,k),dy=mix(homePY,cy,k);
    const grow=1+wave*(.28+.12*p.speed);
    const ax=cos(twist),ay=sin(twist);
    let px=mix(homeX,cloudX,k)+(dx*ax-dy*ay)*grow;
    let py=mix(homeY,cloudY,k)+(dx*ay+dy*ax)*grow-wave*treeH*.06;
    if(arrival<1 && p.kind!=="ambient"){
      const ice=waveLevel-clamp(p.t,0,1)-p.delay*.09;
      const remain=1-smooth(clamp(ice/.14,0,1));
      const orbit=p.a+remain*1.9+p.t*4.2,reach=(.025+.026*p.t)*remain;
      px+=cos(orbit)*treeH*reach;py+=sin(orbit)*treeH*reach*.34;
    }
    if(p.kind!=="card"&&pointer.strength>.015){
      const rx=px-pointer.x,ry=py-pointer.y,reach=min(118,treeH*.23),sq=rx*rx+ry*ry;
      if(sq<reach*reach&&sq>1){
        const near=1-sqrt(sq)/reach,force=near*near*pointer.strength*30/sqrt(sq);
        px+=rx*force-ry*force*.29;py+=ry*force+rx*force*.29;
      }
    }
    if(p.kind==="ambient"){
      px=(p.r*w+sin(time*.22+p.a)*19+time*(1.3+p.speed)+w)%w;
      py=((p.t*h+time*(6+15*p.speed))%(h+20))-10;
    }
    projected.x=px;projected.y=py;projected.z=mix(hz,gz,k);projected.t=t;
    projected.scale=mix(hs,depth,k);projected.k=k;
    return projected;
  }
  function glow(g,x,y,r,stops) {
    if(r<.1)return;
    const f=g.createRadialGradient(x,y,0,x,y,r);for(const [k,c] of stops)f.addColorStop(k,c);
    g.fillStyle=f;g.fillRect(x-r,y-r,2*r,2*r);
  }
  function gatherCrown(x,y,progress){
    if(progress<=0||progress>=1)return;
    const strength=smooth(clamp(progress/.17,0,1))*smooth(clamp((1-progress)/.18,0,1));
    ink.save();ink.globalCompositeOperation="lighter";ink.lineCap="round";
    for(let i=0;i<144;i++){
      const lane=i%3,seed=(i*.618034)%1,scatter=(i*.414214)%1;
      const pull=smooth(clamp((progress-.11*seed)/.87,0,1));
      const theta=TAU*(lane/3+seed*.29+progress*(1+.2*lane));
      const radius=treeH*(.115+.115*scatter)*(1-pull);
      // Let the last few sparks settle into the light source.
      const core=treeH*.009*scatter*pull;
      const dx=core*cos(i*2.4),dy=core*sin(i*2.4);
      const orbitY=treeH*.065*(1-pull),flatten=.26+lane*.07;
      const px=x+dx+radius*cos(theta),py=y+dy+orbitY+radius*sin(theta)*flatten;
      const tail=.26*(1-pull);
      ink.globalAlpha=strength*(.35+.55*scatter);
      ink.strokeStyle=particleColors[waveSparkColors[i%waveSparkColors.length]];
      ink.lineWidth=max(.65,treeH*.0019);
      ink.beginPath();ink.moveTo(x+dx+radius*cos(theta-tail),y+dy+orbitY+radius*sin(theta-tail)*flatten);
      ink.lineTo(px,py);ink.stroke();
      const size=max(.9,treeH*.0034)*(.75+scatter);
      ink.fillStyle=i%4===0?"#fff2c5":ink.strokeStyle;
      ink.fillRect(px-size/2,py-size/2,size,size);
    }
    ink.restore();
  }
  function topper(){
    const pt=projectOrbit(-.008,0,0),k=smooth(spread);
    const x=mix(pt.x,cloudX,k),y=mix(pt.y,cloudY,k);
    const age=arrival*lightingDuration-ascentEnd;
    gatherCrown(x,y,(age+.45)/(waveStart-ascentEnd+.45));
    const formed=smooth(clamp((age-.10)/1.03,0,1));
    if(!formed)return;
    const charge=max(0,1-abs(waveAge+.10)/.38);
    const pulse=.5+.5*cos(time*.92);
    const r=treeH*(.049+.005*pulse+.021*charge)*(1-k*.55)*formed;
    const light=(1-.85*k)*formed;
    ink.save();
    ink.globalCompositeOperation="lighter";
    ink.translate(x,y);
    ink.globalAlpha=light*(.76+.18*pulse);
    glow(ink,0,0,r*2.2,[[0,"#ffdfaedd"],[.12,"#ffbd637d"],[.37,"#ffae4229"],[1,"#ff9d3200"]]);
    // Thin diffraction rays fall away from the centre at different lengths.
    ink.rotate(-.14);
    for(const [length,width,alpha] of [[1.42,.042,.94],[.62,.021,.48],[1.04,.035,.82],[.68,.022,.52]]){
      ink.save();
      ink.scale(width,length);
      ink.globalAlpha=light*alpha;
      glow(ink,0,0,r,[[0,"#fffcec"],[.26,"#fff1c3cc"],[.63,"#ffcb8180"],[1,"#ffb45500"]]);
      ink.restore();
      ink.rotate(PI/4);
    }
    ink.globalAlpha=light;
    glow(ink,0,0,r*.48,[[0,"#ffffff"],[.17,"#fffde5"],[.38,"#ffe5a5b0"],[1,"#ffbb5b00"]]);
    ink.restore();
  }
  function waveRim(level,a,offset=0){
    const radius=treeRadius(level)*(1.30+.038*sin(5*a+level*8))+offset;
    return projectOrbit(level+.010*sin(3*a+level*9)*level,a,radius);
  }
  function drawShockwave(){
    if(waveAge<0||arrival>=1||spread>.01)return;
    ink.save();ink.globalCompositeOperation="lighter";
    const crossing=waveAge/waveTravel;
    if(crossing<=1){
      const level=waveLevel, strength=smooth(clamp(waveAge/.09,0,1));
      const pathAt=height=>{
        const path=new Path2D();
        for(let i=0;i<=88;i++){
          const p=waveRim(height,TAU*i/88);
          if(!i)path.moveTo(p.x,p.y);else path.lineTo(p.x,p.y);
        }
        path.closePath();return path;
      };
      // A curved translucent wake connects the rim to the branches it just hit.
      const wakeHeight=max(-.008,level-.12);
      const tip=projectOrbit(wakeHeight,0,0),center=projectOrbit(level,0,0);
      const veil=ink.createLinearGradient(0,tip.y,0,center.y+2);
      veil.addColorStop(0,"#3ce58400");veil.addColorStop(.65,"#46ea982c");veil.addColorStop(1,"#b8ffb97e");
      ink.fillStyle=veil;ink.globalAlpha=strength;
      let outer=waveRim(level,0),inner=waveRim(wakeHeight,0);
      for(let i=1;i<=72;i++){
        const a=TAU*i/72,edge=waveRim(level,a),back=waveRim(wakeHeight,a);
        ink.beginPath();ink.moveTo(outer.x,outer.y);ink.lineTo(edge.x,edge.y);ink.lineTo(back.x,back.y);ink.lineTo(inner.x,inner.y);ink.closePath();ink.fill();
        outer=edge;inner=back;
      }
      const rim=pathAt(level);
      ink.lineJoin="round";
      for(const [width,color] of [[.051,"#3ded7b1b"],[.024,"#73ff9c4a"],[.010,"#b8ffc3a8"],[.0035,"#fff8d5f5"]]){
        ink.lineWidth=max(1,treeH*width);ink.strokeStyle=color;ink.stroke(rim);
      }
      ink.strokeStyle="#9ffabf76";ink.lineWidth=max(1,treeH*.0023);ink.stroke(pathAt(max(-.008,level-.057)));
      // Fragments peel off in a short wake along the circumference.
      for(let i=0;i<150;i++){
        const age=(crossing*3.6+i*.618034)%1;
        const a=i*2.39996+.33*crossing,base=max(0,level-age*.12);
        const lift=age*(.015+.09*level),spray=waveRim(base,a,lift);
        ink.globalAlpha=strength*(1-age)*(.52+.44*sin(a)**2);
        ink.fillStyle=particleColors[waveSparkColors[i%waveSparkColors.length]];
        const s=(i%6===0?.0048:.0028)*treeH;
        ink.fillRect(spray.x-s*.5,spray.y-s*.5,s,s);
      }
    }
    const landing=waveAge-waveTravel;
    if(landing>=0){
      const base=projectOrbit(1.035,0,0);
      for(let i=0;i<2;i++){
        const t=(landing-.13*i)/(.89-.10*i);
        if(t<0||t>=1)continue;
        const r=treeH*(.54+.58*(1-(1-t)**2));
        ink.globalAlpha=(1-t)**1.4*(i?.48:.90);
        ink.save();ink.translate(base.x,base.y);ink.scale(1,.115);
        const wake=ink.createRadialGradient(0,0,r*.81,0,0,r*1.055);
        wake.addColorStop(0,"#53e5a000");wake.addColorStop(.60,"#64f8ac36");wake.addColorStop(.80,"#c4ffceab");wake.addColorStop(1,"#76f8a600");
        ink.fillStyle=wake;ink.fillRect(-r*1.06,-r*1.06,r*2.12,r*2.12);ink.restore();
        ink.strokeStyle="#e4ffd2cc";ink.lineWidth=1.2;ink.beginPath();ink.ellipse(base.x,base.y,r,r*.115,0,0,TAU);ink.stroke();
      }
    }
    ink.restore();
  }
  function drawCards(){
    hits.length=0;
    if(nextEdition||regrouping&&spread>.55)return;
    for(const p of cards){
      const v=place(p),front=v.z/max(.045,treeRadius(p.t));
      const reveal=arrival===1?1:smooth(clamp((waveLevel-p.t)/.20,0,1));
      const opacity=mix(smooth(clamp((front+.19)/.51,0,1)),1,v.k)*reveal*(regrouping?max(0,1-spread/.55):1);
      if(!p.card||opacity<.065)continue;
      const base=mix(treeH*(.056+.023*p.t),min(treeH*.135,w*.17),v.k)*v.scale;
      const width=base*mix(.83+.17*min(1,abs(front)),1,v.k),height=base*.8;
      const px=mix(v.x,clamp(v.x,width*.55+6,w-width*.55-6),v.k);
      // Reserve the foot of the tree for the greeting, including while tilted.
      const low=homeY+treeH*.15;
      const treeY=min(v.y-max(0,v.y-low)*.32,signatureY-greetingSize*.65-24-height*.6);
      const py=mix(treeY,clamp(v.y,height*.6+10,h-height*.6-74),v.k);
      hits.push({i:p.i,x:px,y:py,w:width,h:height,z:v.z,a:opacity,
        rotation:p.tilt+sin(time*.48+p.phase)*(.035+v.k*.12)+sin(v.k*PI)*p.spin*.72,card:p.card});
    }
    hits.sort((a,b)=>a.z-b.z);
    for(const p of hits){
      if(p.i===focusedPhoto)continue;
      ink.save();ink.globalAlpha=p.a;
      ink.translate(p.x,p.y);ink.rotate(p.rotation);
      const focused=p.i===hover;
      ink.shadowColor=focused?"#fee1a3":"#040810";ink.shadowBlur=focused?15:5;
      ink.drawImage(p.card,-p.w/2,-p.h/2,p.w,p.h);
      ink.shadowBlur=0;ink.strokeStyle=focused?"#ffdea6":"#ffe6ae96";ink.lineWidth=.8;ink.strokeRect(-p.w/2,-p.h/2,p.w,p.h);
      ink.restore();
    }
  }
  // Mirror the live particle field in shallow, drifting bands below the shoreline.
  const reflection=document.createElement("canvas");
  reflection.width=192;reflection.height=80;
  const water=reflection.getContext("2d");
  function drawLake(){
    if(spread>=1||waveLevel<.65)return;
    const edge=homeY+treeH*.51, depth=min(treeH*.36,h-edge);
    if(depth<1)return;
    water.clearRect(0,0,192,80);
    water.drawImage(renderer.canvas,(homeX-treeH*.5)*ratio,(edge-treeH)*ratio,treeH*ratio,treeH*ratio,0,0,192,80);
    ink.save();
    ink.globalCompositeOperation="lighter";
    for(let y=0;y<depth;y+=2){
      const f=y/depth;
      const ripple=sin(y*1.42+time)*3+cos(y*.31-time*.6)*(2+f*8);
      ink.globalAlpha=.77*(1-spread)*(1-f)**1.2;
      ink.drawImage(reflection,0,76-f*68,192,4,homeX-treeH*.5+ripple,edge+y,treeH,2.3);
    }
    ink.restore();
  }
  function render(resetHistory=false) {
    co=cos(angle);si=sin(angle);tiltCos=cos(tilt);tiltSin=sin(tilt);breath=1+.018*sin(time*.82);
    const yaw=angle*.58,spin=time*.066;
    cloudCos=cos(yaw);cloudSin=sin(yaw);cloudSpinCos=cos(spin);cloudSpinSin=sin(spin);
    updateWave();
    const front=waveLevel,small=w<=700;
    const ascent=min(1,arrival*lightingDuration/ascentEnd),orbitLight=smooth(clamp((waveAge-waveTravel)/.65,0,1));
    paintWinter({w,h,ratio,small,treeH,homeX,homeY,time,spread,arrival,ascent,orbitLight,impactTime:waveStart+waveTravel,focused:focusedPhoto!==null,project:projectOrbit});
    const skyLight=(.24+.66*smooth(clamp((arrival-.64)/.36,0,1))+.10*sin(time*.19));
    stage.style.setProperty("--winter-light",skyLight.toFixed(2));
    stage.style.setProperty("--sky-pan",(sin(time*.14)*w*.008).toFixed(1)+"px");
    stage.style.setProperty("--sky-rise",(cos(time*.10)*h*.005).toFixed(1)+"px");
    const signature=smooth(clamp((waveAge-waveTravel)/(lightingDuration-waveStart-waveTravel),0,1))*(1-smooth(clamp(spread/.36,0,1)));
    // Keep the lettering facing the viewer as the lower branches turn behind it.
    const sway=reduced.matches?0:min(5,treeH*.011);
    const shiftX=sway*si,shiftY=sway*(tiltSin*.32+(co-1)*.12+(breath-1)*11);
    greeting.style.translate=shiftX.toFixed(2)+"px "+shiftY.toFixed(2)+"px";
    greeting.style.opacity=String(signature);
    // Use the scene clock so replay and background tabs follow the same reveal.
    if(controls.inert !== (arrival<1)){
      controls.inert=arrival<1;
      if(!controls.inert)wake();
    }
    if(greeting.inert!==(signature<.95))greeting.inert=signature<.95;
    greeting.style.clipPath=signature===1?"none":"inset(-80% "+((1-signature)*103)+"% -90% -8%)";
    let n=0,l=0;
    const sizeUnit=clamp(treeH/480,.63,1.62);
    for(let i=0;i<stars.length;i++){
      const p=stars[i];
      const ice=front-clamp(p.t,0,1)-p.delay*.09;
      const growing=arrival<1&&p.kind!=="ambient";
      if(growing&&ice<=0){p.history=false;continue;}
      const v=place(p);
      const depth=clamp((v.z+.45)*1.04,.14,1.28);
      const pulse=.82+.18*sin(time*(1.53+.4*p.speed)+p.phase+v.t*10);
      const ray=.5+.5*sin(v.t*27-time*2.9-p.a*.23);
      const layer=p.kind==="garland"?1.02+.78*ray*ray:p.kind==="ambient"?.42:p.kind==="runner"?1.35:1;
      let alpha=clamp((.52+depth*.66)*pulse*layer*p.luminous,0,1);
      if(p.kind==="ground")alpha*=mix(.48,.88,v.k);
      const surge=growing?clamp(1-ice/.15,0,1):0;
      if(growing)alpha=min(1,alpha*(1+surge*1.2))*min(1,ice*74);
      const size=max(1.22,p.size*sizeUnit*v.scale*(.84+.35*depth)*(1+v.k*.65+sin(v.k*PI)*.31+surge*.60));
      const onscreen=v.x>-size&&v.x<w+size&&v.y>-size&&v.y<h+size;
      if(onscreen){
        const b=n++*6;
        vertices[b]=v.x;vertices[b+1]=v.y;vertices[b+2]=size;vertices[b+3]=alpha;
        const green=p.color===0||p.color===1||p.color===5||p.color===7;
        const color=surge>.38&&green?7:p.color;
        const frost=p.kind==="frost";
        vertices[b+4]=(frost&&v.k>.7?0:p.tile)*8+color;
        if(frost)vertices[b+2]*=mix(1,.22,v.k);
        vertices[b+5]=frost?.55*sin(p.a+angle)+p.spin*.15:p.phase+time*.35*p.spin+v.k*p.spin*2.3;
        if(!resetHistory&&p.history&&p.kind!=="ambient"&&(i%3===0||p.kind==="comet")){
          const dx=v.x-p.prevX,dy=v.y-p.prevY,dist=sqrt(dx*dx+dy*dy);
          if(dist>1.25){
            const reach=min(2.2,50/dist),b=l*6;l+=2;
            trails[b]=v.x-dx*reach;trails[b+1]=v.y-dy*reach;trails[b+2]=1;trails[b+3]=.012;trails[b+4]=-1-p.color;
            trails[b+6]=v.x;trails[b+7]=v.y;trails[b+8]=1;trails[b+9]=alpha*min(.66,dist*.07);trails[b+10]=-1-p.color;
          }
        }
      }
      p.prevX=v.x;p.prevY=v.y;p.history=true;
    }
    renderer.render(vertices,n,trails,l,w,h,ratio);
    ink.setTransform(ratio,0,0,ratio,0,0);ink.clearRect(0,0,w,h);
    drawLake();drawShockwave();drawCards();topper();
    dirty=false;
  }
  function resize(){
    w=stage.clientWidth;h=stage.clientHeight;if(w<2||h<2)return;

    ratio=min(devicePixelRatio||1,renderer.accelerated?1.8:1.35);
    for(const c of [canvas,renderer.canvas,$("weather")]){c.width=Math.round(w*ratio);c.height=Math.round(h*ratio);}
    treeH=max(1,min(h*.76,w*1.03,(h-102)*.89));
    homeX=w*.5;
    homeY=(h-66)*.5+treeH*.008;
    cloudX=w*.50;cloudY=(h-40)*.49;galaxyW=w*.55;galaxyH=(h-45)*.63;
    greetingSize=clamp(treeH*.084,23,60);
    signatureY=min(h-98-greetingSize*.6,homeY+treeH*.526);
    greeting.style.left=homeX+"px";greeting.style.top=signatureY+"px";
    greeting.style.fontSize=greetingSize+"px";
    render(true);
  }
  function motionLabel(){const b=$("motion"),s=playing?"暂停展览":"继续展览";b.textContent=playing?"Ⅱ":"▷";b.title=s;b.setAttribute("aria-label",s);}
  let nextEdition=null,regrouping=false;
  function replaceEdition(){
    const edition=nextEdition;
    nextEdition=null;
    currentYear=edition.year;
    photos=edition.photos;
    particleColors=edition.palette;
    renderer.recolor();
    shell.style.setProperty("--lake-image","url("+edition.lake+")");
    $("year").textContent=String(edition.year);
    cards.forEach((card,i)=>{
      card.card=null;
      card.img.src=photos[i].src;
    });
    regrouping=!reduced.matches;
    shell.inert=false;
    setSpread(0);
    wake();
  }
  $("years")?.addEventListener("change",event=>{
    const edition=editions.find(e=>String(e.year)===event.target.value);
    if(!edition || nextEdition)return;
    nextEdition=edition;
    showFilm(false);
    shell.inert=true;
    if(reduced.matches)replaceEdition();
    else setSpread(1);
  });
  function setSpread(next){
    const cloud=next===1;
    if(cloud)regrouping=false;
    if(arrival<1){arrival=1;time=max(time,lightingDuration);}
    if(target!==next){
      startSpread=spread;target=next;morphTime=0;
      morphDuration=reduced.matches?0:(cloud?1.16:1.72)*max(.36,abs(target-spread));
    }
    hero.dataset.phase=cloud?(spread===1?"cloud":"bloom"):(spread===0?"tree":"return");
    hero.classList.toggle("cloud",cloud);greeting.inert=cloud;
    $("morph").setAttribute("aria-pressed",String(cloud));$("morph").querySelector("strong").textContent=cloud?"聚回圣诞树":"自由选片";
    hover=-1;$("hoverTag").style.opacity=0;
    if(!morphDuration){regrouping=false;spread=target;hero.dataset.phase=cloud?"cloud":"tree";render(true);}
    dirty=true;
  }
  function toggle(){showFilm(false);setSpread(1-target);}
  function frame(i){
    const p=hits.find(card=>card.i===i),r=canvas.getBoundingClientRect();
    if(p)return {x:r.left+p.x,y:r.top+p.y,w:p.w,rotation:p.rotation};
    const v=place(cards[i]);return {x:r.left+v.x,y:r.top+v.y,w:treeH*.10,rotation:0};
  }
  scene={
    frame,
    browse:presentPhoto,
    expand(){setSpread(1);},
    gather(){setSpread(0);},
    markFocused(i){focusedPhoto=i;hero.dataset.phase=i===null?(target?"cloud":"tree"):"photo";dirty=true;render(true);}
  };
  $("morph").onclick=toggle;
  $("motion").onclick=()=>{playing=!playing;drift=0;soundtrack.setScenePaused(!playing);motionLabel();dirty=true;};
  $("replay").onclick=()=>{
    showFilm(false);scene.gather();spread=target=startSpread=morphTime=morphDuration=0;
    arrival=reduced.matches?1:0;time=reduced.matches?lightingDuration:0;
    angle=-.08;tilt=.095;drift=0;holdUntil=0;pointer.strength=pointer.goal=0;
    playing=!reduced.matches;hero.dataset.phase=arrival?"tree":"entry";
    motionLabel();render(true);
  };
  const hit=(x,y)=>{
    for(let i=hits.length-1;i>=0;i--){
      const p=hits[i];if(p.a<.45)continue;
      const dx=x-p.x,dy=y-p.y,ax=cos(p.rotation),ay=sin(p.rotation);
      if(abs(dx*ax+dy*ay)<=max(p.w*.53,13)&&abs(-dx*ay+dy*ax)<=max(p.h*.53,13))return p;
    }
    return null;
  };
  function point(e){const r=canvas.getBoundingClientRect();return [e.clientX-r.left,e.clientY-r.top];}
  function hoverAt(p){
    const tag=$("hoverTag");hover=p?p.i:-1;tag.style.opacity=p?1:0;
    if(p){tag.textContent=pad(p.i+1);tag.style.left=clamp(p.x,74,w-74)+"px";tag.style.top=(p.y-p.h*.58)+"px";}
    canvas.style.cursor=p?"pointer":drag?"grabbing":"grab";dirty=true;
  }
  function openCard(p){
    hoverAt(null);pointer.goal=0;scene.browse(p.i);
  }
  canvas.addEventListener("pointerdown",e=>{
    const dismiss=!film.inert||shell.classList.contains("idle")&&e.pointerType==="touch";
    showFilm(false);
    if(dismiss)return;
    if(pointerId!==null||e.button!==0)return;
    pointerId=e.pointerId;[xDown,yDown]=point(e);xLast=xDown;yLast=yDown;drag=false;drift=0;
    pointer.x=xDown;pointer.y=yDown;pointer.goal=1;canvas.setPointerCapture(pointerId);holdUntil=time+1;
  });
  canvas.addEventListener("pointermove",e=>{
    const [x,y]=point(e);pointer.x=x;pointer.y=y;pointer.goal=reduced.matches?0:1;
    if(pointerId===e.pointerId){
      if(Math.hypot(x-xDown,y-yDown)>6)drag=true;
      if(drag){
        const delta=(x-xLast)*.007;angle+=delta;
        tilt=clamp(tilt+(y-yLast)*.0025,-.18,.34);drift=clamp(delta,-.075,.075);hoverAt(null);
      }
      xLast=x;yLast=y;dirty=true;
    }else if(pointerId===null&&e.pointerType!=="touch")hoverAt(hit(x,y));
  });
  canvas.addEventListener("pointerup",e=>{
    if(pointerId!==e.pointerId)return;
    pointerId=null;pointer.goal=e.pointerType==="touch"?0:1;holdUntil=time+1;
    if(!drag){
      const [x,y]=point(e),p=hit(x,y);
      if(p)openCard(p);
    }
    drag=false;hoverAt(null);
  });
  canvas.addEventListener("lostpointercapture",()=>{pointerId=null;drag=false;pointer.goal=0;});
  canvas.addEventListener("pointerleave",()=>{pointer.goal=0;hoverAt(null);});
  canvas.addEventListener("keydown",e=>{
    if(e.key==="ArrowLeft"||e.key==="ArrowRight"){e.preventDefault();angle+=e.key==="ArrowLeft"?-.25:.25;dirty=true;}
    if(e.key==="ArrowUp"||e.key==="ArrowDown"){e.preventDefault();tilt=clamp(tilt+(e.key==="ArrowUp"?-.065:.065),-.18,.34);dirty=true;}
    if(e.key==="Enter"){e.preventDefault();scene.browse(0);}
  });
  document.addEventListener("keydown",e=>{
    if($("annualModal") && !$("annualModal").hidden)return;
    if(nextEdition||e.code!=="Space"||e.repeat||viewer.open||e.altKey||e.ctrlKey||e.metaKey)return;
    if(e.target.closest(".site-header,button,a,input,textarea,select")&&e.target!==$("morph"))return;
    e.preventDefault();toggle();
  });
  reduced.addEventListener("change",()=>{playing=!reduced.matches;if(reduced.matches){if(nextEdition)replaceEdition();arrival=1;spread=target;morphDuration=0;hero.dataset.phase=viewer.open?"photo":target?"cloud":"tree";}dirty=true;motionLabel();});
  function animate(now){
    requestAnimationFrame(animate);
    if(document.hidden||!visible){last=now;return;}
    const cadence=viewer.open?85:renderer.accelerated?16:31;
    if(now-lastPaint<cadence)return;
    const dt=min((now-(last||now))/1000,.12);last=now;lastPaint=now;
    let changing=false;
    const step=arrival<1?dt*(lightingDuration/8):dt;
    if(arrival<1&&playing){arrival=min(1,arrival+step/lightingDuration);changing=true;if(arrival===1&&target===0)hero.dataset.phase="tree";}
    if(morphDuration>0){
      morphTime+=dt;const f=min(1,morphTime/morphDuration);spread=mix(startSpread,target,smooth(f));changing=true;
      if(f===1){morphDuration=0;spread=target;hero.dataset.phase=target?"cloud":"tree";if(nextEdition)replaceEdition();else regrouping=false;}
    }
    if(playing){time+=step*(viewer.open?.42:1);if(!viewer.open&&pointerId===null&&hover<0&&time>holdUntil)angle+=dt*mix(.09,.045,spread);}
    if(pointerId===null&&abs(drift)>.0002){angle+=drift*dt*43;drift*=Math.exp(-dt*7);changing=true;}
    if(abs(pointer.goal-pointer.strength)>.005){pointer.strength=mix(pointer.strength,pointer.goal,min(1,dt*9));changing=true;}
    if(playing||changing||dirty)render();
  }
  renderer.canvas.addEventListener("webglcontextlost",e=>{
    e.preventDefault();const next=document.createElement("canvas");next.id="field";next.setAttribute("aria-hidden","true");
    renderer.canvas.replaceWith(next);next.getContext("2d");renderer=createParticleRenderer(next);resize();
  },{once:true});
  new ResizeObserver(resize).observe(stage);
  new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;dirty=true;}).observe(stage);
  document.fonts.ready.then(resize);motionLabel();resize();requestAnimationFrame(animate);

  // Annual Rings ("年轮") hidden easter-egg modal
  (() => {
    const dataEl = $("annual-archives");
    const trigger = $("annualTrigger");
    const modal = $("annualModal");
    const closeBtn = $("annualClose");
    const yearsNav = $("annualYears");
    const imgEl = $("annualImage");
    const growingEl = $("annualGrowing");
    const starsCanvas = $("annualStars");
    const slotsEl = $("annualSlots");
    const footerEl = $("annualFooter");
    const countEl = $("annualCount");
    const emptyNoteEl = $("annualEmptyNote");
    if (!dataEl || !trigger || !modal || !closeBtn || !yearsNav || !imgEl) return;

    const payload = JSON.parse(dataEl.textContent || "{}");
    const archives = Array.isArray(payload) ? payload : (payload.archives || []);
    if (!archives.length) return;
    const totalFrames = Number(payload.totalFrames) || 50;
    const defaultYear = Number(payload.defaultYear) || archives[archives.length - 1].year;
    const yearButtons = [...yearsNav.querySelectorAll("[data-annual-year]")];
    const slotMap = new Map(
      slotsEl ? [...slotsEl.querySelectorAll("[data-slot]")].map(el => [Number(el.dataset.slot), el]) : []
    );

    let activeYear = defaultYear;
    let switchTimer = 0;
    let switchToken = 0;
    let closeTimer = 0;
    let opener = null;

    // Gentle starfield renderer for growing annual rings (2027+)
    let starBackdrop = null;
    let twinkles = [];
    let starRaf = 0;
    let starRunning = false;

    const initStarfield = () => {
      if (starBackdrop || !starsCanvas) return;
      const size = 960;
      starsCanvas.width = size;
      starsCanvas.height = size;
      starBackdrop = document.createElement("canvas");
      starBackdrop.width = size;
      starBackdrop.height = size;
      const g = starBackdrop.getContext("2d");
      if (!g) return;
      g.fillStyle = "#0a1627";
      g.fillRect(0, 0, size, size);
      g.globalCompositeOperation = "lighter";

      let seed = 78632;
      const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
      const glow = (ctx, x, y, r, col, a) => {
        const grad = ctx.createRadialGradient(x, y, 0, x, y, r);
        grad.addColorStop(0, `rgba(${col},${a})`);
        grad.addColorStop(1, `rgba(${col},0)`);
        ctx.fillStyle = grad;
        ctx.fillRect(x - r, y - r, r * 2, r * 2);
      };

      for (let i = 0; i < 600; i++) {
        const x = rnd();
        const y = .64 - .42 * x + .09 * Math.sin(6 * x) + (rnd() + rnd() + rnd() - 1.5) * .21;
        glow(g, x * size, y * size, 12 + rnd() * 92, x > .56 ? "23,110,107" : "61,81,140", .008);
      }
      for (let i = 0; i < 1400; i++) {
        const x = rnd() * size;
        const y = rnd() * size;
        const r = Math.pow(rnd(), 7);
        const col = rnd() > .65 ? "255,216,154" : "186,223,255";
        glow(g, x, y, .7 + 2.1 * r, col, .36 + r * .46);
        if (r > .93) glow(g, x, y, 7, col, .11);
      }
      twinkles = Array.from({length: 28}, () => ({
        x: rnd() * size,
        y: rnd() * size,
        r: 4.5 + rnd() * 5.5,
        phase: rnd() * Math.PI * 2,
        speed: .45 + rnd() * .55,
      }));
    };

    const drawStarFrame = (now) => {
      if (!starsCanvas || !starBackdrop) return;
      const g = starsCanvas.getContext("2d");
      if (!g) return;
      g.globalCompositeOperation = "source-over";
      g.drawImage(starBackdrop, 0, 0);
      g.globalCompositeOperation = "lighter";
      const t = now * 0.001;
      for (const s of twinkles) {
        const pulse = reduced.matches ? .72 : (.38 + .58 * (.5 + .5 * Math.sin(t * s.speed + s.phase)));
        const halo = g.createRadialGradient(s.x, s.y, 0, s.x, s.y, s.r * 2.4);
        halo.addColorStop(0, `rgba(255,222,162,${.34 * pulse})`);
        halo.addColorStop(1, "rgba(255,222,162,0)");
        g.fillStyle = halo;
        g.fillRect(s.x - s.r * 2.4, s.y - s.r * 2.4, s.r * 4.8, s.r * 4.8);

        g.fillStyle = `rgba(255,234,190,${.55 * pulse})`;
        g.beginPath();
        for (let j = 0; j < 8; j++) {
          const a = j * Math.PI / 4;
          const rad = j % 2 ? 1.0 : s.r;
          const px = s.x + Math.cos(a) * rad;
          const py = s.y + Math.sin(a) * rad;
          if (j === 0) g.moveTo(px, py); else g.lineTo(px, py);
        }
        g.closePath();
        g.fill();
      }
    };

    const stopStars = () => {
      starRunning = false;
      cancelAnimationFrame(starRaf);
      starRaf = 0;
    };

    const startStars = (shouldAnimate) => {
      initStarfield();
      drawStarFrame(performance.now());
      if (!shouldAnimate || reduced.matches || document.hidden) {
        stopStars();
        return;
      }
      if (starRunning) return;
      starRunning = true;
      const tick = (now) => {
        if (!starRunning || modal.hidden || document.hidden) {
          stopStars();
          return;
        }
        drawStarFrame(now);
        starRaf = requestAnimationFrame(tick);
      };
      starRaf = requestAnimationFrame(tick);
    };

    const updateYearButtons = (year) => {
      yearButtons.forEach(btn => {
        const active = Number(btn.dataset.annualYear) === year;
        btn.classList.toggle("is-active", active);
        btn.setAttribute("aria-pressed", String(active));
      });
    };

    const renderGrowingEntry = (entry, token) => {
      if (!growingEl || !slotsEl) return;
      const seen = new Set();
      const validFrames = [];
      for (const frame of entry.frames || []) {
        const slot = Number(frame.slot);
        if (!Number.isInteger(slot) || slot < 1 || slot > totalFrames || !frame.src || seen.has(slot)) continue;
        seen.add(slot);
        validFrames.push({slot, src: frame.src, alt: frame.alt || "", position: frame.position || "50% 50%"});
      }
      const frameBySlot = new Map(validFrames.map(f => [f.slot, f]));

      slotMap.forEach((cell, slotId) => {
        const frame = frameBySlot.get(slotId);
        const existing = cell.querySelector("img");
        if (!frame) {
          if (existing) existing.remove();
          cell.classList.remove("has-frame");
          return;
        }
        if (existing && existing.getAttribute("src") === frame.src) {
          existing.style.objectPosition = frame.position;
          existing.alt = frame.alt;
          cell.classList.add("has-frame");
          if (existing.complete && existing.naturalWidth > 0) existing.classList.add("is-loaded");
          return;
        }
        cell.replaceChildren();
        const img = document.createElement("img");
        img.className = "annual-slot-img";
        img.loading = "lazy";
        img.decoding = "async";
        img.draggable = false;
        img.alt = frame.alt;
        img.style.objectPosition = frame.position;
        img.onload = () => {
          if (token !== switchToken || modal.hidden) return;
          cell.classList.add("has-frame");
          requestAnimationFrame(() => img.classList.add("is-loaded"));
        };
        img.onerror = () => {
          img.remove();
          cell.classList.remove("has-frame");
        };
        img.src = frame.src;
        cell.append(img);
        if (img.complete && img.naturalWidth > 0) {
          cell.classList.add("has-frame");
          img.classList.add("is-loaded");
        }
      });

      const count = validFrames.length;
      if (countEl) countEl.textContent = String(count).padStart(2, "0");
      if (emptyNoteEl) {
        const hideNote = count > 0;
        emptyNoteEl.classList.toggle("is-hidden", hideNote);
        emptyNoteEl.setAttribute("aria-hidden", String(hideNote));
      }

      imgEl.hidden = true;
      growingEl.hidden = false;
      startStars(count < totalFrames);
      requestAnimationFrame(() => { if (token === switchToken) growingEl.classList.remove("is-switching"); });
    };

    const loadYearEntry = (year, animateFade) => {
      const entry = archives.find(item => item.year === year) || archives[archives.length - 1];
      if (!entry) return;
      activeYear = entry.year;
      updateYearButtons(activeYear);
      clearTimeout(switchTimer);
      const token = ++switchToken;

      const swap = () => {
        if (token !== switchToken) return;
        if (entry.kind === "growing") {
          renderGrowingEntry(entry, token);
          return;
        }
        stopStars();
        if (growingEl) growingEl.hidden = true;
        if (countEl) countEl.textContent = String(totalFrames).padStart(2, "0");
        if (emptyNoteEl) {
          emptyNoteEl.classList.add("is-hidden");
          emptyNoteEl.setAttribute("aria-hidden", "true");
        }
        imgEl.hidden = false;
        imgEl.alt = `${entry.year} 年度摄影拼图`;
        if (imgEl.getAttribute("src") === entry.image && imgEl.complete) {
          requestAnimationFrame(() => { if (token === switchToken) imgEl.classList.remove("is-switching"); });
          return;
        }
        const reveal = () => {
          if (token !== switchToken) return;
          requestAnimationFrame(() => { if (token === switchToken) imgEl.classList.remove("is-switching"); });
        };
        imgEl.onload = reveal;
        imgEl.onerror = reveal;
        imgEl.src = entry.image;
        if (imgEl.complete) reveal();
      };

      if (animateFade && !reduced.matches) {
        imgEl.classList.add("is-switching");
        if (growingEl) growingEl.classList.add("is-switching");
        switchTimer = window.setTimeout(swap, 175);
      } else {
        imgEl.classList.remove("is-switching");
        if (growingEl) growingEl.classList.remove("is-switching");
        swap();
      }
    };

    const openAnnual = () => {
      if (!modal.hidden) return;
      clearTimeout(closeTimer);
      opener = document.activeElement;
      showFilm(false);
      shell.classList.add("annual-open");
      modal.hidden = false;
      loadYearEntry(defaultYear, false);
      requestAnimationFrame(() => modal.classList.add("is-open"));
      closeBtn.focus({preventScroll: true});
    };

    const closeAnnual = () => {
      if (modal.hidden) return;
      clearTimeout(switchTimer);
      switchToken++;
      stopStars();
      modal.classList.remove("is-open");
      shell.classList.remove("annual-open");
      const finish = () => {
        modal.hidden = true;
        if (opener && typeof opener.focus === "function") opener.focus({preventScroll: true});
        opener = null;
      };
      if (reduced.matches) finish();
      else closeTimer = window.setTimeout(finish, 420);
    };

    trigger.addEventListener("click", (event) => {
      event.stopPropagation();
      openAnnual();
    });
    closeBtn.addEventListener("click", closeAnnual);
    modal.addEventListener("click", (event) => {
      if (event.target === modal) closeAnnual();
    });
    yearsNav.addEventListener("click", (event) => {
      const btn = event.target.closest("[data-annual-year]");
      if (!btn) return;
      const year = Number(btn.dataset.annualYear);
      if (year !== activeYear) loadYearEntry(year, true);
    });
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && !modal.hidden) {
        event.preventDefault();
        closeAnnual();
      }
    });
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) stopStars();
      else if (!modal.hidden && growingEl && !growingEl.hidden) {
        const cur = archives.find(item => item.year === activeYear);
        if (cur && cur.kind === "growing") startStars((cur.frames || []).length < totalFrames);
      }
    });
  })();
})();
