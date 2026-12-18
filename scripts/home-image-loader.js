// Inline on the homepage: scheduling must not wait for another script request.
(() => {
  // Opening glyphs are inline. Let the full catalog wait for the cover,
  // but release it immediately if the visitor skips ahead.
  const hero = document.querySelector('.hero-photo');
  const fonts = document.querySelectorAll('template[data-home-fonts]');
  if (fonts.length) {
    const activate = () => {
      clearTimeout(timeout);
      window.removeEventListener('scroll', activate);
      fonts.forEach(slot => slot.replaceWith(slot.content));
    };
    const timeout = setTimeout(activate, 6500);
    if (!hero || hero.complete || scrollY) activate();
    else {
      hero.addEventListener('load', activate, {once:true});
      hero.addEventListener('error', activate, {once:true});
      window.addEventListener('scroll', activate, {once:true, passive:true});
    }
  }
  const images = [...document.querySelectorAll('img[data-deferred-image]')];
  if (!images.length) return;
  const pending = new Set(images);
  const prints = new Set(images.filter(image => image.closest('.selected-print')));
  const connection = navigator.connection;
  const saveData = connection?.saveData || /^(slow-)?2g$/.test(connection?.effectiveType);
  let observer, printObserver, limited = saveData || connection?.effectiveType === '3g' || connection?.downlink < 2;

  function load(image, width = 0) {
    if (!pending.has(image)) return;
    pending.delete(image);
    if (prints.has(image)) {
      printObserver?.unobserve(image);
      // Our observer has already decided when to start. Do not wait a
      // second time for the browser's native lazy-loading threshold.
      image.loading = 'eager';
    } else observer?.unobserve(image);
    const src = image.getAttribute('data-src');
    let srcset = image.getAttribute('data-srcset');
    // On slow connections stop at the first size that covers a 2x display.
    // The lightbox always uses the original link, independent of this choice.
    if (limited && prints.has(image) && width && devicePixelRatio > 2 && srcset) {
      const candidates = srcset.split(', ');
      const stop = candidates.findIndex(item => parseInt(item.split(' ')[1], 10) >= width * 2);
      if (stop >= 0) srcset = candidates.slice(0, stop + 1).join(', ');
    }
    // Set responsive candidates first so a narrow screen does not fetch the fallback too.
    if (srcset) image.setAttribute('srcset', srcset);
    if (src) image.setAttribute('src', src);
    image.removeAttribute('data-src');
    image.removeAttribute('data-srcset');
    image.removeAttribute('data-deferred-image');
  }
  // A long disconnection can exhaust the normal image retries. Leave
  // untouched spreads deferred and retry only failed prints on reconnect.
  window.addEventListener('online', () => {
    for (const image of prints) {
      if (!pending.has(image) && image.complete && !image.naturalWidth) image.src = image.src;
    }
  });
  if (!('IntersectionObserver' in window)) {
    images.forEach(image => load(image));
    return;
  }
  let heroSettled = !hero || hero.complete;
  function observe() {
    observer?.disconnect();
    printObserver?.disconnect();
    if (heroSettled && hero && !limited && window.performance?.getEntriesByName) {
      // Use the actual cover transfer on browsers without Network Information.
      // Exclude cached images, small transfers and time spent waiting for headers.
      const timing = performance.getEntriesByName(hero.currentSrc, 'resource').pop();
      if (timing?.transferSize && timing.encodedBodySize >= 65536) {
        const ms = timing.responseEnd - timing.responseStart;
        limited = ms > 0 && timing.encodedBodySize / ms < 320;
      }
    }
    const onApproach = entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        // Once a strip is in view, prepare its small thumbnails for a fast swipe.
        const strip = !saveData && entry.target.closest('[data-reel-scroll]');
        if (strip) {
          strip.querySelectorAll('img[data-deferred-image]').forEach(image => {
            image.loading = 'eager';
            load(image);
          });
        } else load(entry.target, entry.boundingClientRect.width);
      }
    };
    const margin = heroSettled ? 200 : 0;
    observer = new IntersectionObserver(onApproach, {rootMargin: margin+'px'});
    // Keep the cover first. Once it has loaded, get a head start on rapid
    // swipes without also prefetching albums, film strips or lightbox files.
    const ahead = heroSettled && !saveData ? Math.min(1800, Math.round(innerHeight * 1.5)) : margin;
    printObserver = new IntersectionObserver(onApproach, {rootMargin: ahead+'px 0px'});
    pending.forEach(image => (prints.has(image) ? printObserver : observer).observe(image));
  }
  function release() {
    if (heroSettled) return;
    heroSettled = true;
    observe();
  }
  observe();
  if (hero && !heroSettled) {
    hero.addEventListener('load', release, {once: true});
    hero.addEventListener('error', release, {once: true});
  }
  document.addEventListener('focusin', event => {
    if (!(event.target instanceof Element)) return;
    const link = event.target.closest('a');
    if (link) link.querySelectorAll('img[data-deferred-image]').forEach(image => load(image));
  });
  window.addEventListener('beforeprint', () => pending.forEach(image => load(image)));
})();
