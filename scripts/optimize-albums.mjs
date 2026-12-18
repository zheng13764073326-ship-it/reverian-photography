import {readFile, readdir, realpath, writeFile} from 'node:fs/promises';
import {join, resolve, relative, isAbsolute} from 'node:path';
import sharp from 'sharp';

const attr = (tag, name) => tag.match(new RegExp('\\s' + name + '="([^"]*)"'))?.[1];
const frame = /(<(?:a|span)\b[^>]*\sclass="image-frame"[^>]*>\s*)(<img\b[^>]*>)/g;
const mobile = '(max-width: 520px)';

// Work on the localized output, never on a source photo or the lightbox link.
export async function optimizeAlbums({dist, log = console.log}) {
  const root = await realpath(dist);
  const dir = join(root, 'albums');
  const loader = await readFile(join(import.meta.dirname, 'album-image-loader.js'), 'utf8');
  if (/<\/script/i.test(loader)) throw Error('Unexpected script terminator');
  // Keep the original cascade and no-script styles. Only the font catalogs
  // need to wait. The compiled layout has root-relative asset URLs.
  const sheets = new Map();
  async function prepareFonts(html) {
    for (const [tag, href] of html.matchAll(/<link rel="stylesheet" href="(\/_astro\/(?:global|album-extra)\.[\w-]+\.css)">/g)) {
      if (!sheets.has(href)) {
        const path = await realpath(join(root, href));
        const rel = relative(root,path);
        if (rel.startsWith('..') || isAbsolute(rel)) throw Error('Stylesheet outside publish directory');
        const css = await readFile(path,'utf8');
        const layout = css.replace(/@font-face\s*\{[^{}]*\}/gi,'');
        if (/<\/style/i.test(layout)) throw Error('Unexpected style terminator');
        sheets.set(href, layout);
      }
      html = html.replace(tag, () => '<style>'+sheets.get(href)+'</style><template data-album-fonts>'+
        tag+'</template><noscript>'+tag+'</noscript>');
    }
    return html;
  }
  const previews = new Map();
  let pages = 0, frames = 0, maxPreviewBytes = 0;
  async function preview(url) {
    if (!/^\/(?:_photos|images)\/[\w./-]+\.webp$/.test(url)) throw Error('Expected a local album WebP: ' + url);
    const path = await realpath(resolve(root, '.' + url));
    const rel = relative(root, path);
    if (!rel || rel.startsWith('..') || isAbsolute(rel)) throw Error('Album photo outside published directory');
    // Use the smallest existing rendition, including its actual editorial crop.
    const image = await sharp(await readFile(path)).resize({width:128, height:128, fit:'inside', withoutEnlargement:true})
      .webp({quality:42, effort:3}).toBuffer();
    return 'data:image/webp;base64,' + image.toString('base64');
  }
  const paths = (await readdir(dir, {recursive:true})).filter(path => path.endsWith('.html'));
  for (const path of paths) {
    const file = join(dir, path);
    let html = await readFile(file, 'utf8');
    if (html.includes('id="album-image-loader"')) continue;
    const matches = [...html.matchAll(frame)];
    if (!matches.length) continue;
    let bytes = 0, hint = '';
    const parts = [];
    let cursor = 0;
    for (const match of matches) {
      const [markup, wrapper, tag] = match;
      const candidates = attr(tag, 'srcset')?.split(', ') || [];
      const small = candidates[0]?.split(' ')[0] || attr(tag, 'src');
      if (!previews.has(small)) previews.set(small, await preview(small));
      const inline = previews.get(small);
      bytes += inline.length;
      const style = attr(tag, 'style') || '';
      const position = style.match(/object-position:([\d.% ]+);/)?.[1] || 'center';
      const fit = style.includes('object-fit:contain') ? 'contain' : 'cover';
      const background = 'background-image:url(' + inline + ');background-position:' + position + ';background-size:' + fit + ';background-repeat:no-repeat;';
      const opening = wrapper.replace(/(\sstyle="[^"]*)"/, (_, start) => start + background + '"');
      const image = tag.replace(/\sdata-fallback-src="[^"]*"/, ' data-fallback-src="' + small + '"');
      parts.push(html.slice(cursor, match.index), opening);
      if (match === matches[0]) {
        // The archive index has no dedicated cover. Give its first card the same head start.
        const cover = image.includes('data-album-cover') ? image :
          image.replace('loading="lazy"', 'data-album-cover="true" fetchpriority="high" loading="eager"');
        const compact = candidates.filter(item => parseInt(item.split(' ')[1], 10) <= 800);
        const sizes = attr(image, 'sizes') || '100vw';
        const preload = (set, media) => '<link rel="preload" as="image" fetchpriority="high" imagesrcset="' + set.join(', ') +
          '" imagesizes="' + sizes + '"' + (media ? ' media="' + media + '"' : '') + '>';
        if (compact.length && compact.length < candidates.length) {
          // The opening photograph and its preload must select the same rendition.
          const readingCover = wrapper.includes(' data-lightbox');
          const compactMedia = readingCover ?
            mobile + ' and ((max-resolution: 2dppx) or (prefers-reduced-data: reduce))' : mobile;
          hint = preload(compact, compactMedia) + preload(candidates, 'not all and ' + compactMedia);
          const picture = '<picture style="display:contents"><source media="' + compactMedia + '" srcset="' +
            compact.join(', ') + '" sizes="' + sizes + '">' + cover + '</picture>';
          if (readingCover) {
            // Choose the network policy before the preload scanner can request either size.
            hint = `<template>${hint}</template><script>{
              const template = document.currentScript.previousElementSibling;
              const [small, full] = template.content.children;
              const connection = navigator.connection;
              if (connection && (connection.saveData || /2g|3g/.test(connection.effectiveType) || connection.downlink < 2)) {
                small.media = '${mobile}';
                full.media = 'not all and ' + small.media;
              }
              small.id = 'album-compact-hint';
              template.replaceWith(template.content);
            }</script>`;
            parts.push(`<template>${picture}</template><script>{
              const template = document.currentScript.previousElementSibling;
              template.content.querySelector('source').media = document.getElementById('album-compact-hint').media;
              template.replaceWith(template.content);
            }</script><noscript>${picture}</noscript>`);
          } else {
            parts.push(picture);
          }
        } else {
          if (candidates.length) hint = preload(candidates);
          parts.push(cover);
        }
      } else {
        // An inert, correctly sized image prevents speculative requests and layout shifts.
        const box = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' +
          attr(image,'width') + ' ' + attr(image,'height') + '"></svg>');
        const deferred = image.replace(' srcset="', ' data-srcset="')
          .replace(' src="', ' data-album-lazy src="' + box + '" data-src="');
        parts.push(deferred, '<noscript>', tag, '</noscript>');
      }
      cursor = match.index + markup.length;
    }
    html = await prepareFonts(parts.join('') + html.slice(cursor));
    html = html.replace(/<meta\b[^>]*name="viewport"[^>]*>/, tag => tag + hint)
      .replace('</head>', '<noscript><style>img[data-album-lazy]{display:none!important}</style></noscript></head>')
      .replace('</body>', () => '<script id="album-image-loader">' + loader + '</script></body>');
    await writeFile(file, html);
    frames += matches.length;
    maxPreviewBytes = Math.max(maxPreviewBytes, bytes);
    pages++;
  }
  const report = {pages, frames, previews:previews.size, maxPreviewBytes};
  log('Album delivery: ' + JSON.stringify(report));
  return report;
}
