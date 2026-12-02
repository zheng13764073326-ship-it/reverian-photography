import {frameStyles,type FrameId,type WatermarkMetadata as Metadata} from './watermark-brands';
import {readMetadata} from './watermark-metadata';
import {paintFrame,exposureLine} from './watermark-frame';

type Source = { device:FrameId; originalModel:string; image: HTMLImageElement; name: string; url: string };
const demo: Metadata = {
 brand:'SONY', camera:'ILCE-7CM2', lens:'E 28-200mm F2.8-5.6 A071',
 focal:'80', aperture:'11', shutter:'1/500', iso:'100', captured:''
};

// Use the same coordinates for the screen proof and the full-resolution JPEG.
function render(canvas: HTMLCanvasElement, image: HTMLImageElement, meta: Metadata, percent: number, preview: boolean, frame:FrameId, device:FrameId, originalModel:string) {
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
 if(frame!=='sony'){
  paintFrame(ctx,meta,frame,device,originalModel,barHeight);
  return;
 }
 ctx.fillStyle = '#dedede';
 ctx.fillRect(0,0,1000,barHeight);
 ctx.textBaseline = 'middle';
 ctx.fillStyle = '#171717';
 const typography = Math.min(1.15,barHeight/120);
 const sans = 'Arial, sans-serif';
 const font = (size: number, bold=false) => (bold?'700 ':'500 ')+(size*typography)+'px '+sans;
 const params = exposureLine(meta);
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
 const frame=get<HTMLSelectElement>('frame');
 const activeFrame=():FrameId=>frame.value==='auto'?source?.device??'sony':frame.value as FrameId;
 const dateField=get('date-field');
 const usesCaptureDate=(id:FrameId)=>['film','mobile','imprint','split'].includes(frameStyles[id].layout);
 const inputs=[...fields.querySelectorAll<HTMLInputElement>('[data-meta]')];
 let metadata={...demo}, source:Source|undefined, revision=0, loading=false, exporting=false;
 const example=new Image();
 const draw=()=>{
  const image=source?.image ?? example;
  const id=activeFrame();
  if (image.complete && image.naturalWidth) render(preview,image,metadata,Number(height.value),true,id,source?.device??id,source?.originalModel??metadata.camera);
  dateField.hidden=!usesCaptureDate(id);
  percent.value=height.value+'%';
 };
 function sync(){
  fields.disabled=!source || loading || exporting;
  frame.disabled=loading||exporting;
  save.disabled=fields.disabled || !inputs.some(input=>!input.closest('[hidden]')&&input.value.trim());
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

 frame.addEventListener('change',()=>{
  const id=activeFrame();
  if(!source){
   metadata=id==='sony'?{...demo}:{...demo,brand:id==='neutral'?'Reverian':frameStyles[id].label,camera:frameStyles[id].sample,lens:''};
   caption.textContent='示例 · '+frameStyles[id].label;
   fill();
  }else status.textContent='';
  draw();sync();
 });

 async function open(file:File){
  if(exporting)return;
  const id=++revision;
  loading=true;sync();status.textContent='正在读取照片…';
  const url=URL.createObjectURL(file);
  const heic=/^image\/hei[cf](?:-sequence)?$/i.test(file.type)||/\.hei[cf]$/i.test(file.name);
  try {
   if(!heic && !['image/jpeg','image/png','image/webp'].includes(file.type) &&
      (file.type || !/\.(jpe?g|png|webp)$/i.test(file.name))) throw new Error('Unsupported format');
   const image=new Image();
   image.src=url;
   const [,tags]=await Promise.all([image.decode(),readMetadata(file)]);
   if(id!==revision)return;
   render(preview,image,tags.metadata,Number(height.value),true,tags.device,tags.device,tags.metadata.camera);
   if(source)URL.revokeObjectURL(source.url);
   source={image,name:file.name,url,device:tags.device,originalModel:tags.metadata.camera};metadata=tags.metadata;
   frame.value='auto';
   frame.options[0].text='自动匹配 · '+frameStyles[tags.device].label;
   fill();dateField.hidden=!usesCaptureDate(tags.device);
   caption.textContent=file.name;
   status.textContent=tags.device!=='neutral'?'已匹配 '+frameStyles[tags.device].label+' 底栏。':
    Object.values(metadata).some(Boolean)?'未识别出品牌，已使用通用底栏。':'照片没有可读的拍摄信息，填入署名即可保存。';
  }catch{
   if(id===revision)status.textContent=heic?'此浏览器无法打开这张 HEIC / HEIF 照片，请转为保留拍摄信息的 JPG 后导入。':'照片读取失败，请选择可打开的 JPG、PNG 或 WebP 文件。';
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
   render(canvas,source.image,metadata,Number(height.value),false,activeFrame(),source.device,source.originalModel);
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
