import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,readFile,rm} from 'node:fs/promises';
import {join,dirname,resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {optimizeHome} from '../scripts/optimize-home.mjs';
import {inlineHomeFonts} from '../scripts/home-fonts.mjs';
import sharp from 'sharp';

async function fixture(t:any){
 const dist=await mkdtemp(join(tmpdir(),'reverian-home-'));
 t.after(async()=>{assert.equal(dirname(resolve(dist)),resolve(tmpdir()));await rm(dist,{recursive:true,force:true});});
 await mkdir(join(dist,'_astro'));
 return {dist,log:()=>{}};
}

test('the first screen embeds the original fonts for its translated copy independently of later stylesheets',async()=>{
 for(const [locale,note] of [['zh','显影'],['zh-hant','顯影'],['en','Still coming into focus.']]){
   const page='<html><head></head><body><div class="aperture-signature"><p>Reverian</p><span>PHOTOGRAPHY</span></div>'+
     '<div class="cover-title-focus"><h1>Reverian</h1><p class="cover-note-zh">'+note+'</p></div><article>龘</article></body></html>';
   const result=await inlineHomeFonts(page,locale);
   const css=result.match(/<style id="home-cover-fonts">([^<]+)<\/style><\/head>/)![1];
   const faces=Array.from(css.matchAll(/@font-face\{([^}]+)\}/g),m=>m[1]);
   const glyphs=new Set(faces.filter(s=>s.includes('"Cover Noto Serif"')).flatMap(s=>s.split('unicode-range:')[1].split(',')));
   for(const c of note)assert.ok(glyphs.has('U+'+c.codePointAt(0)!.toString(16)),locale+' missing '+c);
   assert.ok(faces.some(s=>s.includes('font-style:italic')));
   assert.ok(faces.some(s=>s.includes('"Cover Noto Sans"')));
   assert.ok(faces.every(s=>s.includes('data:font/woff2;base64,d09GMg')));
   assert.ok(!css.includes('U+9f98'));
 }
});

test('homepage inlines CSS in cascade order and defers only non-cover images with equal-ratio no-script fallbacks',async t=>{
 const f=await fixture(t),hero='<img class="hero-photo" src="/cover.webp" width="941" height="1671" loading="eager" fetchpriority="high" decoding="sync">';
 const photo='<img src="/photo.webp" srcset="/small.webp 400w, /photo.webp 1200w" sizes="100vw" width="1200" height="800" alt="作品" loading="lazy" decoding="async">';
 const css='@font-face{font-family:demo;src:url(/_astro/demo.woff2)}@media(max-width:800px){.grid{display:block}}';
 const intro='<div id="aperture-intro"></div><script>setTimeout(()=>{},2200)</script>';
 await writeFile(join(f.dist,'_astro/base.css'),css);await writeFile(join(f.dist,'_astro/home.css'),'.hero{height:100vh;height:100svh}');
 await writeFile(join(f.dist,'index.html'),`<html><head><link rel="stylesheet" href="/_astro/base.css"><link rel="stylesheet" href="/_astro/home.css"></head><body>${intro}${hero}${photo}<img id="viewer-image" loading="lazy" decoding="async"></body></html>`);
 const r=await optimizeHome(f),html=await readFile(join(f.dist,'index.html'),'utf8');
 assert.equal(r.styles,2);assert.equal(r.deferred,1);assert.ok(html.includes(hero));assert.ok(html.includes(intro));assert.ok(html.includes(css));
 assert.ok(html.indexOf('data-home-css="/_astro/base.css"')<html.indexOf('data-home-css="/_astro/home.css"'));
 assert.doesNotMatch(html,/<link[^>]+rel="stylesheet"/);
 assert.ok(html.includes('<noscript>'+photo+'</noscript>'));
 const jsMarkup=html.replace(/<noscript\b[^>]*>[\s\S]*?<\/noscript>/g,'');
 const tag=jsMarkup.match(/<img data-deferred-image[^>]*>/)![0];
 assert.match(tag,/data-src="\/photo.webp"/);assert.match(tag,/data-srcset="\/small.webp 400w, \/photo.webp 1200w"/);
 assert.doesNotMatch(tag,/\ssrcset=/);const placeholder=decodeURIComponent(tag.match(/\ssrc="data:image\/svg\+xml,([^"]+)"/)![1]);
 assert.match(placeholder,/viewBox="0 0 1200 800"/);assert.match(tag,/loading="lazy"/);assert.match(tag,/decoding="async"/);
 assert.deepEqual(await optimizeHome(f),{unchanged:true});assert.equal(await readFile(join(f.dist,'index.html'),'utf8'),html);
});

test('unexpected stylesheet URLs fail before altering the output HTML',async t=>{
 const f=await fixture(t),html='<head><link rel="stylesheet" href="https://example.org/styles.css"></head><body></body>';
 await writeFile(join(f.dist,'index.html'),html);await assert.rejects(optimizeHome(f),/Unexpected homepage stylesheet/);
 assert.equal(await readFile(join(f.dist,'index.html'),'utf8'),html);
});

test('large fingerprinted stylesheets remain cacheable across pages',async t=>{
 const f=await fixture(t);
 const link='<link rel="stylesheet" href="/_astro/shared.css">';
 await writeFile(join(f.dist,'_astro/shared.css'),'.shared{}'.repeat(3500));
 await writeFile(join(f.dist,'index.html'),'<head>'+link+'</head><body></body>');
 const report=await optimizeHome(f);
 assert.equal(report.cssBytes,0);
 assert.ok((await readFile(join(f.dist,'index.html'),'utf8')).includes(link));
});

test('homepage layout paints before a large shared font bundle with a no-script fallback',async t=>{
 const f=await fixture(t),link='<link rel="stylesheet" href="/_astro/typography.css">';
 const extra='<link rel="stylesheet" href="/_astro/album-extra.hash.css">';
 await writeFile(join(f.dist,'_astro/album-extra.hash.css'),'@font-face{font-family:album}');
 const layout='.cover{height:100vh}';
 const css='@font-face{font-family:demo;src:url(/_astro/font.woff2)}'.repeat(600)+layout;
 await writeFile(join(f.dist,'_astro/typography.css'),css);
 await writeFile(join(f.dist,'index.html'),'<head>'+link+extra+'</head><body></body>');
 await optimizeHome(f);
 const html=await readFile(join(f.dist,'index.html'),'utf8');
 assert.ok(html.includes('<template data-home-fonts>'+extra+'</template>'));
 assert.ok(html.includes(layout+'</style>'));assert.ok(html.includes('<template data-home-fonts>'+link+'</template>'));
 assert.ok(html.includes('<noscript>'+link+'</noscript>'));assert.ok(!html.includes('@font-face'));
});

test('cover preload follows the picture media condition and preferred format',async t=>{
 const f=await fixture(t);
 const media='(max-width: 800px) and (orientation: portrait)';
 const picture='<picture><source media="'+media+'" type="image/avif" srcset="/portrait.avif 780w" sizes="100vw"><source media="'+media+'" srcset="/portrait.webp 780w"><img class="hero-photo" src="/wide.webp" srcset="/wide.webp 1200w" sizes="100vw"></picture>';
 await writeFile(join(f.dist,'index.html'),'<head><meta name="viewport" content="width=device-width"></head><body>'+picture+'</body>');
 await optimizeHome(f);
 const html=await readFile(join(f.dist,'index.html'),'utf8');
 const hints=[...html.matchAll(/<link rel="preload"[^>]+>/g)].map(([tag])=>tag);
 assert.equal(hints.length,2);assert.ok(hints[0].includes('imagesrcset="/portrait.avif 780w"'));
 assert.ok(hints[0].includes('media="'+media+'"'));assert.ok(hints[1].includes('media="not all and '+media+'"'));
 assert.ok(!hints.some(tag=>tag.includes('/portrait.webp')));
});

test('selected prints include an inline photo, responsive files and an unchanged lightbox link',async t=>{
 const f=await fixture(t),dir=join(f.dist,'images');
 await mkdir(dir);
 const full=await sharp({create:{width:1248,height:832,channels:3,background:'#6197b4'}}).webp().toBuffer();
 await writeFile(join(dir,'print.webp'),full);
 const photo='<div class="print-image" data-print-source="/images/print.webp"><img src="/images/small.webp" srcset="/images/small.webp 820w, /images/print.webp 1248w" sizes="90vw" width="1248" height="832" alt="作品" loading="lazy" decoding="async"></div>';
 await writeFile(join(f.dist,'index.html'),'<head></head><body><a class="selected-print" href="/images/print.webp">'+photo+'</a></body>');
 await optimizeHome(f);
 const html=await readFile(join(f.dist,'index.html'),'utf8');
 assert.match(html,/href="\/images\/print.webp"/);
 assert.doesNotMatch(html,/data-print-source=/);
 const preview=html.match(/background:url\(data:image\/webp;base64,([^)]+)\)/)![1];
 const meta=await sharp(Buffer.from(preview,'base64')).metadata();
 assert.ok(meta.width<=160 && Math.abs(meta.width/meta.height-1.5)<.02);
 const set=html.match(/data-srcset="([^"]+)"/)![1];
 assert.doesNotMatch(set,/\/images\/print.webp/);
 assert.ok(html.includes('<noscript><img src="/images/small.webp" srcset="'+set+'"'));
 const widths=[];
 for(const item of set.split(', ')){
  const [url,descriptor]=item.split(' ');
  assert.match(url,/^\/_photos\/selected-ring\/[a-f0-9]+-\d+\.webp$/);
  const photo=await sharp(await readFile(join(f.dist,url))).metadata();
  assert.equal(descriptor,photo.width+'w');
  assert.ok(Math.abs(photo.width/photo.height-1.5)<.01);
  widths.push(photo.width);
 }
 assert.deepEqual(widths,[384,560,768,1080]);
 assert.deepEqual(await readFile(join(dir,'print.webp')),full);
});

test('selected preview sources must stay in the published image directory',async t=>{
 const f=await fixture(t);
 await writeFile(join(f.dist,'index.html'),'<div data-print-source="https://example.invalid/a.webp"><img src="/a.webp"></div>');
 await assert.rejects(optimizeHome(f),/Expected local print source/);
});

test('later covers use a cacheable preview while the original responsive image remains available',async t=>{
 const f=await fixture(t);
 await mkdir(join(f.dist,'_photos'));
 const source=await sharp({create:{width:1200,height:800,channels:3,background:'#6197b4'}}).webp().toBuffer();
 await writeFile(join(f.dist,'_photos/next.webp'),source);
 const first='<span hidden data-cover-frame data-url="/_photos/first.webp"></span>';
 const next='<span hidden data-cover-frame data-url="/_photos/next.webp" data-candidates="/_photos/next.webp 1200w"></span>';
 await writeFile(join(f.dist,'index.html'),'<head></head><body>'+first+next+'</body>');
 await optimizeHome(f);
 const html=await readFile(join(f.dist,'index.html'),'utf8');
 assert.ok(html.includes(first));
 assert.ok(html.includes('data-candidates="/_photos/next.webp 1200w"'));
 const previews=[...html.matchAll(/data-preview="(\/_photos\/cover-[a-f0-9]+\.webp)"/g)];
 assert.equal(previews.length,1);
 const meta=await sharp(await readFile(join(f.dist,previews[0][1]))).metadata();
 assert.equal(meta.width,480);
 assert.ok(Math.abs(meta.width!/meta.height!-1.5)<.01);
});
