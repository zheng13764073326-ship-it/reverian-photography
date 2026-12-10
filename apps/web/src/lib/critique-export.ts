import {localizedText} from './localized-text';
import {CRITIQUE_DIMENSIONS,CRITIQUE_LABELS,CRITIQUE_TONES,validateCritique,type CritiqueReport,type CritiqueTone} from './critique-contract';
export type CritiqueExport={report:CritiqueReport;photo:File|string;example?:boolean;createdAt:Date;mock:boolean;tone:CritiqueTone};
export type ReportQr={size:number;bits:string};

/** Create the same report as a local sharing image, without another AI request. */
export async function renderCritiqueReport(snapshot:CritiqueExport,element:HTMLElement,qr:ReportQr):Promise<Blob>{
 const report=validateCritique(snapshot.report,document.documentElement.lang!=='en');
 if(!Number.isInteger(qr.size)||qr.size<21||qr.size>57||qr.bits.length!==qr.size**2||!/^[01]+$/.test(qr.bits))throw Error('网站二维码未能加载，请刷新后重试。');
 const css=getComputedStyle(element),serif=css.getPropertyValue('--lab-serif').trim(),mono=css.getPropertyValue('--lab-mono').trim();
 const labels={
  title:localizedText('AI 评片'),tone:localizedText(CRITIQUE_TONES[snapshot.tone]),
  score:localizedText('画面完成度'),strengths:localizedText('值得保留的地方'),edits:localizedText('后期与重拍建议'),
  brand:localizedText('挽风 · 摄影作品集'),scan:localizedText('扫码浏览作品与摄影工具'),
  footer:localizedText('AI 评片 · 建议供创作参考'),
 };
 const caption=snapshot.example?[localizedText('示例读片'),labels.tone].join(' · '):snapshot.mock?localizedText('本地示例 · 非 AI 分析'):labels.tone;
 const copy=[...Object.values(labels),caption,...Object.values(CRITIQUE_LABELS).map(localizedText),report.verdict,...Object.values(report.analysis),...report.highlights,...report.suggestions].join(' ');
 let timer:ReturnType<typeof setTimeout>|undefined;
 try{await Promise.race([Promise.all([document.fonts.load(`400 32px ${serif}`,copy),document.fonts.load(`500 54px ${serif}`,copy),document.fonts.load(`400 40px ${mono}`,'AI REVERIAN PHOTOGRAPHY TOOLS reverian.cc 0123456789 / .')]),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('报告字体加载较慢，请稍后重新导出。')),20000);})]);}finally{clearTimeout(timer);}
 const source=typeof snapshot.photo==='string'?snapshot.photo:URL.createObjectURL(snapshot.photo),photo=new Image(),canvas=document.createElement('canvas');
 try{
  photo.src=source;await photo.decode();if(!photo.naturalWidth||!photo.naturalHeight)throw Error('照片无法读取，请重新上传。');
  const c=canvas.getContext('2d');if(!c)throw Error('浏览器无法生成报告图片。');
  const width=1080,margin=64,inner=width-margin*2,paper='#F4F3EE',ink='#253b36',teal='#1e4d54',muted='#738071',rule='#d4dacf';
  const font=(size:number,family=serif,weight=400)=>`${weight} ${size}px ${family}`;
  const wrap=(value:string,maxWidth:number,size:number,weight=400)=>{c.font=font(size,serif,weight);const units=value.match(/[A-Za-z]+(?:['’-][A-Za-z]+)*\s*|.[，。！？；：、）》」』】”’…]*/gu)||[],lines:string[]=[];let line='';for(const unit of units){if(line&&c.measureText(line+unit).width>maxWidth){lines.push(line);line='';}line+=unit;}if(line)lines.push(line);return lines;};
  const scale=Math.min(inner/photo.naturalWidth,1100/photo.naturalHeight),pw=Math.round(photo.naturalWidth*scale),ph=Math.round(photo.naturalHeight*scale),photoY=214;
  const summary=wrap(report.verdict,inner,38,500),summaryY=photoY+ph+68,scoreY=summaryY+summary.length*58+16,dimensionsY=scoreY+54,column=(inner-24)/2;
  const cards=CRITIQUE_DIMENSIONS.map(key=>({key,lines:wrap(report.analysis[key],column-48,30)}));
  const rowHeights=[0,1].map(row=>Math.max(...cards.slice(row*2,row*2+2).map(card=>94+card.lines.length*48)));
  const notesY=dimensionsY+rowHeights[0]+rowHeights[1]+64;
  const sections=[{title:labels.strengths,items:report.highlights},{title:labels.edits,items:report.suggestions}]
   .map(({title,items})=>({title,items:items.map(note=>wrap(note,inner-48,32))}));
  const footerY=notesY+sections.reduce((sum,group)=>sum+90+group.items.reduce((h,rows)=>h+rows.length*52+24,0)+20,0),cell=7,qrWidth=(qr.size+8)*cell,height=Math.ceil(footerY+Math.max(244,qrWidth)+82);
  if(height>8192)throw Error('报告内容过长，暂时无法生成分享图片。');
  canvas.width=width;canvas.height=height;c.fillStyle=paper;c.fillRect(0,0,width,height);c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';
  const text=(value:string,x:number,y:number,size:number,color=ink,family=serif,weight=400,align:CanvasTextAlign='left')=>{c.font=font(size,family,weight);c.fillStyle=color;c.textAlign=align;c.fillText(value,x,y);c.textAlign='left';};
  const line=(x1:number,y1:number,x2:number,y2:number,color=rule,thickness=1)=>{c.beginPath();c.lineWidth=thickness;c.strokeStyle=color;c.moveTo(x1,y1);c.lineTo(x2,y2);c.stroke();};
  const date=new Intl.DateTimeFormat(document.documentElement.lang,{timeZone:'Asia/Shanghai',year:'numeric',month:'2-digit',day:'2-digit'}).format(snapshot.createdAt).replaceAll('/','.');
  text('REVERIAN // PHOTOGRAPHY TOOLS',margin,56,19,teal,mono);text(date,width-margin,56,19,muted,mono,400,'right');line(margin,78,width-margin,78);
  text(labels.title,margin,154,58,teal,serif,500);text(caption,margin,190,24,muted);
  c.fillStyle='#eae8e0';c.fillRect(margin,photoY,inner,ph);c.drawImage(photo,margin+(inner-pw)/2,photoY,pw,ph);
  summary.forEach((row,i)=>text(row,margin,summaryY+i*58,38,ink,serif,500));
  text(labels.score+'  '+report.score.toFixed(1)+' / 10',margin,scoreY,28,teal);
  cards.forEach((card,i)=>{const x=margin+(i%2)*(column+24),y=dimensionsY+(i<2?0:rowHeights[0]+20),h=rowHeights[Math.floor(i/2)];c.fillStyle='#eaece3';c.fillRect(x,y,column,h);const label=localizedText(CRITIQUE_LABELS[card.key]);c.font=font(30,serif,500);const size=Math.min(30,30*(column-162)/c.measureText(label).width);text(label,x+24,y+42,size,teal,serif,500);text(`${report.dimensions[card.key].toFixed(1)} / 10`,x+column-24,y+42,23,muted,mono,400,'right');line(x+24,y+63,x+column-24,y+63,rule,2);line(x+24,y+63,x+24+(column-48)*report.dimensions[card.key]/10,y+63,teal,2);card.lines.forEach((row,j)=>text(row,x+24,y+108+j*48,30));});
  let y=notesY;
  sections.forEach((group,index)=>{
   line(margin,y-20,width-margin,y-20);text(group.title,margin,y+30,34,teal,serif,500);y+=90;
   group.items.forEach((rows,i)=>{text(index?String(i+1):'•',margin,y,24,muted,mono);rows.forEach((row,j)=>text(row,margin+48,y+j*52,32));y+=rows.length*52+24;});
   y+=20;
  });
  line(margin,footerY-12,width-margin,footerY-12,teal,1.5);const qx=width-margin-qrWidth,qy=footerY+12;c.fillStyle=ink;[...qr.bits].forEach((bit,i)=>{if(bit==='1')c.fillRect(qx+(i%qr.size+4)*cell,qy+(Math.floor(i/qr.size)+4)*cell,cell,cell);});
  text('reverian.cc',margin,footerY+85,54,teal,mono);text(labels.brand,margin,footerY+133,28);text(labels.scan,margin,footerY+178,23,muted);
  text(snapshot.mock?localizedText('本地示例，仅用于预览版式。'):labels.footer,margin,height-30,22,muted);
  return await new Promise<Blob>((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(Error('报告图片生成失败，请重试。')),'image/png'));
 }finally{if(typeof snapshot.photo!=='string')URL.revokeObjectURL(source);canvas.width=canvas.height=1;}
}
