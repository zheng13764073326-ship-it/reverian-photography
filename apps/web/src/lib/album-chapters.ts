import type {Album, AlbumChapter, AlbumPhoto, Photo, PhotoItem} from './types';

type PhotoRef = {_ref: string};
export type StoredItem = Partial<PhotoItem> & {_ref?: string; photo?: PhotoRef};
export type StoredChapter = Omit<AlbumChapter, 'photos' | 'coverPhotoId'> & {photos?: StoredItem[]; coverPhoto?: PhotoRef};

export function albumResolver(photos: Photo[]) {
  const byId = new Map(photos.map(p => [p.id, p]));
  const byUrl = new Map(photos.map(p => [p.image.url, p]));
  return (item: StoredItem): AlbumPhoto | undefined => {
    const ref = item.photo?._ref ?? item._ref;
    // A hidden or withdrawn reference must never fall back to an embedded URL.
    const photo = ref ? byId.get(ref) : byId.get(item.id || '') ?? byUrl.get(item.src || '');
    if (!photo) return;
    return {...photo, src: photo.image.url, caption: item.caption ?? photo.caption,
      layoutSpan: item.layoutSpan === 'half' ? 'half' : 'full'};
  };
}

export function albumSequence(album: Album): Photo[] {
  if (album.volumes?.length) return album.volumes.flatMap(albumSequence);
  const chapters = album.chapters?.flatMap(chapter => chapter.photos);
  if (chapters?.length) return chapters;
  const body = album.photos?.length ? album.photos : (album.spreads ?? []).flatMap(s => s.photos);
  return [album.cover.photo, ...body];
}

export function readableChapters(chapters: StoredChapter[], resolve: ReturnType<typeof albumResolver>) {
  const anchors = new Set<string>();
  const seen = new Set<string>();
  return chapters.flatMap((chapter, i) => {
    const photos = (chapter.photos ?? []).flatMap(item => {
      const photo = resolve(item);
      if (!photo || seen.has(photo.id)) return [];
      seen.add(photo.id);
      return [photo];
    });
    if (!photos.length) return [];
    const base = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(chapter.id) ? chapter.id : 'chapter-'+(i+1);
    let id = base;
    while (anchors.has(id)) id += '-'+(i+1);
    anchors.add(id);
    return [{id, indexLabel:chapter.indexLabel || String(i+1).padStart(2,'0'), title:chapter.title,
      enTitle:chapter.enTitle, intro:chapter.intro, coverPhotoId:chapter.coverPhoto?._ref, photos}];
  });
}

export function chapterAlbums(parent: Album) {
  if (parent.volumes?.length) {
    return parent.volumes.map(album => ({chapterId: album.slug, album}));
  }
  return (parent.chapters ?? []).flatMap(chapter => {
    const cover = chapter.photos.find(photo => photo.id === chapter.coverPhotoId) ?? chapter.photos[0];
    if (!cover) return [];
    const album: Album = {
      id: parent.id + '/' + chapter.id,
      slug: parent.slug + '/' + chapter.id,
      title: chapter.title,
      subtitle: chapter.enTitle,
      city: parent.city,
      country: parent.country,
      date: parent.date,
      endDate: parent.endDate,
      excerpt: chapter.intro,
      intro: chapter.intro,
      preface: [],
      cover: {photo: cover, focusX: 0.5, focusY: 0.5},
      photos: chapter.photos,
    };
    return [{chapterId: chapter.id, album}];
  });
}

// Both native chapters and pre-existing volumes use the same sibling navigation.
export function albumPages(albums: Album[]) {
  return albums.flatMap((album, i) => {
    const children = chapterAlbums(album);
    return [
      {album, previous: albums[i-1], next: albums[i+1]},
      ...children.map(({chapterId, album: child}, j) => ({
        album: child, previous: children[j-1]?.album, next: children[j+1]?.album,
        parent: {
          title: album.title,
          href: '/albums/' + album.slug + '/#' + chapterId,
          chapterIndex: j + 1,
          chapterTotal: children.length,
        },
      })),
    ];
  });
}

export function albumPeriod(album: Album, yearsOnly = false) {
  const dates = (album.volumes?.length ? album.volumes : [album])
    .flatMap(a => a.endDate ? [a.date,a.endDate] : [a.date])
    .map(date => date.slice(0, yearsOnly ? 4 : 7).replace('-', '.')).sort();
  return dates[0] === dates.at(-1) ? dates[0] : dates[0] + '–' + dates.at(-1);
}
