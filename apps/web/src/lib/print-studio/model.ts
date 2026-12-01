export const templates = [
  {id:'note', name:'光影注脚', kind:'照片与参数', width:1440, height:1120, count:1},
  {id:'finder', name:'机背取景', kind:'机身与画面', width:1080, height:1440, count:1},
  {id:'pair', name:'双联散页', kind:'两张照片的对话', width:1600, height:1080, count:2},
  {id:'contact', name:'接触印样', kind:'四格影像索引', width:1200, height:1440, count:4},
  {id:'cover', name:'画册封面', kind:'题签与主图', width:1440, height:1080, count:1},
  {id:'contents', name:'影像目录', kind:'横向照片索引', width:1440, height:1080, count:4},
  {id:'palette', name:'照片色谱', kind:'影像与取色', width:1440, height:1080, count:1},
  {id:'essay', name:'图文扉页', kind:'文字与留白', width:1440, height:1080, count:1},
] as const;
export type TemplateId = typeof templates[number]['id'];
export const W = '/lab/print-studio/';
export const editor = W+'editor/';
export const templateProof=(id:TemplateId)=>'/images/print-studio/'+(id==='finder'?'finder-a7c-ii':id==='note'?'note-settings':id)+'.webp';
export const templateFor = (id: string) => templates.find(t=>t.id===id) ?? templates[0];
export const papers = [
 ['瓷白','#ffffff'],['画册纸','#f4f1e9'],['砂岩','#d8cbb9'],['雾蓝','#d4dfe1'],['鼠尾草','#c4c9ba'],['浅灰','#e5e5e1'],['炭灰','#424348'],['墨黑','#24282b']
] as const;
export const marks = [['none','无贴纸'],['corners','取景框'],['film','胶片齿孔'],['proof','校样章']] as const;
export type Paper = 'plain'|'grain'|'linen'|'cotton'|'matte';
export type Mark = typeof marks[number][0];
export const layers=[['photos','照片'],['camera','机身'],['text','文字'],['sticker','贴纸']] as const;
export type OverlayId=`overlay:${string}`;
export type Layer=typeof layers[number][0]|OverlayId;
export type Letterface='serif'|'sans'|'mono';
export interface Overlay {
 id:OverlayId;kind:'text'|'image'|'photo'|'camera';value:string;width:number;color:string;
 face?:Letterface;bold?:boolean;label?:string;screenPhoto?:Photo;bodyView?:'front'|'rear';
}
export type Offset={x:number;y:number};
export interface Exposure { camera:string; focal:string; aperture:string; shutter:string; iso:string }
export const emptyExposure = ():Exposure=>({camera:'',focal:'',aperture:'',shutter:'',iso:''});
export interface Photo {src:string; title:string; exposure:Exposure; zoom:number; x:number; y:number}
export interface Sample {src:string; thumb:string; title:string; alt:string; exposure?:Partial<Exposure>}
export interface CameraBack {
 image:string; screen:[number,number,number,number]; aliases:string[]; source:string; credit:string;
 corners?:[number,number][];
}
export interface Material {id:string; name:string; brand:string; image:string; rear?:CameraBack}
export interface Catalog {samples:Sample[]; materials:Material[]}
export interface PageDesign {
 template:TemplateId; freeform?:boolean; width:number; height:number; color:string;
 paper:Paper; grain:number; margin:number; camera:string; showCamera:boolean; showExposure:boolean;
 title:string; signature:string; mark:Mark; photos:Photo[]; offsets?:Partial<Record<Layer,Offset>>;
 finderBody?:string; bodyView?:'rear'|'front'; captionStyle?:'journal'|'settings'; background?:string; grainScale?:number; overlays?:Overlay[];
}
export interface Sheet extends PageDesign {
 version:1; id:string; name:string;
 before?:PageDesign[]; after?:PageDesign[]; library?:Photo[];
}
export function pageDesign(sheet:Sheet):PageDesign{
 const {version,id,name,before,after,library,...page}=sheet;
 return page;
}
export const pagesOf=(sheet:Sheet)=>[...(sheet.before??[]),pageDesign(sheet),...(sheet.after??[])];
export const pageNumber=(sheet:Sheet)=>sheet.before?.length??0;
export function openPage(sheet:Sheet,pages:PageDesign[],index:number):Sheet{
 return {...pages[index],version:1,id:sheet.id,name:sheet.name,library:sheet.library,before:pages.slice(0,index),after:pages.slice(index+1)};
}
export const cameraKey=(value:string)=>value.normalize('NFKC').toLowerCase().replace(/α|alpha/g,'a').replace(/[^a-z0-9]/g,'');
function modelKeys(m:Material){
 const name=m.name.split('（')[0].trim();
 const short=name.toLowerCase().startsWith(m.brand.toLowerCase()+' ')?name.slice(m.brand.length+1):name;
 const keys=[name,short,m.id,...(m.rear?.aliases??[])].map(cameraKey);
 return [...keys,...keys.map(k=>cameraKey(m.brand)+k)];
}
export function matchesSearch(m:Material,value:string){
 const term=value.trim().toLowerCase(),key=cameraKey(term);
 return !term||m.name.toLowerCase().includes(term)||(key.length>0&&[...modelKeys(m),cameraKey(m.brand)].some(k=>k.includes(key)));
}
export function matchBack(model:string,materials:Material[]){
 const key=cameraKey(model);
 return key?materials.find(m=>m.rear&&modelKeys(m).includes(key)):undefined;
}
export function currentMaterial(s:Sheet,cat:Catalog){
 const finder=s.template==='finder',choice=finder?s.finderBody:s.camera;
 if(choice==='auto')return matchBack(s.photos[0].exposure.camera,cat.materials);
 return cat.materials.find(m=>m.id===choice&&(!finder||m.rear));
}
export function restoreSheet(s:Sheet,cat:Catalog):Sheet{
 if(s.finderBody!==undefined)return s;
 // Old sessions used an invented closed GH5 as the default for every photograph.
 const oldDefault=s.template==='finder'?'gh5-closed':'sony-a7c-ii';
 const explicit=s.camera!==oldDefault&&cat.materials.some(m=>m.id===s.camera&&m.rear);
 return {...s,finderBody:explicit?s.camera:'auto'};
}
export const samplePhoto=(s:Sample):Photo=>({src:s.src,title:s.title,exposure:{...emptyExposure(),...s.exposure},zoom:1,x:.5,y:.5});
export function newSheet(id:string,catalog:Catalog):Sheet{
 const t=templateFor(id);
 return {version:1,id:crypto.randomUUID(),name:t.name,template:t.id,width:t.width,height:t.height,color:'#ffffff',paper:'plain',grain:.45,
  margin:3.5,camera:'auto',finderBody:'auto',bodyView:'rear',captionStyle:'settings',showCamera:t.id==='note'||t.id==='finder',showExposure:true,title:catalog.samples[0].title,signature:'',mark:'none',
  photos:catalog.samples.slice(0,4).map(samplePhoto)};
}
export function blankSheet(catalog:Catalog):Sheet{
 const base=newSheet('note',catalog);
 const empty:Photo={src:'',title:'',exposure:emptyExposure(),zoom:1,x:.5,y:.5};
 return {...base,freeform:true,name:'未命名画布',width:960,height:680,title:'',showCamera:false,showExposure:false,grain:1,photos:base.photos.map(()=>({...empty})),library:[]};
}
export const clamp=(n:number,min:number,max:number)=>Math.max(min,Math.min(max,n));
