export interface AnnualFrame {
  /** Grid slot number, 1 through 50 (see annual-2027-slots.json). */
  slot: number;
  /** WebP image path under /images/annual/2027/, e.g. '/images/annual/2027/01.webp'. */
  src: string;
  /** Brief description of the photograph. */
  alt: string;
  /** Optional CSS object-position focal point, e.g. '50% 40%'. Defaults to '50% 50%'. */
  position?: string;
}

export interface AnnualImageArchive {
  year: number;
  kind: 'image';
  image: string;
}

export interface AnnualGrowingArchive {
  year: number;
  kind: 'growing';
  frames: AnnualFrame[];
}

export type AnnualArchive = AnnualImageArchive | AnnualGrowingArchive;

export const ANNUAL_TOTAL_FRAMES = 50;

/** Default year shown when opening "年轮". Change to 2027 once 2027 begins. */
export const DEFAULT_ANNUAL_YEAR = 2026;

export const annualArchives: AnnualArchive[] = [
  {
    year: 2025,
    kind: 'image',
    image: '/images/annual/2025.webp?v=2',
  },
  {
    year: 2026,
    kind: 'image',
    image: '/images/annual/2026.webp?v=2',
  },
  {
    year: 2027,
    kind: 'growing',
    frames: [
      // 添加新照片示例（取消注释并填入对应格位 1–50）：
      // { slot: 1, src: '/images/annual/2027/01.webp', alt: '照片描述', position: '50% 50%' },
    ],
  },
];

/** Deduplicate and validate slot indices (1..50), preserving declaration order. */
export function normalizeAnnualFrames(frames: AnnualFrame[]): AnnualFrame[] {
  const seen = new Set<number>();
  const valid: AnnualFrame[] = [];
  for (const frame of frames) {
    if (!Number.isInteger(frame.slot) || frame.slot < 1 || frame.slot > ANNUAL_TOTAL_FRAMES) continue;
    if (!frame.src || seen.has(frame.slot)) continue;
    seen.add(frame.slot);
    valid.push({
      slot: frame.slot,
      src: frame.src,
      alt: frame.alt || '',
      position: frame.position || '50% 50%',
    });
  }
  return valid;
}
