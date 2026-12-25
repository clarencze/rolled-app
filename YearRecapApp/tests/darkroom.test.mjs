// Developing a roll: the waiting line on the PC, and what the phone does with the answers.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { openDarkroom } from '../scripts/darkroom.mjs';
import './load.mjs';

const { alarmIn, leftOf, needsDeveloping, partDone, settle, timeFor } = await import('../src/jobs.js');
const { STYLE } = await import('../src/recap.js');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const some = (from, to) => Array.from({ length: to - from }, (_, i) => ({ n: from + i, image: from + i }));

test('every photo is looked at once, in order, a few at a time', async () => {
  const groups = [];
  let atOnce = 0;
  const room = openDarkroom({ ask: async (images) => { assert.equal(++atOnce, 1); groups.push(images); await wait(5); atOnce--; return images.map((i) => `thing ${i}`); } });
  room.add({ roll: 'month-2026-11', first: true, photos: some(0, 12) });
  room.add({ roll: 'month-2026-11', first: false, photos: some(6, 16) });
  room.add({ roll: 'week-2026-12-14', first: true, photos: some(0, 2) });
  assert.deepEqual([room.look('month-2026-11').waiting, room.look('week-2026-12-14').waiting, room.busy], [16, 2, true]);
  await wait(200);
  const { waiting, seconds, seen } = room.look('month-2026-11');
  assert.deepEqual([waiting, seconds, seen.map(([n]) => n).join()], [0, 0, some(0, 16).map((p) => p.n).join()]);
  assert.ok(seen.every(([n, text]) => text === `thing ${n}`));
  assert.deepEqual(groups.map((g) => g.length), [12, 4, 2]);
  assert.equal(room.busy, false);
  assert.equal(room.look('year-2026'), null);
});

test('it knows whether the phone still has to pick something up', async () => {
  const room = openDarkroom({ ask: async (images) => images.map(() => 'a dog') });
  room.add({ roll: 'year-2026', first: true, photos: some(0, 3) });
  await wait(30);
  assert.equal(room.full, true);
  room.add({ roll: 'year-2026', first: false, photos: some(0, 3) });
  assert.equal(room.full, true, 'sending again is not picking up');
  assert.equal(room.look('year-2026').seen.length, 3);
  assert.equal(room.full, false);
});

test('a roll that starts over forgets what it had', async () => {
  let slow = 40;
  const room = openDarkroom({ ask: async (images) => { await wait(slow); return images.map((i) => `${i}`); } });
  room.add({ roll: 'year-2026', first: true, photos: some(0, 12) });
  slow = 1;
  room.add({ roll: 'year-2026', first: true, photos: [{ n: 0, image: 'new' }] });
  await wait(120);
  assert.deepEqual(room.look('year-2026'), { waiting: 0, seconds: 0, seen: [[0, 'new']] });
});

test('when the AI mixes photos up, fails or hangs, the rest still goes on', async () => {
  const ask = async (images, signal) => {
    if (images.includes('hang')) await new Promise((_, no) => { signal.addEventListener('abort', () => no(new Error('stopped'))); });
    if (images.includes('fail')) throw new Error('no');
    return images.length > 1 ? ['only one line'] : [`saw ${images[0]}`];
  };
  const room = openDarkroom({ ask, perLook: 40 });
  room.add({ roll: 'year-2026', first: true, photos: ['a', 'b', 'fail', 'hang', 'c'].map((image, n) => ({ n, image })) });
  await wait(400);
  assert.deepEqual(room.look('year-2026').seen, [[0, 'saw a'], [1, 'saw b'], [2, ''], [3, ''], [4, 'saw c']]);
});

test('the time left counts everything in front of it, the line has an end, and closing stops the AI', async () => {
  let stopped = false;
  const room = openDarkroom({ ask: (_, signal) => new Promise((_ok, no) => { signal.addEventListener('abort', () => { stopped = true; no(new Error('stopped')); }); }) });
  assert.equal(room.add({ roll: 'year-2026', first: true, photos: some(0, 100) }), 140);
  assert.equal(room.add({ roll: 'week-2026-12-14', first: true, photos: some(0, 10) }), 154);
  assert.equal(room.look('year-2026').seconds, 140);
  assert.equal(room.add({ roll: 'year-2025', first: true, photos: some(0, 12000) }), null);
  assert.equal(room.look('year-2025'), null);
  room.close();
  assert.ok(stopped);
  assert.equal(room.add({ roll: 'year-2026', first: false, photos: some(200, 201) }), null);
});

const job = { key: 'year-2026', title: '2026', ids: ['a', 'b', 'c'], got: 0, whole: true, sentAt: 0, readyAt: 100000 };

test('the phone only takes over answers about photos it sent', () => {
  const next = settle(job, { waiting: 1, seconds: 60, seen: [[0, '- Photo 1: A dog.'], [1, 'a hospital bed']] }, 1000);
  assert.deepEqual(next.seen, { a: 'A dog', b: '' }, 'something private is forgotten');
  assert.deepEqual([next.state, next.job.got, next.job.readyAt], ['developing', 2, 61000]);
  const last = settle(next.job, { waiting: 0, seconds: 0, seen: [[2, `x${'y'.repeat(500)}`]] }, 1);
  assert.equal(last.state, 'ready');
  assert.equal(last.seen.c.length, 90);
  assert.deepEqual(settle(job, { waiting: 0, seconds: 0, seen: [[7, 'x'], ['0', 'x'], [0, 5], null, 'x'] }, 1).seen, {});
  assert.equal(settle(job, { waiting: 0, seconds: 0, seen: [[0, 'x']] }, 1).state, 'developing', 'the rest is still to come');
  for (const status of [{}, null, { seen: 'x' }]) assert.equal(settle(job, status, 1).state, 'lost');
});

test('a roll is only asked about once, and never when every photo is known', () => {
  const roll = { key: 'year-2026', kind: 'year', to: new Date(2027, 0, 1).getTime() };
  const [december, january] = [new Date(2026, 11, 5).getTime(), new Date(2027, 0, 2).getTime()];
  assert.equal(needsDeveloping(roll, 9, {}, december), true);
  assert.equal(needsDeveloping(roll, 0, {}, december), false);
  assert.equal(needsDeveloping(roll, 9, { 'year-2026': { at: december } }, december + 1), true, 'developed the old way');
  assert.equal(needsDeveloping(roll, 9, { 'year-2026': { at: december, style: STYLE } }, december + 1), false, 'some photos would not open');
  assert.equal(needsDeveloping(roll, 9, { 'year-2026': { at: december, style: STYLE } }, january), true);
  assert.equal(needsDeveloping(roll, 9, { 'year-2026': { at: january, style: STYLE } }, january + 1), false);
  assert.equal(needsDeveloping({ ...roll, kind: 'week' }, 9, { 'year-2026': { at: 1, style: STYLE } }, january), false);
});

test('the time and the alarm', () => {
  assert.deepEqual([5400000, 3600000, 240000, 61000, 60000, 0, -5000].map((ms) => leftOf({ readyAt: ms }, 0)), ['About 1 hr 30 min left', 'About 1 hr left', 'About 4 min left', 'About 2 min left', 'About a minute left', 'Almost ready', 'Almost ready']);
  assert.deepEqual([1, 21, 100, 1000, 2000].map(timeFor), ['a minute', 'a minute', '3 min', '24 min', '47 min']);
  assert.equal(alarmIn(job, 0), 125);
  assert.equal(alarmIn(job, 999999), 5);
  assert.ok(partDone(job, 0) > 0 && partDone(job, 1e9) < 1);
});
