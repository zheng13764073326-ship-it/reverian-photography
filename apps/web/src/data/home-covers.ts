import type {Album, Settings} from '../lib/types';
import {albumSequence} from '../lib/album-chapters';
import {imageSet, imageUrl} from '../lib/images';

export const coverInterval = 8000;

interface Frame {
  album: string;
  studio?: boolean;
  href?: string;
  image?: {src: string; srcset?: string; width: number; height: number; alt: string};
  photoId?: string;
  focus?: string;
  mobile?: [number, number]; // horizontal and vertical position, in percent
  shade: number;
  title?: string;
  city?: string;
  year?: string;
}

// Keep the Studio selection attached to its own entry when reordering the sequence.
// Omit photoId to follow an album's cover, or pin a specific published frame.
const sequence: Frame[] = [
  {album: 'kinmen-2026', studio: true, shade: .44},
  {album: 'dalian-2025', focus: '50% 52%', mobile: [35, 50], shade: .38},
  {album: 'nanjing-autumn-2026', focus: '50% 59%', mobile: [30, 50], shade: .31},
  {album: 'singapore-2026', focus: '50% 55%', mobile: [71, 50], shade: .60},
  {album: 'zhoushan-2026', focus: '50% 57%', mobile: [35, 50], shade: .34},
  {album: 'hong-kong-victoria', focus: '50% 53%', mobile: [30, 50], shade: .46},
];

export function homeCovers(settings: Settings, albums: Album[]) {
  return sequence.flatMap(frame => {
    const album = albums.find(item => item.slug === frame.album);
    const cover = frame.studio ? settings.homeCover : album?.cover;
    if (!cover) return [];
    const photo = frame.photoId && album
      ? albumSequence(album).find(item => item.id === frame.photoId)
      : cover.photo;
    if (!photo) return [];
    const {image} = frame;
    const [x, y] = frame.mobile ?? [50, 50];
    // For portrait phones, deliver just the visible strip of a wide photograph.
    // Convert CSS object-position (fraction of excess width) to the crop centre.
    const ratio = 9 / 16;
    const fraction = ratio * photo.image.height / photo.image.width;
    const portrait = !frame.studio && !image && photo.image.assetRef && fraction < 1
      ? imageSet(photo, {focusX: fraction / 2 + (1 - fraction) * x / 100, focusY: .5}, ratio, 'hero')
      : undefined;
    return [{
      studio: frame.studio && !image && !frame.photoId,
      src: image?.src ?? imageUrl(photo, 2400, undefined, undefined, 'hero'),
      srcset: image ? image.srcset ?? image.src + ' ' + image.width + 'w' : imageSet(photo, undefined, undefined, 'hero'),
      fallback: image?.src ?? imageUrl(photo, 800),
      width: image?.width ?? photo.image.width, height: image?.height ?? photo.image.height,
      alt: image?.alt ?? photo.alt,
      title: frame.title ?? image?.alt ?? photo.title,
      city: frame.city ?? photo.location?.city ?? album?.city ?? '',
      year: frame.year ?? (photo.takenAt || album?.date)?.slice(0, 4) ?? '',
      href: frame.href ?? (album ? '/albums/' + album.slug + '/' : '/albums/'),
      focus: frame.focus ?? cover.focusX * 100 + '% ' + cover.focusY * 100 + '%',
      mobile: x + '% ' + y + '%', portrait,
      shade: frame.shade,
    }];
  });
}
