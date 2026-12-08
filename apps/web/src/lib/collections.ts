export interface WildFrame extends GalleryFrame {
  category: 'birds' | 'beneath-the-blue' | 'living-portraits';
  seriesId: string;
  aspectRatio: string;
  layoutSpan: 'full' | 'half';
  featured: boolean;
  metaLeft: string;
  metaRight: string;
  caption: string;
}

export interface AboveFrame {
  id: string;
  title: string;
  category: 'aerial' | 'window';
  meta: string;
  layout: 'wide' | 'half';
  src: string;
}

export interface GalleryFrame {
  id: string;
  title: string;
  category: string;
  src: string;
  aspectRatio?: string;
  alt?: string;
  fullSrc?: string;
  smallSrc?: string;
  /** When two species share a photograph, keep each name with its translation. */
  otherBird?: {name: string; english: string};
  seriesId?: string;
  layoutSpan?: string;
  featured?: boolean;
  metaLeft?: string;
  metaRight?: string;
  caption?: string;
  meta?: string;
  layout?: string;
}

/** Filtering precedes pagination so each category starts with a complete page. */
export function selectFrames<T extends {category: string}>(frames: T[], category: string, limit = Infinity): T[] {
  return frames.filter(frame => category === 'all' || frame.category === category).slice(0, Math.max(0, limit));
}

/** Source order curates ALL; chapter order controls the portrait wall and its lightbox. */
export function selectWildFrames<T extends {category: string; featured?: boolean; seriesId?: string}>(
  frames: T[], category: string, chapters: string[]
) {
  if (category === 'all') return frames.filter(frame => frame.featured === true);
  const matching = selectFrames(frames, category);
  if (category !== 'living-portraits') return matching;
  return chapters.flatMap(id => matching.filter(frame => frame.seriesId === id));
}

export function frameGeometry(frame: Pick<GalleryFrame, 'aspectRatio' | 'layout'>) {
  const aspectRatio = frame.aspectRatio || (frame.layout === 'wide' ? '21:9' : '3:2');
  const parts = aspectRatio.split(':').map(Number);
  if (parts.length !== 2 || parts.some(value => !Number.isFinite(value) || value <= 0)) {
    throw new Error(`Invalid frame aspect ratio: ${aspectRatio}`);
  }
  const [width, height] = parts;
  return {aspectRatio, width: width * 100, height: height * 100, padding: height / width * 100};
}
