import type {Album} from '../lib/types';

const collections = [
  {
    slug: 'guangzhou',
    title: '广州 · 从深巷到江岸',
    intro: '骑楼下，单车从老招牌前穿过。走到珠江边，暮色落在塔尖，两岸的灯一盏盏亮起。',
    members: ['guangzhou-deep-alleys-2026', 'guangzhou-riverbank-2026'],
  },
  {
    slug: 'suzhou',
    title: '苏州 · 飞檐与湖光',
    intro: '两个秋天，一回在老城的飞檐后望见天际线，一回在阳澄湖边看晴光与舟影。',
    members: ['suzhou-2025', 'suzhou-yangchenghu'],
  },
];

// Group only resolved, public albums. A lone remaining volume keeps its own entry.
export function groupCityAlbums(albums: Album[]): Album[] {
  for (const {slug, title, intro, members} of collections) {
    const volumes = albums.filter(album => members.includes(album.slug));
    if (volumes.length < 2 || albums.some(album => album.slug === slug)) continue;
    const first = volumes[0];
    const home = volumes.find(a => a.homeOrder && (a.featuredOnHome ?? a.showOnHome ?? true))
      ?? volumes.find(a => a.featuredOnHome) ?? first;
    const parent: Album = {
      id: 'city-' + slug, slug, title, intro, excerpt: intro, preface: [],
      city: first.city, country: first.country, date: first.date, cover: first.cover, volumes,
      showOnHome: home.showOnHome, featuredOnHome: home.featuredOnHome, homeOrder: home.homeOrder,
    };
    albums = albums.flatMap(album => album === first ? [parent] : volumes.includes(album) ? [] : [album]);
  }
  return albums;
}
