import {bookPreview} from './photobook-motion';
import '../styles/photobook-motion.css';

import {currentPath} from './locale-route';
type LibraryState={key:string;left:number;top:number;opening:boolean;focus:boolean};
export function mountLibrary(root:HTMLElement) {
  if(root.dataset.ready)return;
  const one=<T extends HTMLElement=HTMLElement>(selector:string)=>root.querySelector<T>(selector)!;
  const all=<T extends HTMLElement=HTMLElement>(selector:string)=>Array.from(root.querySelectorAll<T>(selector));
  const rail=one('.book-rail');
  const books=all<HTMLAnchorElement>('.shelf-book');
  if(!rail||!books.length)return;
  const notes=all('.book-note');
  const dialog=one<HTMLDialogElement>('.book-scene');
  const dials=all('.album-dial').map(el=>({
    el,input:el.querySelector('input')!,counter:el.querySelector('b')!,
    prev:el.querySelector<HTMLButtonElement>('[data-step="-1"]')!,next:el.querySelector<HTMLButtonElement>('[data-step="1"]')!,
  }));
  const reduced=matchMedia('(prefers-reduced-motion:reduce)');
  const abort=new AbortController(),{signal}=abort;
  const key='photobook:'+location.pathname;
  const digits=(n:number)=>String(n).padStart(2,'0');
  const find=(id?:string)=>books.find(a=>a.dataset.key===id);
  let current=books[0];
  let moving=0,frame=0,scrollTimer=0,suppress=0,hoverLock=0;
  let animation:Animation|undefined,excerptAnimation:Animation|undefined;
  let drag:{id:number;x:number;y:number;start:number;t:number;last:number;speed:number;active:boolean}|undefined;
  let reveal:IntersectionObserver|undefined;
  const preview=bookPreview(dialog,books,notes,chooseIndex,()=>{
    hoverLock=performance.now()+450;
    current.focus({preventScroll:true});
    save();
  },()=>save(true,true));
  const cancelMove=()=>{
    cancelAnimationFrame(frame);
    frame=0;
    clearTimeout(scrollTimer);
    rail.classList.remove('is-dragging');
    moving=0;
  };
  function select(book:HTMLAnchorElement,fade=true){
    const pos=books.indexOf(book);
    if(pos===-1)return;
    const changed=current!==book;
    current=book;
    const note=notes[pos];
    for(const b of books) {
      if(b===book)b.setAttribute('aria-current','true');
      else b.removeAttribute('aria-current');
    }
    for(const n of notes)n.classList.toggle('note-muted',n!==note);
    for(const {el,input,counter,prev,next} of dials){
      input.value=String(pos+1);
      input.setAttribute('aria-valuetext',book.querySelector('.book-title')!.textContent!);
      el.style.setProperty('--position',(pos/Math.max(1,books.length-1)*100)+'%');
      counter.textContent=digits(pos+1);
      prev.disabled=pos===0;
      next.disabled=pos===books.length-1;
      el.hidden=books.length<2;
    }
    if(changed)preview.render(pos);
    if(fade&&changed&&!reduced.matches&&typeof note.animate==='function'){
      animation?.cancel();
      excerptAnimation?.cancel();
      const content=note.querySelector('.book-identity')!;
      const excerpt=note.querySelector('.book-excerpt');
      animation=content.animate([{opacity:.2,transform:'translateY(4px)'},{opacity:1,transform:'none'}],{duration:280,easing:'ease-out'});
      excerptAnimation=excerpt?.animate([{opacity:0},{opacity:1}],{duration:300,easing:'ease-out'});
    }
  }
  function locate(book:HTMLAnchorElement,focus=false){
    if(!book)return;
    cancelMove();
    select(book);
    const r=book.getBoundingClientRect(),box=rail.getBoundingClientRect();
    const padding=parseFloat(getComputedStyle(rail).paddingLeft);
    const left=rail.scrollLeft + r.left-box.left - (box.width-r.width)/2;
    const target=Math.max(0,Math.min(left,rail.scrollWidth-rail.clientWidth));
    if(r.left<box.left+padding-2||r.right>box.right-padding+2||focus){
      moving=performance.now()+850;
      rail.scrollTo({left:target,behavior:reduced.matches||dialog.open?'instant':'smooth'});
    }
    if(focus)book.focus({preventScroll:true});
  }
  function step(delta:number,focus=false){
    const n=books.indexOf(current);
    const book=books[Math.min(books.length-1,Math.max(0,n+delta))];
    locate(book,focus);
  }
  function chooseIndex(index:number){if(books[index])locate(books[index]);}
  for(const {input} of dials)input.addEventListener('input',()=>chooseIndex(input.valueAsNumber-1),{signal});
  function pickFromScroll(){
    if(moving>performance.now()||drag?.active||document.querySelector('.book-scene[open]'))return;
    const box=rail.getBoundingClientRect();
    const left=rail.scrollLeft;
    if(left<=2)return select(books[0]);
    if(left>=rail.scrollWidth-rail.clientWidth-2)return select(books[books.length-1]);
    const distance=(item:HTMLElement)=>Math.abs(item.getBoundingClientRect().left-box.left-12);
    select(books.reduce((a,b)=>distance(a)<distance(b)?a:b));
  }
  function save(opening=false,focus=false){
    const state:LibraryState={key:current.dataset.key!,left:rail.scrollLeft,top:scrollY,opening,focus};
    try{history.replaceState({...history.state,photobook:state},'');}catch{}
    if(opening)try{sessionStorage.setItem(key,JSON.stringify(state));}catch{}
  }
  function restore(persisted=false){
    preview.reset();
    let state=history.state?.photobook as LibraryState|undefined;
    try{
      if(!state && document.referrer.startsWith(location.origin+currentPath('/albums/')))state=JSON.parse(sessionStorage.getItem(key)||'null');
      sessionStorage.removeItem(key);
    }catch{}
    if(!state)return false;
    const book=find(state.key);
    if(!book)return false;
    cancelMove();
    select(book,false);
    moving=hoverLock=performance.now()+1250;
    rail.scrollLeft=state.left;
    const apply=()=>{
      if(signal.aborted)return;
      moving=hoverLock=performance.now()+1250;
      rail.scrollLeft=state!.left;
      window.scrollTo({top:state!.top,behavior:'instant'});
      if(state!.focus)book.focus({preventScroll:true});
      save();
    };
    if(persisted||document.readyState==='complete')requestAnimationFrame(apply);
    else window.addEventListener('pageshow',()=>requestAnimationFrame(apply),{once:true,signal});
    return true;
  }
  for(const n of notes)n.hidden=false;
  if(typeof dialog.showModal==='function')for(const book of books)book.setAttribute('aria-haspopup','dialog');
  select(current,false);
  root.dataset.ready='true';
  const restored=restore();
  root.addEventListener('click',event=>{
    const el=event.target instanceof Element?event.target:null;
    if(!el||event.defaultPrevented||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey||event.button!==0)return;
    const button=el.closest<HTMLElement>('button');
    if(button?.dataset.step){step(Number(button.dataset.step));return;}
    const book=el.closest<HTMLAnchorElement>('.shelf-book');
    if(!book)return;
    if(event.detail!==0&&performance.now()<suppress){event.preventDefault();return;}
    if(typeof dialog.showModal!=='function'){select(book,false);save(true,event.detail===0);return;}
    event.preventDefault();
    cancelMove();
    select(book,false);
    preview.open(books.indexOf(book));
  },{signal});
  rail.addEventListener('keydown',e=>{
    if(e.altKey||e.ctrlKey||e.metaKey)return;
    if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();step(e.key==='ArrowLeft'?-1:1,true);}
    if(e.key==='Home'||e.key==='End'){e.preventDefault();locate(e.key==='Home'?books[0]:books[books.length-1],true);}
  },{signal});
  rail.addEventListener('focusin',e=>{
    const b=(e.target as Element).closest<HTMLAnchorElement>('.shelf-book');
    if(b&&b!==current&&!drag&&!preview.closing&&!dialog.open)locate(b);
  },{signal});
  rail.addEventListener('pointerover',e=>{
    if(e.pointerType!=='mouse'||drag||performance.now()<hoverLock||moving>performance.now()||document.querySelector('.book-scene[open]'))return;
    const b=(e.target as Element).closest<HTMLAnchorElement>('.shelf-book');
    if(b&&b!==current)select(b);
  },{signal});
  rail.addEventListener('scroll',()=>{
    hoverLock=performance.now()+200;
    clearTimeout(scrollTimer);
    if(!drag?.active)scrollTimer=window.setTimeout(pickFromScroll,95);
  },{passive:true,signal});
  rail.addEventListener('wheel',e=>{if(Math.abs(e.deltaX)>Math.abs(e.deltaY))cancelMove();},{passive:true,signal});
  rail.addEventListener('pointerdown',e=>{
    if(e.button!==0||!e.isPrimary)return;
    cancelMove();
    suppress=0;
    if(e.pointerType!=='mouse')return; // Native touch scrolling supplies kinetic movement and vertical panning.
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,start:rail.scrollLeft,t:e.timeStamp,last:e.clientX,speed:0,active:false};
  },{signal});
  rail.addEventListener('pointermove',e=>{
    if(!drag||e.pointerId!==drag.id)return;
    const dx=e.clientX-drag.x;
    if(!drag.active){
      if(Math.abs(dx)<6||Math.abs(dx)<Math.abs(e.clientY-drag.y))return;
      drag.active=true;
      rail.setPointerCapture(e.pointerId);
      rail.classList.add('is-dragging');
    }
    const dt=Math.max(5,e.timeStamp-drag.t);
    drag.speed=.45*drag.speed+.55*(drag.last-e.clientX)/dt;
    drag.last=e.clientX;
    drag.t=e.timeStamp;
    rail.scrollLeft=drag.start-dx;
  },{signal});
  function release(e:PointerEvent){
    if(!drag||e.pointerId!==drag.id)return;
    const last=drag;drag=undefined;
    if(!last.active)return;
    suppress=performance.now()+240;
    const v=e.type==='pointercancel'||reduced.matches||e.timeStamp-last.t>100?0:Math.min(2.25,Math.max(-2.25,last.speed));
    const from=rail.scrollLeft,begin=performance.now();
    function coast(time:number){
      const t=Math.min(1,(time-begin)/360);
      rail.scrollLeft=from+v*122*(1-(1-t)**3);
      if(t<1&&v)frame=requestAnimationFrame(coast);
      else{cancelMove();pickFromScroll();}
    }
    frame=requestAnimationFrame(coast);
  }
  rail.addEventListener('pointerup',release,{signal});
  rail.addEventListener('pointercancel',release,{signal});
  rail.addEventListener('lostpointercapture',release,{signal});
  window.addEventListener('pointerup',release,{signal});
  window.addEventListener('pageshow',event=>{if(event.persisted)restore(true);},{signal});
  window.addEventListener('pagehide',event=>{
    if(!history.state?.photobook?.opening)save();
    // Keep the cover in the outgoing snapshot. A restored page resets its dialog in pageshow.
    if(!dialog.hasAttribute('data-entering'))preview.reset();
    cancelMove();drag=undefined;animation?.cancel();excerptAnimation?.cancel();reveal?.disconnect();
    if(!event.persisted)abort.abort();
  },{signal});
  if(!restored&&!reduced.matches&&'IntersectionObserver' in window&&typeof rail.animate==='function'){
    reveal=new IntersectionObserver(entries=>{
      if(!entries.some(e=>e.isIntersecting))return;
      reveal?.disconnect();
      books.forEach((item,i)=>item.animate([{opacity:0,transform:'translateY(15px)'},{opacity:1,transform:'none'}],
       {duration:440,delay:Math.min(i,5)*55,fill:'backwards',easing:'cubic-bezier(.2,.7,.2,1)'}));
    });
    reveal.observe(root);
  }
}
