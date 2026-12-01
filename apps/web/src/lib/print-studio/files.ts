import {emptyExposure,type Photo,type Sheet} from './model';
let dbPromise:Promise<IDBDatabase>|undefined;
function database(){
 if(!dbPromise)dbPromise=new Promise<IDBDatabase>((resolve,reject)=>{
  const req=indexedDB.open('reverian-print-studio',1);
  req.onupgradeneeded=()=>req.result.createObjectStore('sheets',{keyPath:'key'});
  req.onsuccess=()=>{const db=req.result;db.onversionchange=()=>{db.close();dbPromise=undefined;};resolve(db);};
  req.onerror=()=>reject(req.error);req.onblocked=()=>reject(new Error('草稿库正被占用'));
 }).catch((err)=>{dbPromise=undefined;throw err;});
 return dbPromise;
}
export interface Draft {key:string; saved:number; sheet:Sheet}
export async function readDraft(key:string):Promise<Draft|undefined>{
 const db=await database();return new Promise((resolve,reject)=>{
  const req=db.transaction('sheets').objectStore('sheets').get(key);req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);
 });
}
export async function listDrafts():Promise<Draft[]>{
 const db=await database();return new Promise((resolve,reject)=>{
  const req=db.transaction('sheets').objectStore('sheets').getAll();req.onsuccess=()=>resolve((req.result as Draft[]).filter(d=>d.key!=='session').sort((a,b)=>b.saved-a.saved));req.onerror=()=>reject(req.error);
 });
}
export async function writeDraft(key:string,sheet:Sheet){
 const db=await database();return new Promise<void>((resolve,reject)=>{
  const tx=db.transaction('sheets','readwrite');tx.objectStore('sheets').put({key,saved:Date.now(),sheet});tx.oncomplete=()=>resolve();tx.onabort=()=>reject(tx.error);
 });
}
export async function importPhoto(file:File):Promise<Photo>{
 if(!/\.(jpe?g|png|webp|avif)$/i.test(file.name)&&!['image/jpeg','image/png','image/webp','image/avif'].includes(file.type))throw new Error('请选择 JPEG、PNG、WebP 或 AVIF 照片。');
 const exposure=emptyExposure(),url=URL.createObjectURL(file),im=new Image();
 try{
  im.src=url;
  const readTags=import('exifr').then(m=>m.parse(file,['Model','FocalLength','FNumber','ExposureTime','ISO'])).catch(()=>undefined);
  await im.decode();
  const tags=await readTags;
  if(tags){
   exposure.camera=String(tags.Model??'').trim();exposure.focal=String(tags.FocalLength??'');exposure.aperture=String(tags.FNumber??'');exposure.iso=String(tags.ISO??'');
   const sec=Number(tags.ExposureTime);if(sec>0)exposure.shutter=sec<1?'1/'+Math.round(1/sec):String(sec);
  }
  const scale=Math.min(1,3600/Math.max(im.naturalWidth,im.naturalHeight)),canvas=document.createElement('canvas');
  canvas.width=Math.max(1,Math.round(im.naturalWidth*scale));canvas.height=Math.max(1,Math.round(im.naturalHeight*scale));
  const ctx=canvas.getContext('2d')!;ctx.imageSmoothingQuality='high';ctx.drawImage(im,0,0,canvas.width,canvas.height);
  const src=canvas.toDataURL('image/webp',.95);
  if(src==='data:,')throw new Error('照片解码失败');
  return {src,title:file.name.replace(/\.[^.]+$/,''),exposure,zoom:1,x:.5,y:.5};
 }finally{URL.revokeObjectURL(url);}
}
