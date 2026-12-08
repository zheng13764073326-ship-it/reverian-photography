import {kits,priceLabel} from '../data/camera-kits';
import {recommendCamera, type Answers} from './camera-finder';

export function setupCameraGuide(root:HTMLElement){
 const all=<T extends Element=HTMLElement>(selector:string)=>[...root.querySelectorAll<T>(selector)];
 all<HTMLImageElement>('[data-camera-image]').forEach(img=>{
  const wrapper=img.closest<HTMLElement>('[data-product-image]')!;
  const message=wrapper.querySelector<HTMLElement>('[data-product-error]')!;
  const retry=wrapper.querySelector<HTMLButtonElement>('[data-image-retry]')!;
  const failed=()=>{img.hidden=true;message.hidden=false;retry.disabled=false;retry.textContent='重新加载图片'};
  img.addEventListener('error',failed);
  img.addEventListener('load',()=>{img.hidden=false;message.hidden=true;retry.disabled=false;retry.textContent='重新加载照片'});
  retry.addEventListener('click',()=>{retry.disabled=true;retry.textContent='正在加载…';img.loading='eager';img.src=img.dataset.photoSrc+'&retry='+Date.now()});
  if(img.complete&&img.naturalWidth===0)failed();
 });
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 function revealInStrip(item:HTMLElement,strip:HTMLElement){const left=item.getBoundingClientRect().left-strip.getBoundingClientRect().left;if(left<0)strip.scrollLeft+=left-8;else if(left+item.offsetWidth>strip.clientWidth)strip.scrollLeft+=left+item.offsetWidth-strip.clientWidth+8;}
 const sensorControls=all<HTMLElement>('[data-sensor]');
 function selectSensor(id:string){sensorControls.forEach(el=>{const selected=el.dataset.sensor===id;el.classList.toggle('is-active',selected);el.setAttribute('aria-pressed',String(selected));});all<HTMLElement>('[data-sensor-panel]').forEach(p=>p.hidden=p.dataset.sensorPanel!==id);}
 sensorControls.forEach(el=>{el.addEventListener('click',()=>selectSensor(el.dataset.sensor!));el.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse'&&el.tagName.toLowerCase()==='rect')selectSensor(el.dataset.sensor!)});el.addEventListener('keydown',e=>{if(el.tagName.toLowerCase()==='rect'&&['Enter',' '].includes(e.key)){e.preventDefault();selectSensor(el.dataset.sensor!)}});});
 const genreTabs=all<HTMLButtonElement>('[data-genre]');
 function selectGenre(id:string){genreTabs.forEach(t=>{const active=t.dataset.genre===id;t.setAttribute('aria-selected',String(active));t.tabIndex=active?0:-1});all<HTMLElement>('[data-genre-panel]').forEach(p=>p.hidden=p.dataset.genrePanel!==id);}
 genreTabs.forEach((tab,i)=>{tab.addEventListener('click',()=>selectGenre(tab.dataset.genre!));tab.addEventListener('keydown',e=>{let n:number;if(e.key==='ArrowRight')n=(i+1)%genreTabs.length;else if(e.key==='ArrowLeft')n=(i-1+genreTabs.length)%genreTabs.length;else if(e.key==='Home')n=0;else if(e.key==='End')n=genreTabs.length-1;else return;e.preventDefault();selectGenre(genreTabs[n].dataset.genre!);genreTabs[n].focus();});});
 let tier='1k-3k',condition='all';
 const panels=all<HTMLElement>('[data-budget-panel]'),conditions=all<HTMLButtonElement>('[data-condition]');
 const evf=root.querySelector<HTMLInputElement>('[data-evf]')!;
 const countLabel=root.querySelector<HTMLElement>('[data-camera-count]')!;
 function filter(){
  const models=new Set<string>();
  for(const panel of panels){
   panel.hidden=panel.dataset.budgetPanel!==tier;
   if(panel.hidden)continue;
   for(const card of panel.querySelectorAll<HTMLElement>('[data-camera-card]')){
    card.hidden=(condition!=='all' && card.dataset.conditionValue!==condition) || (evf.checked && card.dataset.hasEvf!=='true');
    if(!card.hidden)models.add(card.dataset.cameraId!);
   }
   const more=panel.querySelector<HTMLElement>('[data-more-bodies]');
   if(more)more.hidden=!more.querySelector('[data-camera-card]:not([hidden])');
   const empty=panel.querySelector<HTMLElement>('[data-empty]');
   if(empty)empty.hidden=models.size>0;
  }
  conditions.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.condition===condition)));
  countLabel.textContent=`${models.size} 款`;
 }
 function selectTier(id:string){
  if(!panels.some(p=>p.dataset.budgetPanel===id))return;
  tier=id;
  for(const link of all<HTMLAnchorElement>('[data-budget-link]')){
   if(link.dataset.budgetLink===id){
    link.setAttribute('aria-current','true');
    if(link.parentElement?.classList.contains('cg-budget-tabs'))revealInStrip(link,link.parentElement);
   }else link.removeAttribute('aria-current');
  }
  filter();
 }
 function fromHash(){resetOrder();let id=location.hash.slice(1);try{id=decodeURIComponent(id);}catch{return;}if(id.startsWith('budget-'))selectTier(id.slice(7));}
 const answers=all<HTMLSelectElement>('[data-answer]');
 let recommendations:HTMLElement[]=[];
 let restoreOrder:(()=>void)|undefined;
 function resetOrder(){
  restoreOrder?.();
  restoreOrder=undefined;
 }
 const jump=root.querySelector<HTMLAnchorElement>('[data-finder-jump]')!;
 function updateFinder(){
  const result=recommendCamera(answers.map(field=>field.value) as Answers);
  const tierLink=root.querySelector<HTMLAnchorElement>(`.cg-budget-tabs [data-budget-link="${result.tier}"]`)!;
  const panel=panels.find(p=>p.dataset.budgetPanel===result.tier)!;
  recommendations=result.kits.map(id=>panel.querySelector<HTMLElement>(`[data-kit-id="${id}"]`)!);
  root.querySelector('[data-finder-type]')!.textContent=result.type;
  const rows=result.kits.map((id,index)=>{
   const kit=kits[id];
   const row=document.createElement('li');
   row.dataset.model=kit.model;
   row.dataset.price=String(kit.price);
   row.dataset.offer=id;
   const name=document.createElement('strong');
   name.textContent=recommendations[index].querySelector('h4')!.textContent;
   const price=document.createElement('span');
   price.textContent='约 '+priceLabel(kit.price);
   const detail=document.createElement('small');
   detail.textContent=(kit.condition==='used'?'二手':'全新')+' · '+kit.bundle;
   row.append(name,price,detail);
   return row;
  });
  root.querySelector('[data-finder-models]')!.replaceChildren(...rows);
  root.querySelector('[data-finder-reason]')!.textContent=result.reason;
  root.querySelector('[data-finder-caution]')!.textContent='留意 · '+result.caution;
  jump.href=tierLink.hash;
  jump.textContent='查看 '+tierLink.textContent+' 档 ↓';
 }
 answers.forEach(field=>field.addEventListener('change',()=>{resetOrder();updateFinder();selectTier(jump.hash.slice('#budget-'.length))}));
 updateFinder();
 window.addEventListener('pageshow',updateFinder);
 all<HTMLAnchorElement>('[data-budget-link],[data-finder-jump]').forEach(link=>link.addEventListener('click',event=>{
  if(event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
  event.preventDefault();
  resetOrder();
  if(link===jump){
   condition='all';
   evf.checked=false;
   // Keep reading and keyboard order aligned with the first visible cards.
   const grid=recommendations[0]?.parentElement;
   if(grid){
    const original=[...grid.children];
    grid.prepend(...recommendations);
    restoreOrder=()=>grid.append(...original);
   }
  }
  selectTier(link.hash.slice('#budget-'.length));
  if(location.hash!==link.hash)history.pushState(null,'',link.hash);
  const destination=link.closest('.cg-subnav')?root.querySelector<HTMLElement>('#budget'):root.querySelector<HTMLElement>('.cg-budget-tabs');
  if(link===jump)destination?.querySelector<HTMLAnchorElement>('[aria-current]')?.focus({preventScroll:true});
  destination?.scrollIntoView({block:'start',behavior:reduced.matches?'instant':'smooth'});
 }));
 conditions.forEach(b=>b.addEventListener('click',()=>{condition=b.dataset.condition!;filter()}));evf.addEventListener('change',filter);
 window.addEventListener('hashchange',fromHash);window.addEventListener('popstate',fromHash);fromHash();filter();
 if(location.hash.startsWith('#budget-'))requestAnimationFrame(()=>root.querySelector('#budget')?.scrollIntoView({block:'start',behavior:'instant'}));
 const checkKinds=all<HTMLButtonElement>('[data-check-kind]');
 const groups=all<HTMLElement>('[data-check-group]');
 const checks=all<HTMLInputElement>('[data-check-id]');
 const visibleChecks=()=>checks.filter(check=>!check.closest('[data-check-group][hidden]'));
 const storageKey='reverian_guide01_checklist_v1';
 const checkCount=root.querySelector<HTMLElement>('[data-check-count]')!;
 const checkProgress=root.querySelector<HTMLProgressElement>('[data-check-progress]')!;
 function updateCheckProgress(){
  const completed=checks.filter(check=>check.checked).map(check=>check.dataset.checkId!);
  const visible=visibleChecks();
  const done=visible.filter(check=>check.checked).length;
  checkCount.textContent=`已完成 ${done} / ${visible.length}`;
  checkProgress.max=visible.length;
  checkProgress.value=done;
  return completed;
 }
 function saveChecks(){
  const completed=updateCheckProgress();
  try{localStorage.setItem(storageKey,JSON.stringify(completed));}
  catch{ /* The checklist remains usable when browser storage is disabled. */ }
 }
 try{
  const saved:unknown=JSON.parse(localStorage.getItem(storageKey)||'[]');
  if(Array.isArray(saved))checks.forEach(check=>check.checked=saved.includes(check.dataset.checkId));
 }catch{ /* Missing or unreadable progress starts a fresh checklist. */ }
 updateCheckProgress();
 checks.forEach(check=>check.addEventListener('change',saveChecks));
 root.querySelector('[data-check-reset]')!.addEventListener('click',()=>{
  visibleChecks().forEach(check=>check.checked=false);
  saveChecks();
 });

 const methods=()=>all<HTMLDetailsElement>('.cg-check-group:not([hidden]) details');
 const expandAll=root.querySelector<HTMLButtonElement>('[data-check-expand-all]')!;
 function syncExpansion(){
  const expanded=methods().every(method=>method.open);
  expandAll.textContent=expanded?'收起全部':'展开全部';
  expandAll.setAttribute('aria-expanded',String(expanded));
 }
 checkKinds.forEach(button=>button.addEventListener('click',()=>{
  checkKinds.forEach(k=>k.setAttribute('aria-pressed',String(k===button)));
  groups.forEach(g=>g.hidden=g.dataset.checkGroup!=='before' && g.dataset.checkGroup!==button.dataset.checkKind);
  updateCheckProgress();
  syncExpansion();
  schedule();
 }));
 all<HTMLDetailsElement>('.cg-check-row details').forEach(method=>method.addEventListener('toggle',()=>{
  syncExpansion();
  schedule();
 }));
 expandAll.addEventListener('click',()=>{
  const open=!methods().every(method=>method.open);
  methods().forEach(method=>method.open=open);
  syncExpansion();
 });
 syncExpansion();
 const header = document.querySelector<HTMLElement>('.site-header');
 const toc = root.querySelector<HTMLElement>('.cg-toc')!;
 const chapters = all<HTMLElement>('.cg-section');
 const links = all<HTMLAnchorElement>('[data-chapter-link]');
 const progress = root.querySelector<HTMLElement>('[data-reading-progress]')!;
 let activationLine = 0;
 let lastChapter = '';
 let queued = false;

 function updateChapter() {
  queued = false;
  const end = Math.max(1, root.offsetTop + root.offsetHeight - innerHeight);
  progress.style.transform = `scaleX(${Math.min(1, Math.max(0, scrollY / end))})`;

  let active = chapters[0];
  for (const chapter of chapters) {
   if (chapter.getBoundingClientRect().top > activationLine) break;
   active = chapter;
  }
  if (active.id === lastChapter) return;
  lastChapter = active.id;
  for (const link of links) {
   if (link.dataset.chapterLink === active.id) {
    link.setAttribute('aria-current', 'location');
    if (toc.scrollWidth > toc.clientWidth) revealInStrip(link, toc);
   } else {
    link.removeAttribute('aria-current');
   }
  }
 }

 function schedule() {
  if (!queued) {
   queued = true;
   requestAnimationFrame(updateChapter);
  }
 }

 function measureNavigation() {
  if (header) root.style.setProperty('--guide-header', `${header.getBoundingClientRect().height}px`);
  root.style.setProperty('--guide-toc-height', `${toc.getBoundingClientRect().height}px`);
  // Native fragment jumps include both the scrollport padding and the target margin.
  // Allow one CSS pixel for fractional landing positions at non-integer zoom levels.
  const padding = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
  const margin = parseFloat(getComputedStyle(chapters[0]).scrollMarginTop) || 0;
  activationLine = padding + margin + 1;
  lastChapter = '';
  schedule();
 }

 measureNavigation();
 const observer = new ResizeObserver(measureNavigation);
 if (header) observer.observe(header);
 observer.observe(toc);
 window.addEventListener('resize', measureNavigation);
 window.addEventListener('scroll', schedule, {passive:true});
}
