// Picking an older week from the calendar, and which weeks are on the shelf without that.
import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import './load.mjs';

const { rollsOf } = await import('../src/rolls.js');
const { countDays, monthRange, weeksIn } = await import('../src/calendar.js');
const home = process.env.TZ;
afterEach(() => { if (home === undefined) delete process.env.TZ; else process.env.TZ = home; });

const at = (...when) => new Date(...when).getTime();
const daily = (y, m, d, n) => Array.from({ length: n }, (_, i) => ({ id: `p${i}`, src: `s${i}`, time: at(y, m, d + i, 12), kind: 'photo', favorite: false }));
const now = at(2026, 11, 25, 12);
const weeks = (items, when, picked) => rollsOf(items, when, picked).ready.filter((r) => r.kind === 'week');

test('without picking there are never more than 4 weeks', () => {
  const items = daily(2025, 0, 1, 730);
  for (let h = 0; h < 24 * 15; h++) {
    const list = weeks(items, at(2026, 10, 20, h));
    assert.equal(list.length, 4, new Date(at(2026, 10, 20, h)).toString());
    assert.ok(list.every((r, i) => !i || list[i - 1].from > r.from));
  }
});

test('a picked week joins the others, once and in the right place', () => {
  const items = daily(2025, 0, 1, 724);
  const list = weeks(items, now, ['week-2026-03-02', 'week-2026-12-14', 'week-2025-06-02', 'week-2026-03-02']);
  assert.deepEqual(list.map((r) => r.key), ['week-2026-12-14', 'week-2026-12-07', 'week-2026-11-30', 'week-2026-11-23', 'week-2026-03-02', 'week-2025-06-02']);
  assert.deepEqual(list.slice(-2).map((r) => [r.title, r.line, r.count]), [['Mar 2–8', '42 weeks ago', 7], ['Jun 2–8', '2025', 7]]);
});

test('weeks that are not over, too old, empty or made up are not added', () => {
  const items = daily(2026, 0, 1, 40);
  const usual = weeks(items, now).map((r) => r.key);
  for (const key of ['week-2026-12-21', 'week-2027-03-01', 'week-2024-12-30', 'week-2020-01-06', 'week-2026-08-03', 'week-', 'year-2026', '../x', '']) assert.deepEqual(weeks(items, now, [key]).map((r) => r.key), usual, key);
});

for (const zone of ['Asia/Manila', 'America/New_York', 'Pacific/Auckland', 'America/Santiago']) {
  test(`the calendar is right in ${zone}`, () => {
    process.env.TZ = zone;
    const items = daily(2025, 0, 1, 724);
    const [when, days] = [at(2026, 11, 25, 12), countDays(items)];
    const [first, last] = monthRange(items, when);
    assert.deepEqual([first, last], [2025 * 12, 2026 * 12 + 11]);
    for (let month = first; month <= last; month++) {
      const list = weeksIn(month, days, when);
      assert.ok(list.length >= 4 && list.length <= 6);
      const here = list.flatMap((x) => x.cells).filter((c) => c.here).map((c) => c.day);
      assert.deepEqual(here, Array.from({ length: new Date(2025, month - first + 1, 0).getDate() }, (_, i) => i + 1), 'every day once');
      for (const x of list) {
        assert.equal(x.cells.length, 7);
        // What the calendar says can be picked really ends up on the shelf, with the same number of photos.
        const roll = weeks(items, when, [x.key]).find((r) => r.key === x.key);
        assert.equal(!!roll, !x.why, `${x.key} ${x.why}`);
        if (roll) assert.equal(roll.count, x.count);
      }
    }
  });
}

test('the calendar says why a week cannot be picked', () => {
  const items = [...daily(2026, 2, 3, 2), ...daily(2026, 2, 9, 5)];
  const why = (month) => weeksIn(2026 * 12 + month, countDays(items), now).map((x) => x.why || x.count);
  assert.deepEqual(why(2), ['few', 'few', 5, 'few', 'few', 'few']);
  assert.deepEqual(why(11), ['few', 'few', 'few', 'busy', 'later']);
  assert.deepEqual(monthRange(items, now), [2026 * 12 + 2, 2026 * 12 + 11]);
  assert.deepEqual(monthRange([], now), [2026 * 12 + 11, 2026 * 12 + 11]);
});
