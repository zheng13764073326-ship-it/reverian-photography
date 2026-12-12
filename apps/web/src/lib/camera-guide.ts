import {localizedText} from './localized-text';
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
 const sensorControls=all<HTMLElement>('[data-sensor]');
 function selectSensor(id:string){sensorControls.forEach(el=>{const selected=el.dataset.sensor===id;el.classList.toggle('is-active',selected);el.setAttribute('aria-pressed',String(selected));});all<HTMLElement>('[data-sensor-panel]').forEach(p=>p.hidden=p.dataset.sensorPanel!==id);}
 sensorControls.forEach(el=>{el.addEventListener('click',()=>selectSensor(el.dataset.sensor!));el.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse'&&el.tagName.toLowerCase()==='rect')selectSensor(el.dataset.sensor!)});el.addEventListener('keydown',e=>{if(el.tagName.toLowerCase()==='rect'&&['Enter',' '].includes(e.key)){e.preventDefault();selectSensor(el.dataset.sensor!)}});});
 const genreTabs=all<HTMLButtonElement>('[data-genre]');
 function selectGenre(id:string){genreTabs.forEach(t=>{const active=t.dataset.genre===id;t.setAttribute('aria-selected',String(active));t.tabIndex=active?0:-1});all<HTMLElement>('[data-genre-panel]').forEach(p=>p.hidden=p.dataset.genrePanel!==id);}
 genreTabs.forEach((tab,i)=>{tab.addEventListener('click',()=>selectGenre(tab.dataset.genre!));tab.addEventListener('keydown',e=>{let n:number;if(e.key==='ArrowRight')n=(i+1)%genreTabs.length;else if(e.key==='ArrowLeft')n=(i-1+genreTabs.length)%genreTabs.length;else if(e.key==='Home')n=0;else if(e.key==='End')n=genreTabs.length-1;else return;e.preventDefault();selectGenre(genreTabs[n].dataset.genre!);genreTabs[n].focus();});});

 const views = all<HTMLElement>('[data-view]');
 const panels = all<HTMLElement>('[data-budget-panel]');
 const budgetLinks = all<HTMLAnchorElement>('[data-budget-link]');
 const conditions = all<HTMLButtonElement>('[data-condition]');
 const evf = root.querySelector<HTMLInputElement>('[data-evf]')!;
 const choices = all<HTMLInputElement>('[data-answer]');
 const jump = root.querySelector<HTMLAnchorElement>('[data-finder-jump]')!;
 const cards = new Map(panels.map(panel => [panel, [...panel.querySelectorAll<HTMLElement>('[data-model]')]]));
 const offers = new Map([...cards.values()].flat().filter(card=>card.dataset.offer).map(card=>[card.dataset.offer!,card]));
 let tier = '1k-3k';
 let condition = 'all';
 let preferred: string[] = [];

 function showBudget() {
   const panel = panels.find(el => el.dataset.budgetPanel===tier)!;
   panels.forEach(el => el.hidden = el!==panel);
   budgetLinks.forEach(link => {
     if (link.dataset.budgetLink===tier) link.setAttribute('aria-current','true');
     else link.removeAttribute('aria-current');
   });
   conditions.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.condition===condition)));
   const allCards = cards.get(panel)!;
   const ranked = [...new Set([...preferred.map(id=>offers.get(id)).filter((card):card is HTMLElement=>!!card && allCards.includes(card)), ...allCards])];
   const featured = new Set<string>();
   const groups = {
     featured: panel.querySelector('[data-featured]')!, featuredText: panel.querySelector('[data-featured-text]')!,
     extra: panel.querySelector('[data-extra]')!, extraText: panel.querySelector('[data-extra-text]')!,
   };
   let extra = 0;
   for (const card of ranked) {
     card.hidden = (condition!=='all' && card.dataset.conditionValue!==condition) || (evf.checked && card.dataset.evfValue!=='true');
     if (card.hidden) continue;
     const model = card.dataset.model!;
     const main = featured.size<3 && !featured.has(model);
     if (main) featured.add(model);
     else extra++;
     const text = card.classList.contains('cg-kit-text');
     const destination = main ? (text ? groups.featuredText : groups.featured) : (text ? groups.extraText : groups.extra);
     destination.append(card);
   }
   const more = panel.querySelector<HTMLDetailsElement>('[data-more]')!;
   more.hidden = extra===0;
   more.open = false;
   panel.querySelector('[data-more-count]')!.textContent = String(extra);
   panel.querySelector<HTMLElement>('[data-empty]')!.hidden = featured.size>0;
 }

 function updateFinder(animate = false) {
   const result = recommendCamera(choices.filter(input=>input.checked).map(input=>input.value) as Answers);
   const picks = root.querySelector<HTMLElement>('[data-finder-models]')!;
   picks.replaceChildren(...result.kits.map(id=>offers.get(id)!.cloneNode(true) as HTMLElement));
   for (const card of picks.children) card.removeAttribute('hidden');
   root.querySelector('[data-finder-type]')!.textContent = localizedText(result.type);
   root.querySelector('[data-finder-reason]')!.textContent = localizedText(result.reason);
   root.querySelector('[data-finder-caution]')!.textContent = localizedText(result.caution);
   jump.hash = 'budget-'+result.tier;
   preferred = result.kits;
   if (animate && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
     picks.animate([{opacity:.48,transform:'translateY(3px)'},{opacity:1,transform:'none'}],{duration:200,easing:'ease-out'});
   }
 }

 function renderLocation() {
   const id = location.hash.slice(1);
   const target = document.getElementById(id);
   const budgetTier = panels.find(el=>el.id===id)?.dataset.budgetPanel;
   if (budgetTier) tier = budgetTier;
   const view = target?.closest<HTMLElement>('[data-view]')?.id || 'basics';
   views.forEach(el=>el.hidden=el.id!==view);
   for (const link of all<HTMLAnchorElement>('[data-view-link]')) {
     if (link.dataset.viewLink===view) link.setAttribute('aria-current','page');
     else link.removeAttribute('aria-current');
   }
   if (view==='budget') showBudget();
   const chapter=target?.closest<HTMLDetailsElement>('details');
   if (chapter) chapter.open=true;
   if (target?.matches('[data-genre-panel]')) selectGenre(id);
 }

 choices.forEach(input=>input.addEventListener('change',()=>updateFinder(true)));
 conditions.forEach(button=>button.addEventListener('click',()=>{condition=button.dataset.condition!;preferred=[];showBudget()}));
 evf.addEventListener('change',()=>{preferred=[];showBudget()});
 for (const link of all<HTMLAnchorElement>('[data-view-link],[data-budget-link],[data-finder-jump]')) {
   link.addEventListener('click',event=>{
     if (event.button || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
     event.preventDefault();
     if (link===jump) {condition='all';evf.checked=false;updateFinder()}
     else preferred=[];
     if (location.hash!==link.hash) history.pushState(null,'',link.hash);
     renderLocation();
     if (link===jump) {
       const active=budgetLinks.find(item=>item.dataset.budgetLink===tier)!;
       active.focus({preventScroll:true});
       root.querySelector('.cg-views')!.scrollIntoView({block:'start'});
     }
   });
 }
 window.addEventListener('hashchange',renderLocation);
 window.addEventListener('pageshow',()=>{updateFinder();renderLocation()});
 updateFinder();
 renderLocation();
 if (location.hash) requestAnimationFrame(()=>{
   const target=document.getElementById(location.hash.slice(1));
   const anchor=target?.matches('[data-view]') ? root.querySelector('.cg-views') : target;
   anchor?.scrollIntoView({block:'start'});
 });
}
