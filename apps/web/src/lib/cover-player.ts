import {spareBandwidth} from './page-prefetch';

export function setupCoverPlayer(hero: HTMLElement) {
  const frames = Array.from(hero.querySelectorAll<HTMLElement>('[data-cover-frame]'), el => el.dataset);
  const scene = hero.querySelector<HTMLElement>('.cover-scene')!;
  const first = scene.querySelector<HTMLElement>('.cover-layer')!;
  const road = first.querySelector('img')!;
  const player = hero.querySelector<HTMLElement>('.cover-player');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const controller = new AbortController();
  const {signal} = controller;
  function canopy() {
    if (first.hasAttribute('data-full-road') && road.currentSrc && road.naturalWidth) {
      first.style.setProperty('--mobile-canopy', 'url(' + JSON.stringify(road.currentSrc) + ')');
    }
  }
  road.addEventListener('load', canopy, {signal});
  canopy();
  if (!player || frames.length < 2 || !hero.animate) return () => {};

  const play = player.querySelector('button[data-play]')!;
  const credit = hero.querySelector<HTMLAnchorElement>('.cover-credit')!;
  const duration = Number(hero.dataset.interval);
  const clock = player.querySelector('.cover-track span')!.animate(
    [{transform: 'scaleX(0)'}, {transform: 'scaleX(1)'}], {duration, fill:'both'}
  );
  clock.pause();
  let active = 0;
  let current = first;
  let atTop = false;
  let controlsVisible = false;
  let manualFade = false;
  let paused = reduced.matches;
  let warmTimer = 0;
  let request = 0;
  let waiting = false;
  let transition: Animation | undefined;
  let candidate: ReturnType<typeof prepare> | undefined;
  let nextAuto = 1;

  function prepare(index: number) {
    const data = frames[index];
    const layer = index === 0 ? first : document.createElement('div');
    if (index !== 0) {
      layer.className = 'cover-layer';
      layer.style.setProperty('--shade', data.shade!);
      const picture = document.createElement('picture');
      picture.className = 'cover-picture';
      if (data.portrait) {
        const source = document.createElement('source');
        source.media = '(max-width: 800px) and (orientation: portrait) and (max-aspect-ratio: 9/16)';
        source.sizes = '100vw';
        source.srcset = data.portrait;
        picture.append(source);
      }
      const photo = document.createElement('img');
      picture.append(photo);
      photo.className = 'hero-photo cover-focus';
      photo.alt = data.alt!;
      photo.style.setProperty('--focus-desktop', data.focus!);
      photo.style.setProperty('--focus-mobile', data.mobile!);
      photo.decoding = 'async';
      photo.fetchPriority = 'low';
      photo.sizes = '(max-width: 800px) and (orientation: portrait) 140vw, 100vw';
      photo.srcset = data.candidates!;
      photo.src = data.url!;
      photo.dataset.fallbackSrc = data.fallback!;
      const shade = document.createElement('div');
      shade.className = 'cover-shade';
      layer.append(picture, shade);
    }
    layer.setAttribute('data-preparing', '');
    layer.setAttribute('aria-hidden', 'true');
    scene.append(layer);
    const image = layer.querySelector('img')!;
    const ready = image.decode().then(() => image.naturalWidth > 0, () => false);
    return {index, layer, ready};
  }

  function stage(index: number) {
    if (candidate?.index !== index) {
      candidate?.layer.remove();
      candidate = prepare(index);
    }
    return candidate;
  }

  function sync() {
    const running = atTop && !paused && !document.hidden;
    hero.toggleAttribute('data-playing', running);
    play.toggleAttribute('data-paused', paused);
    play.setAttribute('aria-label', paused ? '播放封面' : '暂停自动播放');
    clearTimeout(warmTimer);
    if (!running || waiting) clock.pause();
    else {
      clock.play();
      const delay = Math.max(0, duration - Number(clock.currentTime) - 2500);
      warmTimer = window.setTimeout(() => {
        if (spareBandwidth() && !transition) stage(nextAuto);
      }, delay);
    }
    if (transition) {
      if (document.hidden || !(manualFade ? controlsVisible : atTop)) transition.pause();
      else transition.play();
    }
  }

  async function show(index: number, automatic = false) {
    if (transition || !controlsVisible || document.hidden || index === active) return;
    const ticket = ++request;
    waiting = true;
    sync();
    const next = stage(index);
    const decoded = await next.ready;
    if (ticket !== request || signal.aborted) return;
    waiting = false;
    clock.currentTime = 0;
    if (!decoded || !controlsVisible || document.hidden || (automatic && (paused || !atTop))) {
      next.layer.remove();
      candidate = undefined;
      if (!decoded && automatic) {
        nextAuto = (index + 1) % frames.length;
        if (nextAuto === active) nextAuto = (active + 1) % frames.length;
      }
      sync();
      return;
    }

    const old = current;
    current = next.layer;
    candidate = undefined;
    active = index;
    nextAuto = (active + 1) % frames.length;
    old.setAttribute('aria-hidden', 'true');
    current.removeAttribute('data-preparing');
    current.removeAttribute('aria-hidden');
    manualFade = !atTop;
    const simple = manualFade || reduced.matches;
    current.toggleAttribute('data-revealing', !simple);
    transition = current.animate([
      {opacity:0, maskPosition:'100% 0%'},
      {opacity:1, maskPosition:'0% 0%'}
    ], {duration:simple ? 160 : 1180, easing:'cubic-bezier(.35,0,.2,1)'});
    const data = frames[active];
    credit.href = data.href!;
    credit.title = data.title!;
    credit.querySelector('[data-city]')!.textContent = data.city!;
    credit.querySelector('[data-year]')!.textContent = data.year!;
    hero.querySelector('[data-current]')!.textContent = String(active + 1).padStart(2, '0');
    transition.onfinish = () => {
      old.remove();
      current.removeAttribute('data-revealing');
      transition = undefined;
    };
    sync();
  }

  const step = (delta: number) => show((active + delta + frames.length) % frames.length);
  clock.onfinish = () => { if (atTop && !paused && !document.hidden) void show(nextAuto, true); };
  player.querySelector('[data-next]')!.addEventListener('click', () => step(1), {signal});
  player.querySelector('[data-prev]')!.addEventListener('click', () => step(-1), {signal});
  play.addEventListener('click', () => { paused = !paused; sync(); }, {signal});
  document.addEventListener('keydown', event => {
    if (!controlsVisible || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (event.target !== document.body && event.target !== document.querySelector('main') && !hero.contains(event.target as Node)) return;
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      void step(event.key === 'ArrowLeft' ? -1 : 1);
    }
  }, {signal});
  let start: Touch | undefined;
  hero.addEventListener('touchstart', e => {
    start = e.touches.length === 1 ? e.touches[0] : undefined;
  }, {passive:true, signal});
  hero.addEventListener('touchend', e => {
    if (!start) return;
    const dx = e.changedTouches[0].clientX - start.clientX;
    const dy = e.changedTouches[0].clientY - start.clientY;
    start = undefined;
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.5) void step(dx < 0 ? 1 : -1);
  }, {passive:true, signal});
  hero.addEventListener('touchcancel', () => { start = undefined; }, {signal});
  reduced.addEventListener('change', () => {
    paused = reduced.matches;
    sync();
  }, {signal});
  document.addEventListener('visibilitychange', sync, {signal});
  window.addEventListener('pagehide', event => {
    controlsVisible = atTop = false;
    sync();
    if (event.persisted) return;
    controller.abort();
    clock.cancel();
    transition?.cancel();
  }, {signal});
  player.hidden = false;
  sync();
  return (top: boolean, interactive: boolean) => {
    if (atTop === top && controlsVisible === interactive) return;
    atTop = top;
    controlsVisible = interactive;
    sync();
  };
}
