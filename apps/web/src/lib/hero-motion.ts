/** The archive follows normal document flow. Only the cover photograph lingers as it leaves. */
export function setupHeroMotion(hero: HTMLElement, setPlayback: (atTop: boolean, interactive: boolean) => void) {
  const scene = hero.querySelector<HTMLElement>('.cover-scene')!;
  const identity = hero.querySelector<HTMLElement>('.home-identity')!;
  const controls = hero.querySelector<HTMLElement>('.cover-controls');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let top = 0, height = 1, frame = 0, lastOffset = -1;

  function paint() {
    frame = 0;
    const offset = Math.min(height, Math.max(0, window.scrollY - top));
    if (offset === lastOffset) return;
    lastOffset = offset;
    const progress = offset / height;
    const interactive = progress < (reduced.matches ? .9 : .45);
    setPlayback(offset < 1, interactive);
    identity.inert = !interactive;
    scene.style.transform = !reduced.matches && offset ? 'translateY(' + offset * .22 + 'px)' : '';
    const opacity = !reduced.matches && progress > .1 ? String(Math.max(0, 1 - (progress - .1) / .35)) : '';
    identity.style.opacity = opacity;
    if (controls) controls.style.opacity = opacity;
  }
  function measure() {
    const rect = hero.getBoundingClientRect();
    top = rect.top + window.scrollY;
    height = Math.max(1, rect.height);
    lastOffset = -1;
    cancelAnimationFrame(frame);
    paint();
  }
  function onScroll() {
    if (!frame && !(lastOffset === height && window.scrollY >= top + height)) frame = requestAnimationFrame(paint);
  }
  const observer = new ResizeObserver(measure);
  observer.observe(hero);
  window.addEventListener('scroll', onScroll, {passive:true});
  window.addEventListener('pageshow', measure);
  reduced.addEventListener('change', measure);
  measure();
}
