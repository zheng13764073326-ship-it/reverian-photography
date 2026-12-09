import {clamp,currentMaterial,templateFor,type Catalog,type Layer,type CameraBack,type Photo,type Sheet} from './model';
export type Rect={x:number;y:number;w:number;h:number};
export type HitBox=Rect&{layer:Layer};
export function positioned(s:Sheet,id:Layer,b:Rect):Rect{
 const offset=s.offsets?.[id];
 return offset?{...b,x:b.x+s.width*offset.x,y:b.y+s.height*offset.y}:b;
}
const box=(x:number,y:number,w:number,h:number):Rect=>({x,y,w,h});
const images=new Map<string,Promise<HTMLImageElement>>();
function loadImage(src:string){
 let pending=images.get(src);
 if(!pending){
  pending=new Promise<HTMLImageElement>((resolve,reject)=>{const im=new Image();im.onload=()=>resolve(im);im.onerror=()=>reject(new Error('图像加载失败'));im.src=src;});
  images.set(src,pending);pending.catch(()=>{if(images.get(src)===pending)images.delete(src);});
  if(images.size>18)images.delete(images.keys().next().value!);
 }
 return pending;
}
export function photoBoxes(s:Sheet):Rect[]{
 if(s.freeform)return [];
 const {width:w,height:h}=s,u=Math.min(w,h),m=u*s.margin/100,g=.02*u;
 if(s.template==='palette')return [box(m,h*.17,w-2*m,h*.56)];
 if(s.template==='essay')return [box(w*.41,h*.19,w*.59-m,h*.66)];
 if(s.template==='cover')return [box(m,h*.245,w-2*m,h*.67)];
 if(s.template==='contents'){
  const top=h*.21,row=(h*.70-g*3)/4;
  return Array.from({length:4},(_,i)=>box(w*.32,top+i*(row+g),w*.68-m,row));
 }
 if(s.template==='note')return [box(m,m,w-2*m,h-2*m-.142*u)];
 if(s.template==='finder')return [box(m,h*.53,w-2*m,h*.47-m)];
 const top=m+.105*u,bottom=h-m-.075*u,ww=w-2*m,hh=bottom-top;
 if(s.template==='pair'){
  if(w>=h)return [box(m,top,(ww-g)/2,hh),box(m+(ww+g)/2,top,(ww-g)/2,hh)];
  return [box(m,top,ww,(hh-g)/2),box(m,top+(hh+g)/2,ww,(hh-g)/2)];
 }
 return Array.from({length:4},(_,i)=>box(m+(i%2)*(ww+g)/2,top+Math.floor(i/2)*(hh+g)/2,(ww-g)/2,(hh-g)/2));
}
export function crops(p:Photo,img:HTMLImageElement,b:Rect){
 const scale=Math.max(b.w/img.naturalWidth,b.h/img.naturalHeight)*p.zoom;
 return {width:img.naturalWidth*scale,height:img.naturalHeight*scale};
}
function cover(c:CanvasRenderingContext2D,img:HTMLImageElement,p:Photo,b:Rect){
 const {width,height}=crops(p,img,b);
 c.save();c.beginPath();c.rect(b.x,b.y,b.w,b.h);c.clip();
 c.drawImage(img,b.x-(width-b.w)*p.x,b.y-(height-b.h)*p.y,width,height);c.restore();
}
const region = typeof document !== 'undefined' && document.documentElement.lang.startsWith('zh-Hant') ? 'HK' : 'SC';
export const serifFace = '"Noto Serif '+region+' Variable"';
export const sansFace = '"Noto Sans '+region+' Variable"';
const serif=serifFace+',serif',mono='"JetBrains Mono",'+sansFace+',monospace';
function line(c:CanvasRenderingContext2D,value:string,x:number,y:number,size:number,max:number,family=mono,align:CanvasTextAlign='left'){
 if(!value.trim()||max<=0)return;
 c.save();c.textAlign=align;c.textBaseline='middle';c.font='400 '+size+'px '+family;
 let text=value;
 if(c.measureText(text).width>max){
  for(const chars=Array.from(value);chars.length;){chars.pop();text=chars.join('')+'…';if(c.measureText(text).width<=max)break;}
 }
 c.fillText(text,x,y,max);c.restore();
}
const palettes=new WeakMap<HTMLImageElement,string[]>();
function photoPalette(img:HTMLImageElement){
 const cached=palettes.get(img);if(cached)return cached;
 const tile=document.createElement('canvas');tile.width=5;tile.height=3;
 const c=tile.getContext('2d')!;c.drawImage(img,0,0,5,3);
 const pixels=c.getImageData(0,0,5,3).data;
 const colors=Array.from({length:5},(_,i)=>{
  const offset=(5+i)*4;return '#'+Array.from(pixels.slice(offset,offset+3),v=>v.toString(16).padStart(2,'0')).join('');
 });
 palettes.set(img,colors);return colors;
}
const grainTiles=new Map<string,HTMLCanvasElement>();
function texture(c:CanvasRenderingContext2D,s:Sheet){
 if(s.paper==='plain'||!s.grain)return;
 let tile=grainTiles.get(s.paper);
 if(!tile){
  tile=document.createElement('canvas');tile.width=tile.height=96;
  const ctx=tile.getContext('2d')!,pixels=ctx.createImageData(96,96);let seed=751;
  for(let i=0;i<pixels.data.length;i+=4){
   seed=(Math.imul(seed,1664525)+1013904223)>>>0;
   const v=seed>>>24,offset=i/4,weave=s.paper==='linen'&&(offset%4===0||Math.floor(offset/96)%4===0);
   pixels.data[i]=pixels.data[i+1]=pixels.data[i+2]=v<128?0:255;
   const fiber=s.paper==='cotton'?Math.abs(Math.sin((offset%96)*.19+Math.floor(offset/96)*.41))*28:0;
   pixels.data[i+3]=(weave?62:s.paper==='matte'?16:35)*Math.abs(v-128)/128+fiber;
  }
  ctx.putImageData(pixels,0,0);grainTiles.set(s.paper,tile);
 }
 c.save();c.globalAlpha=s.grain;
 const pattern=c.createPattern(tile,'repeat')!;
 pattern.setTransform(new DOMMatrix().scale(s.grainScale??1));
 c.fillStyle=pattern;c.fillRect(0,0,s.width,s.height);c.restore();
}
function cameraArt(c:CanvasRenderingContext2D,rear:CameraBack|undefined,im:HTMLImageElement,photo:HTMLImageElement|undefined,p:Photo,b:Rect){
 const scale=Math.min(b.w/im.naturalWidth,b.h/im.naturalHeight);
 const w=im.naturalWidth*scale,h=im.naturalHeight*scale,x=b.x+(b.w-w)/2,y=b.y+(b.h-h)/2;
 c.drawImage(im,x,y,w,h);
 if(rear&&photo){
  const screenImage=photo;
  const [left,top,width,height]=rear.screen;
  if(!rear.corners){cover(c,photo,p,box(x+left*w,y+top*h,width*w,height*h));return;}
  // The RX100 and the articulated GH5 screen are photographed at a slight angle.
  const [tl,tr,br,bl]=rear.corners.map(([px,py])=>({x:x+px*w,y:y+py*h}));
  const sw=width*w,sh=height*h;
  function face(points:{x:number;y:number}[],origin:{x:number;y:number},right:{x:number;y:number},bottom:{x:number;y:number}){
   c.save();c.beginPath();points.forEach((v,i)=>i?c.lineTo(v.x,v.y):c.moveTo(v.x,v.y));c.closePath();c.clip();
   c.transform((right.x-origin.x)/sw,(right.y-origin.y)/sw,(bottom.x-origin.x)/sh,(bottom.y-origin.y)/sh,origin.x,origin.y);
   cover(c,screenImage,p,box(0,0,sw,sh));c.restore();
  }
  face([tl,tr,br,bl],tl,tr,bl);
  face([tr,br,bl],{x:tr.x+bl.x-br.x,y:tr.y+bl.y-br.y},tr,bl);
 }
}
function exposure(s:Sheet){
 const e=s.photos[0].exposure;
 return [e.focal&&e.focal+' mm',e.aperture&&'ƒ/'+e.aperture,e.shutter&&e.shutter+' s',e.iso&&'ISO '+e.iso].filter(Boolean).join('   ·   ');
}
function sticker(c:CanvasRenderingContext2D,s:Sheet,b:Rect){
 if(s.mark==='none')return;
 const u=Math.min(s.width,s.height),k=u*.024,x=b.x+k,y=b.y+k;
 c.save();c.strokeStyle='#faf5e7';c.fillStyle='#faf5e7';c.lineWidth=Math.max(1,u*.002);
 if(s.mark==='corners'){
  for(const [px,py,dx,dy] of [[x,y,1,1],[b.x+b.w-k,y,-1,1],[x,b.y+b.h-k,1,-1],[b.x+b.w-k,b.y+b.h-k,-1,-1]]){
   c.beginPath();c.moveTo(px+dx*k,py);c.lineTo(px,py);c.lineTo(px,py+dy*k);c.stroke();
  }
 }else if(s.mark==='film'){
  c.fillStyle='#222321';c.fillRect(b.x,b.y,b.w,k);c.fillRect(b.x,b.y+b.h-k,b.w,k);c.fillStyle='#e9e3d6';
  for(let j=k;j<b.w-k;j+=k*1.8){c.fillRect(b.x+j,b.y+k*.3,k*.8,k*.4);c.fillRect(b.x+j,b.y+b.h-k*.7,k*.8,k*.4);}
 }else{
  c.translate(x,y+k*.25);c.rotate(-.055);c.fillStyle='#833c2c';c.fillRect(0,0,k*5.8,k*1.48);c.fillStyle='#fff6db';
  line(c,'PROOF  01',k*.37,k*.75,k*.72,k*5.1);
 }
 c.restore();
}
export async function prepare(s:Sheet,cat:Catalog,preview=false){
 const material=currentMaterial(s,cat);
 const rear=s.template==='finder'||s.bodyView==='rear'||material?.image===material?.rear?.image?material?.rear:undefined;
 const count=s.freeform?0:templateFor(s.template).count;
 const cameraImage=s.showCamera&&(rear?.image??material?.image);
 const photosToLoad=s.photos.slice(0,count).map(p=>preview?(cat.samples.find(sample=>sample.src===p.src)?.thumb??p.src):p.src);
 const [photos,camera,background,overlayImages]=await Promise.all([
  Promise.all(photosToLoad.map(loadImage)),cameraImage?loadImage(cameraImage):undefined,s.background?loadImage(s.background):undefined,
  Promise.all((s.overlays??[]).map(async o=>{
   if(o.kind==='text')return {};
   if(o.kind!=='camera')return {image:await loadImage(o.value)};
   const body=cat.materials.find(m=>m.id===o.value);
   if(!body)throw Error('机身未找到');
   const rear=o.bodyView==='front'&&body.image!==body.rear?.image?undefined:body.rear;
   const [image,screen]=await Promise.all([loadImage(rear?.image??body.image),o.screenPhoto?loadImage(o.screenPhoto.src):undefined]);
   return {image,rear,screen};
  }))
 ]);
 return {photos,rear,camera,background,overlayImages};
}
export function draw(canvas:HTMLCanvasElement,s:Sheet,assets:Awaited<ReturnType<typeof prepare>>,scale=1){
 canvas.width=Math.max(1,Math.round(s.width*scale));canvas.height=Math.max(1,Math.round(s.height*scale));
 const c=canvas.getContext('2d')!,w=s.width,h=s.height,u=Math.min(w,h),m=u*s.margin/100;
 c.scale(canvas.width/w,canvas.height/h);c.imageSmoothingQuality='high';c.fillStyle=s.color;c.fillRect(0,0,w,h);
 if(assets.background)cover(c,assets.background,{...s.photos[0],zoom:1,x:.5,y:.5},box(0,0,w,h));
 texture(c,s);
 const rgb=parseInt(s.color.slice(1),16);
 const dark=((rgb>>16)*.299+((rgb>>8)&255)*.587+(rgb&255)*.114)<120,ink=dark?'#f8f5ea':'#202c31',muted=dark?'#e0d8c5':'#505960';
 const hits:HitBox[]=[],boxes=photoBoxes(s);
 function place(layer:Layer,b:Rect){
  const rect=positioned(s,layer,b);hits.push({...rect,layer});return rect;
 }
 boxes.forEach((b,i)=>cover(c,assets.photos[i],s.photos[i],place('photos',b)));
 if(!s.freeform&&s.mark!=='none'){
  const actual=positioned(s,'sticker',boxes[0]);sticker(c,s,actual);
  const k=u*.024;
  if(s.mark==='proof')hits.push({...box(actual.x+k,actual.y+k,k*6,k*2),layer:'sticker'});
  else for(const edge of [actual.y,actual.y+actual.h-k*2])hits.push({...box(actual.x,edge,actual.w,k*2),layer:'sticker'});
 }
 const body=(b:Rect)=>{if(assets.camera)cameraArt(c,assets.rear,assets.camera,assets.photos[0],s.photos[0],place('camera',b));};
 function caption(value:string,x:number,y:number,size:number,max:number,family=mono,align:CanvasTextAlign='left'){
  if(!value)return;
  c.font='400 '+size+'px '+family;
  const width=Math.min(max,c.measureText(value).width),left=align==='center'?x-width/2:align==='right'?x-width:x;
  const r=place('text',box(left,y-size*.7,width,size*1.4));
  line(c,value,x+r.x-left,r.y+size*.7,size,max,family,align);
 }
 const left=Math.max(m,.035*u),meta=s.showExposure?exposure(s):'',model=s.showExposure?s.photos[0].exposure.camera:'';
 c.fillStyle=ink;
 const layout=s.freeform?undefined:s.template;
 if(layout==='palette'){
  caption(s.title,left,h*.085,u*.06,w*.67,serif);
  caption('COLOUR STUDY',w-left,h*.085,u*.02,w*.28,mono,'right');
  const colors=photoPalette(assets.photos[0]),step=(w-2*left)/colors.length;
  colors.forEach((color,i)=>{
   c.fillStyle=color;c.fillRect(left+step*i,h*.77,step-u*.005,h*.085);
   c.fillStyle=muted;caption(color.toUpperCase(),left+step*i,h*.888,u*.019,step-u*.008);
  });
  caption(s.signature,left,h*.96,u*.02,w*.5,serif);
  caption(meta,w-left-(assets.camera?u*.12:0),h*.96,u*.018,w*.43,mono,'right');
  body(box(w-left-u*.10,h*.92,u*.10,h*.075));
 }else if(layout==='essay'){
  caption('FIELD NOTES',left,h*.10,u*.024,w*.33);
  const chars=Array.from(s.title),perLine=Math.max(2,Math.floor((w*.35-left)/(u*.071)));
  for(let i=0;i<Math.min(4,Math.ceil(chars.length/perLine));i++)
   caption(chars.slice(i*perLine,(i+1)*perLine).join(''),left,h*.29+i*u*.09,u*.071,w*.36-left,serif);
  c.fillStyle=muted;caption(s.signature,left,h*.76,u*.023,w*.34-left,serif);
  caption(meta,w-left-(assets.camera?u*.12:0),h*.92,u*.018,w*.56,mono,'right');
  body(box(w-left-u*.10,h*.87,u*.10,h*.09));
 }else if(layout==='cover'||layout==='contents'){
  const contents=s.template==='contents';
  caption(contents?'CONTENTS':'REVERIAN   /   PHOTO EDITIONS',left,h*.055,u*.019,w*.8);
  caption(s.title,left,h*.145,u*.077,w-left*2,serif);
  if(contents)boxes.forEach((r,i)=>{
   caption('0'+(i+1),left,r.y+r.h*.30,u*.031,w*.24);
   caption(s.photos[i].title,left,r.y+r.h*.69,u*.023,w*.29-left,serif);
  });
  c.fillStyle=muted;caption(s.signature,left,h*.956,u*.021,w*.54,serif);
  caption(meta,w-left-(assets.camera?u*.12:0),h*.956,u*.017,w*.40,mono,'right');
  body(box(w-left-u*.10,h*.92,u*.10,h*.075));
 }else if(layout==='note'){
  const y=boxes[0].y+boxes[0].h,free=h-y,mw=w-left*2-(assets.camera?.naturalWidth?u*.2:0);
  if(s.captionStyle==='settings'&&s.showExposure&&(model||meta)){
   const e=s.photos[0].exposure,fields=[[e.focal,'mm'],[e.aperture,'ƒ'],[e.shutter,'s'],[e.iso,'ISO']].filter(([value])=>value);
   const col=mw*.59/Math.max(1,fields.length),x=left+mw*.4;
   caption(model||s.title,left,y+free*.40,u*.031,mw*.37,serif);
   caption([model?s.title:'',s.signature].filter(Boolean).join(' / '),left,y+free*.69,u*.016,mw*.37,serif);
   fields.forEach(([value,unit],i)=>{
    c.fillStyle=ink;caption(value,x+i*col,y+free*.41,u*.031,col-u*.008);
    c.fillStyle=muted;caption(unit,x+i*col,y+free*.68,u*.016,col-u*.008);
   });
  }else{
   caption(s.title||model,left,y+free*.36,u*.04,mw,serif);
   c.fillStyle=muted;caption([s.signature,model,meta].filter(Boolean).join('   /   '),left,y+free*.72,u*.023,mw);
  }
  body(box(w-left-u*.18,y+free*.10,u*.18,free*.76));
 }else if(layout==='finder'){
  const top=boxes[0].y;
  caption(s.title,w/2,top*.14,u*.044,w-left*2,serif,'center');
  body(box(w*.19,top*.25,w*.62,top*.49));
  if(!assets.camera)caption(model,w/2,top*.51,u*.034,w-left*2,serif,'center');
  c.fillStyle=muted;caption([s.signature,assets.camera?model:'',meta].filter(Boolean).join('   ·   '),w/2,top*.86,u*.023,w-left*2,mono,'center');
 }else if(layout==='pair'||layout==='contact'){
  caption(s.title,left,m+u*.052,u*.048,w*.70,serif);
  c.fillStyle=muted;caption(s.template==='pair'?'DIPTYCH':'CONTACT SHEET',w-left,m+u*.052,u*.019,w*.26,mono,'right');
  const y=boxes.at(-1)!.y+boxes.at(-1)!.h+u*.04;
  caption(s.signature||s.photos[0].title,left,y,u*.021,w*.45,serif);
  const cameraSpace=assets.camera?u*.115:0;
  caption(meta||('01 — 0'+boxes.length),w-left-cameraSpace,y,u*.019,w*.46-cameraSpace,mono,'right');
  body(box(w-left-u*.105,y-u*.038,u*.105,u*.072));
 }
 for(const [i,o] of (s.overlays??[]).entries()){
  const asset=assets.overlayImages[i],im=asset.image,size=o.width*u;
  if(o.kind!=='text'&&im){
   const r=place(o.id,box(w*.5-size/2,h*.46-size*.5*im.naturalHeight/im.naturalWidth,size,size*im.naturalHeight/im.naturalWidth));
   if(o.kind==='camera')cameraArt(c,asset.rear,im,asset.screen,o.screenPhoto??s.photos[0],r);
   else c.drawImage(im,r.x,r.y,r.w,r.h);
  }else if(o.kind==='text'&&o.value.trim()){
   const family=o.face==='sans'?sansFace+',sans-serif':o.face==='mono'?mono:serif;
   c.font=(o.bold?'700 ':'400 ')+size+'px '+family;
   const width=Math.min(w*.96,c.measureText(o.value).width),r=place(o.id,box((w-width)/2,h*.46-size*.7,width,size*1.4));
   c.fillStyle=o.color;c.textAlign='center';c.textBaseline='middle';c.fillText(o.value,r.x+r.w/2,r.y+r.h/2,r.w);
  }
 }
 return hits;
}
export const previewScale=(s:Sheet)=>clamp(1400/Math.max(s.width,s.height),.25,1);
