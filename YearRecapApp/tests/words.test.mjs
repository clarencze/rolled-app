// The texts under a recap. They go by every photo, and every number, day and time in them has to be true.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { randomFrom } from './load.mjs';

const { countThings, newMemory, remember, writePart } = await import('../src/notes.js');
const { isPrivate, subjectOf, tidy } = await import('../src/topics.js');
const { photosOf, toLookAt, withLabels } = await import('../src/seen.js');
const { makeRecap } = await import('../src/recap.js');
const { rollsOf } = await import('../src/rolls.js');
const { DEMO_NOW, demoItems } = await import('../src/demo.js');

let id = 0;
const at = (day, hour, label, extra) => ({ id: `p${id++}`, src: 'x', kind: 'photo', favorite: false, time: new Date(2026, 10, day, hour, (id * 7) % 60).getTime(), label, ...extra });
const say = (photos, more) => writePart({ photos: [...photos].sort((a, b) => a.time - b.time), span: 'month', ...more });
const it = (seen) => subjectOf(tidy(seen))?.it ?? null;

test('it knows what a photo is about', () => {
  const right = {
    'ramen with two eggs': 'ramen', 'A plate of food with two eggs': 'food', 'a man eating pizza on a sofa': 'pizza', '- a cake with many lit candles': 'birthday cake', 'a slice of cake': 'cake', 'hot dogs on a grill': 'hot dogs',
    'a dog in the sea': 'a dog', 'concert crowd with stage lights': 'a concert', 'fireworks over a crowd': 'fireworks', 'Photo 3: city skyline at night': 'city lights', 'a group of people smiling at a table': 'the whole group',
    'mountains with snow-capped peaks': 'the mountains', 'a house with snow on the roof': 'snow', 'a yellow and white striped lifebuoy in water': 'the pool', 'a red motorcycle parked on a street': 'a motorcycle', 'an umbrella on the floor': 'an umbrella',
  };
  for (const [seen, what] of Object.entries(right)) assert.equal(it(seen), what, seen);
});

test('boring, private and fake things are left out', () => {
  for (const seen of ['a wall with a man and a clock', 'a man', 'a woman in a chair', 'a white door', 'an empty room', 'a phone on a table', 'the ceiling', '', 'a dog on a t-shirt', 'a poster of a concert', 'flowers on a coffin', 'a hospital bed', 'a man crying at a party', 'a blue abstract shape', 'something blurry']) assert.equal(it(seen), null, seen);
  assert.ok(isPrivate('a passport on a table') && !isPrivate('a dog'));
});

test('it goes by all the photos, not a few', () => {
  const month = [...Array(6)].flatMap((_, i) => [at(2 + i * 3, 13, 'ramen with eggs'), at(3 + i * 3, 9, 'a wall with a man and a clock')]);
  assert.match(say(month).text, /^Ramen on 6 different days\./);
  assert.match(say([...month, ...Array.from({ length: 30 }, (_, i) => at(18, 9 + (i % 10), 'the beach'))]).text, /31 photos on the 18th alone, mostly the beach\./);
  assert.match(say([at(9, 2, 'city lights'), at(12, 14, 'a wall')]).text, /City lights at 2:\d\d AM on the 9th\./);
});

test('more than in any other month is only said when it is true', () => {
  const month = Array.from({ length: 8 }, (_, i) => at(3, 10 + i, 'sushi'));
  const others = (n) => [new Map([['sushi', n]]), new Map(), new Map()];
  const text = (n) => { const m = newMemory(); return Array.from({ length: 3 }, () => { const l = say(month, { others: others(n), memory: m }); remember(m, l); return l.text; }).join(' '); };
  assert.match(text(0), /8 photos of sushi, more than in any other month/);
  assert.doesNotMatch(text(8), /any other/);
  assert.doesNotMatch(text(20), /any other/);
});

test('even one boring photo gets a text, and an unseen one gets none', () => {
  for (const span of ['month', 'week', 'day']) {
    const { title, text } = say([at(3, 15, 'a wall')], { span });
    assert.equal(`${title} | ${text}`, '1 photo | 1 photo, and you kept it.');
  }
  assert.equal(say([at(3, 15, undefined)]), null);
});

test('2,000 random parts: every number, day and time is real', () => {
  const random = randomFrom(11);
  const some = (list) => list[Math.floor(random() * list.length)];
  const things = ['ramen', 'a wall with a man and a clock', 'a dog', 'concert crowd', 'a road', 'the beach', 'a pool float', 'coffee', 'a chair', 'city skyline', 'friends at a table', 'a cake with candles', 'snow', 'a sunset', 'homework', 'a train', 'mirror selfie', 'the moon', 'a red motorcycle', '', undefined];
  for (let i = 0; i < 2000; i++) {
    const span = some(['month', 'week', 'day']);
    const [first, days] = [1 + Math.floor(random() * 20), { month: 28, week: 7, day: 1 }[span]];
    const mine = Array.from({ length: 1 + Math.floor(random() * 5) }, () => some(things));
    const photos = Array.from({ length: 1 + Math.floor(random() ** 3 * 150) }, () => at((span === 'month' ? 1 : first) + Math.floor(random() * days), Math.floor(random() * 24), some(mine), { favorite: random() < 0.1 })).sort((a, b) => a.time - b.time);
    if (photos.every((p) => p.label === undefined)) continue;
    const { title, text } = writePart({ photos, span });
    const here = `${title} | ${text}`;
    assert.ok(title.length > 2 && title.length <= 30 && text.length > 8 && text.length <= 145, here);
    assert.doesNotMatch(here, /undefined|null|NaN|\bwall\b|chair|\b1 photos/, here);
    if (span !== 'month') assert.doesNotMatch(here, /\bmonth\b|on the \d/, here);
    const dates = photos.map((p) => new Date(p.time));
    const days_ = new Set(dates.map((d) => d.getDate()));
    for (const [, n] of here.matchAll(/(\d+)(?:st|nd|rd|th)/g)) assert.ok(days_.has(Number(n)), `${n} is made up: ${here}`);
    for (const [, name] of here.matchAll(/on (\w+day)\b/g)) assert.ok(dates.some((d) => ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][d.getDay()] === name), here);
    for (const [, h, m, half] of here.matchAll(/(\d+):(\d\d) (AM|PM)/g)) assert.ok(dates.some((d) => d.getMinutes() === Number(m) && d.getHours() === (Number(h) % 12) + (half === 'PM' ? 12 : 0)), here);
    const counts = countThings(photos);
    for (const [, n, what] of here.matchAll(/(\d+) (?:photos )?of ([a-z ]+?)(?=,| and|\.)/gi)) if (what !== 'just that') assert.equal(counts.get(what), Number(n), here);
    for (const [, what, n] of here.matchAll(/([A-Z][a-z ]+) on (\d+) different days/g)) assert.equal(new Set(photos.filter((p) => (subjectOf(p.label)?.it ?? '').toLowerCase() === what.toLowerCase()).map((p) => new Date(p.time).getDate())).size, Number(n), here);
    for (const [, n] of here.matchAll(/(\d+) photos? after midnight/g)) assert.equal(dates.filter((d) => d.getHours() < 5).length, Number(n), here);
  }
});

test('photos taken right after each other share one look, up to eight', () => {
  const start = new Date(2026, 10, 3, 12).getTime();
  const row = (n, gap) => Array.from({ length: n }, (_, i) => ({ id: `r${i}`, src: 'x', kind: 'photo', favorite: false, time: start + i * gap }));
  assert.equal(toLookAt(row(8, 10000), {}).length, 1);
  assert.equal(toLookAt(row(17, 10000), {}).length, 3);
  assert.equal(toLookAt(row(5, 16000), {}).length, 5);
  assert.deepEqual(withLabels(row(9, 10000), { r0: 'a dog', r8: 'a cat' }).map((p) => p.label), [...Array(8).fill('a dog'), 'a cat']);
});

const items = demoItems(2026).filter((i) => i.time <= DEMO_NOW.getTime());
const rolls = rollsOf(items, DEMO_NOW.getTime()).ready;
const roll = (key) => rolls.find((r) => r.key === key);
const look = (key, seen) => { for (const p of toLookAt(photosOf(items, roll(key)), seen)) seen[p.id] = p.saw; };

test('every photo is covered, and none is looked at twice', () => {
  const seen = {};
  const photos = photosOf(items, roll('year-2026'));
  const todo = toLookAt(photos, seen);
  assert.equal(new Set(todo.map((p) => p.id)).size, todo.length);
  assert.equal(new Set(todo.slice(0, 200).map((p) => new Date(p.time).toDateString())).size, 200, 'every day gets a turn first');
  look('week-2026-12-14', seen);
  look('month-2026-11', seen);
  const left = toLookAt(photos, seen).length;
  assert.equal(left, todo.length - Object.keys(seen).length, 'the year skips what the week and the month did');
  look('year-2026', seen);
  assert.equal(toLookAt(photos, seen).length, 0);
  assert.ok(withLabels(photos, seen).every((p) => typeof p.label === 'string'), 'also the ones right after each other');
});

test('the next roll brings new photos and new stories, and an old one stays the same', () => {
  const seen = {};
  look('year-2026', seen);
  const make = (key, shown, saved) => makeRecap(items, roll(key), { now: DEMO_NOW, moments: {}, seen, saved, shown });
  const month = make('month-2026-11', []);
  const year = make('year-2026', month.shown);
  const first = new Set(month.shown[0].ids);
  const november = year.story.find((c) => c.type === 'month' && c.title === 'November');
  assert.ok(november.photos.filter((p) => first.has(p.id)).length <= 1, 'the same photos again');
  assert.ok(!Object.values(year.words).some((w) => month.shown[0].titles.includes(w.title.toLowerCase())));
  const lines = Object.values(year.words).map((w) => w.title);
  assert.equal(new Set(lines).size, 12, 'two months share a title');
  const again = make('month-2026-11', year.shown, month.words);
  assert.deepEqual([again.words, again.shown.length], [month.words, 2]);
  assert.deepEqual(again.story.map((c) => c.photos.map((p) => p.id)), month.story.map((c) => c.photos.map((p) => p.id)));
});

test('text from an older version is written again, your own edits stay', () => {
  const seen = {};
  look('month-2026-11', seen);
  const saved = { 0: { title: 'A wall', text: 'A wall with a man and a clock.', mark: 'v2:a' }, 1: { title: 'Mine', text: 'I wrote this.', mine: true } };
  const { words } = makeRecap(items, roll('month-2026-11'), { now: DEMO_NOW, moments: {}, seen, saved });
  assert.notEqual(words[0].title, 'A wall');
  assert.deepEqual(words[1], saved[1]);
  assert.deepEqual(makeRecap(items, roll('month-2026-11'), { now: DEMO_NOW, moments: {}, seen: {} }).words, {}, 'no made-up text without the AI');
});
