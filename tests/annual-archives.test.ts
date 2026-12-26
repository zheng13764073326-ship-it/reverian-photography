import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
  annualArchives,
  DEFAULT_ANNUAL_YEAR,
  ANNUAL_TOTAL_FRAMES,
  normalizeAnnualFrames,
} from '../apps/web/src/data/annual-archives.ts';

test('annual archives keep chronological order, default to 2026, and start 2027 empty', () => {
  assert.deepEqual(annualArchives.map(a => a.year), [2025, 2026, 2027]);
  assert.equal(DEFAULT_ANNUAL_YEAR, 2026);
  const y2027 = annualArchives.find(a => a.year === 2027);
  assert.ok(y2027 && y2027.kind === 'growing');
  assert.deepEqual(y2027.frames, []);
});

test('2027 slot geometry contains 50 unique slots within 3200x3200 bounds', () => {
  const data = JSON.parse(readFileSync(new URL('../apps/web/src/data/annual-2027-slots.json', import.meta.url), 'utf8'));
  assert.equal(data.width, 3200);
  assert.equal(data.height, 3200);
  assert.equal(data.slots.length, ANNUAL_TOTAL_FRAMES);
  const ids = new Set(data.slots.map((s: {id: number}) => s.id));
  assert.equal(ids.size, ANNUAL_TOTAL_FRAMES);
  for (const s of data.slots) {
    assert.ok(s.id >= 1 && s.id <= ANNUAL_TOTAL_FRAMES);
    assert.ok(s.x >= 0 && s.y >= 0 && s.x + s.width <= data.width && s.y + s.height <= data.height);
  }
});

test('normalizeAnnualFrames filters invalid/duplicate slots and handles 0, 1, 7, and 50 frames', () => {
  assert.deepEqual(normalizeAnnualFrames([]), []);

  const one = normalizeAnnualFrames([
    {slot: 0, src: '/a.webp', alt: 'too low'},
    {slot: 51, src: '/b.webp', alt: 'too high'},
    {slot: 1, src: '', alt: 'empty src'},
    {slot: 1, src: '/images/annual/2027/01.webp', alt: 'first'},
    {slot: 1, src: '/images/annual/2027/dup.webp', alt: 'duplicate'},
  ]);
  assert.equal(one.length, 1);
  assert.equal(one[0].slot, 1);
  assert.equal(one[0].position, '50% 50%');

  const seven = normalizeAnnualFrames(
    [1, 4, 8, 15, 23, 37, 49].map(slot => ({slot, src: `/images/annual/2027/${slot}.webp`, alt: `frame ${slot}`}))
  );
  assert.equal(seven.length, 7);

  const fifty = normalizeAnnualFrames(
    Array.from({length: 50}, (_, i) => ({slot: i + 1, src: `/images/annual/2027/${i + 1}.webp`, alt: `frame ${i + 1}`}))
  );
  assert.equal(fifty.length, 50);
});
