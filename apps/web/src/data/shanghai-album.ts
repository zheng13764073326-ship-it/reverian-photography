import data from './shanghai-album.json';
import type {Album, AlbumChapter, AlbumPhoto, Photo} from '../lib/types';

export type LocalImageMeta = {
  width: number;
  height: number;
  full: {src: string; width: number; height: number; bytes: number};
  thumbnail: {src: string; width: number; height: number; bytes: number};
  thumbnails: {src: string; width: number; height: number; bytes: number}[];
};

export const shanghaiImages: Record<string, LocalImageMeta> = data.images;

function makePhoto(
  id: string,
  localKey: string,
  title: string,
  alt: string,
): Photo {
  const meta = shanghaiImages[localKey];
  return {
    id,
    title,
    alt,
    location: {city: data.album.city, country: data.album.country},
    tags: ['上海', '城市'],
    sections: [],
    featured: false,
    isPublic: true,
    image: {
      localKey,
      url: meta.full.src,
      width: meta.width,
      height: meta.height,
    },
  };
}

const coverPhoto = makePhoto(
  'shanghai-cover',
  data.album.coverKey,
  '上海 · 魔都万象',
  '上海全景，黄浦江与苏州河两岸的楼群映着落日金色余晖。',
);

const chapters: AlbumChapter<AlbumPhoto>[] = data.chapters.map((chapter) => ({
  id: chapter.id,
  indexLabel: chapter.indexLabel,
  title: chapter.title,
  enTitle: chapter.enTitle,
  intro: chapter.intro,
  coverPhotoId: (chapter as {coverPhotoId?: string}).coverPhotoId,
  photos: chapter.photos.map((item): AlbumPhoto => {
    const photo = makePhoto(
      item.id,
      item.localKey,
      chapter.title,
      `上海 · ${chapter.title}`,
    );
    const caption = (item as {caption?: string}).caption;
    return {
      ...photo,
      caption,
      src: photo.image.url,
      layoutSpan: 'full',
    };
  }),
}));

export const shanghaiAlbum: Album = {
  id: data.album.id,
  slug: data.album.slug,
  title: data.album.title,
  subtitle: data.album.subtitle,
  city: data.album.city,
  country: data.album.country,
  date: data.album.date,
  endDate: data.album.endDate,
  excerpt: data.album.intro.replace(/\r?\n\s*\r?\n/g, '\n').replace(/\r?\n/g, ''),
  intro: data.album.intro,
  preface: [],
  cover: {photo: coverPhoto, focusX: 0.5, focusY: 0.5},
  chapters,
  showOnHome: true,
  featuredOnHome: true,
  homeOrder: 1,
};
