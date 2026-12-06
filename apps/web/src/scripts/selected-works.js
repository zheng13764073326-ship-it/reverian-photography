import {bindPhotoDownload} from '../lib/photo-download-control';

function mountSelectedWorks(root) {
  if (!root || root.dataset.ready) return;
  const find = selector => root.querySelector(selector);
  const prints = [...root.querySelectorAll('.selected-print')];
  if (!prints.length) return;
  root.dataset.ready = 'true';
  const viewer = find('.selected-viewer');
  const setDownload = bindPhotoDownload(viewer);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const total = prints.length;
  const pad = value => String(value).padStart(2, '0');
  let active = 0;
  let opener;

  const original = document.createElement('img');
  original.className = 'selected-original';
  original.decoding = 'async';
  find('[data-original]').replaceWith(original);

  function updateOriginal() {
    const print = prints[active];
    setDownload(print.href, print.dataset.downloadCode);
    const thumbnail = print.querySelector('img');
    original.alt = thumbnail.alt;
    if (thumbnail.complete && thumbnail.naturalWidth && thumbnail.currentSrc && !thumbnail.currentSrc.startsWith('data:')) {
      original.src = thumbnail.currentSrc;
      const full = new Image();
      full.src = print.href;
      void full.decode().then(() => {
        if (viewer.open && prints[active] === print) original.src = full.src;
      }).catch(() => {});
    } else original.src = print.href;
    find('.selected-view-caption').textContent = print.dataset.title + ' · ' + print.dataset.city;
    find('.selected-view-number').textContent = pad(active + 1) + ' / ' + pad(total);
  }

  function step(direction) {
    active = (active + direction + total) % total;
    if (viewer.open) updateOriginal();
    else prints[active].focus();
  }

  prints.forEach((print, index) => print.addEventListener('click', event => {
    if (event.button !== 0 || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
    event.preventDefault();
    opener = print;
    active = index;
    updateOriginal();
    viewer.showModal();
    find('.selected-close').focus();
  }));
  for (const button of root.querySelectorAll('[data-step]')) {
    button.disabled = total < 2;
    button.addEventListener('click', () => step(Number(button.dataset.step)));
  }
  function onArrow(event) {
    if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    if (!viewer.open) {
      const focused = prints.indexOf(event.target.closest('.selected-print'));
      if (focused < 0) {
        if (event.target !== document.body && event.target !== document.querySelector('main')) return;
        // With no print focused, enter the spread currently being read.
        const middle = innerHeight / 2;
        const spread = [...root.querySelectorAll('.selected-spread')].find(row => {
          const rect = row.getBoundingClientRect();
          return rect.top <= middle && rect.bottom >= middle;
        });
        if (!spread) return;
        event.preventDefault();
        spread.querySelector(event.key === 'ArrowLeft' ? '.selected-print:last-child' : '.selected-print').focus();
        return;
      }
      active = focused;
    }
    event.preventDefault();
    step(event.key === 'ArrowLeft' ? -1 : 1);
  }
  document.addEventListener('keydown', onArrow);
  find('.selected-close').addEventListener('click', () => viewer.close());
  viewer.addEventListener('close', () => {
    original.removeAttribute('src');
    opener?.focus({preventScroll: true});
  });
  let touchOrigin;
  original.addEventListener('touchstart', event => {
    touchOrigin = event.touches.length === 1 ? [event.touches[0].clientX, event.touches[0].clientY] : null;
  }, {passive: true});
  original.addEventListener('touchcancel', () => { touchOrigin = null; });
  original.addEventListener('touchend', event => {
    if (!touchOrigin) return;
    const dx = event.changedTouches[0].clientX - touchOrigin[0];
    const dy = event.changedTouches[0].clientY - touchOrigin[1];
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.4) step(dx < 0 ? 1 : -1);
    touchOrigin = null;
  }, {passive: true});

  const tree = find('.exhibit-pill');
  tree.addEventListener('click', event => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey ||
      event.shiftKey || event.altKey || reduced.matches) return;
    event.preventDefault();
    if (document.body.classList.contains('is-entering-exhibit')) return;
    document.body.classList.add('is-entering-exhibit');
    setTimeout(() => location.assign(tree.href), 360);
  });
  window.addEventListener('pageshow', () => document.body.classList.remove('is-entering-exhibit'));
}

mountSelectedWorks(document.getElementById('selected-works'));
