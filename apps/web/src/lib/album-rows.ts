import type {Photo} from './types';

export function albumFrameWidths(photos: Photo[], targetRatio: number) {
  const ratios = photos.map(({image}) => image.width > 0 && image.height > 0 ? image.width / image.height : 1);
  const costs = new Array<number>(photos.length + 1).fill(Infinity);
  const lengths = new Array<number>(photos.length).fill(1);
  costs[photos.length] = 0;
  // Choose adjacent groups whose combined aspect ratio is close to the shelf width / ideal row height.
  for (let start = photos.length - 1; start >= 0; start--) {
    let sum = 0, portraits = 0;
    for (let end = start; end < Math.min(start + 3, photos.length); end++) {
      const count = end - start + 1;
      sum += ratios[end];
      if (ratios[end] < 1) portraits++;
      const lonePortrait = count === 1 && portraits === 1;
      const mixed = portraits > 0 && portraits < count;
      const cost = costs[end + 1] + Math.log(sum / targetRatio) ** 2 + (lonePortrait ? 4 : 0) - (mixed ? .18 : 0);
      if (cost < costs[start]) { costs[start] = cost; lengths[start] = count; }
    }
  }
  const widths: {share:number; basis:string}[] = [];
  for (let start = 0; start < photos.length; start += lengths[start]) {
    const row = ratios.slice(start, start + lengths[start]);
    const sum = row.reduce((a, b) => a + b, 0);
    for (const ratio of row) {
      const share = ratio / sum;
      // Round down a fraction of a layout pixel so browsers wrap at the same row boundary.
      widths.push({share, basis:`calc(${share * 100}% - var(--gutter) * ${share * (row.length - 1)} - .05px)`});
    }
  }
  return widths;
}
