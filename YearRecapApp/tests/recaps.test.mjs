// What is in a week, a month, a half year and a year. Tries the made-up photos, then hundreds of random photo libraries.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { randomFrom } from './load.mjs';

const { firstDay, rollsOf } = await import('../src/rolls.js');
const { findGap, findRetake, makeStory, pickVideos } = await import('../src/story.js');
const { findTwins, raceMonths } = await import('../src/half.js');
const { withWords } = await import('../src/words.js');
const { DEMO_NOW, demoItems } = await import('../src/demo.js');
const { bestMoment, COLS, ROWS } = await import('../src/moments.js');

const demo = demoItems(2026).filter((i) => i.time <= DEMO_NOW.getTime());
const rolls = rollsOf(demo, DEMO_NOW.getTime()).ready;
const momentsFor = (items) => Object.fromEntries(items.filter((i) => i.kind === 'video' && i.src).map((v) => [v.id, { at: 0, length: 2.4 }]));
const length = (story) => story.reduce((sum, c) => sum + c.seconds, 0);

// Rules every recap has to follow, whatever is in it.
function inspect(items, roll, now) {
  const story = makeStory(items, roll, { now, moments: momentsFor(items) });
  const where = `${roll.key} (${roll.count} photos)`;
  assert.ok(story.length, `${where} is empty`);
  for (const c of story) {
    const here = `${where}, ${c.type}`;
    assert.ok(Number.isFinite(c.seconds) && c.seconds > 1, `${here}: odd length ${c.seconds}`);
    assert.ok(c.photos.length && c.photos.every(Boolean), `${here}: a photo is missing`);
    assert.ok(c.look >= 0 && c.look < 17, `${here}: no such color ${c.look}`);
    assert.ok(c.photos.every((p) => p.time >= roll.from && p.time < roll.to), `${here}: a photo from another time`);
    assert.doesNotMatch(JSON.stringify({ ...c, photos: 0, all: 0 }), /undefined|NaN|null|Infinity/, `${here}: broken text`);
    // The text goes by every photo in the part, not only by the ones on the screen.
    if (c.slot) assert.ok(c.all.length && c.photos.every((p) => p.moment || c.all.includes(p)), `${here}: the text would be about other photos`);
  }
  for (const { photos: [a, b] } of story.find((c) => c.type === 'twins')?.pairs ?? []) {
    const [x, y] = [a, b].map((p) => new Date(p.time));
    assert.equal(x.getHours() * 60 + x.getMinutes(), y.getHours() * 60 + y.getMinutes(), `${where}: not the same minute`);
    assert.ok(y.getMonth() - x.getMonth() > 1, `${where}: not months apart`);
  }
  const race = story.find((c) => c.type === 'race');
  if (race) {
    assert.equal(race.lanes.reduce((sum, l) => sum + l.count, 0), roll.count, `${where}: the race misses photos`);
    for (const l of race.lanes) assert.deepEqual([l.steps.at(-1), l.won], [l.count, l.count === race.most], `${where}: ${l.name} ends in the wrong place`);
  }
  const slots = story.filter((c) => c.slot).map((c) => c.slot);
  assert.equal(new Set(slots).size, slots.length, `${where}: two parts share one text`);
  return story;
}

test('the made-up week, month, half year and year', () => {
  const kinds = (key) => inspect(demo, rolls.find((r) => r.key === key), DEMO_NOW).map((c) => c.type);
  assert.deepEqual(kinds('week-2026-12-14'), ['intro', 'days', 'month', 'late', 'recap']);
  assert.deepEqual(kinds('month-2026-11'), ['intro', 'month', 'month', 'month', 'gap', 'month', 'type', 'recap']);
  assert.deepEqual(kinds('half-2026'), ['intro', 'month', 'month', 'month', 'month', 'month', 'month', 'twins', 'motion', 'race', 'recap']);
  const year = kinds('year-2026');
  assert.equal(year.filter((k) => k === 'month').length, 12);
  for (const kind of ['retake', 'gap', 'motion', 'type', 'ends', 'oneday']) assert.ok(year.includes(kind), `the year has no ${kind}`);
  assert.equal(year.at(-1), 'recap');
});

test('recaps are short enough to watch', () => {
  const most = { week: 45, month: 70, half: 90, year: 170 };
  for (const roll of rolls) {
    const seconds = length(inspect(demo, roll, DEMO_NOW));
    assert.ok(seconds < most[roll.kind], `${roll.key} takes ${seconds.toFixed(0)} seconds`);
  }
});

test('the half year is longer than any month and shorter than the year', () => {
  const seconds = (kind) => rolls.filter((r) => r.kind === kind).map((r) => length(inspect(demo, r, DEMO_NOW)));
  const [half] = seconds('half');
  assert.ok(half >= 60 && half > Math.max(...seconds('month')) + 15 && half < seconds('year')[0] - 45, `${half} seconds`);
  // The AI's words need more time to read. Even the longest ones stay under a minute and a half.
  const words = Object.fromEntries([0, 1, 2, 3, 4, 5].map((i) => [i, { title: 'A title', text: 'x'.repeat(150) }]));
  const written = withWords(makeStory(demo, rolls.find((r) => r.kind === 'half'), { now: DEMO_NOW, moments: momentsFor(demo) }), words);
  assert.equal(written.filter((c) => c.written).length, 6);
  assert.ok(length(written) <= 90, `${length(written)} seconds with words`);
});

test('a half year with only a few photos leaves out what it cannot show', () => {
  const now = new Date(2026, 6, 1);
  const items = [[0, 5], [0, 9], [3, 2], [5, 20]].map(([m, d], i) => ({ id: `f${i}`, src: `f${i}`, time: new Date(2026, m, d, 10 + i).getTime(), kind: 'photo', shape: 'a' }));
  const story = inspect(items, rollsOf(items, now.getTime()).ready.find((r) => r.kind === 'half'), now);
  assert.deepEqual(story.filter((c) => c.type !== 'gap').map((c) => c.type), ['intro', 'month', 'month', 'month', 'recap']);
});

test('the same minute, months apart', () => {
  const shot = (id, month, hour, minute, extra) => ({ id, src: id, time: new Date(2026, month, 5, hour, minute).getTime(), ...extra });
  const ids = (list) => findTwins(list).map((t) => t.photos.map((p) => p.id).join('+'));
  assert.deepEqual(ids([shot('a', 0, 9, 30), shot('b', 1, 9, 30), shot('c', 4, 9, 30), shot('d', 5, 9, 31)]), ['a+c']);
  assert.deepEqual(ids([shot('a', 0, 9, 30), shot('b', 1, 9, 30)]), []);
  // No photo twice, not all from the same hour, and in the order of the day.
  assert.deepEqual(ids([shot('a', 0, 20, 0), shot('b', 5, 20, 0), shot('c', 0, 20, 10), shot('d', 4, 20, 10), shot('e', 1, 8, 0), shot('f', 3, 8, 0)]), ['e+f', 'a+b']);
});

test('the race counts day by day, and can end in a tie', () => {
  const month = (m, ...days) => days.map((d) => ({ time: new Date(2026, m, d, 12).getTime() }));
  const won = raceMonths([month(0, 1, 1, 31), month(1, 2)]);
  assert.deepEqual([won.steps[0][0], won.steps[0][29], won.steps[0][30], won.steps[1][0], won.steps[1][30]], [2, 2, 3, 0, 1]);
  assert.deepEqual([won.winners, won.most, won.lead], [[0], 3, 2]);
  const tie = raceMonths([month(0, 1), [], month(2, 9)]);
  assert.deepEqual([tie.winners, tie.lead], [[0, 2], 0]);
});

test('a day runs from its first photo to its last', () => {
  const minutes = (text) => { const [, h, m, half] = text.match(/(\d+):(\d+) (AM|PM)/); return (h % 12) * 60 + Number(m) + (half === 'PM' ? 720 : 0); };
  for (const roll of rolls.filter((r) => r.kind === 'week')) {
    const { say } = makeStory(demo, roll, { now: DEMO_NOW }).find((c) => c.slot === 'day');
    const [first, last] = say.match(/\d+:\d+ (AM|PM)/g).map(minutes);
    assert.ok(first <= last, `${roll.key}: ${say}`);
  }
});

test('a quiet week gets the short version', () => {
  const now = new Date(2026, 11, 23, 12);
  const items = [14, 16, 16, 19].map((d, i) => ({ id: `q${i}`, src: `q${i}`, time: new Date(2026, 11, d, 10 + i).getTime(), kind: 'photo', shape: 'a' }));
  const story = inspect(items, rollsOf(items, now.getTime()).ready.find((r) => r.kind === 'week'), now);
  assert.deepEqual(story.map((c) => c.type), ['month', 'days']);
  assert.equal(story[0].name, 'Just 4 photos');
});

test('250 random photo libraries, from nearly empty to very full', () => {
  const random = randomFrom(7);
  for (let i = 0; i < 250; i++) {
    const now = new Date(2025 + Math.floor(random() * 4), Math.floor(random() * 12), 1 + Math.floor(random() * 28), Math.floor(random() * 24));
    const start = firstDay(now.getTime());
    const items = Array.from({ length: [20, 60, 100, 160, 800, 5000][i % 6] }, (_, j) => ({
      id: `p${j}`, src: `s${j}`, time: start + Math.floor(random() * (now - start)), kind: random() < 0.12 ? 'video' : random() < 0.1 ? 'screenshot' : 'photo', seconds: random() * 30, favorite: random() < 0.05, shape: 'a',
    }));
    const { ready } = rollsOf(items, now.getTime());
    assert.equal(new Set(ready.map((r) => r.key)).size, ready.length, 'a roll is there twice');
    for (const roll of ready) inspect(items, roll, now);
  }
});

test('your own words replace the text, and only there', () => {
  const story = makeStory(demo, rolls.find((r) => r.key === 'month-2026-11'), { now: DEMO_NOW });
  const changed = withWords(story, { 2: { title: 'Mine', text: 'I wrote this.' } });
  assert.deepEqual(changed.filter((c) => c.written).map((c) => [c.slot, c.name, c.say]), [['2', 'Mine', 'I wrote this.']]);
});

test('retakes and silences', () => {
  const shot = (s, i) => ({ id: `r${i}`, src: `r${i}`, time: new Date(2026, 5, 1, 12, 0, s).getTime(), shape: 'a' });
  assert.equal(findRetake([0, 5, 10, 15, 20, 25].map(shot)).photos.length, 6);
  assert.equal(findRetake([0, 60, 120, 180, 240, 300].map(shot)), null);
  const days = (...list) => findGap(list.map((d) => ({ time: new Date(2026, 5, d, 12).getTime() })))?.days ?? 0;
  assert.deepEqual([days(1, 13), days(1, 3)], [11, 0]);
});

test('one video a month: a favorite first, then the most normal length', () => {
  const clip = (id, month, seconds, extra) => ({ id, src: id, kind: 'video', time: new Date(2026, month, 5, 12).getTime(), seconds, ...extra });
  const clips = [clip('long', 0, 300), clip('normal', 0, 11), clip('short', 1, 1), clip('gone', 2, 12, { src: null }), clip('usual', 3, 12), clip('loved', 3, 90, { favorite: true })];
  assert.deepEqual(pickVideos(clips, rolls.find((r) => r.kind === 'year')).map((v) => v.id), ['normal', 'loved']);
});

test('the best seconds of a video are not the black ones', () => {
  const black = Array(COLS * ROWS * 3).fill(0);
  const busy = Array.from({ length: COLS * ROWS * 3 }, (_, i) => (i * 67) % 230);
  const frames = Array.from({ length: 16 }, (_, i) => ({ t: (i + 0.5) / 2, rgb: i < 8 ? black : busy }));
  assert.ok(bestMoment(frames, 8).at >= 3.8);
});
