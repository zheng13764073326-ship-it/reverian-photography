import {frameStyles, frameExample, typedFrame, displayModel, makerLabel, type FrameId, type WatermarkMetadata as Metadata} from './watermark-brands';
import {readMetadata} from './watermark-metadata';
import {templateFor, prepareFrame, paintFrame, referenceHeight} from './watermark-frame';

type Source = {device:FrameId; image:HTMLImageElement; name:string; url:string; original:Metadata};

function render(canvas:HTMLCanvasElement,image:HTMLImageElement,meta:Metadata,template:ReturnType<typeof templateFor>,
                logo:Awaited<ReturnType<typeof prepareFrame>>,percent:number,preview:boolean){
  const w=image.naturalWidth,h=image.naturalHeight;
  const strip=Math.max(1,Math.round(referenceHeight(template,w,h)*percent/100));
  const scale=preview?Math.min(1,1600/Math.max(w,h+strip)):1;
  const width=Math.max(1,Math.round(w*scale));
  const photoH=Math.max(1,Math.round(h*scale));
  const height=photoH+Math.max(1,Math.round(strip*scale));
  // Resizing clears the backing store, even when the size did not change.
  if(canvas.width!==width)canvas.width=width;
  if(canvas.height!==height)canvas.height=height;
  const ctx=canvas.getContext('2d',{alpha:false});
  if(!ctx)throw Error('Canvas unavailable');
  ctx.resetTransform();
  ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,photoH);
  ctx.imageSmoothingQuality='high';ctx.drawImage(image,0,0,canvas.width,photoH);
  const unit=canvas.width/1000;
  // Do layout in source units so rounding the small preview cannot move the type.
  const printHeight=1000*strip/w;
  ctx.translate(0,photoH);ctx.scale(unit,(canvas.height-photoH)/printHeight);
  paintFrame(ctx,meta,template,logo,printHeight,w);
}

export function startWatermarkStudio(){
  const root=document.querySelector<HTMLElement>('#watermark-studio')!;
  const get=<T extends HTMLElement>(id:string)=>root.querySelector<T>('#wm-'+id)!;
  const pick=get<HTMLButtonElement>('pick'),fileInput=get<HTMLInputElement>('file');
  const save=get<HTMLButtonElement>('save'),fields=get<HTMLFieldSetElement>('fields');
  const preview=get<HTMLCanvasElement>('preview'),height=get<HTMLInputElement>('height');
  const percent=get<HTMLOutputElement>('percent'),caption=get('caption'),status=get('status');
  const frame=get<HTMLSelectElement>('frame');
  const shortcuts=[...root.querySelectorAll<HTMLButtonElement>('[data-wm-frame]')];
  const hint=get('save-hint'),missingMeta=get('meta-hint'),fold=get<HTMLButtonElement>('fold');
  const pane=root.querySelector<HTMLElement>('.wm-preview')!;
  const compact=matchMedia('(max-width: 720px)');
  const header=document.querySelector<HTMLElement>('.site-header');
  function fitPreview(){
    const top=header?.getBoundingClientRect().height??0;
    root.style.setProperty('--wm-top',top+'px');
    root.style.setProperty('--wm-height',(window.visualViewport?.height??window.innerHeight)+'px');
    if(!compact.matches)fold.setAttribute('aria-expanded','true');
    pane.classList.toggle('wm-folded',compact.matches&&fold.getAttribute('aria-expanded')==='false');
  }
  fold.addEventListener('click',()=>{
    fold.setAttribute('aria-expanded',fold.getAttribute('aria-expanded')==='true'?'false':'true');
    fitPreview();
  });
  if(header)new ResizeObserver(fitPreview).observe(header);
  window.addEventListener('resize',fitPreview);
  window.visualViewport?.addEventListener('resize',fitPreview);
  fitPreview();
  const dateField=get('date-field'),lensField=get('lens-field'),styleField=get('style-field');
  const inputs=[...fields.querySelectorAll<HTMLInputElement>('[data-meta]')];
  const example=new Image();
  let metadata=frameExample('sony'),source:Source|undefined;
  let importRevision=0,drawRevision=0,loading=false,exporting=false,ready=false;
  const activeFrame=():FrameId=>frame.value==='auto'?source?.device??'sony':frame.value as FrameId;
  const printMetadata=()=>({...metadata,camera:displayModel(activeFrame(),metadata.camera)});
  const activeTemplate=()=>templateFor(activeFrame(),printMetadata());
  function sync(){
    fields.disabled=frame.disabled=loading||exporting;
    const hasText=inputs.some(input=>!input.closest('[hidden]')&&input.value.trim());
    save.disabled=!source||!ready||fields.disabled||!hasText;
    hint.hidden=Boolean(source);
    missingMeta.hidden=!source||hasText;
    if(!hint.hidden)save.setAttribute('aria-describedby',hint.id);
    else if(!missingMeta.hidden)save.setAttribute('aria-describedby',missingMeta.id);
    else save.removeAttribute('aria-describedby');
    for(const button of shortcuts){
      button.disabled=frame.disabled;
      button.setAttribute('aria-pressed',String(button.dataset.wmFrame===activeFrame()));
    }
    pick.disabled=exporting;
    pick.textContent=source?'更换照片':'选择照片';
  }
  function fill(except?:HTMLInputElement){
    for(const input of inputs)if(input!==except)input.value=metadata[input.dataset.meta as keyof Metadata]??'';
  }
  async function draw(){
    const version=++drawRevision;
    const template=activeTemplate(),image=source?.image??example;
    styleField.hidden=template.style!=='lumix';
    dateField.hidden=!template.showDate;lensField.hidden=!template.showLens;
    percent.value=height.value==='100'?'默认比例':height.value+'%';
    if(!source)caption.textContent='示例 · '+frameStyles[activeFrame()].label;
    ready=false;sync();
    if(!image.complete||!image.naturalWidth)return;
    try{
      const logo=await prepareFrame(template);
      if(version!==drawRevision)return;
      render(preview,image,printMetadata(),template,logo,Number(height.value),true);
      // Let WebKit finish painting before the preview is treated as ready for export.
      await new Promise<void>(resolve=>requestAnimationFrame(()=>resolve()));
      if(version!==drawRevision)return;
      ready=true;
    }catch{
      if(version!==drawRevision)return;
      preview.width=preview.width;
      status.textContent='底栏素材加载失败，请重新选择样式或刷新页面。';
    }
    sync();
  }
  fill();example.onload=()=>{if(!source)void draw();};
  example.onerror=()=>{if(!source&&!loading)status.textContent='请选择照片以查看水印预览。';};
  example.src='/images/ai-creations/coastal-atlas-original_thumb.webp';
  void draw();

  // Keep equipment edits separate by frame. Exposure belongs to the photo, not the preset.
  const drafts=new Map<FrameId,Metadata>();
  let current:FrameId='sony';
  function switchEquipment(id:FrameId,previous=metadata){
    if(current===id)return;
    drafts.set(current,{...previous});
    const saved=drafts.get(id);
    if(!source)metadata={...(saved??frameExample(id))};
    else {
      const equipment=saved??(id===source.device?source.original:undefined);
      metadata={...metadata,
        brand:equipment?.brand??(id==='neutral'?'':frameStyles[id].label),
        camera:equipment?.camera??'',lens:equipment?.lens??'',photoStyle:equipment?.photoStyle};
    }
    current=id;
  }
  function selectFrame(){
    switchEquipment(activeFrame());
    status.textContent='';fill();void draw();
  }
  frame.addEventListener('change',selectFrame);
  for(const button of shortcuts)button.addEventListener('click',()=>{
    frame.value=button.dataset.wmFrame!;
    selectFrame();
  });
  async function open(file:File){
    if(exporting)return;
    const rev=++importRevision;
    loading=true;sync();status.textContent='正在读取照片…';
    const url=URL.createObjectURL(file);
    const heic=/^image\/hei[cf](?:-sequence)?$/i.test(file.type)||/\.hei[cf]$/i.test(file.name);
    try{
      if(!heic&&!['image/jpeg','image/png','image/webp'].includes(file.type)&&
          (file.type||!/\.(jpe?g|png|webp)$/i.test(file.name)))throw Error('Unsupported format');
      const image=new Image();image.src=url;
      const [,tags]=await Promise.all([image.decode(),readMetadata(file)]);
      if(rev!==importRevision)return;
      if(source)URL.revokeObjectURL(source.url);
      source={image,url,name:file.name,device:tags.device,original:tags.metadata};
      drafts.clear();current=tags.device;
      metadata={...tags.metadata};frame.value='auto';
      frame.options[0].text='自动匹配 · '+frameStyles[tags.device].label;
      fill();caption.textContent=file.name;
      status.textContent=tags.device==='neutral'?'可输入品牌或型号，或填写自己的署名。':'已读取照片的拍摄信息。';
      await draw();
    }catch{
      if(rev===importRevision)status.textContent=heic?'此浏览器无法打开这张 HEIC / HEIF 照片，请转为保留拍摄信息的 JPG 后导入。':'照片读取失败，请选择可打开的 JPG、PNG 或 WebP 文件。';
    }finally{
      if(source?.url!==url)URL.revokeObjectURL(url);
      if(rev===importRevision){loading=false;sync();}
    }
  }
  fileInput.addEventListener('change',()=>{
    const file=fileInput.files?.[0];fileInput.value='';if(file)void open(file);
  });
  pick.addEventListener('click',()=>fileInput.click());
  for(const input of inputs){
    // Only a change detected while typing a brand or body needs the pre-edit value.
    let beforeTyping:Metadata|undefined;
    input.addEventListener('focus',()=>{beforeTyping={...metadata};});
    const edit=()=>{
      const key=input.dataset.meta as keyof Metadata,value=input.value.trim();
      if(key==='brand'){
        const id=typedFrame(value);
        // While typing, don't discard the current model on the first partial letter.
        if(id!=='neutral')switchEquipment(id,beforeTyping);
        frame.value=id;
        metadata.brand=value;
        // A complete device name can be pasted in the brand field as well.
        if(id!=='neutral'&&/\d/.test(value)){
          metadata.camera=displayModel(id,value);
          metadata.brand=makerLabel(value,value,id);
        }
      }else if(key==='camera'){
        const id=typedFrame(value);
        if(id!=='neutral'){
          switchEquipment(id,beforeTyping);
          frame.value=id;metadata.brand=makerLabel(value,value,id);
        }
        if(frame.value==='auto')frame.value=activeFrame();
        metadata.camera=value;
      }else metadata[key]=value;
      fill(input);status.textContent='';void draw();
    };
    input.addEventListener('input',e=>{if(!(e as InputEvent).isComposing)edit();});
    input.addEventListener('compositionend',edit);
    input.addEventListener('blur',()=>{
      beforeTyping=undefined;
      input.value=metadata[input.dataset.meta as keyof Metadata]??'';
    });
  }
  height.addEventListener('input',()=>void draw());
  save.addEventListener('click',async()=>{
    if(save.disabled||!source)return;
    const selected=source,meta=printMetadata(),template=activeTemplate(),size=Number(height.value);
    exporting=true;sync();status.textContent='正在生成 JPG…';
    const canvas=document.createElement('canvas');
    try{
      const logo=await prepareFrame(template);
      render(canvas,selected.image,meta,template,logo,size,false);
      const blob=await new Promise<Blob>((resolve,reject)=>canvas.toBlob(
        result=>result?.type==='image/jpeg'?resolve(result):reject(Error('JPEG encoding failed')),'image/jpeg',.96));
      const url=URL.createObjectURL(blob),link=document.createElement('a');
      link.href=url;link.download=selected.name.replace(/\.[^.]+$/,'')+'-水印.jpg';
      document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
      status.textContent='已生成 JPG · '+canvas.width+' × '+canvas.height+' 像素';
    }catch{status.textContent='图片生成失败，请重新选择照片后再试。';}
    finally{canvas.width=canvas.height=1;exporting=false;sync();}
  });
}
