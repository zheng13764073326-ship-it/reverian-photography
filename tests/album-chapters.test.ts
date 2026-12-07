import test from 'node:test';
import assert from 'node:assert/strict';
import {groupCityAlbums} from '../apps/web/src/data/city-albums.ts';
import {albumPages, albumPeriod, albumResolver, chapterAlbums, readableChapters} from '../apps/web/src/lib/album-chapters.ts';
import {getArchiveStats} from '../apps/web/src/lib/archive-stats.ts';
import {homeAlbumSelection} from '../apps/web/src/data/homepage.ts';
import type {Album,Photo} from '../apps/web/src/lib/types.ts';

const makePhoto=(id:string):Photo=>({id,title:id,alt:id,image:{url:'/images/'+id,width:800,height:600},
  tags:[],sections:[],featured:false,isPublic:true});
const cover=makePhoto('cover'), opening=makePhoto('opening'), closing=makePhoto('closing');
const album:Album={id:'book',slug:'book',title:'Book',city:'City',country:'Country',excerpt:'',date:'2026-12-01',
  preface:[],cover:{photo:cover,focusX:.5,focusY:.5},spreads:[{key:'spread',layout:'full',photos:[closing],text:[]}]};
const resolve=albumResolver([cover,opening,closing]);
const openingItem=resolve({id:opening.id,src:opening.image.url,caption:'opening caption',layoutSpan:'half'})!;
const chapter={id:'night',indexLabel:'01',title:'夜',enTitle:'NIGHT',intro:'',photos:[openingItem]};

test('chapter references resolve against the public library and preserve editorial overrides',()=>{
  assert.equal(openingItem.caption,'opening caption');
  assert.equal(openingItem.layoutSpan,'half');
  assert.equal(resolve({src:closing.image.url})?.layoutSpan,'full');
  assert.equal(resolve({photo:{_ref:'withdrawn'},src:opening.image.url}),undefined);
  const parsed=readableChapters([chapter,{...chapter,photos:[{_ref:'hidden'}]},
    {...chapter,photos:[{_ref:'opening'},{_ref:'closing'}]}],resolve);
  assert.deepEqual(parsed.map(c=>c.photos.map(p=>p.id)),[['opening'],['closing']]);
  assert.equal(new Set(parsed.map(c=>c.id)).size,2);
});
test('archive counts prefer chapters, then flat photos, then legacy spreads, counting the cover once',()=>{
  const flat=[resolve({_ref:'cover'})!,openingItem];
  assert.equal(getArchiveStats([album]).frames,2);
  assert.equal(getArchiveStats([{...album,chapters:[],photos:flat}]).frames,2);
  assert.equal(getArchiveStats([{...album,photos:flat,chapters:[{...chapter,photos:[flat[0]]}]}]).frames,1);
});
test('home slots honor pins, legacy curated order and hidden albums',()=>{
  const books=['extra','dali-2025','guangzhou-deep-alleys-2026','dalian-2025'].map(slug=>({...album,slug}));
  assert.deepEqual(homeAlbumSelection(books).map(a=>a.slug),['dalian-2025','guangzhou-deep-alleys-2026','dali-2025']);
  const pinned={...books[0],featuredOnHome:true,homeOrder:2 as const};
  assert.deepEqual(homeAlbumSelection([pinned,...books.slice(1),{...album,featuredOnHome:false,homeOrder:1}]).map(a=>a.slug),
    ['dalian-2025','extra','guangzhou-deep-alleys-2026']);
});

test('each child album has its own URL, cover, count and photo sequence',()=>{
  const last=resolve({_ref:'closing'})!, first=resolve({_ref:'cover'})!;
  const chapters=readableChapters([
    {...chapter,photos:[first,openingItem],coverPhoto:{_ref:'opening'}},
    {...chapter,id:'day',title:'昼',photos:[last],coverPhoto:{_ref:'withdrawn'}},
  ],resolve);
  const children=chapterAlbums({...album,chapters}).map(child=>child.album);
  assert.deepEqual(children.map(a=>a.slug),['book/night','book/day']);
  assert.deepEqual(children.map(a=>a.cover.photo.id),['opening','closing']);
  assert.deepEqual(children.map(a=>a.photos?.map(p=>p.id)),[['cover','opening'],['closing']]);
  assert.deepEqual(children.map(a=>getArchiveStats([a]).frames),[2,1]);
  assert.deepEqual(chapterAlbums(album),[]);
});

test('city collections keep original volumes, photo order, stories and links under one archive entry',()=>{
  const alleys={...album,city:'广州',slug:'guangzhou-deep-alleys-2026',date:'2026-11-12'};
  const river={...alleys,slug:'guangzhou-riverbank-2026',date:'2026-11-13',cover:{...album.cover,photo:opening},
    photos:[openingItem],homeOrder:2 as const,featuredOnHome:true};
  const city={...album,city:'苏州',slug:'suzhou-2025',date:'2025-10-01'};
  const lake={...city,slug:'suzhou-yangchenghu',date:'2026-10-03'};
  const book={...album,chapters:[chapter]};
  const original=[city,book,lake,alleys,river];
  const grouped=groupCityAlbums(original);
  assert.deepEqual(grouped.map(a=>a.slug),['suzhou','book','guangzhou']);
  assert.deepEqual(getArchiveStats(grouped),getArchiveStats(original));
  assert.equal(getArchiveStats([grouped[2]]).frames,3);
  assert.equal(grouped[0].cover,city.cover);
  assert.equal(grouped[2].cover,alleys.cover);
  assert.equal(albumPeriod(grouped[0],true),'2025–2026');
  assert.equal(albumPeriod(grouped[0]),'2025.10–2026.10');
  assert.equal(albumPeriod(grouped[2]),'2026.11');
  assert.equal(homeAlbumSelection(grouped)[1],grouped[2]);
  const pages=albumPages(grouped);
  assert.deepEqual(pages.map(p=>p.album.slug),['suzhou',city.slug,lake.slug,'book','book/night','guangzhou',alleys.slug,river.slug]);
  assert.equal(pages[1].album,city);
  assert.equal(pages[1].next,lake);
  assert.equal(pages[2].previous,city);
  assert.equal(pages[2].next,undefined);
  assert.equal(pages[3].next,grouped[2]);
  assert.equal(pages[4].parent?.href,'/albums/book/#night');
  assert.equal(pages[6].parent?.href,'/albums/guangzhou/#'+alleys.slug);
  assert.equal(pages[7].album,river);
  assert.deepEqual(groupCityAlbums([book,lake,river]),[book,lake,river]);
});
