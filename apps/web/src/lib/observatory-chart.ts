import type {Reading} from './observatory';
import {timeAt} from './local-time';
import {localizedFormat} from './localized-text';

const layers=['high','mid','low'] as const;
const colors={high:'#275556',mid:'#70879b',low:'#a46946'};
type Point={x:number;y:number};

// Horizontal tangents keep the curve inside each pair of measured values.
function curve(points:Point[]){
  let path='M'+points[0].x+' '+points[0].y;
  for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i],mid=(a.x+b.x)/2;
    path+=` C${mid} ${a.y} ${mid} ${b.y} ${b.x} ${b.y}`;
  }
  return path;
}

export function setupHourlyChart(root:HTMLElement){
  const region=root.querySelector<HTMLElement>('[data-chart-region]')!;
  const slider=region.querySelector<HTMLElement>('[data-chart-slider]')!;
  const svg=slider.querySelector('svg')!;
  const detail=region.querySelector<HTMLElement>('[data-obs-hour-detail]')!;
  const empty=root.querySelector<HTMLElement>('[data-obs-empty-chart]')!;
  let reading:Reading|null=null,zone='',selected=0,positions:number[]=[];
  function select(i:number){
    if(!reading?.hours[i])return;
    selected=i;
    const h=reading.hours[i],summary=localizedFormat('{0} · 高 {1}% / 中 {2}% / 低 {3}% · 降水 {4}% · 风 {5} m/s',timeAt(h.time,zone),Math.round(h.high),Math.round(h.mid),Math.round(h.low),Math.round(h.rain),h.wind.toFixed(1));
    detail.textContent=summary;
    slider.setAttribute('aria-valuenow',String(i));slider.setAttribute('aria-valuetext',summary);
    svg.querySelector('[data-cursor]')!.setAttribute('transform',`translate(${positions[i]} 0)`);
    for(const layer of layers)svg.querySelector(`[data-dot="${layer}"]`)!.setAttribute('cy',String(139-h[layer]*1.25));
  }
  function draw(){
    if(!reading||region.hidden)return;
    const width=Math.round(slider.getBoundingClientRect().width);
    if(!width)return;
    const {hours}=reading,stamps=hours.map(h=>Date.parse(h.time)),start=stamps[0],end=stamps[stamps.length-1];
    const left=27,right=width-22,base=139;
    const x=(t:number)=>left+(right-left)*(end===start?.5:(Math.min(end,Math.max(start,t))-start)/(end-start));
    positions=stamps.map(x);
    const endLight=reading.event==='sunset'?reading.blue?.[1]??reading.golden?.[1]:reading.golden?.[1];
    const a=x(Date.parse(reading.arrival)),b=x(Date.parse(endLight??reading.eventTime));
    svg.setAttribute('viewBox',`0 0 ${width} 185`);
    const defs=layers.map(k=>`<linearGradient id="obs-fill-${k}" x1="0" y1="0" x2="0" y2="1" gradientUnits="objectBoundingBox"><stop stop-color="${colors[k]}" stop-opacity=".16"/><stop offset="1" stop-color="${colors[k]}" stop-opacity=".015"/></linearGradient>`).join('');
    const grid=[0,50,100].map(v=>`<path d="M${left} ${base-v*1.25}H${right}" class="obs-gridline"/><text x="${left-5}" y="${base-v*1.25+3}" text-anchor="end">${v}</text>`).join('');
    const series=layers.map(k=>{
      const points=hours.map((h,i)=>({x:positions[i],y:base-h[k]*1.25})),line=curve(points);
      return `<path d="${line} L${positions.at(-1)} ${base} L${positions[0]} ${base} Z" fill="url(#obs-fill-${k})"/><path d="${line}" fill="none" stroke="${colors[k]}" stroke-width="2"/>`;
    }).join('');
    const stride=(right-left)/Math.max(1,hours.length-1)<39?2:1;
    const ticks=hours.map((h,i)=>{
      if(i%stride)return '';
      const label=`<text x="${positions[i]}" y="158" text-anchor="middle">${timeAt(h.time,zone)}</text>`;
      if(width<650)return label;
      const anchor=i===0?'start':i===hours.length-1?'end':'middle';
      return label+`<text x="${positions[i]}" y="177" text-anchor="${anchor}" class="obs-micro">${Math.round(h.rain)}% · ${h.wind.toFixed(1)} m/s</text>`;
    }).join('');
    svg.innerHTML=`<defs>${defs}</defs><rect x="${a}" y="10" width="${Math.max(0,b-a)}" height="130" fill="#c59651" opacity=".13"/>${grid}${series}${ticks}<g data-cursor><path d="M0 8V142" stroke="#485451" stroke-dasharray="2 3"/>${layers.map(k=>`<circle data-dot="${k}" r="3" fill="${colors[k]}" stroke="#faf9f5"/>`).join('')}</g>`;
    select(selected);
  }
  function scrub(e:PointerEvent){
    if(!positions.length||region.hidden)return;
    const x=e.clientX-slider.getBoundingClientRect().left;
    select(positions.reduce((best,p,i)=>Math.abs(p-x)<Math.abs(positions[best]-x)?i:best,0));
  }
  slider.addEventListener('pointerdown',e=>{slider.setPointerCapture(e.pointerId);scrub(e);});
  slider.addEventListener('pointermove',scrub);
  slider.addEventListener('keydown',e=>{
    if(!reading)return;
    const last=reading.hours.length-1;
    const next:Record<string,number>={ArrowRight:selected+1,ArrowUp:selected+1,ArrowLeft:selected-1,ArrowDown:selected-1,Home:0,End:last};
    if(e.key in next){e.preventDefault();select(Math.min(last,Math.max(0,next[e.key])));}
  });
  new ResizeObserver(draw).observe(slider);
  return (r:Reading|null,timezone:string,message:string)=>{
    reading=r;zone=timezone;positions=[];
    region.hidden=!r?.hours.length;empty.hidden=!region.hidden;empty.textContent=message;
    if(!r||region.hidden)return;
    const event=Date.parse(r.eventTime);
    selected=r.hours.reduce((best,h,i)=>Math.abs(Date.parse(h.time)-event)<Math.abs(Date.parse(r.hours[best].time)-event)?i:best,0);
    slider.setAttribute('aria-valuemax',String(r.hours.length-1));draw();
  };
}
