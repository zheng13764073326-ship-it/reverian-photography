// Album pages carry a small preview in every frame. Only compete for bandwidth
// when a photo is visible or close to it, and drop skipped frames from the queue.
(() => {
  const photos = [...document.querySelectorAll('main .image-frame img')];
  const cover = photos[0];
  const pending = new Set(photos.filter(image => image.hasAttribute('data-album-lazy')));
  const near = new Set(), active = new Set();
  const connection = navigator.connection;
  const save = connection?.saveData || matchMedia('(prefers-reduced-data: reduce)').matches || /2g/.test(connection?.effectiveType);
  const limited = save || connection?.effectiveType === '3g' || connection?.downlink < 2;
  const viewer = document.getElementById('lightbox');
  const fonts = [...document.querySelectorAll('template[data-album-fonts]')];
  function showFonts() {
    for (const slot of fonts.splice(0)) slot.replaceWith(slot.content);
  }
  // Some mobile browsers omit connection hints. Use the actual navigation
  // time as a fallback, and bound the wait even if an image stalls.
  const slow = limited || (!connection && performance.now() > 1400);
  let fontTimer;
  if (!slow) showFonts();
  else {
    setTimeout(showFonts, 16000);
    window.addEventListener('beforeprint', showFonts);
  }
  const mobile = matchMedia('(max-width: 520px)');
  const limit = slow ? 2 : 3;
  let observer, viewport, timer;
  let ready = cover.complete;

  function candidates(image, width) {
    const all = image.dataset.srcset;
    if (!all || !(mobile.matches || limited) || !width) return all;
    // Size reading prints to their actual column. Keep thumbnails and slow connections economical.
    const readingPrint = image.closest('[data-lightbox]');
    const density = !limited && readingPrint ? Math.min(window.devicePixelRatio || 1, 3) : 2;
    const options = all.split(', ');
    const stop = options.findIndex(item => parseInt(item.split(' ')[1], 10) >= width * density);
    return stop < 0 ? all : options.slice(0, stop + 1).join(', ');
  }
  function start(image, width, visible) {
    if (!pending.delete(image)) return;
    observer?.unobserve(image);
    viewport?.unobserve(image);
    near.delete(image);
    active.add(image);
    if (observer) {
      image.loading = 'eager';
      image.fetchPriority = visible ? 'high' : 'low';
    }
    const set = candidates(image, width);
    if (set) image.srcset = set;
    image.src = image.dataset.src;
    image.removeAttribute('data-album-lazy');
  }
  function pump() {
    clearTimeout(timer);
    if (document.hidden || viewer?.open) return;
    if (fonts.length) {
      clearTimeout(fontTimer);
      // Long introductions can leave every grid photo outside the observer.
      // Wait for the reader to reach them before filling the connection with fonts.
      if (ready && !active.size && !pending.has(photos[1])) fontTimer = setTimeout(showFonts, 8000);
    }
    if (!near.size) {
      // Warm a single photograph beyond a long essay, respecting data saver.
      if (slow && ready && !save && !active.size && pending.has(photos[1]) && scrollY < innerHeight) {
        const {width,top} = photos[1].getBoundingClientRect();
        if (width && top > innerHeight) start(photos[1], width, false);
      }
      return;
    }
    const queue = [];
    for (const image of near) {
      const {top, bottom, width} = image.getBoundingClientRect();
      const distance = Math.max(0, top - innerHeight, -bottom);
      if (width && (distance === 0 || ready)) queue.push({image, width, distance, center: Math.abs(top + bottom - innerHeight)});
    }
    queue.sort((a,b) => a.distance - b.distance || a.center - b.center);
    // An earlier request may still be in flight several screens away. Let
    // one visible photograph pass it without starting the entire skipped run.
    const stale = !save && [...active].some(image => {
      const {top, bottom} = image.getBoundingClientRect();
      return bottom <= 0 || top >= innerHeight;
    });
    const visibleLimit = stale ? limit + 1 : limit;
    for (const {image, width, distance} of queue) {
      if (active.size >= (distance ? limit - 1 : visibleLimit)) break;
      if (slow) clearTimeout(fontTimer);
      start(image, width, distance === 0);
    }
  }
  function settle(event) {
    const image = event.target;
    if (!(image instanceof HTMLImageElement) || !image.complete || image.currentSrc.startsWith('data:')) return;
    if (image === cover) ready = true;
    else if (!active.delete(image)) return;
    // Let the browser defer off-screen resolution upgrades after a rotation.
    if (image.naturalWidth && image !== cover) image.loading = 'lazy';
    pump();
  }
  document.addEventListener('load', settle, true);
  document.addEventListener('error', settle, true);
  viewer?.addEventListener('close', pump);
  document.addEventListener('visibilitychange', pump);
  function revealAll() {
    for (const image of pending) start(image, 0, true);
  }
  if ('IntersectionObserver' in window) {
    const ahead = save ? 0 : Math.min(1800, Math.round(innerHeight * (slow ? .8 : 1.6)));
    // Only react when an image crosses a boundary. Coalesce rapid swipes,
    // without making a slow continuous drag wait for scrolling to stop.
    const schedule = () => {
      clearTimeout(timer);
      timer = setTimeout(pump, 75);
    };
    observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (entry.isIntersecting && pending.has(entry.target)) near.add(entry.target);
        else near.delete(entry.target);
      }
      schedule();
    }, {rootMargin: Math.round(ahead / 2) + 'px 0px ' + ahead + 'px'});
    viewport = new IntersectionObserver(schedule);
    pending.forEach(image => { observer.observe(image); viewport.observe(image); });
  } else revealAll();
  document.addEventListener('focusin', event => {
    const image = event.target.closest('a')?.querySelector('img[data-album-lazy]');
    if (image) start(image, image.getBoundingClientRect().width, true);
  });
  window.addEventListener('beforeprint', revealAll);
  window.addEventListener('online', () => {
    for (const image of photos) {
      if (!pending.has(image) && image.complete && !image.naturalWidth) image.src = image.src;
    }
    pump();
  });
  // Native srcset still handles normal resizing. Restore larger candidates on rotation.
  mobile.addEventListener?.('change', () => {
    if (!mobile.matches) for (const image of photos) {
      if (!pending.has(image) && image.dataset.srcset && image.srcset) image.srcset = image.dataset.srcset;
    }
    pump();
  });
})();
