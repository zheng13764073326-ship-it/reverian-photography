import type {Album} from './types';
import {albumPeriod} from './album-chapters.ts';
import {getArchiveStats} from './archive-stats.ts';
import {albumTaglines} from '../data/city-albums.ts';

// Editorial binding choices only. Photographs, titles, dates and routes come from the archive.
const bindings: Record<string, [string,string]> = {
  上海: ['Shanghai','#2b4352'],
  大连: ['Dalian','#39596a'], 苏州: ['Suzhou','#687d77'], 金门: ['Kinmen','#344739'],
  厦门: ['Xiamen','#a0533c'], 广州: ['Guangzhou','#733e35'], 香港: ['Hong Kong','#173f40'],
  南京: ['Nanjing','#854029'], 舟山: ['Zhoushan','#86683f'], 昆明: ['Kunming','#774959'],
  珠海: ['Zhuhai','#536f70'], 深圳: ['Shenzhen','#3f5262'], 重庆: ['Chongqing','#464267'],
  大理: ['Dali','#52686f'], 台北: ['Taipei','#41495a'], 新加坡: ['Singapore','#666936'],
  马六甲: ['Malacca','#984337'], 吉隆坡: ['Kuala Lumpur','#19605c'],
  京都: ['Kyoto','#624337'], 巴黎: ['Paris','#3f5664'], 杭州: ['Hangzhou','#536a58'],
  意大利北部: ['Northern Italy','#92634c'], 阿尔卑斯: ['Alps','#465c6c'],
};
export const serial=(n:number)=>String(n).padStart(2,'0');
function bookEntry(album:Album, number:string) {
  const [english,cloth]=bindings[album.city] ?? [album.slug.split('-')[0], '#374f4c'];
  const count=getArchiveStats([album]).frames;
  const title=album.title;
  const tagline=(album.tagline || albumTaglines[album.slug] || '').trim();
  const description=(album.excerpt || album.intro || album.preface[0]?.children.map(span=>span.text).join('') || '').trim();
  const excerpt=tagline || (description.match(/^.{8,66}?[。！？]/u)?.[0] ?? (description.length>58 ? description.slice(0,57)+'…' : description));
  return {album, number, title, english, cloth, count, excerpt,
    year:albumPeriod(album,true), period:albumPeriod(album,album.slug==='shanghai'), href:'/albums/'+album.slug+'/',
    depth: Math.min(8,3+Math.round(count/10))};
}
export type BookEntry=ReturnType<typeof bookEntry>;

// The shelf and the full photo grid use the same published order and chapter links.
export function catalogue(albums:Album[]) {
  return albums.map((album,i)=>bookEntry(album,serial(i+1)));
}
