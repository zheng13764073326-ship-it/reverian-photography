import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,stat} from 'node:fs/promises';
import {selectFrames,selectWildFrames,frameGeometry,type WildFrame,type AboveFrame} from '../apps/web/src/lib/collections.ts';

type Entry = Omit<WildFrame,'src'> & ({src:string;fullSrc:string} | {photoId:string});
const wild:Entry[]=JSON.parse(await readFile(new URL('../apps/web/src/data/collections/wild-encounters.json',import.meta.url),'utf8'));
const chapters:{id:string}[]=JSON.parse(await readFile(new URL('../apps/web/src/data/collections/wild-series.json',import.meta.url),'utf8'));
const chapterIds=chapters.map(chapter=>chapter.id);
const above:AboveFrame[]=JSON.parse(await readFile(new URL('../apps/web/src/data/collections/from-above.json',import.meta.url),'utf8'));

test('collection data keeps unique IDs, supported categories and stable image geometry',()=>{
  assert.equal(new Set([...wild,...above].map(frame=>frame.id)).size,wild.length+above.length);
  for(const frame of [...wild,...above])assert.ok(frame.title);
  for(const frame of wild){
    assert.ok(['birds','beneath-the-blue','living-portraits'].includes(frame.category));
    if (frame.category==='living-portraits') assert.ok(chapterIds.includes(frame.seriesId));
    assert.ok(frame.metaLeft && frame.metaRight);
    assert.equal(typeof frame.caption,'string');
    assert.ok(['full','half'].includes(frame.layoutSpan));
    assert.equal(typeof frame.featured,'boolean');
    assert.ok('photoId' in frame ? frame.photoId : frame.src);
    const {width,height,padding}=frameGeometry(frame);
    assert.ok(width>0&&height>0);assert.equal(padding,height/width*100);
  }
  for(const frame of above){assert.ok(['aerial','window'].includes(frame.category));assert.ok(frame.meta);}
});

test('Nanjing has twelve paired WebP assets, two panoramas and four interleaved featured plates',async()=>{
  const series=selectWildFrames(wild,'living-portraits',chapterIds).filter(f=>f.seriesId==='nanjing-0700');
  assert.equal(series.length,12);
  for(const [i,frame] of series.entries()){
    assert.equal(frame.metaLeft,`${String(i+1).padStart(2,'0')} / 12`);
    assert.equal(frame.metaRight,'16:9 · 07:00 AM');
    assert.equal(frame.aspectRatio,'16:9');
    assert.equal(frame.layoutSpan,[0,5].includes(i)?'full':'half');
    assert.equal(frame.featured,[0,5,7,11].includes(i));
    assert.ok('src' in frame);
    for(const file of [frame.src,frame.fullSrc]) assert.ok((await stat(new URL('../apps/web/public'+file,import.meta.url))).isFile());
  }
  const all=selectWildFrames(wild,'all',chapterIds);
  assert.deepEqual(all.filter(f=>f.seriesId==='nanjing-0700'),series.filter(f=>f.featured));
  assert.ok(all.some(f=>f.category==='birds'));
  assert.ok(all.every((f,i)=>f.seriesId!=='nanjing-0700'||all[i-1]?.seriesId!=='nanjing-0700'));
});

test('portrait chapters stay in editorial order with fragments last, independent of ALL order',()=>{
  assert.equal(chapterIds.at(-1),'fragments');
  const records=['fragments','second','first','first'].map((seriesId,i)=>({seriesId,category:'living-portraits',featured:i===0,id:i}));
  assert.deepEqual(selectWildFrames(records,'living-portraits',['first','second','fragments']).map(f=>f.id),[2,3,1,0]);
  assert.deepEqual(selectWildFrames(records,'all',[]).map(f=>f.id),[0]);
});

test('filtering happens before pagination, preserves source order and never mutates data',()=>{
  const items=Array.from({length:30},(_,i)=>({id:i,category:i%2?'birds':'beneath',src:i===1?'/future.webp':''}));
  const snapshot=JSON.stringify(items);
  assert.deepEqual(selectFrames(items,'birds',12).map(f=>f.id),Array.from({length:12},(_,i)=>i*2+1));
  assert.equal(selectFrames(items,'birds',24).length,15);
  assert.equal(selectFrames(items,'all',12).length,12);
  assert.equal(selectFrames(items,'birds')[0].src,'/future.webp');
  assert.deepEqual(selectFrames(items,'missing'),[]);
  assert.deepEqual(selectFrames(items,'all',0),[]);
  assert.equal(JSON.stringify(items),snapshot);
});

test('aerial sequences retain wide/half/half rhythm after each category filter',()=>{
  for(const category of ['all','aerial','window']){
    const frames=selectFrames(above,category);
    assert.ok(frames.length>0);assert.equal(frames.length%3,0);
    frames.forEach((frame,i)=>assert.equal(frame.layout,i%3===0?'wide':'half'));
  }
  assert.equal(frameGeometry({layout:'wide'}).aspectRatio,'21:9');
  assert.equal(frameGeometry({layout:'half'}).aspectRatio,'3:2');
  assert.equal(frameGeometry({aspectRatio:'2:3'}).padding,150);
  for(const aspectRatio of ['0:3','-1:2','1:NaN','3:2:1','landscape'])assert.throws(()=>frameGeometry({aspectRatio}),/Invalid frame/);
});

test('Mandai plates keep all thirty photographs, translated names and separate marine and bird sequences', async()=>{
  const plates=wild.filter(frame=>frame.seriesId==='mandai');
  assert.equal(plates.length,30);
  const marine=plates.filter(frame=>frame.category==='beneath-the-blue');
  assert.deepEqual(marine.map(frame=>frame.id).sort(),['mandai-dsc02803','mandai-dsc02851']);
  assert.equal(plates.filter(frame=>frame.category==='birds').length,28);
  assert.equal(new Set(plates.map(frame=>'src' in frame && frame.fullSrc)).size,30);
  for(const frame of plates){
    assert.equal(frame.title.includes('企鹅'),frame.category==='beneath-the-blue');
    assert.match(frame.metaLeft,/[A-Za-z]/);
    assert.ok('src' in frame && frame.smallSrc);
    for(const asset of [frame.smallSrc,frame.src,frame.fullSrc]){
      assert.ok((await stat(new URL('../apps/web/public'+asset,import.meta.url))).isFile());
    }
  }
  for(const frame of wild.filter(f=>f.category==='birds'||f.category==='beneath-the-blue')){
    assert.equal(frame.caption,'');
    assert.doesNotMatch(frame.title+(frame.otherBird?.name??''),/疑似/);
    assert.match(frame.metaLeft,/[A-Za-z]/);
  }
  for(const id of ['mandai-dsc03184','mandai-dsc03226']){
    assert.ok(plates.find(frame=>frame.id===id)?.otherBird?.english);
  }
});

test('wildlife layouts keep smaller photographs in pairs between full-width plates',()=>{
  for(const category of ['all','birds','beneath-the-blue']){
    let pending=false;
    for(const frame of selectWildFrames(wild,category,chapterIds)){
      if(frame.layoutSpan==='half') pending=!pending;
      else assert.equal(pending,false,frame.id);
    }
    assert.equal(pending,false,category);
  }
});
