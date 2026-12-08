// The outer volume travels in viewport coordinates. Only the inner board turns.
export const timing={pickup:460,hinge:610,hold:100,expand:270,return:720};
const ease='cubic-bezier(.23,.78,.24,1)';
const reduce=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;

function createScene(book:HTMLAnchorElement,back:boolean) {
  const source=book.querySelector<HTMLElement>('.book-object')!;
  const bounds=source.getBoundingClientRect();
  const photo=source.querySelector('img')!;
  const mobile=innerWidth<700;
  const w=Math.min(innerWidth*(mobile ? .68 : .395),innerHeight*.515,460);
  const h=w*4/3;
  const x=(innerWidth-w)/2,y=(innerHeight-h)/2;
  const spread=mobile?(innerWidth-w)*.32:w*.49;
  const dialog=document.createElement('dialog');
  dialog.className='book-scene';
  dialog.autofocus=true;
  dialog.setAttribute('aria-label',back?'合上画册':'正在翻开'+book.dataset.name);
  const volume=source.cloneNode(true) as HTMLElement;
  const board=volume.querySelector<HTMLElement>('.book-board')!;
  const image=volume.querySelector<HTMLImageElement>('img')!;
  const cached=photo.currentSrc && !photo.currentSrc.startsWith('data:') ? photo.currentSrc : photo.dataset.src || photo.src;
  // Upgrade only the chosen print, after interaction. On a slow connection reuse the decoded cover.
  const url=(photo.srcset||photo.dataset.srcset)?.split(', ').at(-1)?.split(' ')[0] || cached;
  volume.querySelectorAll('source').forEach(node=>node.remove());
  image.removeAttribute('srcset');
  image.loading='eager';
  image.src=cached;
  const lining=document.createElement('div');
  lining.className='board-lining';
  lining.innerHTML='<i>Reverian</i><span>PHOTOGRAPHY</span>';
  board.append(lining);
  const sheet=document.createElement('div');
  sheet.className='book-sheet';
  sheet.innerHTML='<span></span><img alt=""><strong></strong><small></small>';
  sheet.querySelector('span')!.textContent='REVERIAN   /   VOL. '+book.dataset.number;
  sheet.querySelector('strong')!.textContent=book.dataset.name!;
  sheet.querySelector('small')!.textContent=book.dataset.date!;
  const print=sheet.querySelector('img')!;
  print.src=cached;
  if(url!==cached){
    const high=new Image();
    high.src=url;
    high.decode().then(()=>{if(dialog.open)image.src=print.src=url;}).catch(()=>{});
  }
  board.before(sheet);
  const skip=document.createElement('button');
  skip.textContent=back?'回到展台':'跳过动画  ↗';
  dialog.append(volume,skip);
  document.body.append(dialog);
  volume.style.cssText+=';position:absolute;width:'+w+'px;left:'+x+'px;top:'+y+'px';
  const start='translate3d('+(bounds.left-x)+'px,'+(bounds.top-y)+'px,0) scale('+(bounds.width/w)+')';
  const centre='translate3d(0,0,0) scale(1)';
  const opened='translate3d('+spread+'px,0,0) scale(1)';
  const veil='color-mix(in srgb, #f4f1e9 95%, '+source.style.getPropertyValue('--cloth')+')';
  const take=mobile?350:timing.pickup;
  const turn=mobile?465:timing.hinge;
  const end=take+turn;
  const duration=back?timing.return:end;
  const track:Animation[]=[];
  const animate=(node:HTMLElement,keyframes:Keyframe[],time:number,delay=0,easing=ease)=>{
    const a=node.animate(keyframes,{duration:time,delay,easing,fill:'both'});
    track.push(a);
    return a.finished;
  };
  let stopped=false;
  let committed=false;
  let timeout=0;
  const controller=new AbortController();
  const {signal}=controller;
  const cleanup=()=>{
    if(stopped)return;
    stopped=true;
    clearTimeout(timeout);
    controller.abort();
    track.forEach(a=>a.cancel());
    dialog.close();
    dialog.remove();
    source.style.visibility='';
  };
  const finish=()=>{
    if(committed||stopped)return;
    if(back){cleanup();return;}
    committed=true;
    clearTimeout(timeout);
    // Use a real MPA navigation so history, deep links and the lightbox stay native.
    window.location.assign(book.href);
    timeout=window.setTimeout(cleanup,4500);
  };
  const run=async()=>{
    dialog.showModal();
    source.style.visibility='hidden';
    dialog.addEventListener('click',finish,{signal});
    dialog.addEventListener('cancel',event=>{event.preventDefault();finish();},{signal});
    window.addEventListener('pagehide',()=>{
      // With cross-document transitions the old document is frozen after pageswap.
      // A cached page must not restore a half-open dialog.
      cleanup();
    },{once:true,signal});
    window.addEventListener('resize',finish,{once:true,signal});
    timeout=window.setTimeout(finish,duration+950);
    const closed='rotateY(0deg)',open='rotateY(-169deg)';
    if(back){
      dialog.dataset.phase='return';
      void animate(dialog,[{backgroundColor:veil},{backgroundColor:'transparent'}],duration).catch(()=>{});
      void animate(board,[{transform:open},{transform:closed}],duration*.54).catch(()=>{});
      await animate(volume,[{transform:opened},{transform:centre,offset:.38},{transform:start}],duration,0,'cubic-bezier(.35,0,.17,1)');
      cleanup();
      return;
    }
    dialog.dataset.phase='pickup';
    void animate(dialog,[{backgroundColor:'transparent'},{backgroundColor:veil}],take).catch(()=>{});
    await animate(volume,[{transform:start},{transform:centre}],take);
    if(stopped||committed)return;
    dialog.dataset.phase='open';
    void animate(volume,[{transform:centre},{transform:opened}],turn,0,'cubic-bezier(.4,.02,.19,1)').catch(()=>{});
    await animate(board,[{transform:closed},{transform:open}],turn,0,'cubic-bezier(.48,.02,.21,1)');
    if(stopped||committed)return;
    dialog.dataset.phase='expand';
    // Promote the actual first-page image to a shared element. The next document
    // hands it to the existing full cover, or to the first chapter of a collection.
    const box=print.getBoundingClientRect();
    const art=print.cloneNode() as HTMLImageElement;
    art.className='turn-print';
    art.dataset.sharedPrint=book.href;
    Object.assign(art.style,{left:box.x+'px',top:box.y+'px',width:box.width+'px',height:box.height+'px'});
    dialog.append(art);
    const scale=Math.min(innerWidth*.84/box.width,innerHeight*.72/box.height,3.4);
    const dx=innerWidth/2-(box.left+box.width/2),dy=innerHeight/2-(box.top+box.height/2);
    void animate(volume,[{opacity:1},{opacity:0}],timing.expand,timing.hold).catch(()=>{});
    await animate(art,[{transform:'none'},{transform:'translate('+dx+'px,'+dy+'px) scale('+scale+')'}],timing.expand,timing.hold);
    finish();
  };
  return {run,finish,cleanup};
}

export function bookPassage() {
  let active:ReturnType<typeof createScene>|undefined;
  function play(book:HTMLAnchorElement,back=false) {
    if(active?.finish && document.querySelector('.book-scene[open]')){active.finish();return;}
    const rect=book.getBoundingClientRect();
    if(reduce() || !HTMLElement.prototype.animate || !window.HTMLDialogElement || !rect.width || rect.top>=innerHeight || rect.bottom<=0){
      if(!back)location.assign(book.href);
      return;
    }
    try{
      active=createScene(book,back);
      const scene=active;
      scene.run().catch(()=>{scene.finish();scene.cleanup();});
    }catch{
      active?.cleanup();
      if(!back)location.assign(book.href);
    }
  }
  return {play,reset:()=>{active?.cleanup();active=undefined;}};
}
