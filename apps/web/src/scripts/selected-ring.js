(() => {
  function mount(root) {
    if (root.dataset.mounted) return;
    const photos = JSON.parse(root.querySelector('.ring-data').textContent);
    if (!photos.length) return;
    root.dataset.mounted = 'true';
    const find = selector => root.querySelector(selector);
    const stage = find('.ring-stage');
    const rail = find('.ring-pagination');
    const viewer = find('.ring-viewer');
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const count = photos.length;
    const wrap = value => ((value % count) + count) % count;
    const counter = i => String(i + 1).padStart(2, '0') + ' / ' + String(count).padStart(2, '0');
    let position = 0, target = 0, selected = -1;
    // Project a circle viewed from above and in front. Its nearest card is full size.
    const perspective = .32;
    const farScale = (1 - perspective) / (1 + perspective);
    const horizontalFactor = Math.sqrt(1 - perspective * perspective);
    const damping = 1 / 92; // per millisecond
    let frame = 0, previousTime = 0, velocity = 0;
    let radius = 0, stride = 1, backY = 0, rise = 0;
    let gesture = null, ignoreClick = false;
    let wheelStart = null, wheelTimer;
    const cards = [], markers = [];

    function openOriginal() {
      go(Math.round(position), true);
      updateOriginal();
      viewer.showModal();
      find('.ring-close').focus();
    }

    photos.forEach((photo, i) => {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'ring-card';
      const image = document.createElement('img');
      image.loading = 'lazy';
      image.decoding = 'async';
      image.src = photo.src;
      image.alt = '';
      image.draggable = false;
      card.append(image);
      card.addEventListener('click', () => {
        if (ignoreClick) return;
        if (i === selected) openOriginal();
        else choose(i);
      });
      stage.append(card);
      cards.push(card);

      const marker = document.createElement('button');
      marker.type = 'button';
      marker.setAttribute('aria-label', '选看《' + photo.title + '》');
      marker.addEventListener('click', () => choose(i));
      rail.append(marker);
      markers.push(marker);
    });

    function updateOriginal() {
      const photo = photos[selected];
      original.alt = photo.alt;
      original.src = photo.full;
      find('.ring-view-caption').textContent = photo.title + ' · ' + photo.city;
      find('.ring-view-number').textContent = counter(selected);
    }

    function paint() {
      cards.forEach((card, i) => {
        const angle = (i - position) * 2 * Math.PI / count;
        const side = Math.sin(angle);
        const facing = Math.cos(angle);
        const divisor = 1 - perspective * facing;
        const scale = (1 - perspective) / divisor;
        const depth = scale * (1 + facing) / 2;
        const x = radius * horizontalFactor * side / divisor;
        const y = backY + depth * rise;
        const defocus = Math.max(0, 1 - depth / .75);
        card.style.transform = 'translate(-50%,-50%) translate(' + x.toFixed(2) + 'px,' + y.toFixed(2)
          + 'px) perspective(900px) rotateY(' + (-44 * side).toFixed(2) + 'deg) scale(' + scale.toFixed(4) + ')';
        card.style.zIndex = String(Math.round(depth * 1000) + 1);
        card.style.setProperty('--shade', (.2 * (1 - depth)).toFixed(3));
        card.style.filter = defocus > 0 ? 'blur(' + (2.8 * defocus ** 1.5).toFixed(1) + 'px)' : 'none';
      });
      const active = wrap(Math.round(position));
      if (active === selected) return;
      selected = active;
      find('.ring-number').textContent = counter(active);
      find('.ring-name').textContent = photos[active].title;
      find('.ring-city').textContent = photos[active].city;
      cards.forEach((card, i) => {
        card.tabIndex = i === active ? 0 : -1;
        card.toggleAttribute('data-front', i === active);
        card.setAttribute('aria-label', (i === active ? '放大' : '选看') + '《' + photos[i].title + '》');
        if (i === active) markers[i].setAttribute('aria-current', 'true');
        else markers[i].removeAttribute('aria-current');
      });
      if (stage.contains(document.activeElement)) cards[active].focus({preventScroll:true});
    }

    function layout() {
      const width = stage.clientWidth;
      const cardWidth = Math.min(305, Math.max(width * .231, Math.min(width * .49, 226)));
      const cardHeight = cardWidth * .92;
      cards.forEach(card => {
        card.style.width = cardWidth + 'px';
        card.style.height = cardHeight + 'px';
      });
      radius = Math.max(width * .417, cardWidth * 1.6);
      // Keep a narrow strip of page visible between the nearest and farthest prints.
      const rowGap = cardWidth * .05;
      backY = -(cardHeight + rowGap) / 2;
      rise = cardHeight * (1 + farScale) / 2 + rowGap;
      const angleStep = 2 * Math.PI / count;
      stride = Math.max(72, radius * horizontalFactor * Math.sin(angleStep) / (1 - perspective * Math.cos(angleStep)));
      paint();
    }

    function stop() {
      cancelAnimationFrame(frame);
      frame = 0;
      previousTime = 0;
      velocity = 0;
      clearTimeout(wheelTimer);
      wheelStart = null;
    }

    function tick(now) {
      const dt = previousTime ? Math.min(now - previousTime, 48) : 16;
      previousTime = now;
      const offset = position - target;
      const carry = velocity + damping * offset;
      const decay = Math.exp(-damping * dt);
      position = target + (offset + carry * dt) * decay;
      velocity = (velocity - damping * carry * dt) * decay;
      if (Math.abs(target - position) < .002 && Math.abs(velocity) < .0001) {
        position = target;
        frame = 0;
        previousTime = 0;
      } else frame = requestAnimationFrame(tick);
      paint();
    }

    function go(next, instant = false, releaseSpeed = 0) {
      stop();
      target = next;
      if (instant || reduced.matches) {
        position = next;
        paint();
      } else {
        const remaining = next - position;
        if (releaseSpeed * remaining > 0)
          velocity = Math.sign(remaining) * Math.min(Math.abs(releaseSpeed), damping * Math.abs(remaining));
        frame = requestAnimationFrame(tick);
      }
    }

    function choose(index) {
      const distance = wrap(index - wrap(Math.round(position)) + count / 2) - count / 2;
      go(Math.round(position) + distance);
    }

    function step(direction) {
      go(Math.round(target) + direction, viewer.open);
      if (viewer.open) updateOriginal();
    }

    root.querySelectorAll('.ring-prev').forEach(button => button.addEventListener('click', () => step(-1)));
    root.querySelectorAll('.ring-next').forEach(button => button.addEventListener('click', () => step(1)));
    find('.ring-close').addEventListener('click', () => viewer.close());
    viewer.addEventListener('close', () => cards[selected].focus({preventScroll:true}));
    root.addEventListener('keydown', event => {
      if (!['ArrowLeft','ArrowRight'].includes(event.key) || event.altKey || event.metaKey || event.ctrlKey) return;
      event.preventDefault();
      step(event.key === 'ArrowRight' ? 1 : -1);
    });

    stage.addEventListener('pointerdown', event => {
      if (event.button !== 0 || !event.isPrimary) return;
      ignoreClick = false;
      stop();
      target = position;
      gesture = {id:event.pointerId, x:event.clientX, y:event.clientY, start:position, dragging:false,
        lastTime:event.timeStamp, speed:0};
    });
    stage.addEventListener('pointermove', event => {
      if (gesture?.id !== event.pointerId) return;
      const dx = event.clientX - gesture.x, dy = event.clientY - gesture.y;
      if (!gesture.dragging) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) < 6) return;
        if (Math.abs(dy) > Math.abs(dx)) { gesture = null; go(Math.round(position)); return; }
        gesture.dragging = true;
        ignoreClick = true;
        stage.setPointerCapture(event.pointerId);
        stage.classList.add('dragging');
      }
      const next = gesture.start - dx / stride;
      const dt = Math.max(1, event.timeStamp - gesture.lastTime);
      gesture.speed += ((next - position) / dt - gesture.speed) * (1 - Math.exp(-dt / 38));
      gesture.lastTime = event.timeStamp;
      position = next;
      paint();
    });
    function endDrag(event) {
      if (gesture?.id !== event.pointerId) return;
      // Touch transfers implicit capture from the card to the stage when a swipe begins.
      if (event.type === 'lostpointercapture' && event.target !== stage) return;
      const start = gesture.start, dragged = gesture.dragging;
      const speed = event.type === 'pointerup' && !reduced.matches
        ? gesture.speed * Math.exp(-Math.max(0, event.timeStamp - gesture.lastTime) / 55) : 0;
      gesture = null;
      stage.classList.remove('dragging');
      if (stage.hasPointerCapture(event.pointerId)) stage.releasePointerCapture(event.pointerId);
      if (dragged) {
        const distance = position - start;
        const limit = Math.min(1.25, Math.abs(distance) * .8);
        const coast = Math.max(-limit, Math.min(limit, speed * 135));
        let snap = Math.round(position + coast);
        if (event.type === 'pointerup' && snap === Math.round(start) && Math.abs(distance) > .19)
          snap += Math.sign(distance);
        go(snap, false, speed);
        setTimeout(() => { ignoreClick = false; }, 0);
      } else go(Math.round(position));
    }
    for (const type of ['pointerup','pointercancel','lostpointercapture']) stage.addEventListener(type, endDrag);
    stage.addEventListener('pointerleave', event => {
      if (event.pointerType === 'mouse' && gesture && !gesture.dragging) endDrag(event);
    });
    stage.addEventListener('wheel', event => {
      if (event.ctrlKey || gesture || (!event.shiftKey && Math.abs(event.deltaX) <= Math.abs(event.deltaY))) return;
      event.preventDefault();
      if (wheelStart === null) { stop(); wheelStart = position; }
      const delta = event.deltaX || event.deltaY;
      position += delta * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? stage.clientWidth : 1) / stride;
      paint();
      clearTimeout(wheelTimer);
      wheelTimer = setTimeout(() => {
        const moved = position - wheelStart;
        let snap = Math.round(position);
        if (snap === Math.round(wheelStart) && Math.abs(moved) > .19) snap += Math.sign(moved);
        go(snap);
      }, 125);
    }, {passive:false});

    const original = document.createElement('img');
    original.className = 'ring-original';
    original.decoding = 'async';
    find('[data-ring-original]').replaceWith(original);
    let touchOrigin;
    original.addEventListener('touchstart', e => {
      touchOrigin = e.touches.length === 1 ? [e.touches[0].clientX, e.touches[0].clientY] : null;
    }, {passive:true});
    original.addEventListener('touchcancel', () => { touchOrigin = null; });
    original.addEventListener('touchend', e => {
      if (!touchOrigin) return;
      const dx = e.changedTouches[0].clientX - touchOrigin[0], dy = e.changedTouches[0].clientY - touchOrigin[1];
      if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.4) step(dx < 0 ? 1 : -1);
      touchOrigin = null;
    }, {passive:true});
    new ResizeObserver(layout).observe(stage);
    layout();
    const treeLink = find('.ring-tree');
    treeLink.addEventListener('click', event => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey ||
          event.shiftKey || event.altKey || reduced.matches) return;
      event.preventDefault();
      if (document.body.classList.contains('ring-enter-exhibit')) return;
      document.body.classList.add('ring-enter-exhibit');
      setTimeout(() => location.assign(treeLink.href), 360);
    });
    window.addEventListener('pageshow', () => document.body.classList.remove('ring-enter-exhibit'));
  }
  const mountAll = () => document.querySelectorAll('[data-photo-ring]').forEach(mount);
  mountAll();
  document.addEventListener('astro:page-load', mountAll);
})();
