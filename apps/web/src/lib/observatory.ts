import {addTime,getTimes,times} from 'suncalc';
import {CACHE_AGE,scoreSunset,sunsetBearing,type Atmosphere,type City} from './sunset.ts';
import {civilNoon,dateAt,offsetMinutes,timeAt,validTimezone} from './local-time.ts';

export type EventKind='sunrise'|'sunset';
export type Place=Pick<City,'id'|'name'|'latitude'|'longitude'> & {timezone:string;english?:string;sample?:Atmosphere};
export interface Hour extends Atmosphere {time:string;temperature:number|null;visibility:number|null}
export interface ForecastData {date:string;timezone:string;hours:Hour[];days:{date:string;sunrise:string;sunset:string}[];fetchedAt:number;source:'forecast'|'cache'}
export interface Reading {date:string;event:EventKind;eventTime:string;bearing:number;goldenBearing:number|null;metrics:Atmosphere;score:number;advice:string;hours:Hour[];source:'forecast'|'cache'|'sample';fetchedAt:number;visibility:number|null;temperature:number|null;golden:[string,string]|null;blue:[string,string]|null;arrival:string}
for(const [angle,rise,set] of [[-4,'obsBlueMorningEnd','obsBlueEveningStart'],[-8,'obsBlueMorningStart','obsBlueEveningEnd']] as const){if(!times.some(row=>row[1]===rise))addTime(angle,rise,set);}
export const dayDate=(offset:number,now=new Date(),timezone='Asia/Shanghai')=>new Date(Date.parse(dateAt(now,timezone)+'T12:00:00Z')+offset*86400_000).toISOString().slice(0,10);
export const LAST_PLACE_KEY='reverian-observatory-place-v1';
/** City preference is independent of the short-lived weather cache. */
export function readSavedPlace(raw:string|null):Place|null {
 try {
  if(!raw||raw.length>4096)return null;
  const p=JSON.parse(raw);
  if(!p||typeof p.id!=='string'||!p.id.trim()||p.id.length>100||typeof p.name!=='string'||!p.name.trim()||p.name.length>240||!validTimezone(p.timezone)||typeof p.latitude!=='number'||!Number.isFinite(p.latitude)||Math.abs(p.latitude)>90||typeof p.longitude!=='number'||!Number.isFinite(p.longitude)||Math.abs(p.longitude)>180)return null;
  return {id:p.id,name:p.name,latitude:p.latitude,longitude:p.longitude,timezone:p.timezone};
 }catch{return null;}
}
export const placeKey=(place:Place)=>`${place.latitude.toFixed(4)},${place.longitude.toFixed(4)},${place.timezone}`;
export const directionLabel=(angle:number)=>['北','东北','东','东南','南','西南','西','西北'][Math.round(angle/45)%8];
export const rangeLabel=(range:[string,string]|null,timezone:string)=>range?range.map(time=>timeAt(time,timezone)).join(' – '):'—';
export const coordinates=(place:Place)=>`${Math.abs(place.latitude).toFixed(2)}°${place.latitude<0?'S':'N'} / ${Math.abs(place.longitude).toFixed(2)}°${place.longitude<0?'W':'E'}`;
const iso=(value:unknown)=>{if(typeof value!=='number'||!Number.isFinite(value)||value<=0)throw Error('Missing UTC timestamp');return new Date(value*1000).toISOString();};
const mean=(values:number[])=>values.reduce((a,b)=>a+b,0)/values.length;
export function observatoryUrl(place:Place){
 const url=new URL('https://api.open-meteo.com/v1/forecast');
 url.search=new URLSearchParams({latitude:String(place.latitude),longitude:String(place.longitude),hourly:'cloud_cover_high,cloud_cover_mid,cloud_cover_low,precipitation_probability,wind_speed_10m,temperature_2m,visibility',daily:'sunrise,sunset',timezone:place.timezone,timeformat:'unixtime',forecast_days:'3',wind_speed_unit:'ms'}).toString();return url.href;
}
export function parseObservatory(payload:unknown,now=new Date(),timezone='Asia/Shanghai'):ForecastData{
 const data=payload as {timezone:string;utc_offset_seconds:number;daily:{time:number[];sunrise:number[];sunset:number[]};hourly_units:Record<string,string>;hourly:Record<string,unknown[]>};
 if(timezone==='auto'&&validTimezone(data?.timezone))timezone=data.timezone;
 const date=dateAt(now,timezone);
 if(!data||!validTimezone(data.timezone)||!Number.isFinite(data.utc_offset_seconds)||Math.abs(data.utc_offset_seconds)>14*3600||offsetMinutes(now,data.timezone)!==offsetMinutes(now,timezone)||!Array.isArray(data.daily?.time)||data.daily.time.length<3||!Array.isArray(data.hourly?.time)||data.hourly.time.length<72)throw Error('Incomplete forecast dates');
 // Daily boundaries use the API's response offset; event/hour values are UTC instants.
 const days=[0,1,2].map(offset=>{const day=dayDate(offset,now,timezone),stamp=iso(data.daily.time[offset]);if(new Date(Date.parse(stamp)+data.utc_offset_seconds*1000).toISOString().slice(0,10)!==day)throw Error('Forecast date mismatch');return {date:day,sunrise:data.daily.sunrise?.[offset]>0?iso(data.daily.sunrise[offset]):'',sunset:data.daily.sunset?.[offset]>0?iso(data.daily.sunset[offset]):''};});
 const fields={high:'cloud_cover_high',mid:'cloud_cover_mid',low:'cloud_cover_low',rain:'precipitation_probability',wind:'wind_speed_10m'} as const;
 for(const [name,key] of Object.entries(fields))if(data.hourly_units?.[key]!== (name==='wind'?'m/s':'%'))throw Error('Invalid weather units');
 const value=(key:string,i:number,max:number)=>{const v=data.hourly[key]?.[i];if(data.hourly[key]?.length!==data.hourly.time.length||typeof v!=='number'||!Number.isFinite(v)||v<0||v>max)throw Error('Incomplete weather variable: '+key);return v;};
 const optional=(key:string,i:number,unit:string,min:number,max:number)=>{const v=data.hourly[key]?.[i];return data.hourly_units?.[key]===unit&&typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max?v:null;};
 const start=Date.parse(date+'T00:00:00Z')-data.utc_offset_seconds*1000;
 const hours=data.hourly.time.slice(0,72).map((time,i)=>{
  const instant=iso(time);if(new Date(instant).getTime()!==start+i*3600_000)throw Error('Hourly timeline has gaps');
  return {time:instant,high:value(fields.high,i,100),mid:value(fields.mid,i,100),low:value(fields.low,i,100),rain:value(fields.rain,i,100),wind:value(fields.wind,i,150),temperature:optional('temperature_2m',i,'°C',-90,65),visibility:optional('visibility',i,'m',0,500000)};
 });
 return {date,timezone,hours,days,fetchedAt:now.getTime(),source:'forecast'};
}
export function observation(place:Place,date:string,event:EventKind,forecast:ForecastData|null,now=new Date()):Reading{
 const noon=civilNoon(date,place.timezone),sun=getTimes(noon,place.latitude,place.longitude,0,offsetMinutes(noon,place.timezone));
 const instant=(value:unknown)=>{if(!(value instanceof Date)||!Number.isFinite(value.getTime()))throw Error('No solar event at this location');return value.toISOString();};
 const range=(start:unknown,end:unknown):[string,string]|null=>start instanceof Date&&end instanceof Date&&Number.isFinite(start.getTime())&&Number.isFinite(end.getTime())?[start.toISOString(),end.toISOString()]:null;
 const golden=event==='sunset'?range(sun.goldenHour,sun.obsBlueEveningStart):range(sun.obsBlueMorningEnd,sun.goldenHourEnd);
 const blue=event==='sunset'?range(sun.obsBlueEveningStart,sun.obsBlueEveningEnd):range(sun.obsBlueMorningStart,sun.obsBlueMorningEnd);
 const day=forecast?.days.find(day=>day.date===date),eventTime=day?.[event]||instant(sun[event]);
 const eventMs=new Date(eventTime).getTime();
 const window=forecast?.hours.filter(hour=>Math.abs(new Date(hour.time).getTime()-eventMs)<=3600_000)||[];
 const valid=window.length>=2;
 const metrics=valid?{high:mean(window.map(h=>h.high)),mid:mean(window.map(h=>h.mid)),low:mean(window.map(h=>h.low)),rain:Math.max(...window.map(h=>h.rain)),wind:mean(window.map(h=>h.wind))}:{...(place.sample||{high:48,mid:36,low:24,rain:15,wind:3})};
 const optionalMean=(key:'visibility'|'temperature')=>valid&&window.every(h=>h[key]!==null)?mean(window.map(h=>h[key]!)):null;
 const hours=valid?forecast!.hours.filter(hour=>Math.abs(new Date(hour.time).getTime()-eventMs)<=3.5*3600_000):[];
 const arrival=new Date(Math.min(eventMs-40*60_000,new Date((event==='sunrise'?blue?.[0]:golden?.[0])||eventTime).getTime()-15*60_000)).toISOString();
 const {score}=scoreSunset(metrics),visibility=optionalMean('visibility');
 const goldenBearing=golden?sunsetBearing(new Date(golden[event==='sunset'?0:1]),place):null;
 return {date,event,eventTime,bearing:sunsetBearing(new Date(eventTime),place),goldenBearing,metrics,score,advice:shootingAdvice(metrics,visibility,event),hours,source:valid?forecast!.source:'sample',fetchedAt:forecast?.fetchedAt||now.getTime(),visibility,temperature:optionalMean('temperature'),golden,blue,arrival};
}

export function shootingAdvice({high,mid,low,rain}:Atmosphere,visibility:number|null,event:EventKind){
 const sun=event==='sunset'?'日落':'日出';
 if(rain>=60)return '降水概率较高，先找有遮蔽的机位。雨歇时留意云缝里的光，也可以把湿路面的倒影纳入画面。';
 if(low>60)return '低云可能挡住太阳。先看地平线有没有缺口，再决定是否出发；若云层连成一片，可就近拍云底的明暗。';
 if(visibility!==null&&visibility<5000)return '远景容易消失在雾气里。选近处的树或屋脊做前景，把层次留给逐渐变淡的天际线。';
 if(high<25&&mid<25&&low<30)return visibility!==null&&visibility>=15000
   ? '高中云稀少，满天红霞的机会小。远处轮廓清楚，适合拍'+sun+'剪影，也值得留一张蓝调天际线。'
   : '给霞光着色的高中云偏少。可用建筑或树梢勾出轮廓，拍地平线附近的渐变色。';
 if((high>=30&&high<=70)||(mid>=30&&mid<=70))return low<30
   ? '地平线附近低云少，'+(high>=30&&high<=70?'高云':'中云')+'有机会接住斜射光。提前架好广角，把云层延展的方向留进画面。'
   : '高中云有受光的层次，但低云也占了一部分天空。先找地平线的缺口，等云边亮起时收紧构图。';
 if(high>70||mid>70)return '高中云铺得较满。留意云层边缘的透光处，用长焦截取局部比等整片天空泛红更合适。';
 return '云层较零散，可先在附近观察。把前景对准'+sun+'方位，等薄云经过太阳附近再拍。';
}
export function readObservatoryCache(raw:string|null,place:Place,now=new Date()):ForecastData|null{
 try{const saved=JSON.parse(raw||'null');if(!saved||saved.place!==placeKey(place)||!Number.isFinite(saved.at)||now.getTime()<saved.at||now.getTime()-saved.at>CACHE_AGE)return null;return {...parseObservatory(saved.data,now,place.timezone),fetchedAt:saved.at,source:'cache'};}catch{return null;}
}
export async function fetchObservatory(place:Place,signal?:AbortSignal,fetcher:typeof fetch=fetch,timeout=10000){
 const abort=new AbortController(),cancel=()=>abort.abort();signal?.addEventListener('abort',cancel,{once:true});if(signal?.aborted)abort.abort();
 const timer=setTimeout(cancel,timeout);
 try{const response=await fetcher(observatoryUrl(place),{signal:abort.signal,credentials:'omit'});if(!response.ok)throw Error('Weather HTTP '+response.status);const data:unknown=await response.json();return {data,forecast:parseObservatory(data,new Date(),place.timezone)};}finally{clearTimeout(timer);signal?.removeEventListener('abort',cancel);}
}
export function geocodingUrl(name:string){const url=new URL('https://geocoding-api.open-meteo.com/v1/search');url.search=new URLSearchParams({name:name.trim()==='纽约'?'New York':name,count:'6',language:'zh',format:'json'}).toString();return url.href;}
export function parsePlaces(payload:unknown):Place[]{
 const items=(payload as {results?:unknown[]})?.results;if(!Array.isArray(items))return [];
 return items.flatMap(item=>{if(!item||typeof item!=='object')return [];const p=item as Record<string,unknown>;if(!validTimezone(p.timezone)||typeof p.name!=='string'||!p.name.trim()||typeof p.latitude!=='number'||typeof p.longitude!=='number'||!Number.isFinite(p.latitude)||!Number.isFinite(p.longitude)||p.latitude < -90||p.latitude>90||p.longitude < -180||p.longitude>180)return [];return [{id:'geo-'+String(p.id),name:[...new Set([p.name,p.admin1,p.country].filter(v=>typeof v==='string'&&v.trim()))].join(' · '),latitude:p.latitude,longitude:p.longitude,timezone:p.timezone}];}).slice(0,6);
}
