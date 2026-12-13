import {frameStyles, cameraTitle, opticalPartner, type FrameId, type WatermarkMetadata as Metadata} from './watermark-brands.ts';

type Style = 'sony'|'lumix'|'hasselblad'|'camera'|'xmage'|'leica-phone'|'zeiss'|'hasselblad-phone'|'magic'|'strip';
type Template = {style:Style; mark:string; ratio:number; showDate:boolean; showLens:boolean};

export function templateFor(id:FrameId, meta:Metadata):Template {
  const phone=(style:Style, mark:string, pixels:number):Template=>({
    style, mark, ratio:pixels/700, showDate:false, showLens:false
  });
  if(id==='sony')return {style:'sony',mark:'sony',ratio:.12,showDate:false,showLens:true};
  if(id==='lumix')return {style:'lumix',mark:'lumix',ratio:65/400,showDate:false,showLens:true};
  if(id==='hasselblad')return {style:'hasselblad',mark:'hasselblad-h',ratio:.186,showDate:false,showLens:true};
  if(frameStyles[id].cameraFrame){
    const mark=id==='om'&&/olympus|奥林巴斯/i.test(meta.brand+' '+meta.camera)?'olympus':id;
    return {style:'camera',mark,ratio:.09,showDate:true,showLens:true};
  }
  const body=meta.camera.normalize('NFKC').toLowerCase().replace(/^(?:华为|huawei|荣耀|honor)\s*/,'').trim();
  if(id==='huawei'&&/^p60$/.test(body))return phone('xmage','xmage',58);
  if(id==='huawei'&&/^(?:p60 (?:pro|art)|pura *70(?: ultra| pro\+?)?|mate *60(?: pro\+?)?)$/.test(body))
    return phone('xmage','xmage-mark',58);
  if(id==='honor'&&/^magic *5$/.test(body))return phone('magic','honor-optics',58);
  const partner=opticalPartner(id,meta.camera);
  if(partner==='LEICA')return phone('leica-phone','leica',66);
  if(partner==='ZEISS')return phone('zeiss','zeiss',60);
  if(partner==='HASSELBLAD')return phone('hasselblad-phone','hasselblad-mobile',74);
  const stripMarks: Partial<Record<FrameId,string>>={apple:'apple',huawei:'huawei',oppo:'oppo',vivo:'vivo',xiaomi:'xiaomi',xperia:'sony'};
  const mark=/^(redmi|poco|iqoo)$/i.test(meta.brand)?'':stripMarks[id]??'';
  return {style:'strip',mark,ratio:.08,showDate:true,showLens:true};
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
    const vector=key==='sony-alpha'||key==='hasselblad-h';
    img.src='/watermark/'+key+(vector?'.svg':'.webp');
    pending=img.decode().then(()=>img).catch(error=>{logos.delete(key);throw error;});
    logos.set(key,pending);
  }
  return pending;
}

const isCamera=(style:Style)=>['camera','sony','lumix','hasselblad'].includes(style);
export async function prepareFrame(template:Template){
  if(template.style==='camera'){
    const face=cameraFace(template.mark);
    const weights=new Set([400,face.weight,face.emphasis]);
    const requests=[...weights].map(w=>document.fonts.load(w+' 20px '+face.family));
    if(template.mark==='fuji')requests.push(document.fonts.load('400 20px WmFjalla'));
    await Promise.all(requests);
  }else if(isCamera(template.style)){
    fonts??=Promise.all([document.fonts.load('400 20px WatermarkAileron'),document.fonts.load('700 20px WatermarkAileron')])
      .catch(error=>{fonts=undefined;throw error;});
    await fonts;
  }
  const secondary=template.style==='sony'?'sony-alpha':!isCamera(template.style)&&template.style!=='strip'?'phone-lettering':'';
  const [mark,lettering]=await Promise.all([fetchLogo(template.mark),fetchLogo(secondary)]);
  return {mark,lettering};
}

function parameters(m:Metadata,style:Style){
  const focal=m.focal&&m.focal.replace(/\s*mm$/i,'')+'mm';
  const aperture=m.aperture.replace(/^[fƒ]\s*\/?\s*/i,'');
  const speed=m.shutter.replace(/s$/i,'');
  const iso=m.iso.replace(/^ISO\s*/i,'');
  if(style==='lumix')return [focal,aperture&&'F'+aperture,speed&&speed+'s',iso&&'ISO'+iso].filter(Boolean).join('  ');
  const seconds=!speed.includes('/')||['strip','leica-phone','hasselblad-phone','hasselblad','magic'].includes(style);
  const shutter=speed&&(style==='zeiss'?'S'+speed:speed+(seconds?'s':''));
  return [focal, aperture&&'f/'+aperture,shutter,iso&&'ISO'+iso].filter(Boolean).join(style==='sony'?'   ':' ');
}

// Lettering only. The white strip, mark dimensions and divider stay the same.
// Sizes and tracking use the same 1000-unit coordinate system as the photograph.
const cameraType={
  canon:   {family:'WmInter',   title:29, weight:500, tracking: .10, detail:20, emphasis:500, gap:13},
  nikon:   {family:'WmCondensed',title:32, weight:700, tracking: .10, detail:23, emphasis:600, gap:13},
  fuji:    {family:'WmSpace',   title:27, weight:400, tracking: .15, detail:20, emphasis:500, gap:16},
  leica:   {family:'WmInter',   title:28, weight:500, tracking: .10, detail:20, emphasis:400, gap:15},
  ricoh:   {family:'WmSpace',   title:29, weight:600, tracking: .65, detail:20, emphasis:400, gap:13},
  pentax:  {family:'WmCondensed',title:30, weight:700, tracking: .90, detail:22, emphasis:400, gap:15},
  om:      {family:'WmInter',   title:29, weight:700, tracking: .45, detail:20, emphasis:500, gap:13},
  olympus: {family:'WmInter',   title:29, weight:700, tracking: .70, detail:20, emphasis:500, gap:13},
  dji:     {family:'WmSpace',   title:28, weight:600, tracking: .50, detail:20, emphasis:500, gap:14}
};
type CameraMark=keyof typeof cameraType;
const cameraFace=(mark:string)=>cameraType[mark as CameraMark];

export function cameraSettings(mark:string,m:Metadata){
  const focal=m.focal.replace(/\s*mm$/i,'').trim();
  const f=m.aperture.replace(/^[fƒ]\s*\/?\s*/i,'').trim();
  const speed=m.shutter.replace(/\s*s$/i,'').trim();
  const iso=m.iso.replace(/^ISO\s*/i,'').trim();
  const cap=['canon','fuji','ricoh','om','olympus','pentax'].includes(mark);
  const aperture=mark==='fuji'&&/^\d+$/.test(f)?f+'.0':f;
  return [focal&&focal+'mm',f&&(cap?'F':'f/')+aperture,speed&&speed+'s',iso&&'ISO '+iso].filter(Boolean);
}

// Bounds in units of the default landscape strip. The wordmarks have
// different aspect ratios and some files include transparent clear space.
const cameraMarks:Record<CameraMark,[width:number,height:number]>={
  canon:[1.76,.42],nikon:[.62,.62],fuji:[2,.38],leica:[.64,.64],
  ricoh:[1.72,.36],pentax:[1.85,.41],om:[.69,.69],olympus:[2.08,.50],dji:[1.02,.54]
};

export function paintFrame(ctx:CanvasRenderingContext2D,meta:Metadata,template:Template,assets:Awaited<ReturnType<typeof prepareFrame>>,h:number,sourceWidth:number){
  const {mark:logo,lettering}=assets;
  const style=template.style, mid=h/2;
  const calibrated=style==='camera'?Math.min(1,h/75):h/(1000*template.ratio);
  const family=isCamera(style)?'WatermarkAileron, Arial, sans-serif':style==='strip'?'"Microsoft YaHei", Arial, sans-serif':'Arial, sans-serif';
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
  const params=style==='camera'?'':parameters(meta,style);
  const date=meta.captured.replace(/^(\d{4})[.:](\d\d)[.:](\d\d)\s+/, '$1-$2-$3 ');
  const model=style==='sony'||style==='lumix'||style==='hasselblad'
    ?cameraTitle(style,meta.camera||meta.brand):meta.camera||meta.brand;
  const name=!meta.brand||model.toLowerCase().startsWith(meta.brand.toLowerCase())?model:meta.brand+' '+model;
  ctx.fillStyle='#fff';ctx.fillRect(0,0,1000,h);
  ctx.textBaseline='middle';

  // White print in the LUMIX Lab example: 65 px of information below a 400 px photograph.
  if(style==='lumix'){
    const k=Math.min(1,h/162.5),left=26;
    const right=badge(958,148*k,34*k,mid+19*k);
    const title=[model,meta.lens].filter(Boolean).join('  /  ');
    const details=[params,meta.photoStyle??''].filter(Boolean);
    const room=right-left-24;
    ctx.save();
    ctx.letterSpacing=k+'px';
    font(30*k,true);
    write(title,left,mid+(4-16*details.length)*k,room,'#111');
    font(22*k);
    details.forEach((line,i)=>write(line,left,mid+(4-16*details.length+34+i*32)*k,room,'#858585'));
    ctx.restore();
    return;
  }
  if(style==='hasselblad'){
    // Phocus Mobile 2 art frame with the standalone H above the caption.
    const k=Math.min(1,h/186), rows=[meta.lens,params].filter(Boolean);
    const offset=(2-rows.length)*12*k;
    badge(500+22*k,44*k,36*k,mid-51*k+offset);
    font(19*k,true);
    write(model,500,mid-5*k+offset,860,'#111','center');
    font(16*k);
    rows.forEach((line,i)=>write(line,500,mid+(21+24*i)*k+offset,860,'#545454','center'));
    return;
  }
  if(style==='camera'){
    const mark=template.mark as CameraMark,face=cameraType[mark];
    const k=calibrated, gap=14, left=25;
    const [badgeW,badgeH]=cameraMarks[mark];
    const values=cameraSettings(mark,meta);
    const title=cameraTitle(mark==='olympus'?'om':mark,model);
    ctx.save();
    const setType=(size:number,weight:number,tracking=0,family=face.family)=>{
      ctx.font=weight+' '+size*k+'px '+family+', Arial, sans-serif';
      ctx.letterSpacing=tracking*k+'px';
    };
    // Measure and draw each exposure value separately. The gaps stay legible
    // even when part of the EXIF is absent or the shutter value is very long.
    setType(face.detail,face.emphasis);
    const widths=values.map(s=>ctx.measureText(s).width);
    const space=face.gap*k;
    const natural=widths.reduce((sum,w)=>sum+w,0)+Math.max(0,widths.length-1)*space;
    setType(18,400,.35);
    const rightWidth=Math.min(485,Math.max(natural,ctx.measureText(date).width));
    const textX=975-rightWidth;
    const divider=textX-gap-h*.015;
    if(rightWidth)rule(divider,h*.60,'#c8c8c8',h*.015);
    const logoX=badge(rightWidth?divider-gap:975,h*badgeW,h*badgeH);
    const leftRoom=logoX-gap-left;
    const line1=mid-h*.17+k,line2=mid+h*.2+k;
    setType(face.title+(meta.lens?0:3),face.weight,face.tracking,mark==='fuji'?'WmFjalla':face.family);
    write(title,left,meta.lens?line1:mid,leftRoom,'#111');
    setType(mark==='nikon'||mark==='pentax'?21:19,400,.12);
    write(meta.lens,left,title?line2:mid,leftRoom,'#484b4d');
    setType(face.detail,face.emphasis);
    const fit=natural>rightWidth?rightWidth/natural:1;
    let x=textX;
    values.forEach((value,i)=>{
      write(value,x,date?line1:mid,widths[i]*fit,'#171819');
      x+=(widths[i]+space)*fit;
    });
    setType(18,400,.35);
    write(date,textX,values.length?line2:mid,rightWidth,'#63666a');
    ctx.restore();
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
    const alpha=model.match(/^α\s*(.+)$/i);
    if(alpha&&assets.lettering){
      const sign=assets.lettering, size=15*k;
      const width=size*sign.naturalWidth/sign.naturalHeight;
      ctx.drawImage(sign,33,y-size*.46,width,size);
      write(alpha[1],33+width+2*k,y,room-width-2*k);
    }else write(model,33,y,room);
    font(16*k);write(meta.lens,33,two?mid+15*k:mid,room,'#484b4d');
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
    const exact=device.toLowerCase().replace(/\s+/g,'')===label.model.replace(/\s+/g,'');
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
    const rw=magic?exposureRight(700-pad,center+1.5*k,'27mm f/1.9 1/100s ISO100',150,'#111'):
      exposureRight(700-pad,center+1.5*k,'23mm f/1.8 1/100s ISO64',191,'#111');
    const split=700-pad-rw-10*k;
    if(params){ctx.fillStyle='#d6d6d6';ctx.fillRect(split,center-12*k,1,24*k);}
    const end=badge(split-10*k,(magic?33:28)*k,(magic?24:28)*k,center);
    deviceLabel(16,end-8);
  }
  ctx.restore();
}
