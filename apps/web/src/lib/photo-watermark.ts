type Metadata = {
 brand: string; camera: string; lens: string;
 focal: string; aperture: string; shutter: string; iso: string;
};
type Source = { image: HTMLImageElement; name: string; url: string };
const demo: Metadata = {
 brand:'SONY', camera:'ILCE-7CM2', lens:'E 28-200mm F2.8-5.6 A071',
 focal:'80', aperture:'11', shutter:'1/500', iso:'100'
};

async function readMetadata(file: File): Promise<Metadata> {
 const exif = await import('exifr')
  .then(reader => reader.parse(file, ['Make','Model','LensModel','FocalLength','FNumber','ExposureTime','ISO']))
  .catch(() => undefined);
 const text = (value: unknown) => typeof value === 'string' ? value.trim() : '';
 const number = (value: unknown) => typeof value === 'number' && Number.isFinite(value) && value > 0
  ? String(Number(value.toFixed(3))) : '';
 const make = text(exif?.Make), seconds = Number(exif?.ExposureTime);
 const reciprocal = 1 / seconds, denominator = Math.round(reciprocal);
 const shutter = seconds > 0 && seconds < 1 && Math.abs(reciprocal-denominator) < reciprocal*.015
  ? '1/'+denominator : number(seconds);
 return {
  brand: /^NIKON CORPORATION$/i.test(make) ? 'Nikon' : make,
  camera: text(exif?.Model), lens: text(exif?.LensModel), focal: number(exif?.FocalLength),
  aperture: number(exif?.FNumber), shutter, iso: number(exif?.ISO)
 };
}

// Use the same coordinates for the screen proof and the full-resolution JPEG.
function render(canvas: HTMLCanvasElement, image: HTMLImageElement, meta: Metadata, percent: number, preview: boolean) {
 const sourceWidth = image.naturalWidth, sourceHeight = image.naturalHeight;
 const strip = Math.max(1, Math.round(sourceWidth * percent / 100));
 const scale = preview ? Math.min(1, 1600 / Math.max(sourceWidth, sourceHeight+strip)) : 1;
 const width = Math.max(1, Math.round(sourceWidth*scale));
 const photoHeight = Math.max(1, Math.round(sourceHeight*scale));
 canvas.width = width;
 canvas.height = photoHeight + Math.max(1, Math.round(strip*scale));
 const ctx = canvas.getContext('2d', {alpha:false});
 if (!ctx) throw new Error('Canvas unavailable');
 ctx.fillStyle = '#ffffff';
 ctx.fillRect(0,0,width,photoHeight);
 ctx.imageSmoothingQuality = 'high';
 ctx.drawImage(image,0,0,width,photoHeight);
 const unit = width / 1000, barHeight = (canvas.height-photoHeight)/unit, mid = barHeight/2;
 ctx.translate(0,photoHeight);
 ctx.scale(unit,unit);
 ctx.fillStyle = '#dedede';
 ctx.fillRect(0,0,1000,barHeight);
 ctx.textBaseline = 'middle';
 ctx.fillStyle = '#171717';
 const typography = Math.min(1.15,barHeight/120);
 const sans = 'Arial, sans-serif';
 const font = (size: number, bold=false) => (bold?'700 ':'500 ')+(size*typography)+'px '+sans;
 const params = [
  meta.focal && (/mm$/i.test(meta.focal)?meta.focal:meta.focal+'mm'),
  meta.aperture && 'f/'+meta.aperture.replace(/^[fƒ]\s*\/?\s*/i,''),
  meta.shutter && (/^\d+(?:[.,]\d+)?$/.test(meta.shutter)?meta.shutter+'s':meta.shutter),
  meta.iso && 'ISO'+meta.iso.replace(/^ISO\s*/i,'')
 ].filter(Boolean).join('  ');
 const pad = 33, right = 1000-pad;
 ctx.font = font(19);
 const paramWidth = Math.min(400, ctx.measureText(params).width);
 const paramLeft = right-paramWidth;
 if (params) ctx.fillText(params,paramLeft,mid,400);
 const brandRight = params ? paramLeft-32 : right;
 ctx.font = 'bold '+(35*typography)+'px Georgia, "Times New Roman", serif';
 const brandWidth = Math.min(210,ctx.measureText(meta.brand).width*1.22);
 const brandLeft = brandRight-brandWidth;
 if (meta.brand) {
  ctx.save();
  ctx.translate(brandLeft,mid);
  ctx.scale(1.22,1);
  ctx.fillText(meta.brand,0,0,210/1.22);
  ctx.restore();
  if (params) {
   ctx.fillStyle = '#c5c5c5';
   ctx.fillRect(paramLeft-16,mid-19*typography,1,38*typography);
  }
 }
 const leftWidth = (meta.brand ? brandLeft-28 : params ? paramLeft-28 : right)-pad;
 ctx.fillStyle = '#171717';
 const twoLines = Boolean(meta.camera && meta.lens);
 const modelY = twoLines ? mid-13*typography : mid;
 ctx.font = font(22,true);
 const alphaModel = /^sony$/i.test(meta.brand) && meta.camera.match(/^(ILCE-)α?(\d.*)$/i);
 if (alphaModel) {
  const [,prefix,model] = alphaModel;
  const textWidth = ctx.measureText(prefix+'α'+model).width;
  ctx.save();
  ctx.translate(pad,modelY);
  ctx.scale(Math.min(1,leftWidth/textWidth),1);
  ctx.fillText(prefix,0,0);
  const prefixWidth=ctx.measureText(prefix).width;
  ctx.fillStyle='#c85824';ctx.fillText('α',prefixWidth,0);
  ctx.fillStyle='#171717';ctx.fillText(model,prefixWidth+ctx.measureText('α').width,0);
  ctx.restore();
 } else if (meta.camera) ctx.fillText(meta.camera,pad,modelY,leftWidth);
 if (meta.lens) {
  ctx.font=font(16);
  ctx.fillText(meta.lens,pad,twoLines?mid+15*typography:mid,leftWidth);
 }
}

export function startWatermarkStudio() {
 const root=document.querySelector<HTMLElement>('#watermark-studio')!;
 const get=<T extends HTMLElement>(id:string)=>root.querySelector<T>('#wm-'+id)!;
 const pick=get<HTMLButtonElement>('pick'), fileInput=get<HTMLInputElement>('file');
 const save=get<HTMLButtonElement>('save'), fields=get<HTMLFieldSetElement>('fields');
 const preview=get<HTMLCanvasElement>('preview'), height=get<HTMLInputElement>('height');
 const percent=get<HTMLOutputElement>('percent'), caption=get('caption'), status=get('status');
 const inputs=[...fields.querySelectorAll<HTMLInputElement>('[data-meta]')];
 let metadata={...demo}, source:Source|undefined, revision=0, loading=false, exporting=false;
 const example=new Image();
 const draw=()=>{
  const image=source?.image ?? example;
  if (image.complete && image.naturalWidth) render(preview,image,metadata,Number(height.value),true);
  percent.value=height.value+'%';
 };
 function sync(){
  fields.disabled=!source || loading || exporting;
  save.disabled=fields.disabled || !Object.values(metadata).some(Boolean);
  pick.disabled=exporting;
  pick.textContent=source?'更换照片':'选择照片';
 }
 function fill(){
  for(const input of inputs) input.value=metadata[input.dataset.meta as keyof Metadata];
 }
 fill();
 example.onload=()=>{if(!source)draw();};
 example.onerror=()=>{if(!source&&!loading)status.textContent='请选择照片以查看水印预览。';};
 example.src='/images/ai-creations/coastal-atlas-original_thumb.webp';

 async function open(file:File){
  if(exporting)return;
  const id=++revision;
  loading=true;sync();status.textContent='正在读取照片…';
  const url=URL.createObjectURL(file);
  try {
   if(!['image/jpeg','image/png','image/webp'].includes(file.type) &&
      (file.type || !/\.(jpe?g|png|webp)$/i.test(file.name))) throw new Error('Unsupported format');
   const image=new Image();
   image.src=url;
   const [,tags]=await Promise.all([image.decode(),readMetadata(file)]);
   if(id!==revision)return;
   render(preview,image,tags,Number(height.value),true);
   if(source)URL.revokeObjectURL(source.url);
   source={image,name:file.name,url};metadata=tags;fill();
   caption.textContent=file.name;
   status.textContent=Object.values(tags).some(Boolean)?'已读取拍摄信息，可直接保存或修改。':'这张照片没有可读的拍摄信息，填入署名即可保存。';
  }catch{
   if(id===revision)status.textContent='照片读取失败，请选择可打开的 JPG、PNG 或 WebP 文件。';
  }finally{
   if(source?.url!==url)URL.revokeObjectURL(url);
   if(id===revision){loading=false;sync();}
  }
 }
 fileInput.addEventListener('change',()=>{
  const file=fileInput.files?.[0];fileInput.value='';
  if(file)void open(file);
 });
 pick.addEventListener('click',()=>fileInput.click());
 for(const input of inputs) input.addEventListener('input',()=>{
  metadata[input.dataset.meta as keyof Metadata]=input.value.trim();
  status.textContent='';draw();sync();
 });
 height.addEventListener('input',draw);
 save.addEventListener('click',async()=>{
  if(save.disabled || !source)return;
  exporting=true;sync();status.textContent='正在生成 JPG…';
  const canvas=document.createElement('canvas');
  try {
   render(canvas,source.image,metadata,Number(height.value),false);
   const blob=await new Promise<Blob>((resolve,reject)=>canvas.toBlob(
    result=>result && result.type==='image/jpeg'?resolve(result):reject(new Error('JPEG encoding failed')), 'image/jpeg',.96));
   const url=URL.createObjectURL(blob), link=document.createElement('a');
   link.href=url;link.download=source.name.replace(/\.[^.]+$/,'')+'-水印.jpg';
   document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
   status.textContent='已生成 JPG · '+canvas.width+' × '+canvas.height+' 像素';
  }catch{status.textContent='图片生成失败，可能超出浏览器的画布限制。请用较小尺寸的照片重试。';}
  finally{canvas.width=canvas.height=1;exporting=false;sync();}
 });
}
