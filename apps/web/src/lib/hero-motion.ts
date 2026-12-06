/** One reversible timeline. Geometry is measured only when the layout changes. */
export function setupHeroMotion(opening: HTMLElement, hero: HTMLElement, setPlayback: (atTop: boolean, controlsVisible: boolean) => void) {
  const run = hero.parentElement!;
  const scene = hero.querySelector<HTMLElement>('.cover-scene')!;
  const identity = hero.querySelector<HTMLElement>('.home-identity')!;
  const textLines = identity.querySelectorAll<HTMLElement>('.cover-eyebrow, h1, .cover-note-zh, .cover-note-en, .cover-browse');
  const controls = hero.querySelector<HTMLElement>('.cover-console')!;
  const hint = controls.querySelector<HTMLElement>('.cover-descend')!;
  const exhibition = opening.querySelector<HTMLElement>('.selected-hang')!;
  const heading = exhibition.querySelector<HTMLElement>('.section-heading')!;
  const subheads = heading.querySelectorAll<HTMLElement>('h2, .heading-action');
  const firstPrints = exhibition.querySelectorAll<HTMLElement>('.selected-spread:first-of-type .selected-print');
  const short = matchMedia('(max-width: 800px)');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const controller = new AbortController();
  const {signal} = controller;
  let screenHeight = 0, travel = 0, inset = 0, start = 0;
  let frame = 0, previous = -1;
  const enabled = () => !reduced.matches && innerHeight >= 540 && CSS.supports('clip-path', 'inset(5%)');
  function phase(p: number, from: number, to: number) {
    const t = Math.min(1, Math.max(0, (p - from) / (to - from)));
    return t * t * (3 - 2 * t);
  }
  const fade = (el: HTMLElement, amount: number, shift: number) => {
    el.style.opacity = String(amount);
    el.style.transform = shift ? 'translateY(' + shift + 'px)' : '';
  };

  function paint() {
    frame = 0;
    const offset = Math.max(0, window.scrollY - start);
    const p = travel ? Math.min(1, offset / travel) : 0;
    setPlayback(offset < 1, travel ? p < .26 : offset < screenHeight);
    if (previous === p) return;
    previous = p;
    const mobile = short.matches;
    const chrome = phase(p, .07, .27);
    const dismiss = phase(p, 0, .12);
    fade(hint, 1 - dismiss, 0);
    hint.inert = dismiss >= .99;
    fade(controls, 1 - chrome, -18 * chrome);
    textLines.forEach((line, i) => {
      const delay = i * .014;
      const out = phase(p, .11 + delay, .30 + delay);
      fade(line, 1 - out, -(mobile ? 40 : 76) * out);
    });
    controls.inert = chrome >= .99;
    identity.inert = p >= .345;

    // Keep the photograph undistorted. The inner layer owns its own camera movement.
    const shrink = phase(p, .24, .65);
    const exit = phase(p, mobile ? .38 : .57, 1);
    const scale = 1 - (mobile ? .06 : .12) * shrink;
    const crop = (mobile ? .07 : .155) * shrink;
    const bottom = (1 - (mobile ? .16 : .30) * shrink) * (1 - exit);
    const center = bottom - (.5 - crop) * scale;
    scene.style.transform = p ? 'translateY(' + (center - .5) * 100 + '%) scale(' + scale + ')' : '';
    scene.style.clipPath = p ? 'inset(' + crop * 100 + '% 0 round ' + 3 * shrink + 'px)' : '';
    hero.style.visibility = p === 1 ? 'hidden' : '';

    // Meet the bottom of the frame, then hand the gallery back to document flow.
    const gap = Math.min(44, screenHeight * .05);
    const y = bottom * screenHeight + (gap - inset) * (1 - exit) - travel * (1 - p);
    exhibition.style.transform = travel && p < 1 ? 'translateY(' + y + 'px)' : '';
    const reveal = travel ? phase(p, mobile ? .30 : .405, .68) : 1;
    fade(heading, reveal, (1 - reveal) * 18);
    const follow = travel ? phase(p, mobile ? .33 : .43, .61) : 1;
    subheads.forEach(el => fade(el, .48 + follow * .52, (1 - follow) * 8));
    firstPrints.forEach((print, i) => {
      const amount = travel ? phase(p, (mobile ? .4 : .53) + i * .035, .86 + i * .04) : 1;
      fade(print, amount, (1 - amount) * 24);
    });
  }
  function schedule() {
    if (!frame) frame = requestAnimationFrame(paint);
  }
  function measure() {
    if (signal.aborted) return;
    const animate = enabled();
    opening.toggleAttribute('data-motion', animate);
    screenHeight = hero.offsetHeight;
    travel = animate ? Math.max(0, run.offsetHeight - screenHeight) : 0;
    inset = parseFloat(getComputedStyle(exhibition).paddingTop);
    start = run.getBoundingClientRect().top + window.scrollY;
    previous = -1;
    cancelAnimationFrame(frame);
    paint();
  }
  const observer = new ResizeObserver(measure);
  observer.observe(run);
  observer.observe(heading);
  window.addEventListener('scroll', schedule, {passive:true, signal});
  window.addEventListener('resize', measure, {passive:true, signal});
  reduced.addEventListener('change', measure, {signal});
  document.fonts.ready.then(measure);
  hero.querySelector('img')?.addEventListener('load', measure, {once:true, signal});
  window.addEventListener('pageshow', measure, {signal});
  window.addEventListener('pagehide', event => {
    cancelAnimationFrame(frame);
    frame = 0;
    if (!event.persisted) {
      observer.disconnect();
      controller.abort();
    }
  }, {signal});
  measure();
}
