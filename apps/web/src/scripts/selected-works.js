import {bindPhotoDownload} from '../lib/photo-download-control';

function mountSelectedWorks(root) {
  if (!root || root.dataset.ready) return;
  const find = selector => root.querySelector(selector);
  const frames = [...root.querySelectorAll('.filmstrip-slide')];
  if (!frames.length) return;
  root.dataset.ready = 'true';

  const prints = frames.map(frame => frame.querySelector('.filmstrip-print'));
  const stage = find('.filmstrip-stage');
  const track = find('.filmstrip-track');
  const label = find('.selected-label');
  const viewer = find('.selected-viewer');
  const setDownload = bindPhotoDownload(viewer);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const total = frames.length;
  const pad = value => String(value).padStart(2, '0');
  let active = 0;
  let labelEffect;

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

  function writeLabel() {
    find('.selected-number').textContent = pad(active + 1) + ' / ' + pad(total);
    find('.selected-name').textContent = prints[active].dataset.title;
    find('.selected-city').textContent = prints[active].dataset.city;
  }

  function refreshLabel() {
    labelEffect?.cancel();
    if (reduced.matches || viewer.open || !label.animate) {
      writeLabel();
      return;
    }
    labelEffect = label.animate([{opacity: 1}, {opacity: 0, transform: 'translateY(-3px)'}],
      {duration: 100, easing: 'ease-in', fill: 'forwards'});
    labelEffect.onfinish = () => {
      labelEffect.cancel();
      writeLabel();
      labelEffect = label.animate([{opacity: 0, transform: 'translateY(4px)'}, {opacity: 1, transform: 'none'}],
        {duration: 160, easing: 'ease-out'});
    };
  }

  function step(direction) {
    if (total < 2) return;
    const restoreFocus = stage.contains(document.activeElement);
    active = (active + direction + total) % total;
    root.style.setProperty('--focus-ratio', frames[active].style.getPropertyValue('--photo-ratio'));
    frames.forEach((frame, index) => {
      const distance = (index - active + total) % total;
      let slot = distance <= total / 2 ? 'after' : 'before';
      if (distance === 0) slot = 'active';
      else if (distance === 1) slot = 'next';
      else if (distance === total - 1) slot = 'prev';
      frame.dataset.slot = slot;
      const print = prints[index];
      print.tabIndex = index === active ? 0 : -1;
      if (slot === 'before' || slot === 'after') print.setAttribute('aria-hidden', 'true');
      else print.removeAttribute('aria-hidden');
      print.setAttribute('aria-label', (index === active ? '放大' : '选看') + '《' + print.dataset.title + '》');
    });
    refreshLabel();
    if (viewer.open) updateOriginal();
    else if (restoreFocus) prints[active].focus({preventScroll: true});
  }

  let gesture = null;
  let suppressClick = false;
  stage.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0 || total < 2) return;
    suppressClick = false;
    gesture = {id: event.pointerId, x: event.clientX, y: event.clientY, time: event.timeStamp, dragging: false};
  });
  stage.addEventListener('pointermove', event => {
    if (gesture?.id !== event.pointerId) return;
    const dx = event.clientX - gesture.x;
    if (!gesture.dragging) {
      const dy = event.clientY - gesture.y;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 6) return;
      if (Math.abs(dy) > Math.abs(dx)) { gesture = null; return; }
      gesture.dragging = true;
      suppressClick = true;
      stage.setPointerCapture(event.pointerId);
      stage.classList.add('is-dragging');
    }
    // Drag a single composited track. The slide geometry stays in CSS.
    track.style.transform = 'translateX(' + dx + 'px)';
  });
  function endDrag(event) {
    if (gesture?.id !== event.pointerId) return;
    if (event.type === 'lostpointercapture' && event.target !== stage) return;
    const {x, time, dragging} = gesture;
    gesture = null;
    if (!dragging) return;
    stage.classList.remove('is-dragging');
    const dx = event.clientX - x;
    const fast = event.timeStamp - time < 280;
    if (event.type === 'pointerup' && Math.abs(dx) > (fast ? 20 : 48)) step(dx < 0 ? 1 : -1);
    track.style.removeProperty('transform');
    if (stage.hasPointerCapture(event.pointerId)) stage.releasePointerCapture(event.pointerId);
  }
  for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) stage.addEventListener(name, endDrag);
  stage.addEventListener('pointerleave', event => {
    if (gesture?.id === event.pointerId && !gesture.dragging) gesture = null;
  });

  // One switch per horizontal trackpad gesture, including its momentum tail.
  let wheelDistance = 0, wheelUsed = false, wheelTimer;
  stage.addEventListener('wheel', event => {
    if (event.ctrlKey || gesture || total < 2 || (!event.shiftKey && Math.abs(event.deltaX) <= Math.abs(event.deltaY))) return;
    event.preventDefault();
    clearTimeout(wheelTimer);
    wheelTimer = setTimeout(() => { wheelDistance = 0; wheelUsed = false; }, 180);
    if (wheelUsed) return;
    wheelDistance += (event.deltaX || event.deltaY) * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? stage.clientWidth : 1);
    if (Math.abs(wheelDistance) >= 26) {
      wheelUsed = true;
      step(Math.sign(wheelDistance));
    }
  }, {passive: false});

  prints.forEach((print, index) => print.addEventListener('click', event => {
    if (event.button !== 0 || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
    event.preventDefault();
    if (suppressClick && event.detail !== 0) return;
    if (index === active) {
      updateOriginal();
      viewer.showModal();
      find('.selected-close').focus();
    } else {
      const slot = frames[index].dataset.slot;
      if (slot === 'prev' || slot === 'next') step(slot === 'prev' ? -1 : 1);
    }
  }));
  for (const button of root.querySelectorAll('[data-step]')) {
    button.disabled = total < 2;
    button.addEventListener('click', () => step(Number(button.dataset.step)));
  }
  function onArrow(event) {
    if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    step(event.key === 'ArrowLeft' ? -1 : 1);
  }
  root.addEventListener('keydown', onArrow);
  document.addEventListener('keydown', event => {
    if (event.target !== document.body && event.target !== document.querySelector('main')) return;
    const bounds = stage.getBoundingClientRect();
    if (bounds.top < innerHeight / 2 && bounds.bottom > innerHeight / 2) onArrow(event);
  });

  find('.selected-close').addEventListener('click', () => viewer.close());
  viewer.addEventListener('close', () => prints[active].focus({preventScroll: true}));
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
