import {createHash} from 'node:crypto';

export function photoDownloadCode(id: string): string {
  return 'P-' + createHash('sha256').update(id).digest('hex').slice(0, 10).toUpperCase();
}
