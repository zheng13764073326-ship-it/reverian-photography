import cities from '../data/lab/cities.json';
import {CACHE_AGE} from './sunset';
import {civilNoon,dateAt,timeAt,zoneLabel} from './local-time';
import {LAST_PLACE_KEY,readSavedPlace,coordinates,dayDate,directionLabel,fetchObservatory,observation,placeKey,readObservatoryCache,type EventKind,type ForecastData,type Place,type Reading} from './observatory';
import {setupHourlyChart} from './observatory-chart';
import {setupLocation,type LocatedForecast} from './observatory-location';
import {paintSpectrum} from './observatory-spectrum';
import {localizedText,localizedFormat} from './localized-text';

const days=['今日','明日','后日'];
const periods={sunrise:['今日朝霞','明日朝霞','后日朝霞'],sunset:['今日晚霞','明日晚霞','后日晚霞']};
const tone=(score:number)=>score<40?'muted':score<70?'amber':'ember';
const sky= (event:EventKind)=>event==='sunset'?'日落':'日出';
function sectorPath(a:number,b:number){
  const point=(angle:number)=>{const rad=angle*Math.PI/180;return `${120+84*Math.sin(rad)} ${120-84*Math.cos(rad)}`;};
  const delta=((b-a+540)%360)-180;
  return `M120 120L${point(a)}A84 84 0 0 ${delta>=0?1:0} ${point(b)}Z`;
}

export function setupLabWeather(root:HTMLElement){
  const q=<T extends Element=HTMLElement>(sel:string)=>root.querySelector<T>(sel)!;
  const put=(key:string,value:string)=>{q('[data-obs-'+key+']').textContent=localizedText(value);};
  const shell=q('[data-obs-reading]'),refresh=q<HTMLButtonElement>('[data-weather-refresh]'),status=q('[data-weather-status]');
  const chart=setupHourlyChart(root);
  const dayButtons=root.querySelectorAll<HTMLButtonElement>('[data-obs-day]'),events=root.querySelectorAll<HTMLButtonElement>('[data-obs-event]');
  const memory=new Map<string,string>();
  let place:Place=cities[0],day=0,event:EventKind='sunset',forecast:ForecastData|null=null,reading:Reading|null=null;
  let loading=false,request=0,abort:AbortController|undefined,lastDate='',lastAttempt=0,scoreFrame=0,rotation:number|null=null;
  try{const pref=readSavedPlace(localStorage.getItem(LAST_PLACE_KEY));if(pref)place=cities.find(c=>c.id===pref.id)??pref;}catch{}
  const date=(offset=day)=>dayDate(offset,new Date(),place.timezone);
  const localTime=(v:string|number)=>timeAt(v,place.timezone);
  const key=(p:Place)=>'reverian-observatory-v3-'+placeKey(p);
  const cached=(p:Place)=>{
    let raw=memory.get(key(p))??null;try{raw??=localStorage.getItem(key(p));}catch{}
    return readObservatoryCache(raw,p);
  };
  function remember(p:Place,result:LocatedForecast){
    const entry=JSON.stringify({place:placeKey(p),at:result.forecast.fetchedAt,data:result.data});
    memory.set(key(p),entry);try{localStorage.setItem(key(p),entry);}catch{}
  }
  function getReading(i:number){
    try{return observation(place,date(i),event,forecast);}catch{return null;}
  }
  function paintScore(score:number|null){
    cancelAnimationFrame(scoreFrame);
    const node=q('[data-obs-score]'),marker=q('[data-obs-score-marker]');
    const from=Number(node.textContent),animate=score!==null&&Number.isFinite(from)&&from!==score&&!matchMedia('(prefers-reduced-motion: reduce)').matches;
    marker.hidden=score===null;
    if(score!==null)marker.style.left=score+'%';
    if(!animate||score===null){node.textContent=score===null?'—':String(score);return;}
    const started=performance.now();
    function step(now:number){
      const t=Math.min(1,(now-started)/480);
      node.textContent=String(Math.round(from+(score!-from)*(1-Math.pow(1-t,4))));
      if(t<1)scoreFrame=requestAnimationFrame(step);
    }
    scoreFrame=requestAnimationFrame(step);
  }
  function compass(r:Reading|null){
    const arrow=q<SVGGElement>('[data-obs-bearing-arrow]'),sector=q<SVGPathElement>('[data-obs-sector]');
    put('event-label',sky(event));put('zone',zoneLabel(r?.eventTime??civilNoon(date(),place.timezone),place.timezone));
    put('event-time',r?localTime(r.eventTime):'—');
    const facing=r?r.bearing+'° '+localizedText(directionLabel(r.bearing)):'—';
    put('direction',facing);put('facing',facing);put('arrival',r?localTime(r.arrival):'—');
    arrow.setAttribute('visibility',r?'visible':'hidden');
    let description=localizedFormat('{0}方位 {1}',sky(event),facing);
    if(r){
      rotation=rotation===null?r.bearing:rotation+((r.bearing-rotation)%360+540)%360-180;
      arrow.style.transform=`rotate(${rotation}deg)`;
    }
    if(r&&r.goldenBearing!==null){
      const [a,b]=event==='sunset'?[r.goldenBearing,r.bearing]:[r.bearing,r.goldenBearing];
      sector.setAttribute('d',sectorPath(a,b));description+=localizedFormat('，黄金时刻方位扇区 {0}° 至 {1}°',a,b);
    }else sector.removeAttribute('d');
    q('[data-obs-compass]').setAttribute('aria-label',description);
  }
  function atmosphere(r:Reading|null){
    for(const layer of ['high','mid','low'] as const){
      const node=q(`[data-obs-cloud="${layer}"]`),value=r?Math.round(r.metrics[layer]):null;
      const state=value===null?(loading?'loading':'missing'):layer==='low'?(value<30?'open':value>60?'dense':'partial'):(value<30?'sparse':value<=70?'ideal':'dense');
      node.dataset.state=state;node.style.setProperty('--cover',(value??0)+'%');
      node.querySelector('[data-cloud-value]')!.textContent=value===null?'—':value+'%';
      node.querySelector('[data-cloud-note]')!.textContent={loading:'读取中…',missing:'暂无数据',open:value===0?'视野开阔':'低云较少',dense:layer==='low'?'易遮挡':'较密',partial:'局部遮挡',ideal:'适合着色',sparse:'偏少'}[state];
    }
    const values={rain:r?String(Math.round(r.metrics.rain)):'—',wind:r?r.metrics.wind.toFixed(1):'—',visibility:r?.visibility!=null?(r.visibility/1000).toFixed(1):'—',temperature:r?.temperature!=null?r.temperature.toFixed(1):'—'};
    for(const [name,value] of Object.entries(values))q(`[data-obs-metric="${name}"]`).textContent=value;
  }
  function render(){
    const readings=days.map((_,i)=>getReading(i));
    reading=readings[day];const r=reading,real=r&&r.source!=='sample'?r:null;
    const name=place.name.split(' · ')[0],period=localizedText(periods[event][day]);
    put('place',name);put('city-label',name);put('coordinates',coordinates(place));put('period',period);
    q('[data-location-toggle]').title=place.name;
    for(const button of root.querySelectorAll<HTMLElement>('[data-obs-city]'))button.setAttribute('aria-pressed',String(button.dataset.obsCity===place.id));
    dayButtons.forEach((button,i)=>{
      const dayReading=readings[i],score=dayReading&&dayReading.source!=='sample'?dayReading.score:null;
      button.setAttribute('aria-pressed',String(day===i));button.dataset.tone=score===null?'unknown':tone(score);
      button.querySelector('[data-day-date]')!.textContent=date(i).slice(5).replace('-','/');
      button.querySelector('[data-day-score]')!.textContent=score===null?'—':String(score);
      const scoreLabel=score===null?localizedText(loading?'读取中…':'暂无条件分'):`${localizedText('条件指数')} ${score}`;
      button.setAttribute('aria-label',`${localizedText(days[i])} ${date(i)} · ${scoreLabel}`);
    });
    for(const button of events)button.setAttribute('aria-pressed',String(button.dataset.obsEvent===event));
    const weatherTone=real?tone(real.score):'muted';
    shell.dataset.sky=weatherTone+'-'+event;
    shell.dataset.source=!r?'unavailable':real?.source??(loading?'loading':'astronomy');
    const past=r&&Date.now()>Date.parse(r.eventTime);
    put('verdict',real?.copy?.title??(!r?localizedFormat('当日无{0}',sky(event)):loading?'正在获取预报':'仅有天文时刻'));
    if(past)put('period',localizedFormat('{0} · 已过',period));
    put('advice',real?.copy?.desc??(!r?'当地没有对应的太阳事件，可切换日期或地点。':loading?'正在读取云层与能见度，可先按下方时刻选机位。':'云量预报暂缺，当前无法判断霞光条件。到场时刻和朝向仍可参考。'));
    paintScore(real?.score??null);compass(r);atmosphere(real);paintSpectrum(root,r,place.timezone);
    chart(real,place.timezone,!r?'当日无对应太阳事件。':loading?'正在获取逐小时预报。':'暂无该时段的逐小时预报。');
    status.textContent=real&&!loading?localizedFormat('{0} · 当地 {1} 获取',real.source==='cache'?'缓存预报':'Open-Meteo 预报',localTime(real.fetchedAt)):localizedText(!r?'当日无对应太阳事件':loading?'正在更新天气预报…':'天气数据暂不可用 · 天文时刻已就绪');
  }
  async function load(force=false,located?:LocatedForecast){
    const serial=++request,target=place;abort?.abort();abort=new AbortController();lastDate=date(0);lastAttempt=Date.now();
    if(located)remember(target,located);
    forecast=located?.forecast??cached(target);loading=!forecast||force;
    refresh.disabled=loading;shell.setAttribute('aria-busy',String(loading));render();
    if(!loading)return;
    try{
      const result=await fetchObservatory(target,abort.signal);
      if(serial!==request)return;
      remember(target,result);forecast=result.forecast;
    }catch{if(serial!==request)return;forecast=cached(target);}
    loading=false;refresh.disabled=false;shell.setAttribute('aria-busy','false');
    if(lastDate!==date(0)){void load();return;}
    render();
  }
  setupLocation(root,(p,result)=>{
    place=p;day=0;
    try{const {id,name,latitude,longitude,timezone}=p;localStorage.setItem(LAST_PLACE_KEY,JSON.stringify({id,name,latitude,longitude,timezone}));}catch{}
    void load(false,result);
  });
  dayButtons.forEach((button,i)=>button.addEventListener('click',()=>{day=i;render();}));
  events.forEach(button=>button.addEventListener('click',()=>{event=button.dataset.obsEvent as EventKind;render();}));
  refresh.addEventListener('click',()=>void load(true));
  function ensure(){
    if(!loading&&(!lastAttempt||Date.now()-lastAttempt>=CACHE_AGE||lastDate!==dateAt(new Date(),place.timezone)))void load();
    else if(reading)paintSpectrum(root,reading,place.timezone);
  }
  document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!root.hidden)ensure();});
  setInterval(()=>{if(!document.hidden&&!root.hidden)ensure();},60000);
  return {ensure};
}
