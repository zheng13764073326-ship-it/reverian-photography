import {bindPhotoDownload} from './photo-download-control';
import {selectFrames, selectWildFrames} from './collections';
import {resetImageRecovery} from './image-loading';

export function setupCollectionGallery(root: HTMLElement) {
  const wild = root.dataset.collection === 'wild';
  const flat = root.querySelector<HTMLElement>('[data-flat]')!;
  const frames = [...root.querySelectorAll<HTMLElement>('.collection-frame')].map(element => ({
    element, category: element.dataset.category!, featured: element.dataset.featured === 'true', seriesId: element.dataset.series
  }));
  const chapters = [...root.querySelectorAll<HTMLElement>('[data-chapter]')].map(element => ({
    element, id: element.dataset.chapter!, grid: element.querySelector<HTMLElement>('.collection-frames')!
  }));
  const chapterIds = chapters.map(chapter => chapter.id);
  const filters = [...root.querySelectorAll<HTMLButtonElement>('[data-filter]')];
  const count = root.querySelector<HTMLOutputElement>('.collection-count')!;
  const end = root.querySelector<HTMLElement>('[data-roll-end]')!;
  const empty = root.querySelector<HTMLElement>('.collection-empty')!;
  const dialog = root.querySelector<HTMLDialogElement>('.collection-viewer')!;
  const setDownload = bindPhotoDownload(dialog);
  const stage = root.querySelector<HTMLElement>('.collection-viewer-stage')!;
  const title = root.querySelector<HTMLElement>('#collection-viewer-title')!;
  const english = root.querySelector<HTMLElement>('[data-preview-english]')!;
  const detail = root.querySelector<HTMLElement>('[data-preview-detail]')!;
  const counter = root.querySelector<HTMLElement>('[data-preview-count]')!;
  const previous = root.querySelector<HTMLButtonElement>('[data-preview-prev]')!;
  const next = root.querySelector<HTMLButtonElement>('[data-preview-next]')!;
  let category = 'all', current = 0;
  let visible = frames, returnFocus: HTMLElement | null = null, previousOverflow = '';

  function update() {
    const chapterView = wild && category === 'living-portraits';
    visible = wild ? selectWildFrames(frames, category, chapterIds) : selectFrames(frames, category);
    visible.forEach(({element}, index) => {
      const number = element.querySelector('.plate-number');
      if (number) number.textContent = String(index+1).padStart(2,'0');
    });
    const shown = new Set(visible);
    frames.forEach(frame => {frame.element.hidden = !shown.has(frame);});
    flat.hidden = chapterView;
    for (const chapter of chapters) {
      const page = chapterView ? visible.filter(frame => frame.seriesId === chapter.id) : [];
      chapter.element.hidden = !page.length;
      if (page.length) chapter.grid.append(...page.map(frame => frame.element));
    }
    if (wild && !chapterView) flat.append(...visible.map(frame => frame.element));
    filters.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.filter === category)));
    const total = String(visible.length).padStart(2, '0');
    count.textContent = `${total} FRAMES`;
    empty.hidden = visible.length !== 0;
    end.textContent = `END OF ROLL // ${total} FRAMES`;
  }

  function readLocation() {
    const requested = new URL(location.href).searchParams.get('category');
    const value = wild && requested === 'portraits' ? 'living-portraits'
      : wild && requested === 'beneath' ? 'beneath-the-blue' : requested;
    category = filters.some(button => button.dataset.filter === value) ? value! : 'all';
    update();
  }
  filters.forEach(button => button.addEventListener('click', () => {
    if (category === button.dataset.filter) return;
    category = button.dataset.filter!;
    const url = new URL(location.href);
    if (category === 'all') url.searchParams.delete('category');
    else url.searchParams.set('category', category);
    history.pushState(null, '', url);
    update();
  }));
  window.addEventListener('popstate', () => {if (dialog.open) dialog.close(); readLocation();});
  readLocation();

  function clearPreview() {
    stage.querySelectorAll('img').forEach(resetImageRecovery);
    stage.replaceChildren();
  }
  function sizePreview() {
    if (!dialog.open || !visible[current]) return;
    const frame = visible[current].element;
    const ratio = Number(frame.dataset.width) / Number(frame.dataset.height);
    const style = getComputedStyle(dialog);
    const sideBySide = style.display === 'grid';
    const sidebar = root.querySelector<HTMLElement>('.collection-viewer-foot')!;
    const availableWidth = Math.max(1, dialog.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight)
      - (sideBySide ? sidebar.offsetWidth + parseFloat(style.columnGap) : 0));
    const head = root.querySelector<HTMLElement>('.collection-viewer-head')!.offsetHeight;
    const foot = sideBySide ? 0 : sidebar.offsetHeight;
    const availableHeight = Math.max(1, dialog.clientHeight - head - foot - parseFloat(style.paddingTop)
      - parseFloat(style.paddingBottom) - (sideBySide ? 1 : 2) * parseFloat(style.rowGap));
    const width = Math.min(availableWidth, availableHeight * ratio);
    stage.style.width = `${width}px`;
    stage.style.height = `${width / ratio}px`;
  }
  function present() {
    const frame = visible[current].element;
    clearPreview();
    const placeholder = frame.querySelector<HTMLElement>('.frame-placeholder');
    if (placeholder) stage.append(placeholder.cloneNode(true));
    const source = frame.querySelector<HTMLImageElement>('.collection-image');
    setDownload(source ? frame.dataset.full || source.currentSrc || source.src : undefined, frame.dataset.downloadCode);
    if (source) {
      const image = source.cloneNode(true) as HTMLImageElement;
      image.loading = 'eager';
      if (frame.dataset.full) {
        image.removeAttribute('srcset');
        image.removeAttribute('sizes');
        image.src = frame.dataset.full;
        image.dataset.fallbackSrc = source.src;
      }
      image.removeAttribute('data-image-state');
      image.setAttribute('aria-hidden', 'true');
      stage.append(image);
    }
    title.textContent = frame.dataset.title!;
    english.textContent = frame.dataset.english || '';
    english.hidden = !english.textContent;
    dialog.toggleAttribute('data-species', !english.hidden);
    detail.textContent = frame.dataset.detail || '';
    detail.hidden = !detail.textContent;
    stage.setAttribute('aria-label', `${frame.dataset.title}${source ? '' : ' · 未曝光胶片预览'}`);
    counter.textContent = `${String(current + 1).padStart(2, '0')} / ${String(visible.length).padStart(2, '0')}`;
    previous.disabled = current === 0;
    next.disabled = current === visible.length - 1;
    sizePreview();
  }
  frames.forEach(frame => frame.element.querySelector<HTMLButtonElement>('button')!.addEventListener('click', event => {
    current = visible.indexOf(frame);
    if (current < 0) return;
    returnFocus = event.currentTarget as HTMLElement;
    previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    dialog.showModal();
    present();
  }));
  root.querySelector('[data-preview-close]')!.addEventListener('click', () => dialog.close());
  previous.addEventListener('click', () => {if (current > 0) {current--; present();}});
  next.addEventListener('click', () => {if (current < visible.length - 1) {current++; present();}});
  dialog.addEventListener('keydown', event => {
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      if (event.key === 'ArrowLeft') previous.click(); else next.click();
    }
  });
  if (wild) {
    let start: {x: number; y: number} | undefined;
    stage.addEventListener('touchstart', event => {
      const touch = event.touches[0];
      start = event.touches.length === 1 ? {x:touch.clientX, y:touch.clientY} : undefined;
    }, {passive:true});
    stage.addEventListener('touchcancel', () => { start = undefined; });
    stage.addEventListener('touchend', event => {
      if (!start) return;
      const touch = event.changedTouches[0], dx = touch.clientX - start.x, dy = touch.clientY - start.y;
      start = undefined;
      if (Math.abs(dx) > 48 && Math.abs(dx) > 1.4 * Math.abs(dy)) (dx < 0 ? next : previous).click();
    }, {passive:true});
  }
  // Only a gesture entirely outside the paper closes it; dragging off a control does not.
  let backdropDown = false;
  function isBackdrop(event: PointerEvent | MouseEvent) {
    const rect = dialog.getBoundingClientRect();
    return event.target === dialog && (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom);
  }
  dialog.addEventListener('pointerdown', event => {backdropDown = isBackdrop(event);});
  dialog.addEventListener('click', event => {if (backdropDown && isBackdrop(event)) dialog.close(); backdropDown = false;});
  dialog.addEventListener('close', () => {
    clearPreview();
    document.body.style.overflow = previousOverflow;
    if (returnFocus?.isConnected && !returnFocus.closest('[hidden]')) returnFocus.focus({preventScroll:true});
  });
  window.addEventListener('resize', sizePreview);
}
