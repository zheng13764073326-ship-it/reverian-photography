/** Let the last prints settle behind the incoming archive, driven by document scroll. */
export function setupArchiveMotion() {
  const opening = document.querySelector<HTMLElement>('.home-opening');
  const gallery = opening?.querySelector<HTMLElement>('.selected-hang');
  const closing = gallery?.querySelector<HTMLElement>('[data-layout="closing"]');
  const last = closing?.querySelector<HTMLElement>('.selected-print:last-child');
  const header = document.querySelector<HTMLElement>('.home-header');
  if (!opening || !gallery || !header) return;
  const anchor = document.getElementById('albums');
  const sheet = anchor?.querySelector<HTMLElement>('.archive-sheet');
  const compact = matchMedia('(max-width: 800px)');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const controller = new AbortController();
  const {signal} = controller;
  let bottom = 0, height = 0, bar = 0, lift = 0, distance = 1;
  let gutter = 0, halfPrint = 0, settle = 0, depth = 0;
  let frame = 0, previous = -1;

  const paint = () => {
    frame = 0;
    const edge = bottom - window.scrollY;
    const t = depth ? Math.min(1, Math.max(0, (height - edge) / distance)) : 0;
    const raised = lift * t * t * (3 - 2 * t);
    const paperTop = edge - raised;
    header.classList.toggle('over-cover', paperTop > bar * .75);
    if (previous === t || !sheet) return;
    previous = t;
    sheet.style.translate = lift > raised ? '0 ' + (lift - raised) + 'px' : '';

    // Ease into a short hold as the closing row reaches the top. The paper
    // keeps moving; the photos recede around the centre of the last print.
    const delta = distance * t + raised - settle;
    const soft = Math.max(1, Math.min(80, height * .085));
    const hold = delta >= soft ? delta : Math.max(0, delta + soft) ** 2 / (4 * soft);
    const shrink = depth * t;
    gallery.style.translate = t ? '0 ' + (hold - raised) + 'px' : '';
    gallery.style.scale = t ? String(1 - shrink) : '';
    // Fade only the final line of captions before the paper touches the type.
    const clearance = gutter + halfPrint * shrink - hold;
    const opacity = Math.min(1, Math.max(0, (clearance - 6) / Math.min(42, gutter - 10)));
    closing?.style.setProperty('--caption-opacity', t && opacity < 1 ? String(opacity) : '');
  };
  const measure = () => {
    if (signal.aborted) return;
    cancelAnimationFrame(frame);
    bottom = opening.getBoundingClientRect().bottom + window.scrollY;
    height = window.innerHeight;
    bar = header.offsetHeight;
    const enabled = sheet && last && !reduce.matches && height >= 500 && CSS.supports('scale', '1');
    depth = enabled ? (compact.matches ? .035 : .08) : 0;
    // The archive moves as one layer over 65vh. On touch screens it follows
    // the finger at native speed, without any additional translation.
    lift = enabled && !compact.matches ? Math.max(0, height - bar - .65 * height) : 0;
    distance = Math.max(1, height - bar - lift);
    gutter = parseFloat(getComputedStyle(gallery).paddingBottom);
    halfPrint = (last?.offsetHeight ?? 0) / 2;
    // Keep the preceding row's caption behind the nav during the hold.
    const gap = compact.matches ? 12 : Math.min(48, height * .05);
    settle = Math.max(height * .18, height - bar - gutter - 2 * halfPrint - gap);
    gallery.style.transformOrigin = enabled ? '50% calc(100% - ' + (gutter + halfPrint) + 'px)' : '';
    if (anchor) anchor.style.marginTop = lift ? -lift + 'px' : '';
    previous = -1;
    paint();
  };
  // Tabbing back from the archive can focus a print behind the sheet.
  closing?.addEventListener('focusin', event => {
    const target = event.target;
    if (!depth || !sheet || !(target instanceof HTMLElement) || !target.matches('.selected-print:focus-visible')) return;
    if (event.relatedTarget instanceof Element && event.relatedTarget.closest('dialog')) return;
    if (target.getBoundingClientRect().bottom > sheet.getBoundingClientRect().top - 6) {
      window.scrollTo({top: bottom - height + settle * .45, behavior: 'instant'});
    }
  }, {signal});
  const observer = new ResizeObserver(measure);
  observer.observe(opening);
  observer.observe(header);
  if (last) observer.observe(last);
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
