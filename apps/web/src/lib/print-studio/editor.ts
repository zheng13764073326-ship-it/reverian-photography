import {clamp,currentMaterial,editor,matchesSearch,newSheet,restoreSheet,samplePhoto,templateFor,templateProof,type Catalog,type Exposure,type Layer,type Mark,type Paper,type Photo,type Sheet} from './model';
import {prepare,draw,previewScale,photoBoxes,crops,positioned,type HitBox} from './render';
import {importPhoto,readDraft,writeDraft,listDrafts} from './files';
import {initWorkspaceControls,oriented,type Direction} from './editor-controls';
import {blankSheet,openPage,pageDesign,pageNumber,pagesOf,type Material,type Letterface,type Overlay,type OverlayId} from './model';
import {albums,albumProof,newAlbum} from './albums';
function modelSeries(material:Material){
 const code=material.id.replace(/^(sony|canon|nikon|fuji|panasonic|olympus|om-system|ricoh)-/,'');
 const families:[RegExp,string][]=[[/^a7c/,'α7C'],[/^a7r/,'α7R'],[/^a7/,'α7'],[/^a6/,'α6000'],[/^rx/,'RX'],[/^zv/,'ZV'],[/^r(?!i)/,'EOS R'],[/^m/,'EOS M'],[/^d/,'D'],[/^z/,'Z'],[/^x100/,'X100'],[/^xt/,'X-T'],[/^xs/,'X-S'],[/^xh/,'X-H'],[/^xm/,'X-M'],[/^gh/,'GH'],[/^gx/,'GX'],[/^gr/,'GR'],[/^g/,'G'],[/^s/,'S'],[/^lx/,'LX'],[/^em/,'OM-D'],[/^om/,'OM']];
 return families.find(([pattern])=>pattern.test(code))?.[1]??material.brand;
}

export async function startEditor(root:HTMLElement){
 const catalog:Catalog=JSON.parse(root.dataset.catalog!);
 const q=<T extends HTMLElement=HTMLElement>(s:string)=>root.querySelector<T>(s)!;
 const all=<T extends HTMLElement=HTMLElement>(s:string)=>[...root.querySelectorAll<T>(s)];
 const input=(s:string)=>q<HTMLInputElement>(s),canvas=q<HTMLCanvasElement>('#fe-canvas'),stage=q('.fe-board-scroll');
 const mobile=matchMedia('(max-width:850px)'),dialog=q<HTMLDialogElement>('#fe-export');
 const params=new URLSearchParams(location.search),query=params.get('template');
 const album=albums.find(a=>a.id===params.get('album'));
 const startPage=clamp(Math.trunc(Number(params.get('page'))||1)-1,0,(album?.spreads.length??1)-1);
 let sheet=album?newAlbum(album,catalog,startPage):query?newSheet(query,catalog):blankSheet(catalog),storageOK=true;
 const proof=q<HTMLImageElement>('.fe-proof');let showProof=!sheet.freeform;
 const setProof=()=>{const src=album?albumProof(album,startPage):templateProof(sheet.template);if(proof.getAttribute('src')!==src)proof.src=src;proof.style.aspectRatio=sheet.width+'/'+sheet.height;};
 setProof();
 try{
  const saved=await readDraft('session');
  if(saved?.sheet.version===1&&saved.sheet.photos.length===4){
   if(query||album)await writeDraft(saved.sheet.id,saved.sheet);else {sheet=restoreSheet(saved.sheet,catalog);showProof=false;}
  }
 }catch{storageOK=false;}
 setProof();proof.hidden=!showProof;
 let slot=0,tool='materials',brand='全部',family='',materialView='',viewZoom=1,frame=0,renderVersion=0,saveTimer=0,group='',uploadVersion=0;
 let assets:Awaited<ReturnType<typeof prepare>>|undefined;
 let paintedSheet:Sheet|undefined,paintedBody:string|undefined;
 let moving=!!sheet.freeform,multi=false,hits:HitBox[]=[],selected=new Set<Layer>(['photos']);
 const undo:Sheet[]=[],redo:Sheet[]=[];
 const status=(s:string)=>q('[data-status]').textContent=s;
 const slots=()=>templateFor(sheet.template).count;
 const controls=initWorkspaceControls(root,catalog,chooseTemplate,(id,page,dir)=>{void load(undefined,id,page,dir,true);});
 const pressed=(selector:string,test:(b:HTMLButtonElement)=>boolean)=>all<HTMLButtonElement>(selector).forEach(b=>b.setAttribute('aria-pressed',String(test(b))));
 const files=input('#fe-file');
 let pageSignature='',backgroundVersion=0,stickerVersion=0;
 let activeOverlay:OverlayId|undefined,overlaySignature='';
 let face:Letterface='serif',ink='#202523',bold=false,libraryView:Photo[]|undefined;
 const selectedObject=()=>sheet.overlays?.find(o=>o.id===activeOverlay);
 type Placement={x:number;y:number};
 function syncOverlays(){
  const items=sheet.overlays??[],active=items.find(o=>o.id===activeOverlay);
  const materialId=selectedMaterialId();
  pressed('[data-material]',b=>b.dataset.material===materialId);
  const signature=JSON.stringify([active?.id,items.map(o=>[o.id,o.kind,o.kind==='text'?o.value:''])]);
  if(signature!==overlaySignature){
   overlaySignature=signature;
   for(const host of all('[data-overlays]')){
    host.replaceChildren();
    items.filter(o=>o.kind===host.dataset.overlays).forEach((o,i)=>{
     const b=document.createElement('button');b.dataset.overlay=o.id;b.textContent=o.kind==='text'?o.value||'空文字':(o.kind==='photo'?'自由照片 ':'贴纸 ')+(i+1);
     b.setAttribute('aria-pressed',String(o.id===active?.id));host.append(b);
    });
   }
  }
  for(const panel of all('[data-overlay-props]'))panel.hidden=panel.dataset.overlayProps!==active?.kind;
  const activeIndex=items.findIndex(o=>o.id===active?.id);
  q('[data-layer-stack]').hidden=!active||items.length<2;
  q<HTMLButtonElement>('[data-act=raise-overlay]').disabled=activeIndex===items.length-1;
  q<HTMLButtonElement>('[data-act=lower-overlay]').disabled=activeIndex<1;
  q('[data-selection]').hidden=!active;
  const text=active?.kind==='text'?active:undefined;
  pressed('[data-face]',b=>b.dataset.face===(text?.face??face));
  input('#fe-bold').checked=text?.bold??bold;input('#fe-ink').value=text?.color??ink;
  if(!active)return;
  q('[data-selection-name]').textContent=active.label??({text:'文字图层',image:'图片贴纸',camera:'机背图层',photo:'照片图层'})[active.kind];
  input('#fe-object-scale').value=String(active.width);const shift=sheet.offsets?.[active.id];
  input('#fe-object-x').value=String(Math.round((shift?.x??0)*100));input('#fe-object-y').value=String(Math.round((shift?.y??0)*100));
  q('[data-act=screen-photo]').hidden=active.kind!=='camera'||active.bodyView==='front';
  const size=root.querySelector<HTMLInputElement>('[data-overlay-size="'+active.kind+'"]');if(size)size.value=String(active.width);
  if(active.kind==='text'){input('#fe-overlay-text').value=active.value;input('#fe-overlay-color').value=active.color;}
 }
 function selectOverlay(id:OverlayId){
  activeOverlay=id;selected=new Set([id]);moving=true;syncOverlays();renderLibrary();outlines();
 }
 function addOverlay(kind:Overlay['kind'],value:string,extra:Partial<Overlay>={},point?:Placement){
  const id:OverlayId=`overlay:${crypto.randomUUID()}`;
  activeOverlay=id;selected=new Set([id]);moving=true;
  const o:Overlay={kind,value,width:kind==='text'?.055:kind==='image'?.28:.55,color:ink,face,bold,...extra,id};
  const offsets=point?{...sheet.offsets,[id]:{x:point.x-.5,y:point.y-.46}}:sheet.offsets;
  edit({overlays:[...(sheet.overlays??[]),o],offsets});
  if(kind==='text'&&!extra.label&&tool==='text'&&!point){input('#fe-overlay-text').focus();input('#fe-overlay-text').select();}
 }
 function changeOverlay(patch:Partial<Overlay>,key:string){
  edit({overlays:sheet.overlays?.map(o=>o.id===activeOverlay?{...o,...patch}:o)},key);
 }
 function placePhoto(photo:Photo,point?:Placement){
  const active=selectedObject();
  if(active?.kind==='camera'&&active.bodyView!=='front'){
   changeOverlay({screenPhoto:photo},'');status('已替换机背屏幕照片。');
  }else if(sheet.freeform||point)addOverlay('photo',photo.src,{label:photo.title},point);
  else{
   const photos=sheet.photos.slice();photos[slot]={...photo};
   edit({photos,...(slot===0&&sheet.title===sheet.photos[0].title?{title:photo.title}:{})});
  }
  if(mobile.matches)closePanel();
 }
 function addCamera(id:string,point?:Placement){
  if(sheet.freeform||point){
   const m=catalog.materials.find(m=>m.id===id);if(!m)return;
   addOverlay('camera',m.id,{label:m.name,bodyView:sheet.bodyView??'rear'},point);
  }else edit({camera:id,finderBody:id,showCamera:true});
  if(mobile.matches)closePanel();
 }
 function renderLibrary(){
  const photos=sheet.library;
  if(photos!==libraryView){
   libraryView=photos;const host=q('[data-photo-library]');host.replaceChildren();
   for(const [i,p] of (photos??[]).entries()){
    const b=document.createElement('button'),img=new Image();b.dataset.libraryPhoto=String(i);b.draggable=true;b.title=p.title;b.setAttribute('aria-label',p.title);
    img.src=p.src;img.alt='';img.loading='lazy';b.append(img);host.append(b);
   }
  }
  const object=selectedObject();
  q('[data-library-hint]').textContent=object?.kind==='camera'&&object.bodyView!=='front'?'点选一张照片放入机背屏幕。':photos?.length?'点选照片放入画布，也可直接拖入。':'导入照片后，可以在这本画册的各页重复使用。';
 }
 function mergedLibrary(imported:Photo[]){
  const library=[...(sheet.library??[])],seen=new Set(library.map(p=>p.src));
  for(const p of imported)if(!seen.has(p.src)){library.push(p);seen.add(p.src);}
  return library;
 }
 async function collectPhotos(list:FileList|File[],mode:'library'|'place'|'floating'='library'){
  const doc=sheet.id,epoch=uploadVersion,chosen=Array.from(list),target=selectedObject(),start=slot;if(!chosen.length)return;
  status('正在读取照片…');
  try{
   const imported:Photo[]=[];for(const file of chosen)imported.push(await importPhoto(file));
   if(doc!==sheet.id||epoch!==uploadVersion){status('画布已切换，请重新导入。');return;}
   const library=mergedLibrary(imported);
   if(mode==='library')edit({library});
   else if(mode==='place'&&target?.kind==='camera'&&target.bodyView!=='front'){
    edit({library,overlays:sheet.overlays?.map(o=>o.id===target.id?{...o,screenPhoto:imported[0]}:o)});
   }else if(mode==='floating'||sheet.freeform){
    const additions=imported.map((p):Overlay=>({id:`overlay:${crypto.randomUUID()}`,kind:'photo',value:p.src,label:p.title,width:.55,color:ink}));
    const offsets={...sheet.offsets};additions.forEach((o,i)=>{offsets[o.id]={x:(i%5)*.035,y:(i%5)*.035};});
    activeOverlay=additions.at(-1)!.id;selected=new Set([activeOverlay]);moving=true;edit({library,overlays:[...(sheet.overlays??[]),...additions],offsets});
   }else{
    const photos=sheet.photos.slice(),picked=imported.slice(0,slots()-start);
    photos.splice(start,picked.length,...picked);
    edit({library,photos,...(start===0&&sheet.title===sheet.photos[0].title?{title:picked[0].title}:{})});
   }
   status('已导入 '+imported.length+' 张照片。');if(mode==='place'&&mobile.matches)closePanel();
  }catch{status('照片读取失败，请尝试 JPEG、PNG、WebP 或 AVIF。');}
 }
 function setTheme(dark:boolean){root.toggleAttribute('data-dark',dark);root.closest('main')?.toggleAttribute('data-studio-dark',dark);q('[data-act=theme]').setAttribute('aria-pressed',String(dark));}
 try{setTheme(localStorage.getItem('reverian-studio-theme')==='dark');}catch{setTheme(false);}
 function pageControls(){
  const index=pageNumber(sheet),count=index+1+(sheet.after?.length??0),signature=index+'/'+count;
  if(signature===pageSignature)return;pageSignature=signature;
  const host=q('[data-page-list]'),refocus=host.contains(document.activeElement);host.replaceChildren();
  for(let i=0;i<count;i++){
   const b=document.createElement('button');b.dataset.page=String(i);b.textContent=i===0?'首页':'内页 '+i;
   if(i===index)b.setAttribute('aria-current','page');host.append(b);
  }
  const active=host.children[index] as HTMLElement;if(refocus)active.focus({preventScroll:true});
  if(active.offsetLeft<host.scrollLeft||active.offsetLeft+active.offsetWidth>host.scrollLeft+host.clientWidth)host.scrollLeft=active.offsetLeft;
  q<HTMLButtonElement>('[data-act=remove-page]').disabled=count===1;
  q<HTMLButtonElement>('[data-act=earlier]').disabled=index===0;
  q<HTMLButtonElement>('[data-act=later]').disabled=index===count-1;
  const scope=q<HTMLSelectElement>('#fe-scope');scope.options[1].disabled=count===1;if(count===1)scope.value='page';
 }
 function pageAction(action:string,requested=0){
  let index=pageNumber(sheet);const pages=pagesOf(sheet);
  if(action==='switch'){if(index===requested)return;index=requested;}
  else if(action==='add-page'){
   const fresh=pageDesign(blankSheet(catalog));
   pages.splice(index+1,0,{...fresh,width:sheet.width,height:sheet.height,color:sheet.color});index++;
  }else if(action==='duplicate-page'){pages.splice(index+1,0,pages[index]);index++;}
  else if(action==='remove-page'){if(pages.length===1)return;pages.splice(index,1);index=Math.min(index,pages.length-1);}
  else{
   const other=index+(action==='earlier'?-1:1);if(other<0||other>=pages.length)return;
   [pages[index],pages[other]]=[pages[other],pages[index]];index=other;
  }
  q<HTMLDetailsElement>('.fe-page-menu').open=false;
  activeOverlay=undefined;selected.clear();
  const next=openPage(sheet,pages,index);uploadVersion++;backgroundVersion++;slot=0;viewZoom=1;group='';
  if(next.freeform)moving=true;
  if(action==='switch'){sheet=next;sync();autosave();}else commit(next);
 }
 function fit(){
  const base=Math.max(.03,Math.min((stage.clientWidth-36)/sheet.width,(stage.clientHeight-68)/sheet.height));
  root.style.setProperty('--art-width',Math.round(sheet.width*base*viewZoom)+'px');
  q('[data-zoom]').textContent=Math.round(base*viewZoom*100)+'%';
 }
 function paint(){
  const version=++renderVersion;
  canvas.setAttribute('aria-busy','true');
  cancelAnimationFrame(frame);
  frame=requestAnimationFrame(async()=>{
   const snapshot=sheet;
   const bodyId=snapshot.showCamera?currentMaterial(snapshot,catalog)?.id:undefined;
   if(paintedSheet&&assets&&paintedBody!==bodyId){
    const samePhotos=paintedSheet.template===snapshot.template&&snapshot.freeform===paintedSheet.freeform&&snapshot.photos.every((p,i)=>p.src===paintedSheet!.photos[i].src);
    if(samePhotos&&paintedSheet.overlays===snapshot.overlays&&paintedSheet.background===snapshot.background)hits=draw(canvas,snapshot,{...assets,camera:undefined,rear:undefined},previewScale(snapshot));
    else {canvas.getContext('2d')!.clearRect(0,0,canvas.width,canvas.height);hits=[];}
    paintedBody=undefined;outlines();
   }
   try{
    const ready=await prepare(snapshot,catalog,true);if(version!==renderVersion)return;
    assets=ready;hits=draw(canvas,snapshot,ready,previewScale(snapshot));paintedSheet=snapshot;paintedBody=bodyId;canvas.setAttribute('aria-busy','false');outlines();
    if(q('.fe-sheet').hasAttribute('data-preview')){
     q('.fe-sheet').removeAttribute('data-preview');
     if(q('[data-status]').textContent==='正在准备画布…')status(storageOK?'就绪 · 照片在本机处理':'浏览器无法保存草稿，仍可导出图片。');
    }
   }
   catch{if(version===renderVersion){canvas.setAttribute('aria-busy','false');status('有一张图像未能载入，请重新选择照片或机身。');}}
  });
 }
 function outlines(){
  const host=q('.fe-outlines');host.replaceChildren();
  q('[data-act=move]').setAttribute('aria-pressed',String(moving));
  const visible=hits.filter(h=>h.layer==='photos'||h.layer==='text').length+new Set(hits.filter(h=>h.layer!=='photos'&&h.layer!=='text').map(h=>h.layer)).size;
  q('[data-sheet-info]').textContent=(sheet.width===sheet.height?'方形':sheet.width>sheet.height?'横版':'竖版')+' · '+visible+' 个可见图层';
  for(const button of all<HTMLButtonElement>('[data-layer]')){
   const id=button.dataset.layer as Layer;button.disabled=!hits.some(b=>b.layer===id);
   button.setAttribute('aria-pressed',String(moving&&selected.has(id)&&!button.disabled));
  }
  if(!moving)return;
  for(const b of hits.filter(r=>selected.has(r.layer))){
   const el=document.createElement('i');
   if(selected.size===1&&b.layer.startsWith('overlay:')){
    const handle=document.createElement('b');handle.className='fe-size-handle';handle.dataset.resize=b.layer;handle.title='缩放图层';el.append(handle);
   }
   el.style.left=b.x/sheet.width*100+'%';el.style.top=b.y/sheet.height*100+'%';el.style.width=b.w/sheet.width*100+'%';el.style.height=b.h/sheet.height*100+'%';host.append(el);
  }
 }
 function shiftLayers(initial:Sheet['offsets'],dx:number,dy:number,key=''){
  const offsets={...sheet.offsets};
  for(const id of selected){
   const p=initial?.[id]??{x:0,y:0};
   offsets[id]={x:clamp(p.x+dx,-.95,.95),y:clamp(p.y+dy,-.95,.95)};
  }
  if(selected.size)edit({offsets},key);
 }
 function showSlots(){
  const host=q('[data-slot-buttons]');host.replaceChildren();
  for(let i=0;i<slots();i++){const b=document.createElement('button');b.dataset.slot=String(i);b.textContent='照片 '+(i+1);b.setAttribute('aria-pressed',String(i===slot));host.append(b);}
 }
 function sync(){
  slot=clamp(slot,0,slots()-1);
  for(const el of all<HTMLInputElement>('[data-field]')){
   const v=sheet[el.dataset.field as keyof Sheet]??(el.dataset.field==='grainScale'?1:'');
   if(el.type==='checkbox')el.checked=Boolean(v);else if(el.value!==String(v))el.value=String(v);
  }
  const setValue=(el:HTMLInputElement,v:string)=>{if(el.value!==v)el.value=v;};
  setValue(input('#folio-name'),sheet.name);setValue(input('#fe-width'),String(sheet.width));setValue(input('#fe-height'),String(sheet.height));
  for(const el of all<HTMLInputElement>('[data-exif]'))setValue(el,sheet.photos[0].exposure[el.dataset.exif as keyof Exposure]);
  for(const el of all<HTMLInputElement>('[data-crop]'))setValue(el,String(sheet.photos[slot][el.dataset.crop as 'x'|'y'|'zoom']));
  const preset=q<HTMLSelectElement>('#fe-preset'),size=sheet.width+'x'+sheet.height;
  preset.value=[...preset.options].some(o=>o.value===size)?size:'custom';
  const ratio=q<HTMLSelectElement>('#fe-ratio');ratio.value=[...ratio.options].find(o=>{const [x,y]=o.value.split(':').map(Number);return Math.abs(sheet.width/sheet.height-x/y)<.002;})?.value??'custom';
  q('[data-color-label]').textContent=sheet.color.toUpperCase();
  for(const id of ['grain','grainScale'])input('[data-field='+id+']').disabled=sheet.paper==='plain';
  q('[data-act=clear-background]').hidden=!sheet.background;
  const dir=sheet.width===sheet.height?'square':sheet.width>sheet.height?'landscape':'portrait';
  pressed('[data-orient]',b=>b.dataset.orient===dir);pressed('[data-color]',b=>b.dataset.color===sheet.color);
  pressed('[data-paper]',b=>b.dataset.paper===sheet.paper);syncMaterials();
  pressed('[data-template]',b=>!sheet.freeform&&b.dataset.template===sheet.template);pressed('[data-mark]',b=>b.dataset.mark===sheet.mark);
  pressed('[data-sample]',b=>catalog.samples[Number(b.dataset.sample)].src===sheet.photos[slot].src);
  q<HTMLButtonElement>('[data-act=undo]').disabled=!undo.length;q<HTMLButtonElement>('[data-act=redo]').disabled=!redo.length;
  const dim=sheet.width+' × '+sheet.height+' px';
  q('[data-size]').textContent=({'square':'方形','landscape':'横版','portrait':'竖版'})[dir]+'画布　'+dim;
  q('[data-sheet-info]').textContent=templateFor(sheet.template).name+'　/　'+slots()+' 张照片';
  q('[data-export-info]').textContent=(sheet.name||'未命名作品')+' · '+dim;
  for(const el of all('[data-layout-only]'))el.hidden=!!sheet.freeform;
  controls.updateExport(sheet);pageControls();syncOverlays();renderLibrary();showSlots();fit();paint();
 }
 async function flush(){
  clearTimeout(saveTimer);saveTimer=0;
  try{await writeDraft('session',sheet);if(location.search)window.history.replaceState(null,'',editor);}
  catch{status('浏览器无法保存草稿，仍可导出图片。');}
 }
 function autosave(){
  clearTimeout(saveTimer);saveTimer=window.setTimeout(flush,250);
 }
 function commit(next:Sheet,key=''){
  if(!key||key!==group){undo.push(sheet);if(undo.length>35)undo.shift();redo.length=0;}
  group=key;sheet=next;sync();autosave();
 }
 function edit(patch:Partial<Sheet>,key=''){commit({...sheet,...patch},key);}
 function changeSlot(index:number,patch:Partial<Photo>,key=''){
  edit({photos:sheet.photos.map((p,i)=>i===index?{...p,...patch}:p)},key);
 }
 function history(back:boolean){
  const from=back?undo:redo,to=back?redo:undo,doc=from.pop();if(!doc)return;
  to.push(sheet);sheet=doc;uploadVersion++;backgroundVersion++;group='';sync();autosave();
 }
 function closePanel(refocus=false){
  delete root.dataset.sheetOpen;q('[data-act=close].fe-scrim').hidden=true;
  if(mobile.matches)pressed('[data-tool]',()=>false);
  if(refocus)q<HTMLButtonElement>('[data-tool="'+tool+'"]')?.focus();
 }
 function selectedMaterialId(){
  const object=selectedObject();
  return sheet.freeform?(object?.kind==='camera'?object.value:undefined):(sheet.showCamera?currentMaterial(sheet,catalog)?.id:undefined);
 }
 function materials(){
  const finder=sheet.template==='finder'||sheet.bodyView==='rear',available=catalog.materials.filter(m=>!finder||m.rear);
  const search=input('#fe-search').value,materialId=selectedMaterialId();
  if(brand!=='全部'&&!available.some(m=>m.brand===brand))brand='全部';
  const pool=available.filter(m=>brand==='全部'||m.brand===brand);
  const families=brand==='全部'?[]:[...new Set(pool.map(modelSeries))];
  if(!families.includes(family))family='';
  const filters=q('[data-families]');filters.hidden=families.length<2;filters.replaceChildren();
  if(!filters.hidden)for(const value of ['',...families]){
   const b=document.createElement('button');b.dataset.family=value;b.textContent=value||'全部系列';b.setAttribute('aria-pressed',String(family===value));filters.append(b);
  }
  const matches=pool.filter(m=>(!family||modelSeries(m)===family)&&matchesSearch(m,search));
  const host=q('[data-material-list]');host.replaceChildren();q('[data-material-empty]').hidden=!!matches.length;
  for(const m of matches){
   const b=document.createElement('button'),im=new Image(),label=document.createElement('span');b.dataset.material=m.id;b.setAttribute('aria-pressed',String(materialId===m.id));
   b.draggable=true;im.loading='lazy';im.decoding='async';im.fetchPriority='low';im.alt='';im.width=110;im.height=65;im.src=finder?m.rear!.image:m.image;b.append(im);
   label.textContent=m.name;b.append(label);host.append(b);
  }
  pressed('[data-brand]',b=>b.dataset.brand===brand);
  for(const b of all<HTMLButtonElement>('[data-brand]'))b.hidden=b.dataset.brand!=='全部'&&!available.some(m=>m.brand===b.dataset.brand);
 }
 function syncMaterials(){
  const finder=sheet.template==='finder',active=currentMaterial(sheet,catalog),follow=sheet.finderBody==='auto';
  const back=finder||sheet.bodyView==='rear',view=back?'rear':'body';
  q('[data-body-views]').hidden=finder;
  input('[data-field=showCamera]').closest('label')!.hidden=!!sheet.freeform;
  pressed('[data-body-view]',b=>b.dataset.bodyView===(back?'rear':'front'));
  q('[data-caption-options]').hidden=sheet.template!=='note';q<HTMLSelectElement>('#fe-caption').value=sheet.captionStyle??'journal';
  if(view!==materialView){brand='全部';input('#fe-search').value='';materialView=view;materials();}
  q('[data-follow-label]').hidden=!finder;input('#fe-follow').checked=follow;
  const note=q('[data-finder-model]'),camera=sheet.photos[0].exposure.camera.trim();note.hidden=!finder;
  note.textContent=active?(follow?'已匹配 · ':'手动机背 · ')+active.name:camera?'尚无「'+camera+'」的机背，可从下方手动选择。':'照片没有机型信息，可从下方手动选择机背。';
  const credit=q<HTMLAnchorElement>('[data-rear-credit]'),rear=(back||active?.image===active?.rear?.image)&&active?.rear;
  credit.hidden=!rear;if(rear){credit.href=rear.source;credit.textContent=rear.credit+' ↗';}
 }
 async function drafts(){
  const host=q('[data-drafts]');host.textContent='读取中…';
  try{const records=await listDrafts();host.replaceChildren();
   if(!records.length){host.textContent='还没有保存的草稿。';return;}
   for(const d of records){const b=document.createElement('button'),time=document.createElement('small');b.className='fe-draft';b.dataset.draft=d.key;
    b.textContent=d.sheet.name||'未命名作品';time.textContent=templateFor(d.sheet.template).name+' · '+new Date(d.saved).toLocaleString('zh-CN');b.append(time);host.append(b);}
  }catch{host.textContent='当前浏览器无法读取草稿。';}
 }
 function selectTool(id:string){
  tool=id;
  if(!mobile.matches)controls.toggleSide(id==='canvas'?'inspector':'library',true);
  if(mobile.matches){
   root.dataset.sheetOpen=id==='canvas'?'canvas':'library';q('.fe-scrim').hidden=false;
  }else if(id==='canvas'){q<HTMLInputElement>('#fe-width').focus();}
  if(id!=='canvas'){
   q('[data-panel-title]').textContent=q('[data-tool="'+id+'"]').getAttribute('aria-label');
   for(const p of all('[data-panel]'))p.hidden=p.dataset.panel!==id;
   if(id==='materials'&&!q('[data-material-list]').childElementCount)materials();
   if(id==='drafts')void drafts();
  }
  pressed('[data-tool]',b=>b.dataset.tool===id);
 }
 function chooseTemplate(id:string,direction?:Direction,photo?:Photo){
  uploadVersion++;backgroundVersion++;
  const t=templateFor(id);slot=0;viewZoom=1;
  const offsets={...sheet.offsets};
  for(const id of ['photos','camera','text','sticker'] as const)delete offsets[id];
  const fallback=newSheet(id,catalog),library=mergedLibrary(photo?[photo]:[]);
  const photos=sheet.photos.map((p,i)=>photo&&i===0?photo:p.src?p:library[i]??fallback.photos[i]);
  edit({freeform:false,library,photos,title:photo?.title||sheet.title||photos[0].title,showExposure:sheet.freeform||photo?true:sheet.showExposure,
   template:t.id,...oriented(t.width,t.height,direction),offsets,showCamera:t.id==='finder'||t.id==='note',
   ...(photo?{camera:'auto',finderBody:'auto',bodyView:'rear',captionStyle:'settings'}:{})});
  if(photo)status('已按原片生成版式。');
  if(mobile.matches)closePanel();
 }
 function selectSample(index:number){
  placePhoto(samplePhoto(catalog.samples[index]));
 }
 async function upload(list:FileList|File[]){
  const chosen=Array.from(list);files.value='';await collectPhotos(chosen,'place');
 }
 async function save(){
  try{await writeDraft(sheet.id,sheet);await flush();status('草稿已保存到此浏览器。');if(tool==='drafts')await drafts();}
  catch{status('草稿保存失败，仍可导出图片。');}
 }
 async function load(id?:string,albumId?:string,page=0,direction?:Direction,carryLibrary=false){
  try{
   const chosen=albums.find(a=>a.id===albumId);
   let doc=id?(await readDraft(id))?.sheet:chosen?newAlbum(chosen,catalog,page):blankSheet(catalog);if(!doc)return;
   if(chosen&&direction)doc=openPage(doc,pagesOf(doc).map(p=>({...p,...oriented(p.width,p.height,direction)})),page);
   if(carryLibrary)doc={...doc,library:sheet.library};
   if(storageOK)await writeDraft(sheet.id,sheet);
   uploadVersion++;backgroundVersion++;
   undo.length=redo.length=0;group='';sheet=restoreSheet(doc,catalog);activeOverlay=undefined;selected.clear();moving=!!sheet.freeform;slot=0;viewZoom=1;sync();autosave();window.history.replaceState(null,'',editor);
   status(id?'已打开草稿。':'已新建作品。');if(mobile.matches)closePanel();else if(tool==='drafts')void drafts();else selectTool(sheet.freeform?'photos':'templates');
  }catch{status('无法切换草稿，请先导出当前作品。');}
 }
 async function download(){
  const b=q<HTMLButtonElement>('[data-act=download]'),feedback=q('[data-export-status]');b.disabled=true;feedback.textContent='正在生成图片…';
  try{
   const snapshot=sheet,bitmap=document.createElement('canvas'),{scale,format,quality}=controls.output(),extension=format==='jpeg'?'jpg':format;
   async function raster(page:Sheet){
    const ready=await prepare(page,catalog);
    await document.fonts.load('16px "Noto Serif SC Variable"',page.title+page.signature+page.photos.map(p=>p.title).join(''));
    for(const o of page.overlays??[])if(o.kind==='text'){
     const family=o.face==='sans'?'"Noto Sans SC Variable"':o.face==='mono'?'"JetBrains Mono"':'"Noto Serif SC Variable"';
     await document.fonts.load((o.bold?'700 ':'400 ')+'16px '+family,o.value);
    }
    draw(bitmap,page,ready,scale);
    return new Promise<Blob>((resolve,reject)=>bitmap.toBlob(v=>v?resolve(v):reject(new Error()),'image/'+format,quality));
   }
   const whole=q<HTMLSelectElement>('#fe-scope').value==='book';
   let blob:Blob;
   if(whole){
    const {zipSync}=await import('fflate'),files:Record<string,Uint8Array>={},pages=pagesOf(snapshot);
    for(let i=0;i<pages.length;i++){
     feedback.textContent='正在生成第 '+(i+1)+' / '+pages.length+' 页…';
     const file=await raster(openPage(snapshot,pages,i));
     files[String(i+1).padStart(2,'0')+'.'+extension]=new Uint8Array(await file.arrayBuffer());
    }
    blob=new Blob([Uint8Array.from(zipSync(files,{level:0})).buffer],{type:'application/zip'});
   }else blob=await raster(snapshot);
   bitmap.width=bitmap.height=1;
   const href=URL.createObjectURL(blob),a=document.createElement('a');
   a.href=href;a.download=(snapshot.name.trim().replace(/[<>:"/\\|?*]/g,'-')||'摄影排版')+'.'+(whole?'zip':extension);
   document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(href),60000);
   feedback.textContent='已生成图片。';dialog.close();status(whole?'已导出整本画册。':'已导出 '+snapshot.width*scale+' × '+snapshot.height*scale+' px 图片。');
  }catch{feedback.textContent='生成图片失败，请检查照片后重试。';}finally{b.disabled=false;}
 }
 function action(a:string){
  switch(a){
   case 'add-page':case 'duplicate-page':case 'remove-page':case 'earlier':case 'later':pageAction(a);break;
   case 'theme':{const dark=!root.hasAttribute('data-dark');setTheme(dark);try{localStorage.setItem('reverian-studio-theme',dark?'dark':'light');}catch{}break;}
   case 'add-text':addOverlay('text',input('#fe-compose').value.trim()||'输入文字');break;
   case 'import-library':input('#fe-library-files').click();break;
   case 'screen-photo':selectTool('photos');break;
   case 'reset-texture':edit({paper:'plain',grain:1,grainScale:1});break;
   case 'properties':if(mobile.matches){if(root.dataset.sheetOpen==='canvas')closePanel();else selectTool('canvas');}else controls.toggleSide('inspector');break;
   case 'copy-object':{const o=selectedObject();if(o){const p=sheet.offsets?.[o.id]??{x:0,y:0};addOverlay(o.kind,o.value,o,{x:clamp(.53+p.x,0,1),y:clamp(.49+p.y,0,1)});}break;}
   case 'multi':multi=!multi;if(multi&&!moving)selected.clear();moving=multi||moving;q('[data-act=multi]').setAttribute('aria-pressed',String(multi));outlines();break;
   case 'add-photo':input('#fe-floating-photo').click();break;
   case 'raise-overlay':case 'lower-overlay':{
    const list=[...(sheet.overlays??[])],i=list.findIndex(o=>o.id===activeOverlay),j=i+(a==='raise-overlay'?1:-1);
    if(i>=0&&j>=0&&j<list.length){[list[i],list[j]]=[list[j],list[i]];edit({overlays:list});}
    break;
   }
   case 'add-sticker':input('#fe-overlay-file').click();break;
   case 'remove-overlay':{
    const offsets={...sheet.offsets};if(activeOverlay)delete offsets[activeOverlay];
    edit({overlays:sheet.overlays?.filter(o=>o.id!==activeOverlay),offsets});break;
   }
   case 'background':input('#fe-background').click();break;
   case 'clear-background':backgroundVersion++;edit({background:undefined});break;
   case 'snap':input('#fe-snap').click();break;
   case 'undo':history(true);break;case 'redo':history(false);break;
   case 'upload':files.click();break;case 'save':void save();break;case 'new':void load();break;
   case 'auto-zoom':case 'fit':viewZoom=1;fit();stage.scrollTo(0,0);break;
   case 'larger':case 'smaller':viewZoom=clamp(viewZoom+(a==='larger'?.25:-.25),.5,3);fit();break;
   case 'close':closePanel(true);break;
   case 'move':moving=!moving;if(!moving){multi=false;q('[data-act=multi]').setAttribute('aria-pressed','false');}outlines();status(moving?'拖动图层可移动位置，在「画布」中可多选。':'拖动照片可调整裁切。');break;
   case 'reset-layers':{const offsets={...sheet.offsets};for(const id of selected)delete offsets[id];edit({offsets});break;}
   case 'export':q('[data-export-status]').textContent='';dialog.showModal();break;
   case 'download':void download();break;
  }
 }
 root.addEventListener('click',e=>{
  const b=(e.target as Element).closest<HTMLButtonElement>('button');if(!b||!root.contains(b))return;
  const d=b.dataset;group='';
  if(d.act)action(d.act);
  else if(d.tool){if(mobile.matches&&root.dataset.sheetOpen&&d.tool===tool)closePanel();else selectTool(d.tool);}
  else if(d.page!==undefined)pageAction('switch',Number(d.page));
  else if(d.overlay)selectOverlay(d.overlay as OverlayId);
  else if(d.createAlbum)void load(undefined,d.createAlbum);
  else if(d.family!==undefined){family=d.family;materials();}
  else if(d.libraryPhoto!==undefined){const p=sheet.library?.[Number(d.libraryPhoto)];if(p)placePhoto(p);}
  else if(d.face){face=d.face as Letterface;if(selectedObject()?.kind==='text')changeOverlay({face},'');else syncOverlays();}
  else if(d.typePreset)addOverlay('text',d.typePreset,{face:d.presetFace as Letterface});
  else if(d.stamp)addOverlay('text',d.stamp,{face:'sans',bold:true,color:d.ink,width:.052,label:d.stamp+' 贴纸'});
  else if(d.brand){brand=d.brand;family='';input('#fe-search').value='';materials();}
  else if(d.bodyView)edit({bodyView:d.bodyView as 'rear'|'front'});
  else if(d.material)addCamera(d.material);
  else if(d.slot!==undefined){slot=Number(d.slot);sync();}
  else if(d.sample!==undefined)selectSample(Number(d.sample));
  else if(d.color)edit({color:d.color});
  else if(d.paper)edit({paper:d.paper as Paper});
  else if(d.mark)edit({mark:d.mark as Mark});
  else if(d.layer){const id=d.layer as Layer;if(!moving)selected=new Set([id]);else if(selected.has(id))selected.delete(id);else selected.add(id);moving=true;outlines();}
  else if(d.nudge){moving=true;const dx=d.nudge==='left'?-.01:d.nudge==='right'?.01:0,dy=d.nudge==='up'?-.01:d.nudge==='down'?.01:0;shiftLayers(sheet.offsets,dx,dy);}
  else if(d.draft)void load(d.draft);
  else if(d.orient){
   const small=Math.min(sheet.width,sheet.height),large=Math.max(sheet.width,sheet.height),long=small===large?Math.min(3600,Math.round(small*4/3)):large;
   if(d.orient==='square')edit({width:small,height:small});
   else edit(d.orient==='landscape'?{width:long,height:small}:{width:small,height:long});
  }
 });
 root.addEventListener('input',e=>{
  const el=e.target;if(!(el instanceof HTMLInputElement))return;
  if(el.id==='fe-search'){if(el.value.trim())brand='全部';materials();return;}
  if(el.id==='fe-snap'){q('[data-act=snap]').setAttribute('aria-pressed',String(el.checked));return;}
  if(el.id==='fe-follow'){
   const choice=el.checked?'auto':currentMaterial(sheet,catalog)?.id??'';
   edit({finderBody:choice,camera:choice,showCamera:true});return;
  }
  if(el.id==='fe-overlay-text'){changeOverlay({value:el.value},'overlay-text');return;}
  if(el.id==='fe-overlay-color'||el.id==='fe-ink'){ink=el.value;if(selectedObject()?.kind==='text')changeOverlay({color:ink},'overlay-color');return;}
  if(el.id==='fe-bold'){bold=el.checked;if(selectedObject()?.kind==='text')changeOverlay({bold},'bold');return;}
  if(el.id==='fe-object-scale'){changeOverlay({width:Number(el.value)},'object-scale');return;}
  if(el.dataset.overlaySize){changeOverlay({width:Number(el.value)},'overlay-size');return;}
  const {field,crop,exif}=el.dataset;
  if(field)edit({[field]:el.type==='checkbox'?el.checked:el.type==='range'?Number(el.value):el.value},field);
  else if(crop)changeSlot(slot,{[crop]:Number(el.value)},'crop-'+crop);
  else if(exif)changeSlot(0,{exposure:{...sheet.photos[0].exposure,[exif]:el.value}},exif);
  else if(el.id==='folio-name')edit({name:el.value},'name');
 });
 root.addEventListener('change',e=>{
  group='';const el=e.target;if(!(el instanceof HTMLInputElement||el instanceof HTMLSelectElement))return;
  if(el.id==='fe-library-files'&&el instanceof HTMLInputElement&&el.files){
   const files=[...el.files];el.value='';void collectPhotos(files);return;
  }
  if((el.id==='fe-object-x'||el.id==='fe-object-y')&&activeOverlay&&selectedObject()){
   const v=Number(el.value);if(!Number.isFinite(v))return;
   const shift={x:0,y:0,...sheet.offsets?.[activeOverlay]};shift[el.id.endsWith('x')?'x':'y']=clamp(v,-95,95)/100;
   edit({offsets:{...sheet.offsets,[activeOverlay]:shift}});return;
  }
  if(el.id==='fe-caption')edit({captionStyle:el.value as 'journal'|'settings'});
  if(el===files&&files.files)void upload(files.files);
  if(el.id==='fe-floating-photo'&&el instanceof HTMLInputElement&&el.files?.length){const chosen=[...el.files];el.value='';void collectPhotos(chosen,'floating');return;}
  if(el.id==='fe-overlay-file'&&el instanceof HTMLInputElement&&el.files?.[0]){
   const kind='image',version=++stickerVersion,doc=sheet.id,index=pageNumber(sheet),epoch=uploadVersion;
   void importPhoto(el.files[0]).then(p=>{if(version===stickerVersion&&doc===sheet.id&&index===pageNumber(sheet)&&epoch===uploadVersion)addOverlay(kind,p.src);}).catch(()=>status('无法读取这张图片。'));el.value='';
  }
  if(el.id==='fe-background'&&el instanceof HTMLInputElement&&el.files?.[0]){
   const version=++backgroundVersion;
   void importPhoto(el.files[0]).then(p=>{if(version===backgroundVersion)edit({background:p.src});}).catch(()=>status('无法读取背景照片。'));
   el.value='';
  }
  if(el.id==='fe-ratio'&&el.value!=='custom'){
   const [x,y]=el.value.split(':').map(Number),width=clamp(sheet.width,Math.ceil(320*x/y),Math.min(3600,Math.floor(3600*x/y)));
   edit({width,height:Math.round(width*y/x)});
  }
  if(el.id==='fe-width'||el.id==='fe-height'){
   const value=Number(el.value);if(!value||!Number.isFinite(value)){sync();return;}
   edit({[el.id==='fe-width'?'width':'height']:clamp(Math.round(value),320,3600)});
  }else if(el.id==='fe-preset'&&el.value!=='custom'){const [width,height]=el.value.split('x').map(Number);edit({width,height});}
 });
 const outlineHost=q('.fe-outlines');
 let resize:{pointer:number;id:OverlayId;cx:number;cy:number;start:number;width:number}|undefined;
 outlineHost.addEventListener('pointerdown',e=>{
  const handle=(e.target as HTMLElement).closest<HTMLElement>('[data-resize]'),o=selectedObject();
  if(!handle||!o||handle.dataset.resize!==o.id||!e.isPrimary||e.button!==0)return;
  const box=handle.parentElement!.getBoundingClientRect(),cx=box.x+box.width/2,cy=box.y+box.height/2;
  resize={pointer:e.pointerId,id:o.id,cx,cy,start:Math.max(1,Math.hypot(e.clientX-cx,e.clientY-cy)),width:o.width};
  e.preventDefault();group='';outlineHost.setPointerCapture(e.pointerId);
 });
 outlineHost.addEventListener('pointermove',e=>{
  if(!resize||resize.pointer!==e.pointerId||resize.id!==activeOverlay)return;
  const distance=Math.hypot(e.clientX-resize.cx,e.clientY-resize.cy);
  changeOverlay({width:clamp(resize.width*distance/resize.start,.012,1.2)},'resize-object');
 });
 outlineHost.addEventListener('lostpointercapture',()=>{resize=undefined;group='';});
 function point(e:PointerEvent){const r=canvas.getBoundingClientRect();return {x:(e.clientX-r.left)*sheet.width/r.width,y:(e.clientY-r.top)*sheet.height/r.height};}
 let drag:{id:number;x:number;y:number;px:number;py:number;dx:number;dy:number}|undefined;
 let layerDrag:{id:number;x:number;y:number;boxes:HitBox[];start:Sheet['offsets'];toggleOff?:Layer}|undefined;
 function snap(delta:number,edges:number[],axis:number,tolerance:number){
  if(!input('#fe-snap').checked)return delta;
  const margin=Math.min(sheet.width,sheet.height)*sheet.margin/100;
  let best=tolerance,adjust=0;
  for(const edge of edges)for(const target of [0,margin,axis/2,axis-margin,axis]){
   const diff=target-edge-delta;if(Math.abs(diff)<best){best=Math.abs(diff);adjust=diff;}
  }
  return delta+adjust;
 }
 canvas.addEventListener('pointerdown',e=>{
  if(!e.isPrimary||e.button!==0||!assets)return;
  const pos=point(e),inside=(b:{x:number;y:number;w:number;h:number})=>pos.x>=b.x&&pos.y>=b.y&&pos.x<=b.x+b.w&&pos.y<=b.y+b.h;
  if(moving){
   const hit=[...hits].reverse().find(inside);if(!hit){activeOverlay=undefined;selected.clear();syncOverlays();renderLibrary();outlines();return;}
   e.preventDefault();canvas.focus({preventScroll:true});
   activeOverlay=hit.layer.startsWith('overlay:')?hit.layer as OverlayId:undefined;syncOverlays();renderLibrary();
   const multiple=e.shiftKey||multi,toggleOff=multiple&&selected.has(hit.layer)?hit.layer:undefined;
   if(multiple)selected.add(hit.layer);else if(!selected.has(hit.layer))selected=new Set([hit.layer]);
   group='';outlines();layerDrag={id:e.pointerId,...pos,boxes:hits.filter(h=>selected.has(h.layer)),start:sheet.offsets,toggleOff};canvas.setPointerCapture(e.pointerId);return;
  }
  if(hits.some(b=>b.layer==='camera'&&inside(b))){slot=0;selectTool('photos');sync();return;}
  const boxes=photoBoxes(sheet).map(b=>positioned(sheet,'photos',b)),i=boxes.findIndex(inside);
  if(i<0||!assets.photos[i])return;e.preventDefault();slot=i;group='';const b=boxes[i],p=sheet.photos[i],size=crops(p,assets.photos[i],b);
  drag={id:e.pointerId,...pos,px:p.x,py:p.y,dx:size.width-b.w,dy:size.height-b.h};canvas.setPointerCapture(e.pointerId);sync();
  status('已选中照片 '+(i+1)+'，可在「照片」中替换或裁切。');
 });
 canvas.addEventListener('dblclick',e=>{
  const r=canvas.getBoundingClientRect(),x=(e.clientX-r.left)*sheet.width/r.width,y=(e.clientY-r.top)*sheet.height/r.height;
  const hit=[...hits].reverse().find(b=>x>=b.x&&x<=b.x+b.w&&y>=b.y&&y<=b.y+b.h);
  if(!hit)return;
  const overlay=sheet.overlays?.find(o=>o.id===hit.layer);
  if(overlay){selectOverlay(overlay.id);selectTool(overlay.kind==='text'?'text':overlay.kind==='photo'||overlay.kind==='camera'?'photos':'stickers');}
  else if(hit.layer==='camera'||hit.layer==='photos')selectTool('photos');
  else selectTool(hit.layer==='text'?'text':'stickers');
 });
 function endDrag(){drag=undefined;layerDrag=undefined;group='';}
 window.addEventListener('pointermove',e=>{
  if(!drag&&!layerDrag)return;
  if(e.pointerType==='mouse'&&!(e.buttons&1)){endDrag();return;}
  if(layerDrag?.id===e.pointerId&&layerDrag.boxes.length){
   const pos=point(e),b=layerDrag.boxes,tol=5*sheet.width/canvas.getBoundingClientRect().width;
   if(layerDrag.toggleOff){if(Math.hypot(pos.x-layerDrag.x,pos.y-layerDrag.y)<tol)return;layerDrag.toggleOff=undefined;}
   const left=Math.min(...b.map(r=>r.x)),right=Math.max(...b.map(r=>r.x+r.w)),top=Math.min(...b.map(r=>r.y)),bottom=Math.max(...b.map(r=>r.y+r.h));
   const x=snap(pos.x-layerDrag.x,[left,(left+right)/2,right],sheet.width,tol);
   const y=snap(pos.y-layerDrag.y,[top,(top+bottom)/2,bottom],sheet.height,tol);
   shiftLayers(layerDrag.start,x/sheet.width,y/sheet.height,'move');return;
  }
  if(!drag||drag.id!==e.pointerId)return;const pos=point(e);
  const x=drag.dx>1?clamp(drag.px-(pos.x-drag.x)/drag.dx,0,1):drag.px,y=drag.dy>1?clamp(drag.py-(pos.y-drag.y)/drag.dy,0,1):drag.py;
  if(x!==sheet.photos[slot].x||y!==sheet.photos[slot].y)changeSlot(slot,{x,y},'drag');
 });
 for(const event of ['pointerup','pointercancel'] as const)window.addEventListener(event,e=>{
  if(event==='pointerup'&&layerDrag?.id===e.pointerId&&layerDrag.toggleOff){selected.delete(layerDrag.toggleOff);outlines();}
  if(drag?.id===e.pointerId||layerDrag?.id===e.pointerId)endDrag();
 });
 window.addEventListener('blur',endDrag);
 let dragged:HTMLElement|undefined;
 root.addEventListener('dragstart',e=>{
  dragged=(e.target as Element).closest<HTMLElement>('button[draggable=true]')??undefined;
  if(dragged&&e.dataTransfer){e.dataTransfer.setData('text/plain',dragged.getAttribute('aria-label')||dragged.textContent||'');e.dataTransfer.effectAllowed='copy';}
 });
 root.addEventListener('dragend',()=>{dragged=undefined;});
 stage.addEventListener('dragover',e=>{if(dragged||e.dataTransfer?.types.includes('Files'))e.preventDefault();});
 stage.addEventListener('drop',e=>{
  e.preventDefault();
  if(e.dataTransfer?.files.length){void upload(e.dataTransfer.files);return;}
  if(!dragged)return;
  const bounds=canvas.getBoundingClientRect(),point={x:clamp((e.clientX-bounds.left)/bounds.width,0,1),y:clamp((e.clientY-bounds.top)/bounds.height,0,1)};
  const d=dragged.dataset;dragged=undefined;
  if(d.material)addCamera(d.material,point);
  else if(d.libraryPhoto!==undefined||d.sample!==undefined){
   const p=d.sample!==undefined?samplePhoto(catalog.samples[Number(d.sample)]):sheet.library?.[Number(d.libraryPhoto!)];
   const x=point.x*sheet.width,y=point.y*sheet.height;
   const hit=[...hits].reverse().find(h=>x>=h.x&&y>=h.y&&x<=h.x+h.w&&y<=h.y+h.h);
   const obj=sheet.overlays?.find(o=>o.id===hit?.layer);
   if(obj?.kind==='camera'&&obj.bodyView!=='front')activeOverlay=obj.id;else activeOverlay=undefined;
   if(p)placePhoto(p,point);
  }else if(d.stamp)addOverlay('text',d.stamp,{face:'sans',bold:true,color:d.ink,width:.052,label:d.stamp+' 贴纸'},point);
  else if(d.typePreset||d.face)addOverlay('text',d.typePreset||input('#fe-compose').value.trim()||'输入文字',{face:(d.presetFace??d.face) as Letterface},point);
 });
 document.addEventListener('keydown',e=>{
  if(root.querySelector('dialog[open]')||document.querySelector('.menu-toggle[aria-expanded=true]'))return;
  if(e.key==='Escape'&&root.dataset.sheetOpen){closePanel(true);return;}
  if((e.target as HTMLElement)?.closest('input,textarea,select,[contenteditable=true]'))return;
  if((e.key==='Delete'||e.key==='Backspace')&&selectedObject()){e.preventDefault();action('remove-overlay');return;}
  if(e.key.startsWith('Arrow')&&moving&&selected.size&&!root.dataset.sheetOpen&&(e.target===canvas||e.target===stage)){
   const n=e.shiftKey?10:1;e.preventDefault();shiftLayers(sheet.offsets,e.key==='ArrowLeft'?-n/sheet.width:e.key==='ArrowRight'?n/sheet.width:0,e.key==='ArrowUp'?-n/sheet.height:e.key==='ArrowDown'?n/sheet.height:0);return;
  }
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();history(!e.shiftKey);}
 });
 mobile.addEventListener('change',()=>{closePanel();if(!mobile.matches)selectTool(sheet.freeform?'photos':'materials');});
 new ResizeObserver(fit).observe(stage);
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&saveTimer)void flush();});
 if(!mobile.matches)selectTool(sheet.freeform?'photos':'materials');else closePanel();sync();
 const fontText=()=>sheet.title+sheet.signature+sheet.photos[0].exposure.camera+'摄影排版光影0123456789';
 await Promise.allSettled([document.fonts.load('16px "Noto Serif SC Variable"',fontText()),document.fonts.load('12px "JetBrains Mono"','ISO 80 mm 1/500')]);
 document.fonts.addEventListener('loadingdone',paint);paint();
}
