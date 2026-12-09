import {dateAt,timeAt} from './local-time.ts';
import {localizedText,localizedFormat} from './localized-text.ts';
import {rangeLabel,type Reading} from './observatory.ts';

export function spectrumScale(reading:Reading){
  const times=[reading.arrival,reading.eventTime,...reading.golden||[],...reading.blue||[]].map(Date.parse);
  const start=Math.min(...times)-20*60_000,end=Math.max(...times)+20*60_000;
  const position=(instant:number)=>Math.max(0,Math.min(100,100*(instant-start)/(end-start)));
  const dawn=reading.event==='sunrise';
  const stops:[number,string][]=[];
  for(const [range,colors] of [[reading.golden,['#dfa766','#f2d6a3']],[reading.blue,['#4c647f','#98aabe']]] as const){
    if(!range)continue;
    const a=Date.parse(range[0]),b=Date.parse(range[1]);
    const gold=range===reading.golden;
    const [outer,inner]=colors;
    // Both phases meet at solar altitude −4°, so use a shared twilight color there.
    const first=gold?(dawn?'#baa7a0':inner):(dawn?outer:'#baa7a0');
    const last=gold?(dawn?inner:'#baa7a0'):(dawn?'#baa7a0':outer);
    stops.push([a,first],[(a+b)/2,gold?'#e2ae70':'#718aa2'],[b,last]);
  }
  stops.sort(([a],[b])=>a-b);
  const day=reading.golden?'#ede9dd':'#deded8',night=reading.blue?'#29394e':'#ced0d0';
  const gradient=stops.length?'linear-gradient(90deg, '+[dawn?night:day,...stops.map(([ms,color])=>color+' '+position(ms)+'%'),dawn?day:night].join(', ')+')':'#deded8';
  return {start,end,position,gradient};
}

export function paintSpectrum(root:HTMLElement,r:Reading|null,zone:string,now=Date.now()){
  const get=(selector:string)=>root.querySelector<HTMLElement>(selector)!;
  get('[data-spectrum]').hidden=!r;
  get('[data-spectrum-empty]').hidden=!!r;
  if(!r){get('[data-spectrum-empty]').textContent='当日没有对应的太阳事件。';return;}
  const {start,end,position,gradient}=spectrumScale(r);
  get('[data-spectrum-band]').style.background=gradient;
  const pin=(selector:string,time:string,label:string)=>{
    const node=get(selector);
    node.style.left=position(Date.parse(time))+'%';
    node.querySelector('span')!.textContent=localizedText(label)+' '+timeAt(time,zone);
  };
  pin('[data-pin-arrival]',r.arrival,'建议到场');
  pin('[data-pin-event]',r.eventTime,r.event==='sunset'?'日落':'日出');
  get('[data-obs-golden]').textContent=r.golden?rangeLabel(r.golden,zone):'无完整时段';
  get('[data-obs-blue]').textContent=r.blue?rangeLabel(r.blue,zone):'无完整时段';
  get('.obs-windows').dataset.event=r.event;
  const marker=get('[data-now-pin]'),label=get('[data-obs-now]');
  marker.hidden=label.hidden=dateAt(now,zone)!==r.date;
  if(label.hidden)return;
  marker.style.left=position(now)+'%';
  const where=now<start?'早于图示窗口':now>end?'晚于图示窗口':'';
  let relative='';
  if(r.golden){
    const [a,b]=r.golden.map(Date.parse);
    const diff=now<a?a-now:now<=b?b-now:now-b;
    const minutes=Math.ceil(diff/60000),duration=minutes>=60?localizedFormat('{0} 小时 {1} 分',Math.floor(minutes/60),minutes%60):localizedFormat('{0} 分钟',minutes);
    relative=localizedFormat(now<a?'距黄金时刻 {0}':now<=b?'黄金时刻还剩 {0}':'黄金时刻已结束 {0}',duration);
  }
  label.textContent=[localizedText('现在')+' '+timeAt(now,zone),localizedText(where),relative].filter(Boolean).join(' · ');
}
