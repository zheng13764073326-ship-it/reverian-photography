import type {Album} from '../lib/types';
/** Homepage invitations, independent of the future individual-photo selection.
 * Keep this list short; the complete collection remains available at /albums/.
 * Unpublished albums and albums with showOnHome=false are never included.
 */
export const homepageAlbums = [
  'dalian-2025',
  'guangzhou',
  'guangzhou-deep-alleys-2026',
  'dali-2025',
] as const;

export function homeAlbumSelection(albums: Album[]): Album[] {
  const eligible=albums.filter(a=>a.featuredOnHome ?? a.showOnHome ?? true);
  const slots: (Album | undefined)[] = Array(3).fill(undefined);
  for(const a of eligible) {
    if(a.homeOrder && [1,2,3].includes(a.homeOrder) && !slots[a.homeOrder-1]) slots[a.homeOrder-1]=a;
  }
  const curated=homepageAlbums.flatMap(slug=>eligible.filter(a=>a.slug===slug));
  const pool=[...new Set([...eligible.filter(a=>a.featuredOnHome),...curated,...eligible])].filter(a=>!slots.includes(a));
  for(let i=0;i<slots.length;i++) slots[i] ??= pool.shift();
  return slots.filter((a):a is Album=>!!a);
}
