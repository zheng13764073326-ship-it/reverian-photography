import {mkdir,readFile,writeFile,realpath} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import sharp from 'sharp';
import {resolve,relative,isAbsolute,join} from 'node:path';
import {pathToFileURL} from 'node:url';

const attr=(tag,name)=>tag.match(new RegExp('\\s'+name+'="([^"]*)"'))?.[1];
const safePath=(root,file)=>{const rel=relative(root,file);return rel&&!rel.startsWith('..')&&!isAbsolute(rel);};

// A small copy of each later frame lets the cover dissolve on time even
// while its responsive image is still in flight. The first photo is preloaded.
async function prepareCoverPreviews(html,root) {
  const frames = [...html.matchAll(/<span\b[^>]*\sdata-cover-frame\b[^>]*>/g)];
  for (const [index,[tag]] of frames.entries()) {
    if (!index && !html.includes('data-full-road')) continue;
    const url = attr(tag,'data-url');
    if (!url || !/^\/(?:_photos|images)\//.test(url)) continue;
    const file = await realpath(resolve(root,'.'+url));
    if (!safePath(root,file)) throw Error('Cover outside publish directory');
    if (!index) {
      // Paint a small, composition-matched image while the full cover downloads.
      const inline = async (path,width) => {
        const source = await realpath(path);
        if (!safePath(root,source)) throw Error('Preview outside publish directory');
        const bytes = await sharp(await readFile(source)).resize({width,withoutEnlargement:true}).webp({quality:40}).toBuffer();
        return 'url(data:image/webp;base64,'+bytes.toString('base64')+')';
      };
      const portrait = html.match(/<source\b[^>]*srcset="(\/images\/covers\/[^ "]+) /)?.[1];
      if (portrait) {
        const tall = await inline(resolve(root,'.'+portrait),180);
        const wide = await inline(file,300);
        html = html.replace(/--mobile-placeholder:url\([^)]+\)/,'--mobile-placeholder:'+tall)
          .replace('<picture class="cover-picture"', '<picture class="cover-picture" style="--wide-placeholder:'+wide+'"');
      }
      continue;
    }
    const preview = await sharp(await readFile(file)).resize({width:480,withoutEnlargement:true}).webp({quality:50}).toBuffer();
    const src = '/_photos/cover-'+createHash('sha256').update(preview).digest('hex').slice(0,16)+'.webp';
    await mkdir(join(root,'_photos'),{recursive:true});
    await writeFile(join(root,src),preview);
    html = html.replace(tag,()=>tag.slice(0,-1)+' data-preview="'+src+'">');
  }
  return html;
}

// Give the prints their own responsive sizes. The link still opens the full
// photograph. A tiny copy behind each image also survives a failed request.
async function preparePrints(html,root) {
  const folder = '/_photos/selected-ring/';
  const output = join(root,folder);
  if (!html.includes('data-print-source=')) return html;
  await mkdir(output,{recursive:true});
  const prints = html.matchAll(/<div\b[^>]*\sdata-print-source="([^"]+)"[^>]*>\s*<img\b[^>]*>/g);
  for (const [markup,url] of prints) {
    if (!url.startsWith('/images/')) throw Error('Expected local print source: '+url);
    const file = await realpath(resolve(root,'.'+url));
    if (!safePath(root,file)) throw Error('Print outside publish directory');
    const input = await readFile(file);
    const photo = sharp(input);
    const {width} = await photo.metadata();
    const render = (w,quality) => photo.clone().resize({width:w,withoutEnlargement:true}).webp({quality}).toBuffer();
    const preview = (await render(136,44)).toString('base64');
    const candidates = [];
    for (const w of [Math.min(width,384),560,768,1080,1440]) {
      if (w > width) break;
      const image = await render(w,78);
      const hash = createHash('sha256').update(image).digest('hex').slice(0,16);
      const name = hash+'-'+w+'.webp';
      await writeFile(join(output,name),image);
      candidates.push(folder+name+' '+w+'w');
    }
    const optimized = markup
      .replace(/data-print-source="[^"]+"/, 'style="background:url(data:image/webp;base64,'+preview+') center/100% 100% no-repeat"')
      .replace(/\ssrcset="[^"]*"/, ' srcset="'+candidates.join(', ')+'"');
    html = html.replace(markup,()=>optimized);
  }
  if (html.includes('data-print-source=')) throw Error('Unexpected selected print markup');
  return html;
}

/** Inline small styles only; keep fingerprinted shared bundles cacheable. */
export async function optimizeHome({dist,loader=join(import.meta.dirname,'home-image-loader.js'),log=console.log}) {
  const root=await realpath(dist),file=join(root,'index.html');
  let html=await readFile(file,'utf8');
  if(html.includes('id="home-image-loader"'))return {unchanged:true};
  const beforeBytes=Buffer.byteLength(html);
  let styles=0,cssBytes=0,deferred=0;
  for(const [tag] of html.matchAll(/<link\b[^>]*>/g)) {
    if(attr(tag,'rel')!=='stylesheet')continue;
    const href=attr(tag,'href');
    if(!href?.startsWith('/_astro/')||!href.endsWith('.css'))throw Error('Unexpected homepage stylesheet: '+href);
    const path=await realpath(resolve(root,'.'+href));
    if(!safePath(root,path))throw Error('Stylesheet outside publish directory');
    const deferredFonts = '<template data-home-fonts>'+tag+'</template><noscript>'+tag+'</noscript>';
    if (href.startsWith('/_astro/album-extra.')) {
      html = html.replace(tag,()=>deferredFonts);
      continue;
    }
    // Vite's / base emits root-relative asset URLs; preserve compiled CSS verbatim,
    // including compatibility targets, prefixes and fallback declarations.
    const css=await readFile(path,'utf8');
    // Fontsource emits flat @font-face rules with hashed WOFF2 URLs. Keep
    // its shared bundle cacheable while the homepage can paint immediately.
    const large = Buffer.byteLength(css) > 24 * 1024;
    const layout = large ? css.replace(/@font-face\s*\{[^{}]*\}/gi, '') : css;
    const bytes = Buffer.byteLength(layout);
    if (bytes > 24 * 1024 || cssBytes + bytes > 56 * 1024) continue;
    if (/<\/style/i.test(layout)) throw Error('Unexpected style terminator');
    const style = '<style data-home-css="'+href+'">'+layout+'</style>';
    const fonts = large ? deferredFonts : '';
    html=html.replace(tag,()=>style+fonts);
    styles++;cssBytes+=bytes;
  }
  // Put the matching cover candidate ahead of inline CSS. Older browsers
  // can ignore this hint and use the original picture element as usual.
  const hero = [...html.matchAll(/<img\b[^>]*>/g)].map(([tag])=>tag).find(tag=>attr(tag,'class')==='hero-photo');
  if (hero && attr(hero,'srcset')) {
    const picture = [...html.matchAll(/<picture\b[^>]*>([\s\S]*?)<\/picture>/g)].find(([,body])=>body.includes(hero));
    const source = picture?.[1].match(/<source\b[^>]*>/)?.[0];
    const portrait = source && attr(source,'media');
    const hint = (tag,media) => {
      const type=attr(tag,'type'),sizes=attr(tag,'sizes');
      return '<link rel="preload" as="image" fetchpriority="high" imagesrcset="'+attr(tag,'srcset')+'"'+
        (sizes?' imagesizes="'+sizes+'"':'')+(media?' media="'+media+'"':'')+(type?' type="'+type+'"':'')+'>';
    };
    const mobile = portrait && attr(source,'srcset') ? hint(source,portrait) : '';
    const desktop = !source ? hint(hero,'') : portrait === '(max-width: 800px) and (orientation: portrait)' ? hint(hero,'not all and '+portrait) : '';
    html=html.replace(/<meta\b[^>]*name="viewport"[^>]*>/,tag=>tag+mobile+desktop);
  }
  html=await prepareCoverPreviews(html,root);
  html=await preparePrints(html,root);
  html=html.replace(/<img\b[^>]*>/g,tag=>{
    const src=attr(tag,'src');
    if(attr(tag,'loading')!=='lazy'||!src||src.startsWith('data:'))return tag;
    const width=attr(tag,'width'),height=attr(tag,'height');
    if(!/^\d+$/.test(width||'')||!/^\d+$/.test(height||''))throw Error('Deferred image needs dimensions');
    // Intrinsic dimensions match the real image, including width:auto film strips.
    const placeholder='data:image/svg+xml,'+encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"></svg>`);
    const lazy=tag.replace(/\ssrcset="([^"]*)"/,' data-srcset="$1"').replace(/\ssrc="([^"]*)"/,` data-src="$1" src="${placeholder}"`).replace('<img','<img data-deferred-image');
    deferred++;
    return lazy+'<noscript>'+tag+'</noscript>';
  });
  const source=await readFile(loader,'utf8');
  if(/<\/script/i.test(source))throw Error('Unexpected script terminator');
  html=html.replace('</head>','<noscript><style>img[data-deferred-image]{display:none!important}</style></noscript></head>');
  html=html.replace('</body>',`<script id="home-image-loader">${source}</script></body>`);
  await writeFile(file,html);
  const report={styles,cssBytes,deferred,beforeBytes,afterBytes:Buffer.byteLength(html)};
  log('Homepage delivery: '+JSON.stringify(report));
  return report;
}

if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href) {
  await optimizeHome({dist:resolve(import.meta.dirname,'../apps/web/dist')});
}
