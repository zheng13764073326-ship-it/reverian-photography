import type {createLight} from './plaster-light';

type Light=ReturnType<typeof createLight>;
const desktop='(min-width:801px) and (hover:hover) and (pointer:fine) and (prefers-reduced-motion:no-preference)';
const path='/images/relief/';

function setup(wall:HTMLElement){
  const room=wall.parentElement!;
  const canvas=wall.querySelector('canvas')!;
  const plates=[...wall.querySelectorAll<HTMLElement>('[data-plate]')];
  const footprints=room.querySelector<HTMLElement>('#footprints');
  const aboutLink=room.querySelector<HTMLElement>('.about-btn');
  const travel=Number(wall.dataset.travel),shift=Number(wall.dataset.shift);
  const intensity=Number(wall.dataset.intensity);
  const motion=matchMedia(desktop),narrow=matchMedia('(max-width:800px)');
  const saveData=(navigator as Navigator & {connection?:{saveData?:boolean}}).connection?.saveData;
  const abort=new AbortController(),{signal}=abort;
  const cache=new Map<string,Promise<void>>();
  const revealed=new Map<HTMLElement,number>();
  let light:Light|undefined,starting=false,failed=false,inView=false,frame=0,last=0;
  let targetX=0,targetY=0,x=0,y=0;
  const visible=()=>inView&&!document.hidden&&!signal.aborted;
  const animated=()=>motion.matches&&!saveData&&!failed;
  const schedule=()=>{if(visible()&&!frame)frame=requestAnimationFrame(paint);};
  const still=(plate:HTMLElement)=>{
    const name=plate.dataset.plate!;
    const small=narrow.matches&&!['compass','trail','ridge'].includes(name);
    const url=path+name+(small?'-small':'')+'.webp';
    if(!plate.style.backgroundImage.includes(url))plate.style.backgroundImage='url("'+url+'")';
  };
  const fallback=()=>{
    failed=true;
    light?.dispose();light=undefined;
    wall.removeAttribute('data-lit');
    schedule();
  };
  const load=(name:string,renderer:Light)=>{
    if(cache.has(name))return;
    const image=new Image();
    image.decoding='async';
    image.fetchPriority='low';
    image.src=path+name+'-surface.webp';
    cache.set(name,image.decode().then(()=>{
      if(renderer!==light||signal.aborted)return;
      renderer.upload(name,image);
      schedule();
    }).catch(()=>{if(renderer===light)fallback();}));
  };
  const init=async()=>{
    starting=true;
    try{
      const {createLight}=await import('./plaster-light');
      if(!visible()||!animated())return;
      light=createLight(canvas);
      wall.setAttribute('data-lit','');
      schedule();
    }catch{fallback();}
    finally{starting=false;}
  };
  function paint(now:number){
    frame=0;
    if(!visible())return;
    if(animated()&&!light){if(!starting)void init();return;}
    const view=canvas.getBoundingClientRect();
    if(!view.width||!view.height)return;
    const step=1-Math.exp(-Math.min(now-last,55)/330);
    last=now;
    x+=(targetX-x)*step;y+=(targetY-y)*step;
    let moving=Math.abs(x-targetX)+Math.abs(y-targetY)>.001;
    light?.begin(view.width,view.height,x*travel,y*travel);
    for(const plate of plates){
      const rect=plate.getBoundingClientRect();
      if(!rect.width||rect.bottom < -10||rect.top>innerHeight+10){
        revealed.delete(plate);
        continue;
      }
      if(!light){still(plate);continue;}
      const name=plate.dataset.plate!;
      load(name,light);
      if(!revealed.has(plate))revealed.set(plate,now);
      const t=Math.min(1,(now-revealed.get(plate)!)/1150);
      if(t<1)moving=true;
      const phase=(innerHeight-2*rect.top-rect.height)/(innerHeight+rect.height);
      const parallax=phase*shift*Number(plate.dataset.depth);
      const alpha=Number(getComputedStyle(plate).opacity)*intensity*t*t*(3-2*t);
      light.draw(name,rect.left-view.left,rect.top-view.top+parallax,rect.width,rect.height,alpha);
    }
    if(light&&moving)schedule();
  }
  function relax(){targetX=targetY=0;schedule();}
  const resize=()=>{
    if(aboutLink){
      wall.style.setProperty('--cta',(aboutLink.getBoundingClientRect().top-room.getBoundingClientRect().top)+'px');
    }
    if(footprints){
      const offset=footprints.getBoundingClientRect().top-room.getBoundingClientRect().top;
      wall.style.setProperty('--foot',offset+'px');
    }
    schedule();
  };
  const pause=()=>{
    if(visible()){schedule();return;}
    cancelAnimationFrame(frame);frame=0;
    x=y=targetX=targetY=0;
    revealed.clear();
  };
  const configure=()=>{
    if(!animated()&&light){
      light.dispose();light=undefined;cache.clear();revealed.clear();
      wall.removeAttribute('data-lit');
    }
    resize();
  };
  canvas.addEventListener('webglcontextlost',fallback,{signal});
  document.addEventListener('visibilitychange',pause,{signal});
  window.addEventListener('pointermove',event=>{
    if(!light||!visible()||event.pointerType!=='mouse')return;
    const bounds=wall.getBoundingClientRect();
    if(event.clientY<bounds.top||event.clientY>bounds.bottom){relax();return;}
    targetX=event.clientX/innerWidth*2-1;targetY=event.clientY/innerHeight*2-1;
    schedule();
  },{signal,passive:true});
  document.documentElement.addEventListener('pointerleave',relax,{signal});
  window.addEventListener('blur',relax,{signal});
  window.addEventListener('scroll',schedule,{passive:true,signal});
  window.addEventListener('resize',resize,{passive:true,signal});
  motion.addEventListener('change',configure,{signal});
  narrow.addEventListener('change',configure,{signal});
  const sizes=new ResizeObserver(resize);
  sizes.observe(room);
  if(footprints)sizes.observe(footprints);
  const observer=new IntersectionObserver(([entry])=>{
    inView=entry.isIntersecting;
    pause();
  });
  observer.observe(wall);
  return ()=>{
    abort.abort();observer.disconnect();sizes.disconnect();
    cancelAnimationFrame(frame);light?.dispose();wall.removeAttribute('data-lit');
  };
}

class PlasterWall extends HTMLElement{
  private cleanup?:()=>void;
  connectedCallback(){this.cleanup?.();this.cleanup=setup(this);}
  disconnectedCallback(){this.cleanup?.();}
}
if(!customElements.get('plaster-wall'))customElements.define('plaster-wall',PlasterWall);
