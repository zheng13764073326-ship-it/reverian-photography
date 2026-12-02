import {frameStyles,opticalPartner,type FrameId,type WatermarkMetadata} from './watermark-brands';

export function exposureLine(meta:WatermarkMetadata) {
  return [
    meta.focal && (/mm$/i.test(meta.focal)?meta.focal:meta.focal+'mm'),
    meta.aperture && 'f/'+meta.aperture.replace(/^[fƒ]\s*\/?\s*/i,''),
    meta.shutter && (/^\d+(?:[.,]\d+)?$/.test(meta.shutter)?meta.shutter+'s':meta.shutter),
    meta.iso && 'ISO'+meta.iso.replace(/^ISO\s*/i,'')
  ].filter(Boolean).join('  ');
}

export function paintFrame(ctx:CanvasRenderingContext2D,meta:WatermarkMetadata,id:FrameId,device:FrameId,originalModel:string,h:number) {
  const {layout,paper,ink,accent}=frameStyles[id];
  const mid=h/2, k=Math.min(1.15,h/120);
  const sans='Arial, sans-serif',serif='Georgia, serif',mono='"Courier New", monospace';
  const exposure=exposureLine(meta);
  const join=(...parts:string[])=>parts.filter(Boolean).join('  ·  ');
  const label=meta.brand.toLowerCase(), model=meta.camera.toLowerCase();
  const deviceName=label && (model===label||model.startsWith(label+' '))?meta.camera:[meta.brand,meta.camera].filter(Boolean).join(' ');
  const sameDevice=id===device && meta.camera===originalModel;
  const partner=sameDevice?opticalPartner(device,originalModel):'';
  function line(text:string,x:number,y:number,maxWidth:number,size:number,weight='500',font=sans,color:string=ink,align:CanvasTextAlign='left'){
    if(!text)return;
    ctx.fillStyle=color;
    ctx.textAlign=align;
    ctx.font=weight+' '+size*k+'px '+font;
    ctx.fillText(text,x,mid+y*k,maxWidth);
  }
  function bar(x:number,y:number,w:number,height:number,color:string){
    ctx.fillStyle=color;
    ctx.fillRect(x,y,w,height);
  }
  bar(0,0,1000,h,paper);
  ctx.textBaseline='middle';
  switch(layout){
    case 'caption':
      line(meta.brand,34,0,185,33,'bold',serif,accent);
      if(meta.brand)bar(238,mid-21*k,1,42*k,'#ccc7c1');
      line(join(meta.camera,meta.lens),meta.brand?265:34,exposure?-13:0,meta.brand?700:930,21,'600');
      line(exposure,meta.brand?265:34,meta.camera||meta.lens?16:0,690,17);
      break;
    case 'nameplate': {
      const start=meta.brand?225:35;
      if(meta.brand){
        bar(34,mid-23*k,163,46*k,accent);
        line(meta.brand,115,0,148,29,'italic bold',sans,'#191919','center');
      }
      line(meta.camera,start,meta.lens?-12:0,342,25,'bold');
      line(meta.lens,start,meta.camera?15:0,342,15);
      line(exposure,967,0,376,20,'bold',mono,ink,'right');
      break;
    }
    case 'film':
      for(let x=26;x<1000;x+=44){
        bar(x,5*k,14,2*k,'#686b60');
        bar(x,h-7*k,14,2*k,'#686b60');
      }
      line(deviceName,34,-13,490,23,'bold',mono);
      line(meta.lens,34,15,490,16,'normal',mono);
      line(meta.captured,966,-15,402,17,'bold',mono,accent,'right');
      line(exposure,966,meta.captured?14:0,408,18,'normal',mono,ink,'right');
      break;
    case 'gallery':
      bar(40,mid-14*k,160,1,accent);
      bar(800,mid-14*k,160,1,accent);
      line(deviceName,500,-14,565,29,'600',serif,ink,'center');
      line(join(meta.lens,exposure),500,18,918,17,'normal',sans,ink,'center');
      break;
    case 'margin':
      bar(34,mid-24*k,5,48*k,accent);
      line(deviceName,57,meta.lens?-11:0,454,27,'italic',serif);
      line(meta.lens,57,17,454,16);
      line(exposure,962,0,402,19,'500',sans,ink,'right');
      break;
    case 'ledger':
      line(meta.brand,35,-17,390,19,'bold',mono,accent);
      line(meta.camera,35,15,400,23,'bold',mono);
      bar(470,mid-23*k,1,46*k,accent);
      line(meta.lens,496,-16,467,17,'normal',mono);
      line(exposure,496,meta.lens?15:0,467,19,'bold',mono);
      break;
    case 'imprint':
      line(deviceName,39,meta.captured?-12:0,490,28,'bold');
      line(meta.captured,40,18,480,17,'500',sans,accent);
      line(meta.lens,961,-14,395,15,'500',sans,accent,'right');
      line(exposure,961,meta.lens?14:0,395,19,'600',sans,ink,'right');
      break;
    case 'signature': {
      const shotOn=id==='apple'&&sameDevice&&label==='apple'&&/^iphone\b/i.test(meta.camera);
      line(shotOn?'Shot on '+meta.camera:deviceName,500,-14,912,31,'600',sans,ink,'center');
      line(join(meta.lens,exposure),500,19,920,16,'normal',sans,accent,'center');
      break;
    }
    case 'mobile':
      line(deviceName,38,meta.lens?-12:0,425,26,'bold');
      line(meta.lens,39,16,425,15);
      if(partner)line(partner,552,0,130,18,'bold',serif,accent,'center');
      bar(636,mid-20*k,1,40*k,'#c6c3be');
      line(exposure,965,meta.captured?-12:0,303,18,'600',sans,ink,'right');
      line(meta.captured,965,exposure?16:0,303,15,'normal',sans,ink,'right');
      break;
    case 'split':
      line(deviceName,36,-13,430,27,'600');
      line(join(partner,meta.lens),37,17,430,16,'500',sans,accent);
      bar(524,mid-21*k,3,42*k,accent);
      line(exposure,553,meta.captured?-12:0,415,20,'600');
      line(meta.captured,553,exposure?16:0,415,15);
      break;
  }
}
