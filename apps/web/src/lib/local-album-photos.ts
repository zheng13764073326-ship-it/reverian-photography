import {realpath} from 'node:fs/promises';
import {isAbsolute, relative, resolve} from 'node:path';
import sharp from 'sharp';
import type {Photo} from './types';
import type {StoredChapter, StoredItem} from './album-chapters';

type SourceAlbum = {city:string; country:string; coverImage?:string; photos?:StoredItem[]; chapters?:StoredChapter[]};

// Flat albums may already point at public site images instead of photo-library references.
export async function localAlbumPhotos(albums:SourceAlbum[], library:Photo[]):Promise<Photo[]> {
  const root = await realpath(resolve(process.cwd(), 'public'));
  const known = new Set(library.map(photo => photo.id));
  const images = new Map<string,Photo>();
  for (const album of albums) {
    const items = [...(album.photos ?? []), ...(album.chapters ?? []).flatMap(c => c.photos ?? [])];
    if (album.coverImage) items.push({src:album.coverImage});
    for (const item of items) {
      const src=item.src;
      if (item._ref || item.photo || !src?.startsWith('/images/') || known.has(item.id || '') || images.has(src)) continue;
      const file = await realpath(resolve(root, '.'+decodeURIComponent(src)));
      const path = relative(root,file);
      if (isAbsolute(path) || path.startsWith('..')) throw Error('Invalid public album image path');
      const {width,height} = await sharp(file).metadata();
      if (!width || !height) throw Error('Missing album image dimensions: '+src);
      const title = item.caption || album.city+'摄影作品';
      images.set(src,{id:item.id || src,title,alt:title,caption:item.caption,
        location:{city:album.city,country:album.country},tags:[],sections:[],featured:false,isPublic:true,image:{url:src,width,height}});
    }
  }
  return [...images.values()];
}
