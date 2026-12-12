import {localizedText} from '../lib/localized-text';
import {makeLens} from './hk-glass.js';
import sheets from '../styles/hk-field.css?raw';

const tag = 'hk-field-recording';
const backgrounds = ['01', '02', '03'].map((n) => '/images/hkg-night/' + n + '.webp');
// 512 peaks sampled from the original 89.28 s airport recording.
const values = [
  108, 98, 98, 95, 109, 99, 103, 95, 84, 67, 62, 141, 167, 151, 145, 178, 176, 206, 211, 212, 200, 218, 158,
  100, 179, 136, 160, 121, 109, 194, 207, 200, 154, 126, 216, 219, 199, 169, 93, 47, 35, 45, 43, 70, 177, 139,
  80, 89, 46, 39, 40, 72, 77, 65, 55, 53, 173, 222, 165, 205, 210, 211, 188, 165, 170, 153, 156, 187, 165, 208,
  155, 123, 139, 89, 185, 227, 118, 174, 114, 91, 45, 32, 52, 38, 173, 212, 223, 206, 147, 154, 150, 161, 222,
  180, 167, 188, 127, 207, 203, 169, 186, 60, 142, 127, 45, 80, 162, 172, 125, 61, 46, 87, 121, 135, 177, 206,
  153, 189, 161, 104, 108, 176, 138, 45, 92, 168, 178, 182, 191, 203, 209, 208, 203, 210, 203, 168, 102, 70, 58,
  40, 36, 38, 40, 36, 37, 31, 30, 36, 35, 37, 41, 107, 192, 159, 146, 131, 143, 182, 183, 209, 190, 255, 255,
  192, 125, 117, 138, 165, 128, 172, 112, 98, 184, 196, 182, 207, 188, 208, 174, 146, 106, 71, 112, 124, 152,
  171, 182, 144, 117, 97, 84, 54, 146, 141, 105, 125, 80, 193, 215, 202, 191, 182, 196, 207, 187, 196, 173, 108,
  152, 114, 89, 58, 81, 108, 142, 192, 218, 125, 183, 190, 172, 161, 82, 54, 47, 111, 161, 154, 172, 153, 165,
  160, 169, 189, 198, 175, 179, 163, 202, 185, 165, 89, 155, 207, 146, 135, 57, 165, 173, 121, 36, 31, 29, 33,
  64, 141, 181, 165, 201, 161, 151, 141, 202, 130, 74, 151, 129, 144, 209, 186, 112, 107, 152, 178, 187, 202,
  181, 162, 167, 84, 40, 39, 32, 30, 25, 28, 67, 197, 185, 192, 195, 90, 172, 207, 201, 130, 182, 178, 142, 181,
  178, 142, 170, 78, 63, 48, 126, 186, 155, 169, 205, 174, 178, 138, 147, 105, 177, 205, 162, 85, 73, 170, 133,
  69, 53, 131, 196, 173, 159, 182, 139, 182, 152, 164, 187, 172, 187, 185, 114, 59, 125, 146, 81, 49, 45, 137,
  168, 206, 214, 196, 167, 181, 172, 175, 182, 174, 188, 222, 206, 203, 175, 110, 54, 102, 103, 178, 139, 174,
  129, 140, 169, 183, 175, 166, 167, 172, 163, 167, 138, 164, 133, 68, 53, 108, 190, 186, 167, 234, 219, 195,
  181, 159, 128, 96, 179, 149, 90, 63, 145, 140, 72, 51, 126, 141, 149, 126, 210, 184, 172, 156, 112, 133, 92,
  205, 210, 168, 93, 138, 154, 71, 53, 63, 154, 202, 205, 194, 168, 180, 173, 183, 173, 146, 171, 157, 182, 163,
  167, 170, 108, 75, 102, 141, 189, 193, 191, 196, 170, 158, 133, 190, 183, 159, 187, 193, 183, 182, 189, 193,
  199, 194, 181, 180, 141, 93, 77, 81, 111, 133, 155, 175, 159, 175, 159, 156, 163, 130, 99, 175, 176, 182, 181,
  161, 155, 145, 150, 137, 103, 83, 132, 168, 159, 210, 190, 198, 156, 176, 214, 178, 208, 143, 176, 189, 187,
  184, 187, 176, 188, 178, 210, 211, 220, 163,
];

class HongKongRecording extends HTMLElement {
  connectedCallback() {
    if (this.dispose) return;
    const root = this.shadowRoot || this.attachShadow({mode: 'open'});
    const style = document.createElement('style');
    style.textContent = sheets;
    root.replaceChildren(style, this.querySelector('template').content.cloneNode(true));
    const $ = (s) => root.querySelector(s),
      all = (s) => Array.from(root.querySelectorAll(s));
    const sc = $('.scene'),
      player = $('.player'),
      a = this.querySelector('audio'),
      play = $('.play'),
      loop = $('.loop'),
      pos = $('.position'),
      seek = $('.seek'),
      volume = $('.loudness'),
      speaker = $('.speaker'),
      mute = $('.mutebtn'),
      popup = $('.volume-pop'),
      switches = all('.switch'),
      back = Array.from({length: 2}, () => {
        const img = new Image();
        img.className = 'photo';
        img.alt = '';
        img.decoding = 'async';
        img.draggable = false;
        return $('.stage').appendChild(img);
      }),
      hidden = $('.hide'),
      fs = $('.fullscreen');
    const reflections = all('.spill div');
    const reduced = matchMedia('(prefers-reduced-motion: reduce)'),
      events = new AbortController();
    const watch = (el, t, f) => el.addEventListener(t, f, {signal: events.signal});
    const lens = makeLens(root, sc, player, $('.lens'), reduced);
    const label = (el, txt) => {
      const translated = localizedText(txt);
      el.setAttribute('aria-label', translated);
      el.title = translated;
    };
    const clamp = (v, l = 0, h = 1) => Math.min(Math.max(l, v), h);
    const fmt = (v) => [Math.floor(v / 60), Math.floor(v % 60)].map((t) => ('0' + t).slice(-2)).join(':');
    let toastTimer,
      now = -1,
      queued = null,
      pending = false,
      sceneStep = 0,
      prev = 0,
      imageReq = 0,
      gesture = null,
      volBefore = 1;
    function toast(msg) {
      const out = $('.toast');
      out.textContent = localizedText(msg);
      out.hidden = false;
      clearTimeout(toastTimer);
      toastTimer = setTimeout(() => (out.hidden = true), 2300);
    }
    const photos = backgrounds.map((src, i) => {
      const img = new Image();
      img.decoding = 'async';
      img.fetchPriority = i === 1 ? 'high' : 'low';
      img.src = src;
      switches[i].style.backgroundImage = 'url("' + src + '")';
      return img;
    });
    const change = async (idx) => {
      if (pending) {
        queued = idx;
        return;
      }
      if (idx === now) return;
      const done = () => {
        pending = false;
        const target = queued;
        queued = null;
        if (target != null && target !== now) change(target);
      };
      const id = ++imageReq;
      let original = back[prev],
        next = back[id === 1 ? prev : 1 - prev];
      pending = true;
      try {
        next.style.zIndex = 2;
        original.style.zIndex = 1;
        if (id !== 1) next.style.opacity = 0;
        const glow = reflections[back.indexOf(next)],
          oldGlow = reflections[back.indexOf(original)];
        if (id !== 1) glow.style.opacity = '0';
        glow.style.backgroundImage = 'url("' + photos[idx].src + '")';
        next.src = photos[idx].src;
        await next.decode();
        if (events.signal.aborted) return;
        now = idx;
        switches.forEach((s, j) => s.setAttribute('aria-pressed', j === idx ? 'true' : 'false'));
        const name = switches[idx].getAttribute('aria-label');
        $('.index b').textContent = name;
        $('.stage').setAttribute('aria-label', name);
        $('.index span').textContent = '0' + (idx + 1) + ' / 03';
        const finish = () => {
          if (glow !== oldGlow) oldGlow.style.opacity = '0';
          glow.style.opacity = '1';
          next.style.opacity = 1;
          if (original !== next) {
            original.style.opacity = 0;
            prev = 1 - prev;
          }
          lens.photos([next]);
          done();
        };
        if (id === 1 || reduced.matches || !original.naturalWidth) {
          finish();
        } else {
          lens.photos([original, next]);
          const t = performance.now();
          function roll(u) {
            const f = clamp((u - t) / 620);
            if (f >= 1) {
              finish();
              return;
            }
            const k = f * f * (3 - 2 * f);
            next.style.opacity = k;
            glow.style.opacity = k;
            oldGlow.style.opacity = 1 - k;
            lens.transition(k);
            sceneStep = requestAnimationFrame(roll);
          }
          sceneStep = requestAnimationFrame(roll);
        }
      } catch {
        if (!events.signal.aborted) {
          toast('这张照片暂时无法显示');
          done();
        }
      }
    };
    change(1);
    switches.forEach((btn, i) => (btn.onclick = () => change(i)));
    let played = 0,
      drag = false,
      duration = 89.28;
    const levels = all('.meter i');
    let lastBar = -1,
      lastSec = -1,
      lastTotal = -1;
    function levelTick(t) {
      const i = a.paused || a.ended || reduced.matches ? -1 : Math.floor((t * values.length) / duration);
      if (i === lastBar) return;
      lastBar = i;
      levels.forEach((bar, j) => {
        if (i < 0) {
          bar.style.height = '';
          return;
        }
        const v = values[clamp(i + j - 2, 0, values.length - 1)] / 255;
        bar.style.height = 3 + 16 * v * v + 'px';
      });
    }
    function waveform() {
      const width = seek.getBoundingClientRect().width;
      if (width < 1) return;
      const N = clamp(Math.round(width / 3.95), 20, values.length),
        spacing = width / N;
      const levels = [];
      for (let i = 0; i < N; i++) {
        const p = values.slice(Math.floor((values.length * i) / N), Math.floor((values.length * (i + 1)) / N));
        levels.push(0.44 * Math.max(...p) + (0.56 * p.reduce((a, b) => a + b, 0)) / p.length);
      }
      const sorted = [...levels].sort((a, b) => a - b),
        lo = sorted[1] * 0.78,
        hi = sorted[N - 2];
      const bars = levels.map((l, i) => {
        const h = 4 + 42 * Math.pow(clamp((l - lo) / (hi - lo)), 1.96);
        return (
          '<rect x="' +
          (i * spacing + 0.1).toFixed(2) +
          '" y="' +
          (24 - h / 2).toFixed(2) +
          '" width="' +
          (spacing * 0.5).toFixed(2) +
          '" height="' +
          h.toFixed(2) +
          '" rx="1.1"/>'
        );
      });
      const mask =
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' +
        width +
        ' 48" preserveAspectRatio="none">' +
        bars.join('') +
        '</svg>';
      const src = 'url("data:image/svg+xml,' + encodeURIComponent(mask) + '")';
      $('.shape').style.maskImage = src;
      $('.shape').style.webkitMaskImage = src;
    }
    const obs = new ResizeObserver(waveform);
    obs.observe(seek);
    waveform();
    const paint = (sec = a.currentTime) => {
      let t = clamp(sec, 0, duration);
      pos.value = t;
      levelTick(t);
      if (lastTotal !== duration || Math.floor(t) !== lastSec) {
        pos.max = duration;
        lastTotal = duration;
        lastSec = Math.floor(t);
        pos.setAttribute('aria-valuetext', fmt(t) + ' / ' + fmt(duration));
        $('.elapsed').textContent = fmt(t);
        $('.duration').textContent = fmt(duration);
      }
      seek.style.setProperty('--progress', ((100 * t) / duration).toFixed(3) + '%');
    };
    function seekTo(sec) {
      try {
        a.currentTime = clamp(sec, 0, duration);
        paint(a.currentTime);
      } catch {
        toast('请等待音频载入');
      }
    }
    function moveCue(frac) {
      const el = $('.cue');
      el.textContent = fmt(clamp(frac) * duration);
      el.style.left = 'clamp(21px,' + clamp(frac) * 100 + '%,calc(100% - 21px))';
    }
    pos.addEventListener('pointerdown', (e) => {
      drag = true;
      seek.classList.add('drag');
      moveCue((e.clientX - seek.getBoundingClientRect().x) / seek.clientWidth);
    });
    pos.addEventListener('pointermove', (e) => {
      moveCue((e.clientX - seek.getBoundingClientRect().x) / seek.clientWidth);
    });
    pos.oninput = () => {
      let v = Number(pos.value);
      seekTo(v);
      moveCue(v / duration);
    };
    const stopDrag = () => {
      if (drag) {
        drag = false;
        seek.classList.remove('drag');
        paint();
      }
    };
    for (const t of ['pointerup', 'pointercancel', 'blur']) watch(window, t, stopDrag);
    const syncPlay = () => {
      cancelAnimationFrame(played);
      played = 0;
      const run = !a.paused && !a.ended;
      player.classList.toggle('playing', run);
      label(play, run ? '暂停《喜欢你》' : a.ended ? '重新播放《喜欢你》' : '播放《喜欢你》');
      const tick = () => {
        if (!drag) paint();
        if (!a.paused && !a.ended && !document.hidden && !reduced.matches) played = requestAnimationFrame(tick);
      };
      if (run && !reduced.matches) tick();
      else if (!drag) paint();
    };
    const updateDuration = () => {
      if (Number.isFinite(a.duration) && a.duration > 0) duration = a.duration;
      paint();
    };
    watch(a, 'loadedmetadata', updateDuration);
    watch(a, 'durationchange', updateDuration);
    for (const t of ['play', 'pause', 'ended', 'playing', 'seeked']) watch(a, t, syncPlay);
    watch(a, 'timeupdate', () => {
      if (!drag && (!played || reduced.matches || document.hidden)) paint();
    });
    watch(a, 'error', () => toast('录音载入失败，轻触播放重试'));
    const toggle = async () => {
      if (a.paused) {
        try {
          if (a.error) a.load();
          if (a.ended) a.currentTime = 0;
          await a.play();
        } catch (e) {
          if (e.name !== 'AbortError') toast('无法播放，请检查浏览器音频设置');
        }
      } else a.pause();
    };
    play.onclick = toggle;
    $('.back').onclick = () => seekTo(a.currentTime - 10);
    $('.forward').onclick = () => seekTo(a.currentTime + 10);
    loop.onclick = () => {
      a.loop = !a.loop;
      loop.setAttribute('aria-pressed', String(a.loop));
      loop.title = localizedText(a.loop ? '关闭单曲循环' : '单曲循环');
    };
    const pop = (v) => {
      popup.hidden = !v;
      speaker.setAttribute('aria-expanded', String(v));
    };
    function volSync() {
      const v = a.muted ? 0 : a.volume;
      volume.value = v;
      $('.percent').textContent = Math.round(v * 100);
      $('.volume-wrap').classList.toggle('muted', v === 0);
      $('.volume-wrap').classList.toggle('quiet', v < 0.5);
      label(mute, v === 0 ? '取消静音' : '静音');
    }
    speaker.onclick = () => {
      pop(popup.hidden);
      if (!popup.hidden && speaker.matches(':focus-visible')) volume.focus();
    };
    mute.onclick = () => {
      if (a.muted || a.volume === 0) {
        a.muted = false;
        if (!a.volume) a.volume = volBefore;
      } else {
        volBefore = a.volume;
        a.muted = true;
      }
      volSync();
    };
    volume.oninput = () => {
      const v = Number(volume.value);
      a.muted = v === 0;
      try {
        a.volume = v;
      } catch {}
      if (v > 0 && Math.abs(a.volume - v) > 0.02) toast('请用设备音量键调节音量');
      if (v > 0) volBefore = v;
      volSync();
    };
    watch(a, 'volumechange', volSync);
    watch(document, 'pointerdown', (e) => {
      if (!e.composedPath().includes($('.volume-wrap'))) pop(false);
    });
    $('.volume-wrap').onfocusout = (e) => {
      if (!$('.volume-wrap').contains(e.relatedTarget)) pop(false);
    };
    player.addEventListener(
      'pointerdown',
      (e) => {
        if (e.button !== 0 || e.target.closest('.volume-pop')) return;
        const r = player.getBoundingClientRect();
        if (e.pointerType === 'touch') {
          gesture = {x: e.clientX, y: e.clientY};
          return;
        }
        lens.point(e.clientX - r.x, e.clientY - r.y);
      },
      {passive: true}
    );
    player.addEventListener(
      'pointerup',
      (e) => {
        if (!gesture) return;
        let r = player.getBoundingClientRect();
        if (Math.hypot(gesture.x - e.clientX, gesture.y - e.clientY) < 10 || e.target === pos)
          lens.point(e.clientX - r.x, e.clientY - r.y);
        gesture = null;
      },
      {passive: true}
    );
    player.addEventListener('pointercancel', () => (gesture = null));
    player.addEventListener('click', (e) => {
      if (e.detail !== 0 || !e.target.closest('button')) return;
      let box = e.target.closest('button').getBoundingClientRect(),
        r = player.getBoundingClientRect();
      lens.point(box.left + box.width / 2 - r.x, box.top + box.height / 2 - r.y);
    });
    const hide = (v) => {
      sc.classList.toggle('clean', v);
      player.inert = v;
      label(hidden, v ? '显示播放器' : '隐藏播放器');
      hidden.setAttribute('aria-pressed', String(v));
      if (!v) requestAnimationFrame(() => lens.refresh());
    };
    hidden.onclick = () => hide(!sc.classList.contains('clean'));
    const fullChange = () => {
      let full = !!(root.fullscreenElement || sc.classList.contains('full'));
      sc.classList.toggle('night', full);
      label(fs, full ? '退出全屏' : '全屏');
      requestAnimationFrame(() => lens.refresh());
    };
    fs.onclick = async () => {
      if (sc.classList.contains('full')) {
        sc.classList.remove('full');
        fullChange();
        return;
      }
      try {
        if (root.fullscreenElement) await document.exitFullscreen();
        else if (sc.requestFullscreen) await sc.requestFullscreen();
        else throw Error();
      } catch {
        if (!document.fullscreenElement) sc.classList.add('full');
      }
      fullChange();
    };
    watch(document, 'fullscreenchange', fullChange);
    watch(document, 'keydown', (e) => {
      if (e.altKey || e.ctrlKey || e.metaKey || e.defaultPrevented || e.isComposing) return;
      if (!root.activeElement && !root.fullscreenElement && !sc.classList.contains('full')) return;
      if (e.key === 'Escape') {
        if (!popup.hidden) {
          pop(false);
          speaker.focus();
        } else if (sc.classList.contains('clean')) hide(false);
        else if (sc.classList.contains('full')) {
          sc.classList.remove('full');
          fullChange();
        }
        return;
      }
      if (e.key === ' ' && !root.activeElement) {
        e.preventDefault();
        play.click();
      }
      if (!root.activeElement && ['ArrowRight', 'ArrowLeft'].includes(e.key)) {
        e.preventDefault();
        seekTo(a.currentTime + (e.key === 'ArrowRight' ? 5 : -5));
      }
    });
    watch(window, 'pagehide', () => a.pause());
    watch(document, 'visibilitychange', syncPlay);
    watch(reduced, 'change', syncPlay);
    watch(window, 'resize', () => {
      lens.refresh();
    });
    a.preload = 'metadata';
    paint();
    volSync();
    this.dispose = () => {
      events.abort();
      obs.disconnect();
      a.pause();
      cancelAnimationFrame(played);
      cancelAnimationFrame(sceneStep);
      clearTimeout(toastTimer);
      lens.destroy();
      this.dispose = null;
    };
  }
  disconnectedCallback() {
    if (this.dispose) this.dispose();
  }
}
if (!customElements.get(tag)) customElements.define(tag, HongKongRecording);
