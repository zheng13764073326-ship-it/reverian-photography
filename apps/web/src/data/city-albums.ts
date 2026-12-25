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

export const homeAlbumOrder = [
  'shanghai',
  'hong-kong-victoria',
  'singapore-2026',
  'chongqing-2026',
  'nanjing-autumn-2026',
  'xiamen-2026',
  'kuala-lumpur-2026',
  'dalian-2025',
  'suzhou',
  'zhoushan-2026',
  'guangzhou',
  'dali-2025',
] as const;

export const archiveAlbumOrder = [
  ...homeAlbumOrder,
  'kinmen-2026',
  'hangzhou-2026',
  'kunming-2025',
  'shenzhen-future-city',
  'malacca-2026',
  'macau-2025',
  'zhuhai-2025',
  'taipei-not-yet-2026',
] as const;

export const albumTaglines: Record<string, string> = {
  shanghai: '在最熟悉的城市，寻找永不重复的黄昏。',
  'hong-kong-victoria': '有些城市，尚未抵达，便已开始怀念。',
  'singapore-2026': '赤道以北，夏日没有尽头。',
  'chongqing-2026': '山城将人间的烟火，层层叠叠地铺向天空。',
  'nanjing-autumn-2026': '六朝旧梦，终究抵不过一场盛大的秋天。',
  'xiamen-2026': '海风替我寄来了一整个夏天。',
  'kuala-lumpur-2026': '热带的阳光，偏爱一切浓烈的色彩。',
  'dalian-2025': '风从遥远的地方来，带着海的消息。',
  suzhou: '千年的月色，落在新旧交叠的屋檐。',
  'zhoushan-2026': '那天清晨，我们在潮水退去的地方等太阳。',
  guangzhou: '穿过老城的烟火，恰逢珠江的黄昏。',
  'dali-2025': '风有了形状，时间也有了闲暇。',
  'kinmen-2026': '海峡很窄，岁月却很长。',
  'hangzhou-2026': '春天该很好，你若尚在场~',
  'kunming-2025': '春天在此长住，候鸟如约而来。',
  'shenzhen-future-city': '在这里，明天似乎比别处来得更早。',
  'malacca-2026': '季风年年如约，故人已远航数百年。',
  'macau-2025': '一条窄巷的距离，隔着两个时代。',
  'zhuhai-2025': '海天相接处，藏着南国的温柔。',
  'taipei-not-yet-2026': '与一座素未谋面的城市，共度了一夜。',
};

const homeSet = new Set<string>(homeAlbumOrder);
const orderIndex = new Map<string, number>(archiveAlbumOrder.map((slug, index) => [slug, index]));

export function orderArchiveAlbums(albums: Album[]): Album[] {
  return [...albums].sort((a, b) => {
    const ia = orderIndex.get(a.slug) ?? Number.MAX_SAFE_INTEGER;
    const ib = orderIndex.get(b.slug) ?? Number.MAX_SAFE_INTEGER;
    return ia - ib;
  });
}

export function homeShelfAlbums(albums: Album[]): Album[] {
  const curated = albums.filter(album => homeSet.has(album.slug));
  return curated.length ? orderArchiveAlbums(curated) : albums;
}
