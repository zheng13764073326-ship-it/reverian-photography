import { spawn } from "node:child_process";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import assert from "node:assert/strict";
const root = resolve(import.meta.dirname, ".."),
  out = resolve(root, "artifacts");
await mkdir(out, { recursive: true });
const chrome =
  process.env.CHROME_PATH ||
  "C:/Program Files/Google/Chrome/Application/chrome.exe";
const port = 9346;
const origin = process.env.PREVIEW_URL || "http://127.0.0.1:4322";
const browser = spawn(
  chrome,
  [
    "--headless=new",
    "--disable-gpu",
    "--no-first-run",
    "--no-default-browser-check",
    "--disable-extensions",
    `--remote-debugging-port=${port}`,
    `--user-data-dir=${resolve(root, ".browser-profile")}`,
    "about:blank",
  ],
  { windowsHide: true, stdio: "ignore" },
);
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
let ws;
try {
  let targets;
  for (let i = 0; i < 60; i++) {
    try {
      targets = await (
        await fetch(`http://127.0.0.1:${port}/json/list`)
      ).json();
      if (targets.length) break;
    } catch {}
    await pause(200);
  }
  if (!targets) throw new Error("Chrome did not start");
  ws = new WebSocket(
    targets.find((t) => t.type === "page").webSocketDebuggerUrl,
  );
  await new Promise((res, rej) => {
    ws.onopen = res;
    ws.onerror = rej;
  });
  let id = 0;
  const pending = new Map(),
    errors = [];
  ws.onmessage = ({ data }) => {
    const r = JSON.parse(data);
    if (r.id) {
      const p = pending.get(r.id);
      pending.delete(r.id);
      r.error ? p.reject(r.error) : p.resolve(r.result);
    } else if (r.method === "Runtime.exceptionThrown")
      errors.push(r.params.exceptionDetails.text);
  };
  const send = (method, params = {}) =>
    new Promise((resolve, reject) => {
      pending.set(++id, { resolve, reject });
      ws.send(JSON.stringify({ id, method, params }));
    });
  const evaluate = async (expression) => {
    const r = await send("Runtime.evaluate", {
      expression,
      returnByValue: true,
      awaitPromise: true,
    });
    if (r.exceptionDetails) throw Error(JSON.stringify(r.exceptionDetails));
    return r.result?.value;
  };
  const navigate = async (path) => {
    await send("Page.navigate", { url: `${origin}${path}` });
    for (let i = 0; i < 40; i++) {
      await pause(100);
      if (
        await evaluate(
          "document.readyState==='complete' && !!document.querySelector('main')",
        )
      )
        break;
    }
    await evaluate("document.fonts.ready");
    await evaluate(
      "Promise.all([...document.images].filter(i=>i.loading!=='lazy'&&i.getAttribute('src')).map(i=>i.decode().catch(()=>{})))",
    );
  };
  const check = async (expr, label) => {
    assert.ok(await evaluate(expr), label);
    console.log("PASS", label);
  };
  const screenshot = async (name) => {
    const r = await send("Page.captureScreenshot", {
      format: "png",
      captureBeyondViewport: false,
    });
    await writeFile(resolve(out, name), Buffer.from(r.data, "base64"));
  };
  await send("Page.enable");
  await send("Runtime.enable");
  let sampleAlbum;
  const waitForPhotoChange = async (previous) => {
    for (let i=0; i<60; i++) {
      if (await evaluate("document.querySelector('#viewer-count').textContent") !== previous) return;
      await pause(50);
    }
    assert.fail("the lightbox did not advance");
  };
  for (const [width, height, mobile] of [
    [1440, 1000, false],
    [834, 1112, false],
    [390, 844, true],
  ]) {
    await send("Emulation.setDeviceMetricsOverride", {
      width,
      height,
      deviceScaleFactor: 1,
      mobile,
    });
    await navigate("/");
    await check(
      "document.documentElement.scrollWidth <= innerWidth",
      `${width}: no horizontal overflow`,
    );
    await check(
      "document.querySelector('.home-cover').getBoundingClientRect().height===innerHeight",
      `${width}: full-screen cover`,
    );
    await check(
      "document.querySelector('.hero-photo').naturalWidth>0",
      `${width}: cover image loaded`,
    );
    if (await evaluate("document.querySelectorAll('[data-cover-frame]').length > 1")) {
      await check(
        "document.querySelector('.editorial-cover').dataset.interval === '8000' && document.querySelectorAll('.cover-controls:not([hidden]) button').length === 3 && document.querySelectorAll('.cover-marks [data-current]').length === 1",
        `${width}: eight-second rotation with visible cover controls and one current frame`,
      );
      if (mobile && !(await evaluate("matchMedia('(prefers-reduced-motion: reduce)').matches"))) {
        await check("document.querySelector('.editorial-cover').hasAttribute('data-playing')", "cover starts automatically");
        await evaluate("window.initialCover = document.querySelector('.cover-layer:not([aria-hidden]) img').currentSrc");
        await pause(Number(await evaluate("document.querySelector('.editorial-cover').dataset.interval")) + 2100);
        await check(
          "document.querySelector('.cover-layer:not([aria-hidden]) img').currentSrc !== window.initialCover",
          "cover advances without input",
        );
      }
    }
    await check(
      `(() => {
        const rows = [...document.querySelectorAll('#film [data-reel-scroll][data-loop]')].filter(row => row.offsetWidth);
        const button = document.querySelector('#film .section-heading .reel-toggle');
        const reel = document.querySelector('#film .film-reel');
        const vw = document.documentElement.clientWidth;
        return rows.length === (vw <= 768 ? 1 : 2) && rows.every(row => row.clientWidth === vw) &&
          (rows.length === 1 || rows[1].getBoundingClientRect().top - rows[0].getBoundingClientRect().bottom >= 24) &&
          button?.getAttribute('aria-controls') === reel.id &&
          button.getBoundingClientRect().bottom <= reel.getBoundingClientRect().top &&
          document.documentElement.scrollWidth === vw;
      })()`,
      `${width}: full-width film rows and a separate heading control`,
    );
    await check(
      "Array.from(document.querySelectorAll('#film [data-reel-scroll]')).every(row=>row.querySelector('.reel-track').clientWidth-row.querySelector('.reel-copy').clientWidth>=row.clientWidth && row.querySelectorAll('.reel-copy:first-child .reel-frame').length===6 && row.querySelector('.reel-copy:last-child').getAttribute('aria-hidden')==='true')",
      `${width}: each film strip fills the viewport with one accessible sequence`,
    );
    const shelfPaths = await evaluate("Array.from(document.querySelectorAll('#albums .shelf-book'),a=>a.pathname)");
    assert.ok(shelfPaths.length > 0, "homepage has a photobook shelf");
    await check("!!document.querySelector('.shelf-caption > .book-enter[href=\"/albums/\"]') && !document.querySelector('.archive-home .home-pill[href=\"/albums/\"]') && !!document.querySelector('.archive-title-row a[href=\"/memory-tree/\"]') && !document.querySelector('#selected-works')", "album index opens from below the shelf and memory tree stays next to the archive heading");
    await screenshot(`home-${width}.png`);
    if (!(await evaluate("matchMedia('(prefers-reduced-motion: reduce)').matches"))) {
      await evaluate(`
        document.querySelector('#film .film-reel').scrollIntoView({block:'center',behavior:'instant'});
        window.filmTracks = [...document.querySelectorAll('#film .reel-track')].filter(track=>track.offsetWidth);
        window.filmPositions = () => filmTracks.map(t => t.getBoundingClientRect().left);
      `);
      await pause(250);
      await check(`(() => {
        const toggle = document.querySelector('#film .section-heading .reel-toggle');
        const label = toggle.getAttribute('aria-label');
        const allInState = state => filmTracks.every(t => t.getAnimations()[0]?.playState === state);
        toggle.click();
        const paused = toggle.getAttribute('aria-pressed') === 'true' &&
          toggle.getAttribute('aria-label') !== label && allInState('paused');
        toggle.click();
        return paused && toggle.getAttribute('aria-pressed') === 'false' &&
          toggle.getAttribute('aria-label') === label && allInState('running');
      })()`, "heading button pauses and resumes all visible film strips");
      const [top, bottom] = await evaluate("filmPositions()");
      await pause(400);
      await check(`filmPositions()[0] < ${top} && (filmTracks.length === 1 || filmPositions()[1] > ${bottom})`, "visible strips drift in their intended directions");
      const [x, y] = await evaluate(`(() => {
        const r = filmTracks[0].parentElement.getBoundingClientRect();
        return [r.left + r.width * .75, r.top + r.height / 2];
      })()`);
      const mouse = (type, left) => send("Input.dispatchMouseEvent", {
        type, x:left, y, button:"left", buttons:type==="mouseReleased"?0:1, clickCount:1,
      });
      await mouse("mousePressed", x);
      const pressed = await evaluate("filmPositions()[0]");
      await mouse("mouseMoved", x-95);
      await mouse("mouseReleased", x-95);
      await pause(150);
      const dropped = await evaluate("filmPositions()[0]");
      assert.ok(Math.abs(pressed-dropped-95)<3, "drag follows the pointer without opening the issue");
      await pause(1050);
      await check(`location.pathname==='/' && filmPositions()[0] < ${dropped} && filmPositions()[0] > ${dropped-45}`, "film continues from the released position");
      await evaluate("window.scrollTo({top:0,behavior:'instant'})");
      await pause(180);
    }
    if (mobile) {
      await evaluate("document.querySelector('#albums .shelf-book:last-child').click()");
      await evaluate("document.querySelector('.book-scene .preview-image').decode()");
      await check(`(() => {
        const dialog = document.querySelector('.book-scene');
        const frame = dialog.querySelector('.preview-frame');
        const image = frame.querySelector('img');
        const link = dialog.querySelector('.preview-enter');
        return dialog.open && frame.clientWidth > document.documentElement.clientWidth / 2 &&
          frame.clientHeight > 100 && image.naturalWidth > 0 &&
          link.pathname === document.querySelector('#albums .shelf-book:last-child').pathname;
      })()`, "mobile: last photobook opens with a visible cover and the correct album link");
      await evaluate("document.querySelector('.preview-close').click()");
      for (let i = 0; i < 60 && await evaluate("document.querySelector('.book-scene').open"); i++)
        await pause(50);
      await evaluate("window.scrollTo(0, 0)");
      await evaluate("document.querySelector('.menu-toggle').click()");
      await check(
        "document.querySelector('.menu-toggle').getAttribute('aria-expanded')==='true' && document.querySelector('main').inert",
        "mobile: accessible menu opens",
      );
      await screenshot("mobile-navigation.png");
      await evaluate("document.querySelector('.menu-toggle').click()");
      await check(
        "!document.querySelector('main').inert",
        "mobile: menu unlocks page",
      );
    }
    // Production covers link to albums. Open the lightbox from the actual shelf.
    sampleAlbum = shelfPaths[0];
    await navigate(sampleAlbum);
    await check("!!document.querySelector('h1') && document.documentElement.scrollWidth <= innerWidth", "album fits screen and has a heading");
    await evaluate(
      "document.querySelector('[data-lightbox]').dispatchEvent(new MouseEvent('click',{bubbles:true,cancelable:true}))",
    );
    await check(
      "document.querySelector('#lightbox').open",
      `${width}: album lightbox opens`,
    );
    await evaluate("document.querySelector('#viewer-image').decode().catch(()=>document.querySelector('#viewer-image').decode())");
    await check(
      "document.querySelector('#viewer-image').naturalWidth>0",
      `${width}: enlarged photo loaded`,
    );
    const firstCount = await evaluate("document.querySelector('#viewer-count').textContent");
    const before = await evaluate(
      "document.querySelector('#viewer-image').src",
    );
    await evaluate("document.querySelector('#viewer-next').click()");
    await waitForPhotoChange(firstCount);
    assert.notEqual(
      await evaluate("document.querySelector('#viewer-image').src"),
      before,
    );
    await send("Input.dispatchKeyEvent", {
      type: "keyDown",
      key: "Escape",
      code: "Escape",
      windowsVirtualKeyCode: 27,
    });
    await send("Input.dispatchKeyEvent", {
      type: "keyUp",
      key: "Escape",
      code: "Escape",
      windowsVirtualKeyCode: 27,
    });
    await pause(100);
    await check(
      "!document.querySelector('#lightbox').open && document.body.style.overflow!== 'hidden'",
      `${width}: Esc closes and restores scrolling`,
    );
    for (const path of [
      "/albums/",
      "/memory-tree/",
      "/wild/",
      "/above/",
      "/lab/sunset/",
      "/lab/critique/",
      "/lab/ai-prompts/",
      "/lab/guides/camera/",
      "/lab/print-studio/",
      "/film/",
      "/about/",
    ]) {
      await navigate(path);
      await check(
        "document.documentElement.scrollWidth<=innerWidth",
        `${width}: ${path} fits screen`,
      );
      await check(
        "!!document.querySelector('h1')",
        `${width}: ${path} has heading`,
      );
      if (path === "/albums/") {
        const gridPaths = await evaluate("Array.from(document.querySelectorAll('.album-grid .album-card-link'),a=>a.pathname)");
        assert.deepEqual(gridPaths, shelfPaths, "homepage and photo grid show the same albums");
        await check("document.querySelector('h1').textContent.trim() === '全部影集'", "archive uses the all-albums title");
        await check("!document.querySelector('.shelf-book,.library-tools,.archive-reading-note,.archive-intro,[data-stat]')", "archive opens directly onto photo covers");
        const columns = await evaluate("getComputedStyle(document.querySelector('.album-grid')).gridTemplateColumns.split(' ').length");
        assert.equal(columns, width > 760 ? 2 : 1);
        await screenshot(`albums-${width}.png`);
      }
    }
  }
  await send("Emulation.setTouchEmulationEnabled", {enabled:true, maxTouchPoints:2});
  await navigate(sampleAlbum);
  await evaluate("document.querySelector('[data-lightbox]').click()");
  await evaluate("Promise.all(document.querySelector('#paper-stage').getAnimations().map(a=>a.finished))");
  const old = await evaluate(
    "document.querySelector('#viewer-count').textContent",
  );
  const [cx,cy] = await evaluate(`(() => {
    const r = document.querySelector('#viewer-image').getBoundingClientRect();
    return [r.left+r.width/2, r.top+r.height/2];
  })()`);
  await check(`document.elementFromPoint(${cx},${cy}).id==='viewer-image'`, "swipe begins on the displayed photo");
  await send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [{ x: cx, y: cy }],
  });
  await send("Input.dispatchTouchEvent", {
    type: "touchMove",
    touchPoints: [{ x: cx-100, y: cy+5 }],
  });
  await send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await waitForPhotoChange(old);
  console.log("PASS mobile swipe changes photo");
  await screenshot("mobile-lightbox.png");
  await navigate("/");
  const shelf = await evaluate("Array.from(document.querySelectorAll('.shelf-book'), a => a.pathname)");
  if (shelf.length > 1) {
    await send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "reduce" }] });
    const center = selector => evaluate(`(() => {
      const r = document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect();
      return {x: r.left + r.width / 2, y: r.top + r.height / 2};
    })()`);
    const touch = (type, point) => send("Input.dispatchTouchEvent", { type, touchPoints: point ? [point] : [] });
    await evaluate("document.querySelector('.shelf-book').scrollIntoView({block:'center'});document.querySelector('.shelf-book').click()");
    const photo = await center(".preview-frame");
    await touch("touchStart", photo);
    await touch("touchMove", { x: photo.x - 65, y: photo.y });
    await touch("touchEnd");
    await check(`document.querySelector('.preview-enter').pathname === ${JSON.stringify(shelf[1])}`, "mobile swipe selects the next book");
    await touch("touchStart", await center(".preview-enter"));
    await pause(80);
    await touch("touchEnd");
    for (let i = 0; i < 60 && await evaluate("location.pathname") !== shelf[1]; i++) await pause(50);
    assert.equal(await evaluate("location.pathname"), shelf[1], "one tap after a swipe enters the selected album");
  }
  assert.deepEqual(errors, [], "No JavaScript exceptions");
  await writeFile(
    resolve(out, "browser-check.json"),
    JSON.stringify(
      {
        passed: true,
        widths: [1440, 834, 390],
        javascriptErrors: errors,
        checkedAt: new Date().toISOString(),
      },
      null,
      2,
    ),
  );
  console.log("Browser checks passed.");
} finally {
  ws?.close();
  browser.kill();
}
