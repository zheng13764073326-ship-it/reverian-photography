/** Keep the last screen of prints in place while the paper rises behind it. */
export function setupArchiveMotion() {
  const opening = document.querySelector<HTMLElement>('.home-opening');
  const works = opening?.querySelector<HTMLElement>('#selected-works');
  const gallery = works?.querySelector<HTMLElement>('.selected-hang');
  const wipe = opening?.querySelector<HTMLElement>('.archive-wipe');
  const header = document.querySelector<HTMLElement>('.home-header');
  if (!opening || !works || !gallery || !header) return;

  const compact = matchMedia('(max-width: 800px)');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const controller = new AbortController();
  const {signal} = controller;
  let start = 0, height = 0, travel = 0, bar = 0, depth = 0;
  let frame = 0, previous = -1;
  const labels = Array.from(gallery.querySelectorAll<HTMLElement>('figcaption > span'),
    node => ({node, fromBottom: 0, height: 0}));

  const paint = () => {
    frame = 0;
    const offset = window.scrollY - start;
    // Leave the final spread on solid dark paper before the archive rises behind it.
    const rest = Math.min(72, travel * .22);
    const progress = travel ? Math.min(1, Math.max(0, (offset - rest) / (travel - rest))) : 0;
    // The lower edge follows the document, the upper edge crosses one viewport.
    const distance = Math.min(travel, Math.max(0, offset));
    const expansion = height * progress - distance;
    const edge = height - offset - expansion;
    header.classList.toggle('over-cover', edge > bar * .75);
    if (!wipe || previous === distance) return;
    previous = distance;
    const scale = 1 - depth * progress;
    // Compensate for document scroll while the last spread is still resting.
    wipe.style.scale = distance ? '1 ' + (1 + expansion / travel) : '';
    gallery.style.scale = progress ? String(scale) : '';

    // Map the moving edge back into the unscaled gallery. Only the ink changes.
    const rise = height * (.5 + (.5 - edge / height) / scale);
    for (const {node, fromBottom, height: line} of labels) {
      const cut = fromBottom - rise;
      node.toggleAttribute('data-paper', cut <= 0);
      if (cut > 0 && cut < line) {
        node.toggleAttribute('data-crossing', true);
        node.style.setProperty('--ink-cut', cut + 'px');
      } else if (node.hasAttribute('data-crossing')) {
        node.removeAttribute('data-crossing');
        node.style.removeProperty('--ink-cut');
      }
    }
  };

  const measure = () => {
    if (signal.aborted) return;
    cancelAnimationFrame(frame);
    height = window.innerHeight;
    bar = header.offsetHeight;
    const enabled = !!wipe && !reduce.matches && height >= 500 && CSS.supports('scale', '1');
    opening.toggleAttribute('data-wipe', enabled);
    travel = wipe?.offsetHeight ?? 0;
    start = opening.getBoundingClientRect().bottom + window.scrollY - travel - height;
    depth = compact.matches ? .035 : .08;
    // Cache layout coordinates without including the hero or gallery transforms.
    const worksHeight = works.offsetHeight;
    for (const label of labels) {
      let top = 0;
      for (let el: HTMLElement | null = label.node; el && el !== works; el = el.offsetParent as HTMLElement | null) {
        top += el.offsetTop;
      }
      label.fromBottom = worksHeight - top;
      label.height = label.node.offsetHeight;
    }
    // A negative sticky inset allows every row to scroll past before pinning.
    works.style.top = enabled ? height - worksHeight + 'px' : '';
    gallery.style.transformOrigin = enabled ? '50% calc(100% - ' + height / 2 + 'px)' : '';
    previous = -1;
    paint();
  };
  const observer = new ResizeObserver(measure);
  observer.observe(opening);
  observer.observe(header);
  window.addEventListener('scroll', () => {
    if (!frame) frame = requestAnimationFrame(paint);
  }, {passive: true, signal});
  window.addEventListener('resize', measure, {passive: true, signal});
  window.addEventListener('pageshow', measure, {signal});
  reduce.addEventListener('change', measure, {signal});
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
