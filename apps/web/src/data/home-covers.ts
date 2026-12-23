import type {Album, Settings} from '../lib/types';
import {albumSequence} from '../lib/album-chapters';
import {imageSet, imageUrl} from '../lib/images';

export const coverInterval = 8000;

interface Frame {
  album?: string;
  studio?: boolean;
  image?: ReturnType<typeof localCover>;
  photoId?: string;
  focus?: string;
  mobile?: [number, number]; // horizontal and vertical position, in percent
  shade: number;
}

function localCover(name: string, height: number, alt: string) {
  const url = (width: number) => '/images/covers/' + name + '-' + width + '.webp';
  return {
    src: url(2400), fallback: url(800), width: 2400, height, alt,
    srcset: [800, 1200, 1600, 2400].map(w => url(w) + ' ' + w + 'w').join(', '),
  };
}

// Keep the Studio selection attached to its own entry when reordering the sequence.
// Omit photoId to follow an album's cover, or pin a specific published frame.
const sequence: Frame[] = [
  {image: localCover('shanghai', 1350, '上海全景，黄浦江沿岸的楼群映着金色阳光。'), focus: '50% 50%', mobile: [51, 50], shade: 0.53},
  {album: 'kinmen-2026', studio: true, shade: .44},
  {album: 'dalian-2025', focus: '50% 52%', mobile: [35, 50], shade: .38},
  {image: localCover('marina', 1600, '航拍码头，快艇在成排停泊的船只之间划出白色尾迹。'), focus: '50% 50%', mobile: [53, 50], shade: 0.48},
  {album: 'nanjing-autumn-2026', focus: '50% 59%', mobile: [30, 50], shade: .31},
  {album: 'zhoushan-2026', focus: '50% 57%', mobile: [35, 50], shade: .34},
  {album: 'hong-kong-victoria', focus: '50% 53%', mobile: [30, 50], shade: .46},
  {album: 'singapore-2026', focus: '50% 55%', mobile: [71, 50], shade: .60},
  {image: localCover('tulips', 1600, '水珠悬在粉色和黄色的郁金香花田上方。'), focus: '50% 50%', mobile: [49, 50], shade: 0.47},
  {image: localCover('fruitshop', 1600, '海边的橙色 FRUIT SHOP 招牌下摆着椰子和菠萝。'), focus: '50% 50%', mobile: [3, 50], shade: 0.54},
];

type CoverSlide = ReturnType<typeof localCover> & {
  studio?: boolean; focus: string; mobile: string; portrait?: string; shade: number;
};

export function homeCovers(settings: Settings, albums: Album[]) {
  return sequence.flatMap<CoverSlide>(frame => {
    const [x, y] = frame.mobile ?? [50, 50];
    const mobile = x + '% ' + y + '%';
    if (frame.image) return [{
      ...frame.image, studio: false, focus: frame.focus ?? 'center', mobile,
      portrait: undefined, shade: frame.shade,
    }];
    const album = albums.find(item => item.slug === frame.album);
    const cover = frame.studio ? settings.homeCover : album?.cover;
    if (!cover) return [];
    const photo = frame.photoId && album
      ? albumSequence(album).find(item => item.id === frame.photoId)
      : cover.photo;
    if (!photo) return [];
    // For portrait phones, deliver just the visible strip of a wide photograph.
    // Convert CSS object-position (fraction of excess width) to the crop centre.
    const ratio = 9 / 16;
    const fraction = ratio * photo.image.height / photo.image.width;
    const portrait = !frame.studio && photo.image.assetRef && fraction < 1
      ? imageSet(photo, {focusX: fraction / 2 + (1 - fraction) * x / 100, focusY: .5}, ratio, 'hero')
      : undefined;
    return [{
      studio: frame.studio && !frame.photoId,
      src: imageUrl(photo, 2400, undefined, undefined, 'hero'),
      srcset: imageSet(photo, undefined, undefined, 'hero'),
      fallback: imageUrl(photo, 800),
      width: photo.image.width, height: photo.image.height,
      alt: photo.alt,
      focus: frame.focus ?? cover.focusX * 100 + '% ' + cover.focusY * 100 + '%',
      mobile, portrait,
      shade: frame.shade,
    }];
  });
}
