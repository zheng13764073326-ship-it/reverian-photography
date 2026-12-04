import {frameStyles, opticalPartner, type FrameId, type WatermarkMetadata as Metadata} from './watermark-brands';

const xt = 'https://github.com/freddyy2024/FrameXT/tree/abd5db8bff230bf1a3a23dedc3fdfe8ab0171d8f';
const comparison = 'https://finance.sina.cn/2023-07-02/detail-imyzieci7059685.d.html';
const stripSource = 'https://github.com/go-farther-and-farther/photo_watermark/blob/0ce43bcf6e1219cd039956b087d0b61d3930e39a/photo_watermark.py#L863-L1051';
type Style = 'sony'|'camera'|'xmage'|'leica-phone'|'zeiss'|'hasselblad-phone'|'magic'|'strip';
type Template = {style:Style; mark:string; title:string; url:string; ratio:number; showDate:boolean; showLens:boolean};

export function templateFor(id:FrameId, meta:Metadata):Template {
  const phone=(style:Style, mark:string, model:string, pixels:number):Template=>({
    style, mark, title:model+' · 实拍底栏', url:comparison, ratio:pixels/700, showDate:false, showLens:false
  });
  if(id==='sony')return {style:'sony',mark:'sony',title:'索尼 · 提供的参考样张',url:'',ratio:.12,showDate:false,showLens:true};
  if(frameStyles[id].cameraFrame){
    const picture=id==='nikon'||id==='fuji'?'https://framext.com/assets/sample-bottom-'+id+'.jpg':xt+'/resources/templates/bottom.json';
    const mark=id==='om'&&/olympus|奥林巴斯/i.test(meta.brand+' '+meta.camera)?'olympus':id;
    return {style:'camera',mark,title:'FrameXT · 底部边框',url:picture,ratio:.09,showDate:true,showLens:true};
  }
  const body=meta.camera.normalize('NFKC').toLowerCase().replace(/^(?:华为|huawei|荣耀|honor)\s*/,'').trim();
  if(id==='huawei'&&/^p60$/.test(body))return phone('xmage','xmage','华为 P60',58);
  if(id==='huawei'&&/^(?:p60 (?:pro|art)|pura *70(?: ultra| pro\+?)?|mate *60(?: pro\+?)?)$/.test(body))
    return phone('xmage','xmage-mark','华为 P60 版式 · XMAGE',58);
  if(id==='honor'&&/^magic *5$/.test(body))return phone('magic','honor-optics','荣耀 Magic5',58);
  const partner=opticalPartner(id,meta.camera);
  if(partner==='LEICA')return phone('leica-phone','leica','小米 13',66);
  if(partner==='ZEISS')return phone('zeiss','zeiss','vivo X90s',60);
  if(partner==='HASSELBLAD')return phone('hasselblad-phone','hasselblad-mobile',id==='oneplus'?'一加 11':'OPPO Find X6',74);
  const stripMarks: Partial<Record<FrameId,string>>={apple:'apple',huawei:'huawei',oppo:'oppo',vivo:'vivo',xiaomi:'xiaomi',xperia:'sony'};
  const mark=/^(redmi|poco|iqoo)$/i.test(meta.brand)?'':stripMarks[id]??'';
  return {style:'strip',mark,title:'Photo Watermark · '+(mark?'白底参数条':'通用文字底栏'),url:stripSource,ratio:.08,showDate:true,showLens:true};
}

export function referenceHeight(template:Template, width:number, height:number){
  if(template.style==='strip')return Math.max(1, Math.floor(Math.min(width,height)*template.ratio));
  const ratio=template.style==='camera'&&height>width?.10:template.ratio;
  return Math.max(1,Math.round(width*ratio));
}

const logos=new Map<string,Promise<HTMLImageElement>>();
let fonts:Promise<unknown>|undefined;
async function fetchLogo(key:string){
  if(!key)return;
  let pending=logos.get(key);
  if(!pending){
    const img=new Image();
    img.src='/watermark/'+key+'.webp';
    pending=img.decode().then(()=>img).catch(error=>{logos.delete(key);throw error;});
    logos.set(key,pending);
  }
  return pending;
}

const isPhonePrint=(style:Style)=>!['camera','strip','sony'].includes(style);
export async function prepareFrame(template:Template){
  if(template.style==='camera'){
    fonts??=Promise.all([document.fonts.load('400 20px WatermarkAileron'),document.fonts.load('700 20px WatermarkAileron')])
      .catch(error=>{fonts=undefined;throw error;});
    await fonts;
  }
  const [mark,lettering]=await Promise.all([fetchLogo(template.mark), isPhonePrint(template.style)?fetchLogo("phone-lettering"):undefined]);
  return {mark,lettering};
}

function parameters(m:Metadata,style:Style){
  const focal=m.focal&&m.focal.replace(/\s*mm$/i,'')+'mm';
  const aperture=m.aperture.replace(/^[fƒ]\s*\/?\s*/i,'');
  const speed=m.shutter.replace(/s$/i,'');
  const iso=m.iso.replace(/^ISO\s*/i,'');
  const camera=style==='camera';
  const f=camera&&/^\d+$/.test(aperture)?aperture+'.0':aperture;
  const seconds=camera||!speed.includes('/')||['strip','leica-phone','hasselblad-phone'].includes(style);
  const shutter=speed&&(style==='zeiss'?'S'+speed:speed+(seconds?'s':''));
  return [focal, f&&'f/'+f,shutter,iso&&(camera?'ISO ':'ISO')+iso].filter(Boolean).join(style==='sony'?'  ':' ');
}

export function paintFrame(ctx:CanvasRenderingContext2D,meta:Metadata,template:Template,assets:Awaited<ReturnType<typeof prepareFrame>>,h:number,sourceWidth:number){
  const {mark:logo,lettering}=assets;
  const style=template.style, mid=h/2;
  const calibrated=style==='camera'?Math.min(1,h/75):h/(1000*template.ratio);
  const family=style==='camera'?'WatermarkAileron, Arial, sans-serif':style==='strip'?'"Microsoft YaHei", Arial, sans-serif':'Arial, sans-serif';
  const font=(size:number,bold=false)=>{ctx.font=(bold?'700 ':'400 ')+size+'px '+family;};
  function write(value:string,x:number,y:number,room:number,color='#101010',align:CanvasTextAlign='left'){
    if(!value||room<=0)return;
    ctx.fillStyle=color;ctx.textAlign=align;ctx.fillText(value,x,y,room);
  }
  function badge(right:number,maxWidth:number,maxHeight:number,y=mid){
    if(!logo)return right;
    const width=Math.min(maxWidth,maxHeight*logo.naturalWidth/logo.naturalHeight);
    const height=width*logo.naturalHeight/logo.naturalWidth;
    ctx.drawImage(logo,right-width,y-height/2,width,height);
    return right-width;
  }
  function rule(x:number,height:number,color='#ccc',width=1){
    ctx.fillStyle=color;ctx.fillRect(x,mid-height/2,width,height);
  }
  const params=parameters(meta,style);
  const date=meta.captured.replace(/^(\d{4})[.:](\d\d)[.:](\d\d)\s+/, '$1-$2-$3 ');
  const model=meta.camera||meta.brand;
  const name=!meta.brand||model.toLowerCase().startsWith(meta.brand.toLowerCase())?model:meta.brand+' '+model;
  ctx.fillStyle=style==='sony'?'#dedede':'#fff';ctx.fillRect(0,0,1000,h);
  ctx.textBaseline='middle';

  if(style==='camera'){
    const k=calibrated, gap=14, left=25;
    font(21*k,true);const pWidth=ctx.measureText(params).width;
    font(20*k);const rightWidth=Math.min(485,Math.max(pWidth,ctx.measureText(date).width));
    const textX=975-rightWidth;
    const divider=textX-gap-h*.015;
    if(rightWidth)rule(divider,h*.60,'#c8c8c8',h*.015);
    const logoX=badge(rightWidth?divider-gap:975,h*2,h*.62);
    const leftRoom=logoX-gap-left;
    const line1=mid-h*.18+3*k,line2=mid+h*.22+3*k;
    font((meta.lens?28:32.2)*k,true);
    write(model,left,meta.lens?line1:mid+3*k,leftRoom,'#000');
    font(20*k);write(meta.lens,left,model?line2:mid,leftRoom,'#000');
    font(21*k,true);write(params,textX,date&&meta.lens?line1:mid-(date?2*k:0),rightWidth,'#000');
    font(20*k);write(date,textX,params?line2+(meta.lens?0:3*k):mid,rightWidth,'#5a6068');
    return;
  }
  if(style==='strip'){
    const px=1000/sourceWidth;
    const size=Math.max(16*px,Math.floor(h/px/3)*px);
    const large=size+2*px, y=h*.15+large*.66;
    font(large);const pWidth=Math.min(500,ctx.measureText(params).width);
    const right=975-pWidth;
    const leftEdge=badge(pWidth?right-30:975,250,h*.7);
    write(params,975,y,pWidth,'#1e1e1e','right');
    write(name,25,y,leftEdge-55,'#1e1e1e');
    font(size);const lower=Math.min(h-size*.48,y+size+6*px);
    write(meta.lens,25,lower,leftEdge-55,'#787878');
    write(date.split(' ')[0],975,lower,440,'#646464','right');
    return;
  }
  if(style==='sony'){
    const k=Math.min(1.15,h/120);
    font(19*k); const pw=Math.min(400,ctx.measureText(params).width);
    write(params,967,mid,pw,'#171717','right');
    const left=badge(pw?967-pw-32:967,210,25*k);
    if(pw)rule(967-pw-16,38*k,'#c5c5c5');
    const room=left-61,two=!!(model&&meta.lens), y=two?mid-13*k:mid;
    font(22*k,true);
    const m=model.match(/^(ILCE-)α?(\d.*)$/i);
    if(m){
      ctx.save();ctx.translate(33,y);
      ctx.scale(Math.min(1,room/ctx.measureText(m[1]+'α'+m[2]).width),1);
      let x=0;
      for(const [v,c] of [[m[1],'#171717'],['α','#c85824'],[m[2],'#171717']]){write(v,x,0,room,c);x+=ctx.measureText(v).width;}
      ctx.restore();
    }else write(model,33,y,room);
    font(16*k);write(meta.lens,33,two?mid+15*k:mid,room);
    return;
  }

  // Phone measurements use the 700 px published prints as their coordinate system.
  ctx.save();ctx.scale(1000/700,1000/700);
  const center=mid*.7,k=calibrated;
  const device=meta.camera.replace(/^(?:huawei|华为|honor|荣耀|xiaomi|小米|oppo|vivo|oneplus|一加)\s*/i,'').trim();
  const labels = {
    xmage: {row:0, width:122, left:16, y:0, prefix:84, model:'p60'},
    'leica-phone': {row:1, width:85, left:21, y:0, prefix:57, model:'13'},
    zeiss: {row:2, width:102, left:9, y:-1, prefix:51, model:'x90s'},
    'hasselblad-phone': /oneplus|一加/i.test(name)?{row:5,width:113,left:32,y:-1,prefix:86,model:'11'}:{row:3,width:145,left:32,y:-1,prefix:62,model:'find x6'},
    magic: {row:4, width:125, left:15, y:0, prefix:63, model:'magic5'}
  };
  const label=labels[style];
  // These are model wordmarks in the reference prints. For other bodies only
  // reuse the manufacturer's lettering, then typeset the actual editable model.
  function deviceLabel(textSize:number, maxRight:number){
    if(!lettering)return label.left;
    const exact=device.toLowerCase().replace(/s+/g,'')===label.model.replace(/s+/g,'');
    const crop=exact?label.width:label.prefix;
    const w=Math.min(crop*k,maxRight-label.left);
    const y=center+(label.y-12)*k;
    ctx.drawImage(lettering,0,label.row*24,crop,24,label.left,y,w,24*k);
    let end=label.left+w;
    if(!exact&&device){
      font(textSize*k,style!=='xmage');end+=2*k;
      const room=maxRight-end;write(device,end,center+1*k,room);
      end+=Math.min(room,ctx.measureText(device).width);
    }
    return end;
  }
  // Calibrate the width of each style's changing exposure text against its
  // printed reference. Only values from the current photograph are rendered.
  function exposureRight(x:number,y:number,referenceText:string,inkWidth:number,color:string,limit=310){
    const stretch=(inkWidth*k)/ctx.measureText(referenceText).width;
    const w=Math.min(limit,ctx.measureText(params).width*stretch);
    ctx.save();ctx.translate(x-w,y);ctx.scale(stretch,1);
    write(params,0,0,w/stretch,color);ctx.restore();
    return w;
  }
  if(style==='xmage'){
    deviceLabel(18,510);
    badge(683,(template.mark==='xmage'?131:50)*k,(template.mark==='xmage'?32:15)*k,center);
  }else if(style==='hasselblad-phone'){
    deviceLabel(19,420);
    badge(667,151*k,19*k,center-11.5*k);
    font(10*k,true);
    const w=exposureRight(665,center+12*k,'24mm f/1.8 1/111s ISO50',128,'#333');
    if(params){ctx.beginPath();ctx.fillStyle='#ff8500';ctx.arc(665-w-10*k,center+12*k,5*k,0,Math.PI*2);ctx.fill();}
  }else if(style==='zeiss'){
    const end=deviceLabel(17,320);
    ctx.fillStyle='#484848';ctx.fillRect(end+3*k,center-6*k,1,12*k);
    badge(end+36*k,23*k,26*k,center);
    font(11*k);exposureRight(687,center+2*k,'23mm f/1.75 S1/100 ISO122',140,'#737373');
  }else{
    const magic=style==='magic',pad=magic?18:25;
    font((magic?12:15)*k,true);
    const rw=magic?exposureRight(700-pad,center+1.5*k,'27mm f/1.9 1/100 ISO100',150,'#111'):
      exposureRight(700-pad,center+1.5*k,'23mm f/1.8 1/100s ISO64',191,'#111');
    const split=700-pad-rw-10*k;
    if(params){ctx.fillStyle='#d6d6d6';ctx.fillRect(split,center-12*k,1,24*k);}
    const end=badge(split-10*k,(magic?33:28)*k,(magic?24:28)*k,center);
    deviceLabel(16,end-8);
  }
  ctx.restore();
}
