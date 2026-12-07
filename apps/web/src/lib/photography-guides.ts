export function setupPhotographyGuides(root: HTMLElement) {
  if (root.dataset.initialized) return;
  root.dataset.initialized = 'true';
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const timers=new Map<HTMLElement,number>();
  root.querySelectorAll<HTMLAnchorElement>('[data-guide-scroll]').forEach(link=>link.addEventListener('click',event=>{
    if(event.button!==0||event.ctrlKey||event.metaKey||event.altKey||event.shiftKey)return;
    const target=document.getElementById(link.hash.slice(1));
    if(!target)return;
    event.preventDefault();
    target.scrollIntoView({behavior:reduced.matches?'instant':'smooth',block:'start'});
    target.focus({preventScroll:true});
    if(target.classList.contains('pg-card')){
      clearTimeout(timers.get(target));
      target.classList.remove('is-highlighted');
      void target.offsetWidth;
      target.classList.add('is-highlighted');
      timers.set(target,window.setTimeout(()=>{target.classList.remove('is-highlighted');timers.delete(target);},1200));
    }
  }));
}
