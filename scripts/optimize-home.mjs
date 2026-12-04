import {readFile,writeFile,realpath} from 'node:fs/promises';
import {resolve,relative,isAbsolute,join} from 'node:path';
import {pathToFileURL} from 'node:url';

const attr=(tag,name)=>tag.match(new RegExp('\\s'+name+'="([^"]*)"'))?.[1];
const safePath=(root,file)=>{const rel=relative(root,file);return rel&&!rel.startsWith('..')&&!isAbsolute(rel);};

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
    const fonts = large ? tag.replace('<link ', '<link media="print" onload="this.onload=null;this.media=\'all\'" ')+'<noscript>'+tag+'</noscript>' : '';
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
