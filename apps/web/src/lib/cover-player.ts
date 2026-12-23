import {localizedText} from './localized-text';

export function setupCoverPlayer(hero: HTMLElement) {
  const frames = Array.from(hero.querySelectorAll<HTMLElement>('[data-cover-frame]'), el => el.dataset);
  const scene = hero.querySelector<HTMLElement>('.cover-scene')!;
  const first = scene.querySelector<HTMLElement>('.cover-layer')!;
  const opening = first.querySelector('img')!;
  const play = hero.querySelector<HTMLButtonElement>('.cover-playback');
  const controls = hero.querySelector<HTMLElement>('.cover-controls');
  const marks = hero.querySelectorAll<HTMLElement>('.cover-marks i');
  const status = hero.querySelector<HTMLElement>('[data-cover-status]');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const controller = new AbortController();
  const {signal} = controller;

  if (frames.length < 2 || !hero.animate) return () => {};

  const duration = Number(hero.dataset.interval);
  const dissolve = 1600;
  // The departing photograph keeps drifting until the next one is fully opaque.
  hero.style.setProperty('--cover-drift', (duration + dissolve) + 'ms');
  // A targetless timeline preserves the remaining interval across scrolling and tab changes.
  const clock = new Animation(new KeyframeEffect(null, [], duration), document.timeline);
  let active = 0;
  let current = first;
  let atTop = false;
  let interactive = false;
  let paused = reduced.matches;
  const connection = (navigator as Navigator & {connection?: {saveData?: boolean}}).connection;
  let warmTimer = 0;
  let request = 0;
  let waiting = false;
  let transition: Animation | undefined;
  let candidate: ReturnType<typeof prepare> | undefined;
  let nextAuto = 1;
  let queuedIndex: number | undefined;

  function prepare(index: number) {
    const data = frames[index];
    const layer = index === 0 ? first : document.createElement('div');
    if (index !== 0) {
      layer.className = 'cover-layer';
      layer.toggleAttribute('data-beach', data.beach !== undefined);
      layer.style.setProperty('--shade', data.shade!);
      const picture = document.createElement('picture');
      picture.className = 'cover-picture';
      if (data.portrait) {
        const source = document.createElement('source');
        source.media = '(max-width: 800px) and (orientation: portrait)' + (data.studio ? '' : ' and (max-aspect-ratio: 9/16)');
        if (data.fullRoad) {
          const avif = source.cloneNode() as HTMLSourceElement;
          avif.type = 'image/avif';
          avif.sizes = '100vw';
          avif.srcset = [440,780,941].map(w => '/images/covers/kinmen-portrait-' + w + '.avif ' + w + 'w').join(', ');
          picture.append(avif);
        }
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
      if (data.fullRoad) {
        layer.setAttribute('data-full-road', '');
        const focus = document.createElement('div');
        focus.className = 'cover-focus';
        photo.className = 'hero-photo';
        photo.addEventListener('load', () => {
          layer.style.setProperty('--mobile-canopy', 'url(' + JSON.stringify(photo.currentSrc) + ')');
        });
        focus.append(picture);
        layer.append(focus, shade);
      } else layer.append(picture, shade);
    }
    layer.toggleAttribute('data-pull-back', index % 2 === 1);
    layer.setAttribute('data-preparing', '');
    layer.setAttribute('aria-hidden', 'true');
    scene.append(layer);
    const image = layer.querySelector('img')!;
    const decoded = image.decode();
    const ready = decoded.then(() => image.naturalWidth > 0, () => false);
    if (index === 0 || (data.fullRoad && matchMedia('(max-width: 800px) and (orientation: portrait)').matches) || !data.preview || (image.complete && image.naturalWidth)) return {index, layer, ready};

    // Both layers use the same crop and drift, so detail can resolve mid-slide
    // without shifting the subject. Keep the preview if the request fails.
    const preview = new Image();
    preview.alt = '';
    preview.className = 'hero-photo cover-focus cover-preview';
    preview.style.cssText = image.style.cssText;
    preview.src = data.preview;
    layer.insertBefore(preview, layer.querySelector('.cover-shade'));
    const previewReady = Promise.any([preview.decode(), decoded]).then(() => true, () => false);
    // A successful retry can also replace the preview after the initial decode failed.
    image.addEventListener('load', () => {
      if (!layer.isConnected || layer.hasAttribute('data-preparing') || reduced.matches) {
        preview.remove();
      } else {
        const sharpen = preview.animate([{opacity: 1}, {opacity: 0}], {duration: 500, easing: 'ease-out'});
        sharpen.onfinish = () => preview.remove();
      }
    }, {once: true});
    return {index, layer, ready: previewReady};
  }

  function stage(index: number) {
    if (candidate?.index !== index) {
      candidate?.layer.remove();
      candidate = prepare(index);
    }
    return candidate;
  }

  // Keep manual navigation available while the initial photograph loads.
  opening.addEventListener('load', sync, {once:true, signal});
  opening.addEventListener('error', sync, {once:true, signal});
  function sync() {
    const running = (active !== 0 || opening.complete) && atTop && !paused && !document.hidden;
    hero.toggleAttribute('data-playing', running);
    if (play) {
      play.toggleAttribute('data-paused', paused);
      play.setAttribute('aria-label', localizedText(paused ? '继续轮播' : '暂停轮播'));
    }
    clearTimeout(warmTimer);
    if (!running || waiting) clock.pause();
    else {
      clock.play();
      // The next frame is part of playback even on slower connections. Give it
      // most of the interval, keeping just one decoded photo ahead of the viewer.
      if (!transition && !connection?.saveData && navigator.onLine) {
        const delay = Math.max(0, 1000 - Number(clock.currentTime));
        warmTimer = window.setTimeout(() => stage(nextAuto), delay);
      }
    }
    if (transition) {
      if (document.hidden) transition.pause();
      else transition.play();
    }
  }

  async function show(index: number, automatic = false) {
    if (transition || !interactive || document.hidden || index === active) return;
    const ticket = ++request;
    waiting = true;
    sync();
    const next = stage(index);
    const decoded = await next.ready;
    if (ticket !== request || signal.aborted) return;
    waiting = false;
    clock.currentTime = 0;
    if (!decoded || !interactive || document.hidden || (automatic && (paused || !atTop))) {
      next.layer.remove();
      candidate = undefined;
      if (!decoded && automatic) {
        nextAuto = (index + 1) % frames.length;
        if (nextAuto === active) nextAuto = (active + 1) % frames.length;
      }
      sync();
      flushSteps();
      return;
    }

    const old = current;
    current = next.layer;
    candidate = undefined;
    active = index;
    marks.forEach((mark, i) => mark.toggleAttribute('data-current', i === active));
    if (!automatic && status) status.textContent = frames[active].alt ?? '';
    nextAuto = (active + 1) % frames.length;
    old.setAttribute('aria-hidden', 'true');
    current.removeAttribute('data-preparing');
    current.removeAttribute('aria-hidden');
    // Fade only the incoming layer. The previous frame stays opaque underneath.
    transition = current.animate([{opacity: 0}, {opacity: 1}], {
      duration: reduced.matches ? 0 : automatic ? dissolve : 480,
      easing: 'ease-in-out',
    });
    transition.onfinish = () => {
      old.remove();
      transition = undefined;
      flushSteps();
      sync();
    };
    sync();
  }

  function flushSteps() {
    if (waiting || transition || queuedIndex === undefined) return;
    const index = queuedIndex;
    queuedIndex = undefined;
    void show(index);
  }
  function step(delta: number) {
    if (!interactive || document.hidden) return;
    const from = queuedIndex ?? (waiting ? candidate?.index : undefined) ?? active;
    queuedIndex = (from + delta + frames.length) % frames.length;
    flushSteps();
  }
  clock.onfinish = () => { if (atTop && !paused && !document.hidden) void show(nextAuto, true); };
  controls?.querySelector('[data-cover-prev]')?.addEventListener('click', () => step(-1), {signal});
  controls?.querySelector('[data-cover-next]')?.addEventListener('click', () => step(1), {signal});
  play?.addEventListener('click', () => { paused = !paused; sync(); }, {signal});
  document.addEventListener('keydown', event => {
    if (!interactive || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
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
    interactive = atTop = false;
    sync();
    if (event.persisted) return;
    controller.abort();
    clock.cancel();
    transition?.cancel();
  }, {signal});
  if (controls) controls.hidden = false;
  sync();
  return (top: boolean, visible: boolean) => {
    if (atTop === top && interactive === visible) return;
    atTop = top;
    interactive = visible;
    if (controls) controls.inert = !visible;
    if (!visible) queuedIndex = undefined;
    sync();
  };
}
