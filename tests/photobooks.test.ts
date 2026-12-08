import test from 'node:test';
import assert from 'node:assert/strict';
import {chapterAlbums} from '../apps/web/src/lib/album-chapters.ts';
import {archiveSource} from '../apps/web/src/lib/album-return.ts';
import {catalogue} from '../apps/web/src/lib/photobooks.ts';
import {getArchiveStats} from '../apps/web/src/lib/archive-stats.ts';
import type {Album,AlbumPhoto} from '../apps/web/src/lib/types.ts';

function album(slug:string,city:string,count=1):Album {
  const photos:AlbumPhoto[]=Array.from({length:count},(_,i)=>({
    id:slug+i,title:slug,alt:slug,src:'/'+slug+i,image:{url:'/'+slug+i,width:800,height:600},
    isPublic:true,featured:false,tags:[],sections:[],
  }));
  return {slug,id:slug,title:city+' · '+slug,city,country:'中国',date:'2026-01-02',photos,
    cover:{photo:photos[0],focusX:.5,focusY:.5},preface:[],excerpt:'相机拍下河岸上低飞的白鹭。第二句。'};
}

test('book metadata follows unique public photos, original dates, links and editorial titles',()=>{
  const a=album('one','甲城',10),b=album('two','甲城',48);
  const books=catalogue([a,b]);
  assert.deepEqual(books.map(x=>[x.title,x.count,x.period,x.href]),[[a.title,10,'2026.01','/albums/one/'],[b.title,48,'2026.01','/albums/two/']]);
  assert.equal(books[0].excerpt,'相机拍下河岸上低飞的白鹭。');
  assert(books[1].depth>books[0].depth);
  assert.equal(getArchiveStats([a,b]).cities,1);
});
test('city volumes and chapters preserve all separate routes, without inflating the main numbering',()=>{
  const a=album('one','苏州'),b=album('two','苏州');
  const c={...album('three','香港'),chapters:[{id:'night',indexLabel:'01',title:'夜',enTitle:'Night',intro:'',photos:a.photos!}]};
  const groups=catalogue([{...a,slug:'both',volumes:[a,b]},c]);
  assert.deepEqual(groups.map(x=>x.number),['01','02']);
  assert.deepEqual(groups.flatMap(g=>chapterAlbums(g.album).map(c=>c.album.slug)),['one','two','three/night']);
  assert.equal(groups[0].count,2);
});
test('homepage shelf follows every published volume in archive order, regardless of prior preview flags',()=>{
  const rows=Array.from({length:12},(_,i)=>album(String(i),'城'+i));
  rows[0].showOnHome=false;
  rows[7].homeOrder=2;rows[7].featuredOnHome=true;
  rows[8].featuredOnHome=false;
  const shelf=catalogue(rows);
  assert.deepEqual(shelf.map(book=>book.album.slug),rows.map(album=>album.slug));
  assert.deepEqual(shelf.map(book=>book.number),['01','02','03','04','05','06','07','08','09','10','11','12']);
});

test('album return follows the actual shelf or grid through anchors, sibling volumes and chapters',()=>{
  const origin='https://reverian.cc';
  const source=(...paths:string[])=>archiveSource(paths.map((path,index)=>({
    index,key:String(index),url:new URL(path,origin).href,
  })),paths.length,origin);
  assert.deepEqual(source('/#albums','/albums/suzhou/','/albums/suzhou-2025/','/albums/suzhou/#suzhou-2025'),{key:'0',home:true});
  assert.deepEqual(source('/','/albums/kinmen-2026/','/albums/kinmen-2026/#album-sequence'),{key:'0',home:true});
  assert.deepEqual(source('/','/albums/','/albums/dalian-2025/'),{key:'1',home:false});
  assert.equal(source('/','/about/','/albums/dalian-2025/'),undefined);
  assert.equal(source('/','https://example.org/albums/'),undefined);
  assert.equal(source(),undefined);
});
