import cities from '../data/lab/cities.json';
import {coordinates,fetchObservatory,geocodingUrl,parsePlaces,type Place} from './observatory';

export type LocatedForecast=Awaited<ReturnType<typeof fetchObservatory>>;
export function setupLocation(root:HTMLElement,choose:(place:Place,result?:LocatedForecast)=>void){
  const toggle=root.querySelector<HTMLButtonElement>('[data-location-toggle]')!;
  const panel=root.querySelector<HTMLElement>('#obs-locations')!;
  const form=panel.querySelector('form')!,input=form.querySelector('input')!;
  const status=panel.querySelector<HTMLElement>('[data-obs-search-status]')!;
  const results=panel.querySelector<HTMLElement>('#obs-search-results')!;
  let version=0,controller:AbortController|undefined;
  function message(text:string){status.textContent=text;status.hidden=!text;}
  function invalidate(){
    version++;controller?.abort();results.replaceChildren();results.hidden=true;message('');
  }
  function close(focus=false){
    if(panel.hidden)return;
    invalidate();panel.hidden=true;toggle.setAttribute('aria-expanded','false');
    if(focus)toggle.focus({preventScroll:true});
  }
  function select(p:Place,result?:LocatedForecast){close(true);choose(p,result);}
  toggle.addEventListener('click',()=>{
    if(!panel.hidden){close(true);return;}
    panel.hidden=false;toggle.setAttribute('aria-expanded','true');input.value='';input.focus();
  });
  document.addEventListener('pointerdown',e=>{if(!toggle.parentElement!.contains(e.target as Node))close();});
  document.addEventListener('focusin',e=>{if(!toggle.parentElement!.contains(e.target as Node))close();});
  panel.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();close(true);}});
  input.addEventListener('input',invalidate);
  for(const button of panel.querySelectorAll<HTMLButtonElement>('[data-obs-city]')){
    button.addEventListener('click',()=>select(cities.find(p=>p.id===button.dataset.obsCity)!));
  }
  form.addEventListener('submit',async e=>{
    e.preventDefault();invalidate();
    const name=input.value.trim(),serial=version;
    if(name.length<2){message('请输入至少两个字或字母。');return;}
    const abort=new AbortController();controller=abort;
    const timer=setTimeout(()=>abort.abort(),8000);message('正在查找城市…');
    try{
      const language=document.documentElement.lang==='en'?'en':'zh';
      const response=await fetch(geocodingUrl(name,language),{signal:abort.signal,credentials:'omit'});
      if(!response.ok)throw Error();
      const places=parsePlaces(await response.json());
      if(serial!==version)return;
      message(places.length?'请选择地点':'未找到城市，可试试拼音或英文名。');results.hidden=!places.length;
      for(const p of places){
        const button=document.createElement('button'),small=document.createElement('small');
        button.type='button';button.textContent=p.name;small.textContent=coordinates(p);button.append(small);
        button.addEventListener('click',()=>select(p));results.append(button);
      }
    }catch{if(serial===version)message('城市查询暂不可用，可选择快捷城市。');}
    finally{clearTimeout(timer);}
  });
  panel.querySelector('[data-obs-geolocate]')!.addEventListener('click',()=>{
    invalidate();const serial=version;
    if(!navigator.geolocation){message('当前浏览器无法定位，请搜索城市。');return;}
    message('正在获取位置…');
    navigator.geolocation.getCurrentPosition(async position=>{
      if(serial!==version)return;
      const latitude=Number(position.coords.latitude.toFixed(2)),longitude=Number(position.coords.longitude.toFixed(2));
      const p:Place={id:'location-'+latitude+','+longitude,name:'我的位置',latitude,longitude,timezone:'auto'};
      controller=new AbortController();message('正在读取当地时区与预报…');
      try{
        const result=await fetchObservatory(p,controller.signal);
        if(serial===version)select({...p,timezone:result.forecast.timezone},result);
      }catch{if(serial===version)message('未能获取当地时区，请搜索附近的城市或重试。');}
    },err=>{
      if(serial===version)message(err.code===1?'定位权限未开启，可直接搜索城市。':'未能定位，可重试或搜索城市。');
    },{enableHighAccuracy:false,timeout:8000,maximumAge:300000});
  });
}
