import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { toJalali, toGregorian, formatJalali } = require('../electron/lib/jalali.js');

const cases = [
  [2024, 3, 20, 1403, 1, 1],
  [2024, 3, 19, 1402, 12, 29],
  [2025, 3, 20, 1403, 12, 30],
  [2025, 3, 21, 1404, 1, 1],
  [2026, 3, 21, 1405, 1, 1],
  [2026, 12, 2, 1405, 9, 11],
];

test('known Gregorian dates convert to the right Jalali date', () => {
  for (const [gy, gm, gd, jy, jm, jd] of cases) {
    assert.deepEqual(toJalali(gy, gm, gd), { jy, jm, jd }, `${gy}-${gm}-${gd}`);
    assert.deepEqual(toGregorian(jy, jm, jd), { gy, gm, gd }, `${jy}/${jm}/${jd}`);
  }
});

test('conversion round-trips for ten years of dates', () => {
  let date = new Date(2020, 0, 1);
  const end = new Date(2030, 0, 1);
  while (date < end) {
    const jalali = toJalali(date.getFullYear(), date.getMonth() + 1, date.getDate());
    const gregorian = toGregorian(jalali.jy, jalali.jm, jalali.jd);
    assert.deepEqual(
      gregorian,
      { gy: date.getFullYear(), gm: date.getMonth() + 1, gd: date.getDate() },
      date.toISOString(),
    );
    date = new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1);
  }
});

test('formatJalali pads month, day and time', () => {
  assert.equal(formatJalali(new Date(2026, 11, 2, 8, 5, 3)), '1405/09/11 08:05:03');
  assert.equal(formatJalali(new Date(2026, 11, 2), false), '1405/09/11');
});
