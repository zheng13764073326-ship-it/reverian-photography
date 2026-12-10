import {revealBookTitle} from './book-title';

// Carry the selected binding into the dialog, then unfold it around its spine.
function openBinding(dialog:HTMLDialogElement, book:HTMLAnchorElement, origin:DOMRect,
  destination:DOMRect, reveal:(print:DOMRect)=>void) {
  const source=book.querySelector<HTMLElement>('.book-object')!;
  const volume=source.cloneNode(true) as HTMLElement;
  const board=volume.querySelector<HTMLElement>('.book-board')!;
  const thumbnail=source.querySelector('img')!;
  const cover=volume.querySelector('img')!;
  const cached=thumbnail.currentSrc && !thumbnail.currentSrc.startsWith('data:') ? thumbnail.currentSrc : thumbnail.dataset.src || thumbnail.src;
  volume.querySelectorAll('noscript,source').forEach(node=>node.remove());
  cover.removeAttribute('srcset');
  cover.removeAttribute('data-deferred-image');
  cover.loading='eager';
  cover.src=cached;
  const page=document.createElement('span');
  page.className='turn-page';
  const print=new Image();
  print.alt='';
  print.width=Number(thumbnail.getAttribute('width'));
  print.height=Number(thumbnail.getAttribute('height'));
  print.src=cached;
  page.append(print);
  board.before(page);
  volume.classList.add('turning-book');
  volume.setAttribute('aria-hidden','true');
  const width=Math.min(innerWidth*.44,destination.height*.7,370);
  const left=destination.left+(destination.width-width)/2;
  const top=destination.top+(destination.height-width*4/3)/2;
  Object.assign(volume.style,{width:width+'px',left:left+'px',top:top+'px'});
  dialog.append(volume);
  dialog.dataset.turning='';
  const pickup=280,turn=500;
  const centre='translate(0,0) scale(1)';
  const travel=volume.animate([
    {transform:'translate('+(origin.left-left)+'px,'+(origin.top-top)+'px) scale('+origin.width/width+')',easing:'cubic-bezier(.18,.68,.2,1)'},
    {transform:centre,offset:pickup/(pickup+turn),easing:'ease-in-out'},
    {transform:'translateX('+width*.43+'px)'}
  ],{duration:pickup+turn,fill:'both'});
  const hinge=board.animate([{transform:'rotateY(0deg)'},{transform:'rotateY(-166deg)'}],
    {duration:turn,delay:pickup,easing:'cubic-bezier(.44,.03,.2,1)',fill:'both'});
  let fade:Animation|undefined;
  function cleanup(){
    delete dialog.dataset.turning;
    volume.remove();
    travel.cancel();hinge.cancel();fade?.cancel();
  }
  hinge.finished.then(()=>{
    if(!volume.isConnected)return;
    const inside=print.getBoundingClientRect();
    delete dialog.dataset.turning;
    reveal(inside);
    fade=volume.animate([{opacity:1},{opacity:0}],{duration:185,fill:'both'});
    fade.finished.then(cleanup,()=>{});
  },()=>{});
  return cleanup;
}

// The scene reads the translated shelf and requests the enlarged print only on selection.
export function bookPreview(dialog:HTMLDialogElement, books:HTMLAnchorElement[], notes:HTMLElement[],
  choose:(index:number)=>void, onClose:()=>void, onEnter:()=>void) {
  const frame=dialog.querySelector<HTMLElement>('.preview-frame')!;
  const mount=dialog.querySelector<HTMLElement>('.preview-mount')!;
  const city=dialog.querySelector<HTMLElement>('.preview-city')!;
  const title=dialog.querySelector<HTMLElement>('.preview-title')!;
  const meta=dialog.querySelector<HTMLElement>('.preview-meta')!;
  const enter=dialog.querySelector<HTMLAnchorElement>('.preview-enter')!;
  const motion=matchMedia('(prefers-reduced-motion:reduce)');
  const ease='cubic-bezier(.2,.75,.2,1)';
  let index=0;
  let isClosing=false;
  let travel:Animation|undefined;
  let cancelOpening:(()=>void)|undefined;
  let departure=0,recovery=0;
  let swipe:{id:number;x:number;y:number}|undefined;
  const canAnimate=()=>!motion.matches && typeof frame.animate==='function';
  const sizeObserver=new ResizeObserver(([entry])=>{
    const image=mount.querySelector('img');
    if(image && entry.contentRect.width>0)image.sizes=Math.ceil(entry.contentRect.width)+'px';
  });

  function stopOpening(){
    cancelOpening?.();
    cancelOpening=undefined;
  }
  function render(next:number,animate=true) {
    if(!dialog.open || isClosing || dialog.hasAttribute('data-entering'))return;
    stopOpening();
    const direction=Math.sign(next-index);
    index=next;
    const book=books[index];
    const thumb=book.querySelector<HTMLImageElement>('.book-print img')!;
    const fullTitle=book.querySelector('.book-title')!.textContent!.trim();
    const [locationName,period,count]=Array.from(notes[index].querySelectorAll('.book-identity p span'),n=>n.textContent!.trim());
    const parts=fullTitle.split(/\s*·\s*/);
    const split=parts.length===2 && parts[0]===locationName;
    city.textContent=split?locationName:'';
    title.textContent=split?parts[1]:fullTitle;
    meta.textContent=[count,period].filter(Boolean).join('   ·   ');
    enter.href=book.href;
    const width=Number(thumb.getAttribute('width')),height=Number(thumb.getAttribute('height'));
    frame.style.setProperty('--aspect',String(width&&height?width/height:1.5));
    const image=new Image();
    image.className='preview-image';
    image.alt=thumb.alt;
    image.decoding='async';
    image.dataset.sharedPrint=book.href;
    image.sizes=frame.clientWidth+'px';
    image.srcset=thumb.srcset || thumb.dataset.srcset || '';
    image.src=thumb.dataset.src || thumb.currentSrc || thumb.src;
    const small=thumb.currentSrc && !thumb.currentSrc.startsWith('data:')?thumb.currentSrc:thumb.dataset.src;
    mount.style.backgroundImage=small?'url('+JSON.stringify(small)+')':'none';
    mount.replaceChildren(image);
    for(const button of dialog.querySelectorAll<HTMLButtonElement>('.preview-neighbour')){
      const neighbour=books[index+Number(button.dataset.step)];
      button.hidden=!neighbour;
      if(!neighbour)continue;
      const adjacent=neighbour.querySelector<HTMLImageElement>('.book-print img')!;
      const src=adjacent.dataset.src || adjacent.src;
      button.style.backgroundImage='linear-gradient(#18232065,#18232065),url('+JSON.stringify(src)+')';
    }
    travel?.cancel();
    if(animate && canAnimate())animatePreview(direction);
  }
  function animatePreview(direction:number,origin?:DOMRect){
    const dest=frame.getBoundingClientRect();
    const from=origin && origin.width && origin.bottom>0 && origin.top<innerHeight
      ? 'translate('+(origin.x+origin.width/2-dest.x-dest.width/2)+'px,'+(origin.y+origin.height/2-dest.y-dest.height/2)+'px) scale('+Math.min(origin.width/dest.width,origin.height/dest.height)+')'
      : 'translateX('+direction*30+'px) scale(.988)';
    travel=frame.animate([{transform:from,opacity:origin?1:.58},{transform:'none',opacity:1}],{duration:origin?390:330,easing:ease});
    const delay=origin?170:45;
    revealBookTitle(title,delay+55);
    for(const [i,el] of [city,meta].entries()){
      el.getAnimations().forEach(a=>a.cancel());
      el.animate([{opacity:0,translate:'0 10px',clipPath:'inset(0 0 55% 0)'},{opacity:1,translate:'0 0',clipPath:'inset(0)'}],
        {duration:340,delay:delay+i*210,easing:ease,fill:'backwards'});
    }
  }
  function reset(){
    clearTimeout(departure);clearTimeout(recovery);delete dialog.dataset.entering;
    stopOpening();
    travel?.cancel();travel=undefined;swipe=undefined;
    sizeObserver.disconnect();
    isClosing=true;
    if(dialog.open)dialog.close();
    isClosing=false;
  }
  function close(){
    if(!dialog.open || isClosing)return;
    stopOpening();
    isClosing=true;
    const finish=()=>{if(!isClosing)return;reset();onClose();};
    if(!canAnimate()){finish();return;}
    travel?.cancel();
    const dest=books[index].querySelector('.book-print')!.getBoundingClientRect();
    const start=frame.getBoundingClientRect();
    if(dest.width && dest.bottom>0 && dest.top<innerHeight){
      const x=dest.x+dest.width/2-start.x-start.width/2,y=dest.y+dest.height/2-start.y-start.height/2;
      frame.animate([{transform:'none'},{transform:'translate('+x+'px,'+y+'px) scale('+Math.min(dest.width/start.width,dest.height/start.height)+')'}],{duration:310,easing:ease});
    }
    travel=dialog.animate([{opacity:1},{opacity:0}],{duration:315,easing:'ease-in'});
    travel.finished.then(finish,()=>{});
  }
  dialog.querySelector('.preview-close')!.addEventListener('click',close);
  dialog.addEventListener('cancel',e=>{e.preventDefault();close();});
  dialog.addEventListener('keydown',e=>{
    if(e.key==='Escape'){e.preventDefault();e.stopPropagation();close();return;}
    if(e.altKey||e.metaKey||e.ctrlKey||e.target instanceof HTMLInputElement)return;
    if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();choose(index+(e.key==='ArrowRight'?1:-1));}
  });
  frame.addEventListener('pointerdown',e=>{
    if(!e.isPrimary||e.button!==0)return;
    swipe={id:e.pointerId,x:e.clientX,y:e.clientY};
    frame.setPointerCapture(e.pointerId);
  });
  frame.addEventListener('touchmove',e=>{
    if(e.touches.length!==1){swipe=undefined;return;}
    if(!swipe||!e.cancelable)return;
    const dx=Math.abs(e.touches[0].clientX-swipe.x),dy=Math.abs(e.touches[0].clientY-swipe.y);
    // A native horizontal fling can consume the next tap on the album link.
    if(dx>6&&dx>dy*1.3)e.preventDefault();
  },{passive:false});
  frame.addEventListener('pointerup',e=>{
    if(swipe?.id!==e.pointerId)return;
    const dx=e.clientX-swipe.x,dy=e.clientY-swipe.y;
    swipe=undefined;
    if(Math.abs(dx)>=38 && Math.abs(dx)>Math.abs(dy)*1.3)choose(index+(dx<0?1:-1));
  });
  frame.addEventListener('lostpointercapture',()=>{swipe=undefined;});
  frame.addEventListener('dragstart',e=>e.preventDefault());
  motion.addEventListener('change',()=>{if(motion.matches){stopOpening();travel?.finish();}});
  enter.addEventListener('click',e=>{
    if(e.defaultPrevented || e.button!==0 || e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
    if(dialog.hasAttribute('data-entering')){e.preventDefault();return;}
    onEnter();
    if(!canAnimate())return;
    e.preventDefault();
    stopOpening();
    travel?.cancel();
    const href=enter.href;
    dialog.dataset.entering='';
    const image=mount.querySelector('img')!;
    const rect=mount.getBoundingClientRect();
    try {
      sessionStorage.setItem('reverian-album-arrival',JSON.stringify({
        href,at:Date.now(),src:image.currentSrc||image.src,x:rect.x,y:rect.y,width:rect.width,height:rect.height
      }));
    } catch { /* The link also works without a saved photograph. */ }
    departure=window.setTimeout(()=>location.assign(href),140);
    // Restore the controls if a navigation is cancelled by the browser.
    recovery=window.setTimeout(()=>{delete dialog.dataset.entering;},3500);
  });
  return {render,reset,get closing(){return isClosing;},open(next:number){
    const book=books[next];
    const origin=book.querySelector('.book-object')!.getBoundingClientRect();
    dialog.showModal();
    sizeObserver.observe(frame);
    render(next,false);
    if(canAnimate() && origin.width){
      dialog.animate([{opacity:0},{opacity:1}],{duration:220,easing:'ease-out'});
      cancelOpening=openBinding(dialog,book,origin,frame.getBoundingClientRect(),inside=>animatePreview(0,inside));
    }
  }};
}
