import {createHash} from 'node:crypto';

export function photoDownloadCode(id: string): string {
  return 'P-' + createHash('sha256').update(id).digest('hex').slice(0, 10).toUpperCase();
}

export function selectedWorkDownloadCode(photo: {url: string; full: string}): string {
  const albumPhotoId = photo.url.split('#photo-')[1];
  return photoDownloadCode(albumPhotoId || photo.full);
}
