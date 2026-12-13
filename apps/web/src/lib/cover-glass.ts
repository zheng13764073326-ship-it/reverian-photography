// The anchor and its label stay in the DOM. Only the small piece of the cover
// behind the link is rendered in a canvas. CSS supplies the no-canvas treatment.
const clamp = (x: number, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, x));
const bell = (x: number) => Math.exp(-x * x);
const lead = (a: number, b: number, t: number) => a + (b - a) * t;
const density = () => Math.min(2, Math.max(1.5, window.devicePixelRatio || 1));
const margin = 26;
// A small catchment around the button includes the rays that enter through its curved rim.
function collect(hero: HTMLElement, layers: HTMLElement) {
  const parent = hero.getBoundingClientRect();
  const portrait = matchMedia('(max-width:800px) and (orientation:portrait)').matches;
  const results = [];
  for (const layer of layers.querySelectorAll<HTMLElement>('.cover-layer:not([data-preparing])')) {
    const photo = layer.querySelector<HTMLImageElement>('.cover-picture img');
    const preview = layer.querySelector<HTMLImageElement>('.cover-preview');
    const image = photo?.naturalWidth ? photo : preview;
    if (!image?.naturalWidth) continue;
    const view = image.getBoundingClientRect();
    if (view.width < 1 || view.height < 1) continue;
    const st = getComputedStyle(image),
      pos = st.objectPosition.split(' ').map((x) => parseFloat(x) * 0.01);
    const scale = (st.objectFit === 'contain' ? Math.min : Math.max)(
      view.width / image.naturalWidth,
      view.height / image.naturalHeight,
    );
    const w = image.naturalWidth * scale,
      h = image.naturalHeight * scale;
    results.push({
      image,
      w,
      h,
      x: view.left + (view.width - w) * pos[0],
      y: view.top + (view.height - h) * pos[1],
      opacity: +getComputedStyle(layer).opacity,
      shade: +layer.style.getPropertyValue('--shade'),
    });
  }
  return { parent, portrait, results };
}

function buffer() {
  return document.createElement('canvas').getContext('2d', { willReadFrequently: true });
}
export function setupCoverGlass(hero: HTMLElement) {
  const link = hero.querySelector<HTMLAnchorElement>('.cover-browse');
  const prism = link?.querySelector<HTMLElement>('.cover-prism');
  const scene = hero.querySelector<HTMLElement>('.cover-scene');
  if (!link || !prism || !scene || matchMedia('(forced-colors: active)').matches) return;
  const canvas = document.createElement('canvas');
  const front = canvas.getContext('2d'),
    src = buffer(),
    frost = buffer();
  if (!front || !src || !frost) return;
  const el = link,
    outer = prism,
    layers = scene,
    ctx = front,
    raw = src,
    soft = frost;
  outer.append(canvas);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const blurOK = 'filter' in soft;
  const events = new AbortController();
  const { signal } = events;
  let W = 0,
    H = 0,
    w = 0,
    h = 0,
    sx = 1,
    sy = 1,
    stride = 0,
    valid = false;
  let field: Float32Array, pixels: ImageData, ground: Uint8ClampedArray, blurred: Uint8ClampedArray;
  let fromX = 0.28,
    fromY = 0.12,
    toX = 0.28,
    toY = 0.12,
    hot = 0,
    nextHot = 0;
  let live: { x: number; y: number; start: number }[] = [];
  let frame = 0,
    changed = true,
    lastPhoto = -Infinity,
    wake = 0,
    visible = true,
    depart = 0;
  function redraw() {
    clearTimeout(wake);
    if (!frame && visible && !document.hidden && !signal.aborted) frame = requestAnimationFrame(tick);
  }
  function refresh() {
    changed = true;
    redraw();
  }
  function focus(x: number, y: number, amt: number) {
    toX = clamp(x);
    toY = clamp(y);
    nextHot = amt;
    el.style.setProperty('--glass-bloom', String(amt * 0.54));
    redraw();
  }
  function point(ev: PointerEvent): [number, number] {
    const rect = el.getBoundingClientRect();
    return [(ev.clientX - rect.left) / rect.width, (ev.clientY - rect.top) / rect.height];
  }
  function rest() {
    focus(0.28, 0.12, 0);
  }
  function wave(x: number, y: number) {
    if (reduced.matches || !valid) return;
    live.unshift({ x: x * w, y: y * h, start: performance.now() });
    live.length = Math.min(2, live.length);
    redraw();
  }
  el.addEventListener(
    'pointermove',
    (e) => {
      if (e.pointerType !== 'touch' && !reduced.matches) focus(...point(e), 1);
    },
    { passive: true, signal },
  );
  el.addEventListener(
    'pointerdown',
    (e) => {
      if (e.button !== 0 || reduced.matches) return;
      const p = point(e);
      focus(...p, 1);
      wave(...p);
    },
    { passive: true, signal },
  );
  el.addEventListener('pointerleave', rest, { signal });
  el.addEventListener('pointercancel', rest, { signal });
  el.addEventListener(
    'pointerup',
    (e) => {
      if (e.pointerType !== 'mouse') rest();
    },
    { passive: true, signal },
  );
  // Give quick taps time to show the first crest. Native keyboard navigation,
  // long presses, modified clicks and reduced-motion navigation stay immediate.
  el.addEventListener(
    'click',
    (e) => {
      if (
        !e.isTrusted ||
        e.defaultPrevented ||
        !e.detail ||
        e.button ||
        e.ctrlKey ||
        e.metaKey ||
        e.altKey ||
        e.shiftKey ||
        reduced.matches ||
        !live.length ||
        el.target ||
        el.hasAttribute('download') ||
        el.origin !== location.origin
      )
        return;
      const delay = 245 - (performance.now() - live[0].start);
      if (delay <= 0) return;
      e.preventDefault();
      if (!depart)
        depart = window.setTimeout(() => {
          depart = 0;
          location.assign(el.href);
        }, delay);
    },
    { signal },
  );
  // Evaluate the optical profile once per layout. Angles use a glass IOR of 1.51.
  function polar() {
    W = canvas.width = Math.round(w * density());
    H = canvas.height = Math.round(h * density());
    sx = W / w;
    sy = H / h;
    stride = raw.canvas.width = soft.canvas.width = w + margin * 2;
    raw.canvas.height = soft.canvas.height = h + margin * 2;
    pixels = ctx.createImageData(W, H);
    field = new Float32Array(W * H * 9);
    const R = h / 2,
      roll = R * 0.435;
    // Each pixel stores its sample location, edge blend, highlights, shade,
    // two dispersion offsets and two weights for the moving reflection.
    let k = 0;
    for (let row = 0; row < H; row++)
      for (let col = 0; col < W; col++) {
        const x = (col + 0.5) / sx,
          y = (row + 0.5) / sy;
        const px = x - clamp(x, R, w - R),
          py = y - R,
          len = Math.hypot(px, py);
        const nx = px / (len || 1),
          ny = py / (len || 1);
        const d = clamp(R - len, 0, R),
          u = x / w,
          v = y / h;
        const bevel = Math.max(0, 1 - d / roll);
        const sint = 0.987 * Math.pow(bevel, 1.74);
        const bend = Math.tan(Math.asin(sint) - Math.asin(sint / 1.51)) * (R * 0.78);
        const edge = bell(d / 5.6),
          incidence = nx * -0.57 + ny * -0.822;
        const patch = bell(u * 3.6 - 0.41) + 0.85 * bell((1 - u) * 4.9 - 0.33);
        const air = 0.5 + 0.5 * Math.sin(u * 9.1 + v * 1.6 + 0.54);
        const spec = Math.pow(Math.abs(incidence), 9);
        const caustic = bell((d - 3.6) / 1.67) * (0.03 + spec * 0.245 + 0.076 * (1 - air));
        const hair =
          bell((d - 0.57) / 0.73) * (0.125 + 0.28 * air + 0.35 * spec + 0.208 * patch + 0.12 * incidence);
        const fresnel =
          0.08 * edge * (incidence + 0.6) + Math.pow(1 - Math.sqrt(1 - sint * sint), 3) * 0.36;
        const veil =
          0.069 * bell((v - 0.08) / 0.53) * (0.58 + 0.46 * air) +
          0.041 * bell((u + v * 0.36 - 0.18) / 0.23) +
          0.031 * bell((u + v * 0.17 - 0.94) / 0.34);
        field[k++] = x + margin - (x - w * 0.5) * 0.027 - nx * (bend + 1.1 * edge) - 0.5;
        field[k++] = y + margin - (y - h * 0.5) * 0.085 - ny * (bend + 1.1 * edge) - 0.5;
        field[k++] = clamp(edge * 0.88 + bevel * 0.17);
        field[k++] = clamp(hair + fresnel + caustic + veil + 0.017);
        field[k++] = 1 - bell((d - 2.15) / 1.2) * 0.24;
        field[k++] = nx * (0.83 * bevel);
        field[k++] = ny * (0.83 * bevel);
        field[k++] = edge;
        field[k++] = 0.46 * bell((v - 0.02) / 0.23) + 0.22 * bell((v - 1.03) / 0.17);
      }
  }

  function sample(state: ReturnType<typeof collect>) {
    if (!state.results.length) return;
    const box = el.getBoundingClientRect();
    if (!box.width || !el.offsetWidth || !el.offsetHeight) return;
    if (w !== el.offsetWidth || h !== el.offsetHeight || W !== Math.round(w * density())) {
      w = el.offsetWidth;
      h = el.offsetHeight;
      polar();
    }
    const { parent, portrait } = state;
    const x0 = box.left - margin,
      y0 = box.top - margin;
    raw.setTransform(1, 0, 0, 1, 0, 0);
    raw.fillStyle = '#16211e';
    raw.fillRect(0, 0, stride, raw.canvas.height);
    for (const f of state.results) {
      raw.globalAlpha = f.opacity;
      raw.drawImage(f.image, f.x - x0, f.y - y0, f.w, f.h);
    }
    raw.globalAlpha = 1;
    const shade = state.results.reduce((v, f) => lead(v, f.shade, f.opacity), state.results[0].shade);
    const y = parent.top - y0,
      x = parent.left - x0;
    function wash(g: CanvasGradient) {
      raw.fillStyle = g;
      raw.fillRect(0, 0, stride, raw.canvas.height);
    }
    let grad = raw.createLinearGradient(0, y, 0, y + parent.height);
    if (portrait) {
      grad.addColorStop(0, '#08130d8c');
      grad.addColorStop(0.35, '#08130d00');
      grad.addColorStop(0.77, 'rgba(6,17,10,' + (shade + 0.08) + ')');
      grad.addColorStop(1, '#08130d59');
      wash(grad);
    } else {
      grad.addColorStop(0, '#07100c99');
      grad.addColorStop(0.23, '#07100c00');
      grad.addColorStop(0.55, '#07100c00');
      grad.addColorStop(1, '#07100c44');
      wash(grad);
      grad = raw.createLinearGradient(x, 0, x + parent.width, 0);
      grad.addColorStop(0, 'rgba(7,18,12,' + shade + ')');
      grad.addColorStop(0.72, '#07120c00');
      wash(grad);
    }
    soft.clearRect(0, 0, stride, soft.canvas.height);
    soft.filter = 'blur(2.7px)';
    soft.drawImage(raw.canvas, 0, 0);
    soft.filter = 'none';
    ground = raw.getImageData(0, 0, stride, raw.canvas.height).data;
    blurred = soft.getImageData(0, 0, stride, raw.canvas.height).data;
    if (!blurOK) boxFilter();
    valid = true;
  }
  function boxFilter() {
    const temp = new Uint8ClampedArray(blurred.length);
    for (let j = 16; j < blurred.length - 16; j++) {
      temp[j] = 0.2 * (blurred[j] + blurred[j - 8] + blurred[j + 8] + blurred[j - 16] + blurred[j + 16]);
    }
    for (let j = stride * 16; j < blurred.length - stride * 16; j++) {
      blurred[j] =
        0.2 *
        (temp[j] +
          temp[j - stride * 8] +
          temp[j + stride * 8] +
          temp[j - stride * 16] +
          temp[j + stride * 16]);
    }
  }
  function paint(t: number, fresh: boolean) {
    if (!valid) return false;
    if (reduced.matches) live.length = 0;
    const awake =
      live.length > 0 || Math.abs(toX - fromX) + Math.abs(toY - fromY) + Math.abs(nextHot - hot) > 0.003;
    if (!awake && !fresh) return false;
    fromX += 0.26 * (toX - fromX);
    fromY += 0.26 * (toY - fromY);
    hot += 0.28 * (nextHot - hot);
    outer.style.setProperty('--glass-x', (100 * fromX).toFixed(2) + '%');
    outer.style.setProperty('--glass-y', (100 * fromY).toFixed(2) + '%');
    live = live.filter((v) => t - v.start < 795);
    const waves = live.map((wave) => {
      const age = clamp((t - wave.start) / 795);
      return {
        x: wave.x,
        y: wave.y,
        r: w * 0.99 * (1 - (1 - age) ** 1.66),
        width: 4.6 + 6.3 * age,
        power: clamp(age * 23) * (1 - age) ** 1.15,
      };
    });
    const output = pixels.data,
      tx = fromX * w,
      ty = fromY * h;
    let i = 0,
      j = 0;
    for (let row = 0; row < H; row++)
      for (let col = 0; col < W; col++) {
        const x = (col + 0.5) / sx,
          y = (row + 0.5) / sy;
        let xx = field[i++],
          yy = field[i++],
          edge = field[i++],
          shine = field[i++],
          shadow = field[i++];
        const cx = field[i++],
          cy = field[i++],
          rim = field[i++],
          stripe = field[i++];
        if (hot > 0.001) {
          const k = hot * bell((x - tx) / (w * 0.21));
          shine += k * (0.286 * rim + 0.148 * stripe);
          xx += (tx - x) * 0.038 * k;
          yy += (ty - y) * 0.051 * k;
        }
        for (const wave of waves) {
          const vx = x - wave.x,
            vy = y - wave.y,
            r = Math.sqrt(vx * vx + vy * vy) || 0.001;
          const phase = (r - wave.r) / wave.width;
          if (phase > 3.4 || phase < -5) continue;
          const crest = bell(phase),
            trough = bell((phase + 2.15) * 1.04),
            gain = wave.power * Math.min(1, r * 0.23);
          const slope = gain * (phase * crest - (phase + 2.15) * trough * 0.38);
          const bend = (16 * slope + 2.8 * gain * (crest - trough * 0.35)) / r;
          xx += vx * bend;
          yy += vy * bend;
          edge = clamp(edge + 0.31 * gain * crest);
          shine += slope * 0.42 + (0.085 * crest + 0.029 * trough) * gain;
        }
        const rx = xx | 0,
          ry = yy | 0,
          a = xx - rx,
          b = yy - ry;
        const n = (ry * stride + rx) * 4,
          m = n + stride * 4;
        const lum = blurred[n] * 0.27 + blurred[n + 1] * 0.6 + blurred[n + 2] * 0.13;
        const factor = (0.92 - 0.32 * clamp((lum - 42) / 136)) * (1 - (0.11 * y) / h);
        const alpha = lead(factor, 1.05, edge) * shadow * (1 - 0.42 * shine);
        const glint = shine * 246;
        for (let rgb = 0; rgb < 3; rgb++) {
          const value = lead(
            lead(blurred[n + rgb], blurred[n + 4 + rgb], a),
            lead(blurred[m + rgb], blurred[m + 4 + rgb], a),
            b,
          );
          const index =
            (((yy + 0.5 + cy * (rgb - 1)) | 0) * stride + ((xx + 0.5 + cx * (rgb - 1)) | 0)) * 4;
          const rawValue = ground[index + rgb];
          const light = lead(value + 0.095 * (value - lum), rawValue, edge);
          output[j++] = light * alpha + glint * (1 - rgb * 0.018) + (rgb === 1 ? 9 : 7);
        }
        output[j++] = 255;
      }
    ctx.putImageData(pixels, 0, 0);
    outer.classList.add('optical');
    return awake;
  }

  function tick(t: number) {
    frame = 0;
    if (!visible || document.hidden || signal.aborted) return;
    const playing = hero.hasAttribute('data-playing');
    const fading = layers.querySelectorAll('.cover-layer:not([data-preparing])').length > 1;
    const fresh = changed || t - lastPhoto > (fading ? 27 : 105);
    try {
      if (fresh) {
        sample(collect(hero, layers));
        lastPhoto = t;
        changed = false;
      }
      const animate = paint(t, fresh);
      if (fading || animate) redraw();
      else if (playing) wake = window.setTimeout(redraw, 121);
    } catch {
      // An unreadable remote image must never disable the album link.
      dispose();
    }
  }
  const resize = new ResizeObserver(refresh);
  resize.observe(el);
  resize.observe(hero);
  const watch = new MutationObserver(refresh);
  watch.observe(hero, { attributes: true, attributeFilter: ['data-playing'] });
  watch.observe(layers, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: ['data-preparing', 'aria-hidden'],
  });
  const visibility = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible) refresh();
    else pause();
  });
  visibility.observe(el);
  function pause() {
    cancelAnimationFrame(frame);
    clearTimeout(wake);
    clearTimeout(depart);
    frame = depart = 0;
    live = [];
    toX = fromX = 0.28;
    toY = fromY = 0.12;
    hot = nextHot = 0;
    el.style.removeProperty('--glass-bloom');
  }
  function dispose() {
    events.abort();
    pause();
    watch.disconnect();
    resize.disconnect();
    visibility.disconnect();
    outer.classList.remove('optical');
    canvas.remove();
  }
  hero.addEventListener('load', refresh, { capture: true, signal });
  window.addEventListener(
    'scroll',
    () => {
      if (visible) refresh();
    },
    { passive: true, signal },
  );
  window.addEventListener('resize', refresh, { passive: true, signal });
  reduced.addEventListener(
    'change',
    () => {
      rest();
      refresh();
    },
    { signal },
  );
  document.addEventListener(
    'visibilitychange',
    () => {
      if (document.hidden) pause();
      else refresh();
    },
    { signal },
  );
  window.addEventListener(
    'pagehide',
    (e) => {
      if (e.persisted) pause();
      else dispose();
    },
    { signal },
  );
  window.addEventListener('pageshow', refresh, { signal });
  document.fonts.ready.then(refresh);
  refresh();
}
