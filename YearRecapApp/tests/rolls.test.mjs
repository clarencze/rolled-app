// Which rolls there are, and when they are ready. Runs in places where the clocks change in different ways.
import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import './load.mjs';

const { firstDay, groupsOf, halfOf, rollsOf, weekOf, yearOf } = await import('../src/rolls.js');
const { partsOf } = await import('../src/story.js');
const home = process.env.TZ;
afterEach(() => { if (home === undefined) delete process.env.TZ; else process.env.TZ = home; });

const photo = (time, i = 0) => ({ id: `p${time}-${i}`, src: `s${time}-${i}`, time, kind: 'photo', favorite: false, shape: 'a' });
const at = (...when) => new Date(...when).getTime();

for (const zone of ['Asia/Manila', 'America/New_York', 'Europe/London', 'Pacific/Auckland', 'America/Santiago']) {
  test(`every hour belongs to one week, month and year in ${zone}`, () => {
    process.env.TZ = zone;
    for (let d = new Date(2027, 0, 1); d < new Date(2029, 0, 1); d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1)) {
      for (const hour of [0, 3, 17, 18, 23]) {
        const t = new Date(d.getFullYear(), d.getMonth(), d.getDate(), hour, 30);
        const week = weekOf(t.getTime());
        assert.ok(t >= week.from && t < week.to, `${t} is outside its own week`);
        assert.equal(new Date(week.from).getDay(), 1, `${t}: a week starts on Monday`);
        assert.equal(`${new Date(week.readyAt).getDay()} ${new Date(week.readyAt).getHours()}`, '0 18', `${t}: a week is ready on Sunday at 6 PM`);
        const { ready, filling } = rollsOf([], t.getTime());
        const kinds = filling.map((r) => r.kind);
        assert.equal(ready.length, 0, 'nothing is ready without photos');
        assert.equal(kinds.includes('week'), !(t.getDay() === 0 && hour >= 18), `${t}: this week is still filling`);
        assert.equal(kinds.filter((k) => k === 'month').length, 1, `${t}: one month is filling`);
        assert.equal(kinds.includes('year'), t.getMonth() < 11, `${t}: the year opens in December`);
        assert.equal(kinds.includes('half'), t.getMonth() < 6, `${t}: the half year is ready in July`);
        assert.ok(filling.every((r) => r.part >= 0 && r.part <= 1));
      }
    }
  });
  test(`the pieces of a roll leave no holes in ${zone}`, () => {
    process.env.TZ = zone;
    const full = Array.from({ length: 800 }, (_, i) => photo(at(2026, 0, 1 + i, 12)));
    for (const roll of [yearOf(2028), halfOf(2028), ...rollsOf(full, at(2028, 1, 29, 20)).ready, ...rollsOf(full, at(2026, 11, 31, 20)).ready]) {
      const parts = partsOf(roll);
      assert.equal(parts[0].from, roll.from);
      assert.equal(parts.at(-1).to, roll.to);
      parts.forEach((p, i) => i && assert.equal(p.from, parts[i - 1].to, `${roll.key} has a hole before ${p.name}`));
    }
  });
}

for (const zone of ['Asia/Manila', 'America/New_York', 'Pacific/Auckland']) {
  test(`the half year is ready on July 1 at midnight in ${zone}`, () => {
    process.env.TZ = zone;
    const items = [1, 2, 3].map((d) => photo(at(2027, 1, d, 12)));
    const edges = [photo(at(2026, 11, 31, 23, 59)), photo(at(2027, 0, 1)), photo(at(2027, 5, 30, 23, 59)), photo(at(2027, 6, 1))];
    const all = [...items, ...edges];
    const has = (list) => list.some((r) => r.key === 'half-2027');
    const before = rollsOf(all, at(2027, 5, 30, 23, 59));
    const after = rollsOf(all, at(2027, 6, 1));
    assert.deepEqual([has(before.ready), has(before.filling)], [false, true]);
    assert.deepEqual([has(after.ready), has(after.filling)], [true, false]);
    assert.equal(after.ready.find((r) => r.key === 'half-2027').count, 5, 'it runs from January 1 up to July 1');
    assert.equal(after.ready[0].key, 'half-2027', 'the new half year comes before June');
  });
}

test('the half year stays next to the full year, and needs 3 photos', () => {
  const halves = (count, now) => rollsOf(Array.from({ length: count }, (_, i) => photo(at(2026, 2, 1 + i, 12))), now).ready.filter((r) => r.kind === 'half');
  assert.deepEqual([halves(2, at(2026, 11, 25)).length, halves(3, at(2026, 11, 25)).length], [0, 1]);
  const [lastYear] = halves(3, at(2027, 11, 31));
  assert.deepEqual([lastYear.key, lastYear.line], ['half-2026', 'January to June 2026']);
  assert.equal(halves(3, at(2028, 0, 1)).length, 0);
  assert.deepEqual([halfOf(2026).days, halfOf(2028).days], [181, 182]);
});

test('every week has its own key, safe as a file name', () => {
  const keys = Array.from({ length: 400 }, (_, i) => weekOf(at(2025, 0, 1 + i * 7, 12)).key);
  assert.equal(new Set(keys).size, 400);
  for (const key of keys) assert.match(key, /^week-\d{4}-\d\d-\d\d$/);
});

test('the time left is said the right way', () => {
  const line = (now, kind) => rollsOf([], now).filling.find((r) => r.kind === kind)?.line;
  assert.equal(line(at(2026, 11, 25, 12), 'week'), '2 days left');
  assert.equal(line(at(2026, 11, 26, 23), 'week'), 'Ready tomorrow');
  assert.equal(line(at(2026, 11, 27, 9), 'week'), 'Ready tonight');
  assert.equal(line(at(2026, 11, 31, 12), 'month'), 'Ready tomorrow');
  assert.equal(line(at(2026, 5, 10), 'year'), 'Ready in December');
  assert.equal(line(at(2026, 2, 10), 'half'), 'Ready in July');
  assert.equal(line(at(2026, 5, 10), 'half'), '21 days left');
  assert.equal(line(at(2026, 5, 30, 12), 'half'), 'Ready tomorrow');
});

test('rolls that are still developing go from short to long', () => {
  const kinds = (...when) => rollsOf([], at(...when)).filling.map((r) => r.kind);
  assert.deepEqual(kinds(2026, 2, 10), ['week', 'month', 'half', 'year']);
  assert.deepEqual(kinds(2026, 7, 12), ['week', 'month', 'year']);
});

test('weeks with fewer than 3 photos get no roll', () => {
  const now = at(2026, 11, 23, 12);
  const lastWeek = (n) => rollsOf(Array.from({ length: n }, (_, i) => photo(at(2026, 11, 16, 10 + i))), now).ready.filter((r) => r.kind === 'week').length;
  assert.deepEqual([lastWeek(2), lastWeek(3)], [0, 1]);
});

test('photos from the future, videos and screenshots are not counted', () => {
  const now = at(2026, 11, 23, 12);
  const three = [10, 11, 12].map((h) => photo(at(2026, 11, 16, h)));
  const extra = [{ ...photo(at(2026, 11, 16, 13)), kind: 'video' }, { ...photo(at(2026, 11, 16, 14)), kind: 'screenshot' }, photo(at(2030, 1, 1))];
  assert.equal(rollsOf([...three, ...extra], now).ready.find((r) => r.kind === 'week').count, 3);
});

test('last year is still there in January', () => {
  const now = at(2027, 0, 5);
  const items = Array.from({ length: 365 }, (_, i) => photo(at(2026, 0, 1 + i, 12)));
  const { ready } = rollsOf(items, now);
  assert.ok(firstDay(now) <= items[0].time);
  assert.ok(ready.some((r) => r.key === 'year-2026') && ready.some((r) => r.key === 'month-2026-12'));
});

test('weeks and months are never mixed on the shelf', () => {
  const items = Array.from({ length: 1095 }, (_, i) => [8, 12, 20].map((h) => photo(at(2025, 0, 1 + i, h)))).flat();
  const shelf = (...when) => { const now = at(...when); const { ready } = rollsOf(items, now); return { ready, groups: groupsOf(ready, now) }; };
  for (const when of [[2026, 11, 26], [2027, 0, 5], [2027, 5, 9]]) {
    const { ready, groups } = shelf(...when);
    assert.deepEqual(groups.flatMap((g) => g.data.map((r) => r.key)).sort(), ready.map((r) => r.key).sort(), 'a roll is missing or there twice');
    for (const { key, data } of groups) {
      const kinds = { weeks: ['week'], months: ['month'] }[key] ?? ['year', 'half'];
      assert.ok(data.every((r) => kinds.includes(r.kind)), `${key} has something else in it`);
      assert.ok(data.every((r, i) => !i || data[i - 1].readyAt > r.readyAt), 'the newest comes first');
    }
  }
  const order = (...when) => shelf(...when).groups.map((g) => [g.title ?? 'top', ...g.data.filter((r) => ['year', 'half'].includes(r.kind)).map((r) => r.key)].join(' ')).join(', ');
  assert.equal(order(2026, 11, 26), 'top year-2026 half-2026, Weeks, Months, Last year year-2025 half-2025');
  assert.equal(order(2027, 0, 5), 'top year-2026 half-2026, Weeks, Months');
  assert.equal(order(2027, 5, 9), 'Weeks, Months, Last year year-2026 half-2026');
  assert.equal(order(2027, 7, 9), 'top half-2027, Weeks, Months, Last year year-2026 half-2026');
  const months = shelf(2026, 11, 26).ready.filter((r) => r.kind === 'month');
  assert.deepEqual(groupsOf(months, at(2026, 11, 26)).map((g) => [g.key, g.data.length]), [['weeks', 0], ['months', months.length]], 'you can still pick a week');
  assert.deepEqual(groupsOf([]), []);
});
