import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import test from 'node:test';

const require=createRequire(import.meta.url);
const assets=new URL('../apps/web/src/assets/reading-fonts/',import.meta.url);
const faces=(css:string)=>[...css.matchAll(/@font-face\s*\{([^}]+)\}/g)].map(([,body])=>({
 family:body.match(/font-family:\s*'([^']+)'/)![1],
 weights:body.match(/font-weight:\s*([^;]+)/)![1],
 file:body.match(/url\(['"]?([^'")]+)/)![1],
 ranges:[...body.matchAll(/U\+([A-F\d]+)(?:-([A-F\d]+))?/gi)].map(([,a,b])=>[parseInt(a,16),parseInt(b||a,16)]),
}));

test('reading subsets share weight descriptors with their full Unicode families',async()=>{
 const local=faces(await readFile(new URL('reading.css',assets),'utf8'));
 for(const family of ['serif','sans']){
  const source=faces(await readFile(require.resolve('@fontsource-variable/noto-'+family+'-sc/wght.css'),'utf8'));
  const shared=local.filter(face=>face.family===source[0].family);
  assert.ok(shared.length);
  // Different weight ranges can make Chromium skip the other ranges even at 400.
  assert.deepEqual(new Set(shared.map(f=>f.weights)),new Set(source.map(f=>f.weights)));
 }
});

test('Hong Kong prompt subsets cover the heading and intro at the original variable weights',async()=>{
 const {subsets}=await import('../scripts/home-fonts.mjs');
 for(const [family,text] of [['serif','AI 提示詞庫'],['sans','這裏的提示詞，複製後試試。']]){
  const sheet='@fontsource-variable/noto-'+family+'-hk/wght.css';
  const [source]=faces(await readFile(require.resolve(sheet),'utf8'));
  const {css,missing}=await subsets(sheet,text,source.family,'normal');
  assert.equal(missing,'');
  const rules=css.match(/@font-face\{[^}]+\}/g)??[];
  assert.ok(rules.length);
  for(const rule of rules){
   assert.ok(rule.includes('font-weight:'+source.weights+';'));
   assert.ok(rule.includes('src:url(data:font/woff2;base64,'));
  }
  const points=new Set([...css.matchAll(/U\+([a-f\d]+)/gi)].map(([,cp])=>parseInt(cp,16)));
  for(const c of text)assert.ok(points.has(c.codePointAt(0)!),'missing '+c);
 }
});

test('HK uses lower full-width stops for both page and cover fonts without replacing other glyphs',async()=>{
 const {subsets}=await import('../scripts/home-fonts.mjs');
 for(const face of ['serif','sans']){
  const sheet=(region:string)=>'@fontsource-variable/noto-'+face+'-'+region+'/wght.css';
  const stops='，。、；：',rest='風海「」！？…';
  for(const weight of [undefined,'400']){
   const make=(region:string,text:string)=>subsets(sheet(region),text,'Sample','normal',weight);
   const hk=await make('hk',rest+stops);
   const sc=await make('sc',stops);
   assert.equal(hk.missing,'');
   assert.equal(sc.missing,'');
   assert.ok(sc.css.length>0 && hk.css.includes(sc.css));
   assert.notEqual((await make('hk',rest)).css,(await make('sc',rest)).css);
  }
 }
});

test('the photo-note supplement covers Hong Kong text and flip controls without duplicating album glyphs',async()=>{
 const css=await Promise.all(['reading.css','album-extra.css'].map(file=>readFile(new URL(file,assets),'utf8')));
 const serif=faces(css.join('\n')).filter(face=>face.family.includes('Serif'));
 const note=serif.find(face=>face.file.endsWith('notoserifsc-stories.woff2'))!;
 assert.ok(note);
 assert.equal((await readFile(new URL(note.file,assets))).toString('ascii',0,4),'wOF2');
 const covers=(face:typeof note,cp:number)=>face.ranges.some(([a,b])=>a<=cp&&cp<=b);
 for(const c of '闪烁旺遍剩幸童翻至背面返回照片'){
  assert.equal(serif.filter(face=>covers(face,c.codePointAt(0)!)).length,1,c);
 }
 for(const face of serif.filter(face=>face!==note)){
  if(face.family===note.family)assert.equal(face.weights,note.weights);
  for(const [a,b] of note.ranges)assert.ok(!face.ranges.some(([x,y])=>a<=y&&x<=b));
 }
});

test('Singapore preface and Dalian lightbox caption characters are present in both local album faces',async()=>{
 const local=faces(await readFile(new URL('album-extra.css',assets),'utf8'));
 for(const family of ['Album Serif SC','Album Sans SC']){
  const extra=local.find(f=>f.family===family&&f.file.endsWith('-album-extra.woff2'))!;
  assert.ok(extra);
  for(const c of '井刹匿卷坡巴杂混滨皆盛纪违七贤岭鼠'){
   const cp=c.codePointAt(0)!;
   assert.ok(extra.ranges.some(([a,b])=>a<=cp&&cp<=b),family+' missing '+c);
  }
 }
});
