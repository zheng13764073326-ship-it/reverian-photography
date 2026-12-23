import {readFile, readdir, realpath, writeFile} from 'node:fs/promises';
import {join, relative, isAbsolute, sep} from 'node:path';

const fontLoaderScript = `<script id="page-font-loader">(() => {
  const slots = [...document.querySelectorAll('template[data-page-fonts]')];
  if (!slots.length) return;
  let released = false;
  const release = () => {
    if (released) return;
    released = true;
    for (const slot of slots) slot.replaceWith(slot.content);
  };
  const c = navigator.connection;
  const slow = c && (c.saveData || /2g|3g/.test(c.effectiveType || '') || c.downlink < 2);
  if (!slow) {
    requestAnimationFrame(() => requestAnimationFrame(release));
  } else {
    const timer = setTimeout(release, 2500);
    window.addEventListener('load', () => { clearTimeout(timer); setTimeout(release, 150); }, {once: true});
  }
  window.addEventListener('beforeprint', release);
})();</script>`;

/**
 * Defer large @font-face catalogs on non-home, non-album pages so layout and primary
 * content paint immediately on weak connections without waiting on 300KB+ font CSS.
 */
export async function optimizePages({dist, log = console.log}) {
  const root = await realpath(dist);
  const sheets = new Map();
  const entries = (await readdir(root, {recursive: true})).filter((p) => p.endsWith('.html'));
  let pages = 0;

  for (const entry of entries) {
    const route = '/' + entry.split(sep).join('/');
    // Homepage and album pages already have their own dedicated font & image optimizers.
    if (route === '/index.html' || route.startsWith('/albums/')) continue;
    const file = join(root, entry);
    let html = await readFile(file, 'utf8');
    if (html.includes('id="page-font-loader"') || html.includes('data-home-fonts') || html.includes('data-album-fonts')) continue;

    let changed = false;
    for (const [tag, href] of html.matchAll(/<link rel="stylesheet" href="(\/_astro\/global\.[\w-]+\.css)">/g)) {
      if (!sheets.has(href)) {
        const path = await realpath(join(root, href));
        const rel = relative(root, path);
        if (rel.startsWith('..') || isAbsolute(rel)) throw Error('Stylesheet outside publish directory');
        const css = await readFile(path, 'utf8');
        if (!css.includes('@font-face')) {
          sheets.set(href, null);
        } else {
          const layout = css.replace(/@font-face\s*\{[^{}]*\}/gi, '');
          if (/<\/style/i.test(layout)) throw Error('Unexpected style terminator');
          sheets.set(href, layout);
        }
      }
      const layout = sheets.get(href);
      if (layout === null) continue;
      html = html.replace(
        tag,
        () => `<style>${layout}</style><template data-page-fonts>${tag}</template><noscript>${tag}</noscript>`,
      );
      changed = true;
    }

    if (changed) {
      html = html.replace('</body>', () => fontLoaderScript + '</body>');
      await writeFile(file, html);
      pages++;
    }
  }

  log(`Subpage font deferral: {"pages":${pages}}`);
  return {pages};
}
