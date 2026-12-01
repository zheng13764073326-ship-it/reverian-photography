import {newSheet,templateFor,templateProof,type Catalog,type Photo,type Sheet} from './model';
import {albums,newAlbum,albumProof} from './albums';
import {prepare,draw} from './render';
import {importPhoto} from './files';
export type Direction='landscape'|'portrait';
export function oriented(width:number,height:number,direction?:Direction){
 return !direction||(width>=height)===(direction==='landscape')?{width,height}:{width:height,height:width};
}

export function initWorkspaceControls(root:HTMLElement,catalog:Catalog,applyTemplate:(id:string,direction?:Direction,photo?:Photo)=>void,applyBook:(id:string,page:number,direction?:Direction)=>void){
 const get=<T extends HTMLElement>(selector:string)=>root.querySelector<T>(selector)!;
 const buttons=(s:string)=>Array.from(root.querySelectorAll<HTMLButtonElement>(s));
 const preview=get<HTMLDialogElement>('#fe-template-preview');
 const format=get<HTMLSelectElement>('#fe-format'),quality=get<HTMLInputElement>('#fe-quality');
 let template='',book:typeof albums[number]|undefined,pageIndex=0,direction:Direction|undefined,revision=0,scale=1,width=960,height=680,stampGroup='全部';
 async function showPreview(){
  const version=++revision,t=templateFor(template);
  const sheet=book?newAlbum(book,catalog,pageIndex):newSheet(t.id,catalog);
  const naturalDirection=sheet.width>=sheet.height?'landscape':'portrait',size=oriented(sheet.width,sheet.height,direction);
  const smart=!book&&(t.id==='note'||t.id==='finder');
  const img=get<HTMLImageElement>('[data-template-preview]'),canvas=get<HTMLCanvasElement>('[data-template-canvas]');
  img.hidden=false;canvas.hidden=true;img.src=book?albumProof(book,pageIndex):templateProof(t.id);
  img.alt=(book?.spreads[pageIndex].title??t.name)+'版式预览';
  get('[data-template-name]').textContent=book?.name??t.name;
  get('[data-template-details]').textContent=(book?book.series+' · '+book.spreads.length+' 页':smart?'导入原片可读取机型和拍摄参数。':t.kind+' · '+t.count+' 张照片')+'　'+size.width+' × '+size.height+' px';
  get('[data-act=generate]').hidden=!smart;get<HTMLButtonElement>('[data-act=generate]').disabled=false;
  get('[data-act=apply-template]').textContent=book?'使用整套模板':'应用到当前页';
  get('[data-preview-feedback]').textContent='';
  const nav=get('[data-preview-pages]');nav.replaceChildren();nav.hidden=!book;
  book?.spreads.forEach((s,i)=>{const b=document.createElement('button');b.type='button';b.dataset.previewPage=String(i);b.textContent=(i+1)+' '+s.title;b.setAttribute('aria-pressed',String(i===pageIndex));nav.append(b);});
  for(const b of buttons('[data-preview-direction]'))b.setAttribute('aria-pressed',String(b.dataset.previewDirection===(direction??naturalDirection)));
  if(!direction||direction===naturalDirection)return;
  try{
   const alternate={...sheet,...size};const assets=await prepare(alternate,catalog,true);
   await document.fonts.ready;if(version!==revision||!preview.open)return;
   draw(canvas,alternate,assets,Math.min(1,720/Math.max(size.width,size.height)));img.hidden=true;canvas.hidden=false;
  }catch{if(version===revision)get('[data-preview-feedback]').textContent='预览暂时无法载入。';}
 }
 get<HTMLInputElement>('#fe-smart-file').addEventListener('change',async e=>{
  const field=e.target as HTMLInputElement,file=field.files?.[0];if(!file)return;field.value='';
  const version=revision,trigger=get<HTMLButtonElement>('[data-act=generate]');trigger.disabled=true;
  get('[data-preview-feedback]').textContent='正在读取照片与拍摄参数…';
  try{const photo=await importPhoto(file);if(preview.open&&version===revision){preview.close();applyTemplate(template,direction,photo);}}
  catch{if(version===revision)get('[data-preview-feedback]').textContent='无法读取照片，请重新选择。';}
  finally{if(version===revision)trigger.disabled=false;}
 });
 function updateExport(page?:Sheet){
  if(page){width=page.width;height=page.height;}
  for(const b of buttons('[data-scale]')){
   const n=Number(b.dataset.scale);b.setAttribute('aria-pressed',String(n===scale));
   b.querySelector('small')!.textContent=width*n+' × '+height*n;
  }
  get('[data-quality-row]').hidden=format.value==='png';get('[data-quality-value]').textContent=quality.value+'%';
 }
 function filterStamps(){
  const term=get<HTMLInputElement>('#fe-stamp-search').value.trim().toLowerCase();let matches=0;
  for(const b of buttons('[data-stamp]')){
   b.hidden=(stampGroup!=='全部'&&b.dataset.group!==stampGroup)||!b.dataset.stamp!.toLowerCase().includes(term);
   if(!b.hidden)matches++;
  }
  get('[data-no-stamps]').hidden=matches!==0;
  for(const b of buttons('[data-stamp-group]'))b.setAttribute('aria-pressed',String(b.dataset.stampGroup===stampGroup));
 }
 function typeTab(tab:string){
  for(const b of buttons('[data-type-tab]'))b.setAttribute('aria-pressed',String(b.dataset.typeTab===tab));
  for(const pane of root.querySelectorAll<HTMLElement>('[data-type-pane]'))pane.hidden=pane.dataset.typePane!==tab;
 }
 function toggleSide(which:'library'|'inspector',show?:boolean){
  const attr='data-hide-'+which,visible=show??root.hasAttribute(attr);
  root.toggleAttribute(attr,!visible);
  const selector=which==='library'?'[data-act=library]':'[data-act=properties]';
  for(const b of buttons(selector))b.setAttribute('aria-expanded',String(visible));
  if(which==='library'){
   const b=get<HTMLButtonElement>(selector);b.title=visible?'收起素材面板':'展开素材面板';b.setAttribute('aria-label',b.title);
  }
 }
 function focusCanvas(on:boolean){
  root.toggleAttribute('data-focus',on);
  const b=get<HTMLButtonElement>('[data-act=focus]');b.setAttribute('aria-pressed',String(on));b.title=on?'退出专注画布':'专注画布';b.setAttribute('aria-label',b.title);
 }
 root.addEventListener('click',e=>{
  const b=(e.target as Element).closest<HTMLButtonElement>('button');if(!b)return;
  const d=b.dataset;
  if(d.template||d.book){
   template=d.template??'';book=albums.find(a=>a.id===d.book);pageIndex=0;direction=undefined;preview.showModal();void showPreview();
  }else if(d.previewPage!==undefined){pageIndex=Number(d.previewPage);void showPreview();}
  else if(d.previewDirection){direction=d.previewDirection as Direction;void showPreview();}
  else if(d.act==='generate'){get<HTMLInputElement>('#fe-smart-file').click();}
  else if(d.act==='apply-template'){preview.close();if(book)applyBook(book.id,pageIndex,direction);else applyTemplate(template,direction);}
  else if(d.scale){scale=Number(d.scale);updateExport();}
  else if(d.typeTab)typeTab(d.typeTab);
  else if(d.stampGroup){stampGroup=d.stampGroup;filterStamps();}
  else if(d.act==='library')toggleSide('library');
  else if(d.act==='focus')focusCanvas(!root.hasAttribute('data-focus'));
 });
 get<HTMLSelectElement>('#fe-layout-filter').addEventListener('change',e=>{
  const value=(e.target as HTMLSelectElement).value;
  for(const b of buttons('[data-layout-type]'))b.hidden=value!=='all'&&(value==='smart'?b.dataset.smart!=='yes':b.dataset.layoutType!==value);
 });
 format.addEventListener('change',()=>updateExport());quality.addEventListener('input',()=>updateExport());
 get('#fe-stamp-search').addEventListener('input',filterStamps);
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!root.querySelector('dialog[open]'))focusCanvas(false);});
 filterStamps();typeTab('font');updateExport();
 return {toggleSide,updateExport,output:()=>({scale,format:format.value,quality:Number(quality.value)/100})};
}
