import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,readFile,rm} from 'node:fs/promises';
import {join,dirname,resolve} from 'node:path';
import {tmpdir} from 'node:os';
import sharp from 'sharp';
import {optimizeAlbums} from '../scripts/optimize-albums.mjs';

async function fixture(t:import('node:test').TestContext) {
  const dist=await mkdtemp(join(tmpdir(),'reverian-albums-'));
  t.after(async()=>{
    assert.equal(dirname(resolve(dist)),resolve(tmpdir()));
    await rm(dist,{recursive:true,force:true});
  });
  const chapter=join(dist,'albums','city','night');
  await mkdir(chapter,{recursive:true});
  await mkdir(join(dist,'_photos'));
  const image=await sharp({create:{width:400,height:600,channels:3,background:'#932473'}}).webp().toBuffer();
  await writeFile(join(dist,'_photos','small.webp'),image);
  return {dist,chapter:join(chapter,'index.html'),image,log:()=>{}};
}

const img='<img data-fallback-src="/_photos/medium.webp" src="/_photos/large.webp" srcset="/_photos/small.webp 400w, /_photos/medium.webp 800w, /_photos/large.webp 1200w" sizes="90vw" width="1600" height="2400" alt="海边" loading="lazy" decoding="async">';
const page=(body:string)=>'<html><head><meta name="viewport" content="width=device-width"></head><body><main>'+body+'</main></body></html>';
const frame='<a class="image-frame" style="background:#EAE8E0;aspect-ratio:0.6667;" data-lightbox data-story-text="手记" href="/full.webp">'+img+'</a>';

test('archive pages share cached photo previews and retain their cover, story, full image and no-JS source', async t=>{
  const f=await fixture(t);
  const cover='<span class="image-frame" style="background:#EAE8E0;aspect-ratio:1.5;">'+
    img.replace('<img ','<img style="object-position:25% 65%;object-fit:contain;" ')+'</span>';
  const src=page(cover+frame);
  await writeFile(join(f.dist,'index.html'),src);
  await writeFile(join(f.dist,'albums/index.html'),src);
  await writeFile(f.chapter,page(frame.replace('loading="lazy"', 'data-album-cover="true" fetchpriority="high" loading="eager"')+frame));
  const stats=await optimizeAlbums(f);
  assert.equal(stats.frames,4);
  assert.equal(stats.pages,2);
  assert.equal(stats.previews,1);
  assert.equal(await readFile(join(f.dist,'index.html'),'utf8'),src);
  assert.deepEqual(await readFile(join(f.dist,'_photos/small.webp')),f.image);
  const index=await readFile(join(f.dist,'albums/index.html'),'utf8');
  assert.ok(index.includes('background-position:25% 65%;background-size:contain'));
  assert.ok(index.includes('data-album-cover="true" fetchpriority="high" loading="eager"'));
  assert.ok(index.includes('imagesrcset="/_photos/small.webp 400w, /_photos/medium.webp 800w"'));
  const html=await readFile(f.chapter,'utf8');
  assert.ok(!index.includes('album-compact-hint'));
  assert.ok(html.includes('album-compact-hint') && html.includes('(prefers-reduced-data: reduce)'));
  assert.match(html, /<noscript><picture[^>]*>[\s\S]*?<img[^>]*data-album-cover[^>]*><\/picture><\/noscript>/);
  assert.equal(html.split('id="album-image-loader"').length,2);
  assert.ok(html.includes('data-story-text="手记" href="/full.webp"'));
  assert.ok(html.includes('data-srcset="/_photos/small.webp 400w, /_photos/medium.webp 800w, /_photos/large.webp 1200w"'));
  assert.ok(html.includes('<noscript>'+img+'</noscript>'));
  const preview=html.match(/background-image:url\(data:image\/webp;base64,([^)]+)\)/)![1];
  const info=await sharp(Buffer.from(preview,'base64')).metadata();
  assert.equal(info.format,'webp');
  assert.ok(info.height<=128 && Math.abs(info.width/info.height-2/3)<0.01);
  assert.equal((await optimizeAlbums(f)).pages,0);
  assert.equal(await readFile(f.chapter,'utf8'),html);
});

test('invalid or off-site thumbnails never replace album markup',async t=>{
  const f=await fixture(t);
  const html=page(frame.replace('/_photos/small.webp','https://example.org/no.webp'));
  await writeFile(f.chapter,html);
  await assert.rejects(optimizeAlbums(f),/Expected a local album WebP/);
  assert.equal(await readFile(f.chapter,'utf8'),html);
});

test('album layout is available before font catalogs and keeps the no-script stylesheet', async t=>{
  const f=await fixture(t);
  const href='/_astro/global.demo.css';
  const tag='<link rel="stylesheet" href="'+href+'">';
  await mkdir(join(f.dist,'_astro'));
  await writeFile(join(f.dist,href),'@font-face{font-family:demo;src:url(/demo.woff2)}.grid{display:flex}');
  await writeFile(f.chapter,page(frame).replace('</head>',tag+'</head>'));
  await optimizeAlbums(f);
  const html=await readFile(f.chapter,'utf8');
  assert.ok(html.includes('<style>.grid{display:flex}</style><template data-album-fonts>'+tag+'</template><noscript>'+tag+'</noscript>'));
  assert.ok(!html.includes('@font-face'));
});
