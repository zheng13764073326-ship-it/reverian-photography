import type {Photo} from './types';

/** Keep archive statistics and the on-photo note mark in agreement. */
export function hasPhotoStory(caption?: string): boolean {
 const text = caption?.trim() || '';
 return Boolean(text) && !/^拍摄于[^。！？!?\r\n]+[。.]?$/.test(text);
}

export function photoStorySignature(photo: Pick<Photo, 'id' | 'title' | 'location' | 'takenAt'>): string {
 const city = photo.location?.city?.trim();
 const title = photo.title.trim().split(/\s*·\s*/);
 const suffix = title.at(-1) ?? '';
 const archiveNumber = photo.id.match(/-(\d+)$/)?.[1];
 // Imported titles can end with the same frame number as the photo ID, e.g. 苏州 · 2019.
 if (title.length > 1 && archiveNumber && /^\d+$/.test(suffix) && Number(suffix) === Number(archiveNumber)) title.pop();
 if (title[0] === city) title.shift();
 const year = photo.takenAt?.match(/^(\d{4})-\d{2}-\d{2}$/)?.[1];
 return [city, title.join(' · '), year && `${year}年`].filter(Boolean).join(' · ');
}
