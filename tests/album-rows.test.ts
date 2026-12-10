import assert from 'node:assert/strict';
import test from 'node:test';
import {albumFrameWidths} from '../apps/web/src/lib/album-rows.ts';
import type {Photo} from '../apps/web/src/lib/types.ts';

function photos(ratios:number[]): Photo[] {
  return ratios.map((ratio, i) => ({
    id:String(i), title:'', alt:'', tags:[], sections:[], featured:false, isPublic:true,
    image:{url:'', width:1000 * ratio, height:1000}
  }));
}

for (const target of [1.8, 3.15]) {
  test('adjacent portraits and landscapes share rows at target ' + target, () => {
    const shots = photos([1.5, .66, 1.5, .66, 1.5, .66, .66, .66]);
    const frames = albumFrameWidths(shots, target);
    let total = 0, row:number[] = [], mixed = 0;
    assert.equal(frames.length, shots.length);
    frames.forEach(({share}, index) => {
      const ratio = shots[index].image.width / shots[index].image.height;
      row.push(ratio);
      total += share;
      assert.ok(total <= 1.000001);
      if (Math.abs(total - 1) < .000001) {
        assert.ok(row.length > 1 || ratio >= 1);
        if (row.some(r => r < 1) && row.some(r => r > 1)) mixed++;
        const sum = row.reduce((a,b) => a+b);
        row.forEach((r,j) => assert.ok(Math.abs(r/sum - frames[index-row.length+1+j].share) < .000001));
        total = 0;
        row = [];
      }
    });
    assert.equal(row.length, 0);
    assert.ok(mixed > 0);
  });
}

test('empty and single-photo sections are valid', () => {
  assert.deepEqual(albumFrameWidths([], 2), []);
  assert.equal(albumFrameWidths(photos([.66]), 2)[0].share, 1);
});
