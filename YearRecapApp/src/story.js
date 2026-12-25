// Turns a list of photos into the chapters of the recap. No screens or phone code in here.
// Item: { id, src, time (ms), kind: 'photo' | 'video' | 'screenshot', favorite }
import { findTwins, raceMonths } from './half';

export const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const TYPES = [['Early bird', 5, 11], ['Daylight chaser', 11, 17], ['Golden hour hunter', 17, 20], ['Night owl', 20, 29]];

export const num = (n) => String(n).replace(/\B(?=(\d{3})+$)/g, ',');
export const plural = (n, word) => `${num(n)} ${word}${n === 1 ? '' : 's'}`;
const date = (t) => new Date(t);
const dayKey = (t) => `${date(t).getMonth()}-${date(t).getDate()}`;
export const dayName = (t) => `${MONTHS[date(t).getMonth()]} ${date(t).getDate()}`;
export const clock = (t) => `${date(t).getHours() % 12 || 12}:${String(date(t).getMinutes()).padStart(2, '0')} ${date(t).getHours() < 12 ? 'AM' : 'PM'}`;
const hourName = (h) => `${h % 12 || 12} ${h % 24 < 12 ? 'AM' : 'PM'}`;
const minutes = (t) => date(t).getHours() * 60 + date(t).getMinutes();

function groupDays(photos) {
  const days = new Map();
  for (const p of photos) days.set(dayKey(p.time), [...(days.get(dayKey(p.time)) ?? []), p]);
  return [...days.values()].sort((a, b) => b.length - a.length);
}

// Spread the picks over the whole range, prefer favorites, and skip near-identical shots taken within a minute.
// A recap can give photos a "worth", and then the best ones win instead.
const worthOf = (p) => p.worth ?? (p.favorite ? 1 : 0);
export function choose(photos, max) {
  const best = new Map();
  for (const p of photos) if (!best.has(p.src) || worthOf(p) > worthOf(best.get(p.src))) best.set(p.src, p);
  const unique = [];
  for (const p of [...best.values()].sort((a, b) => a.time - b.time)) {
    const last = unique[unique.length - 1];
    if (last && p.time - last.time < 60000) {
      if (worthOf(p) > worthOf(last)) unique[unique.length - 1] = p;
      continue;
    }
    unique.push(p);
  }
  if (unique.length <= max) return unique;
  return Array.from({ length: max }, (_, i) => {
    const part = unique.slice(Math.floor((i * unique.length) / max), Math.floor(((i + 1) * unique.length) / max));
    const middle = part[Math.floor(part.length / 2)];
    return part.reduce((best, p) => (worthOf(p) > worthOf(best) ? p : best), middle);
  });
}

const share = (photos, test) => (photos.length ? photos.filter((p) => test(date(p.time))).length / photos.length : 0);
const common = (photos, key) => {
  const tally = new Map();
  for (const p of photos) tally.set(key(date(p.time)), (tally.get(key(date(p.time))) ?? 0) + 1);
  return [...tally.entries()].sort((x, y) => y[1] - x[1])[0][0];
};
const PLAIN = ['The month you just lived it', 'The month in between', 'The month you kept it simple', 'The month that flew by'];
const nightly = (t) => (minutes(t) < 300 ? minutes(t) + 1440 : minutes(t));
// The photo taken latest at night. Two in the morning counts as later than eleven in the evening.
const latestOf = (photos) => [...photos].sort((a, b) => nightly(b.time) - nightly(a.time))[0];

// Gives each month a title for the thing it did more than any other month. A title is only used
// when that month really is the top one, and no title is used twice. The weeks of a month work the same way.
export function nameMonths(months, gap, unit = 'month', indexOf = (t) => date(t).getMonth()) {
  const lateOnes = (m) => m.photos.filter((p) => date(p.time).getHours() < 5);
  const latest = (list) => [...list].sort((x, y) => minutes(y.time) - minutes(x.time))[0];
  const topDay = (m) => groupDays(m.photos)[0];
  const favorites = (m) => m.photos.filter((p) => p.favorite).length;
  const rules = [
    { title: 'The month you vanished', score: (m, i) => (gap && i === indexOf(gap.after.time) ? 1 : 0), say: () => `${gap.days} days, not one photo` },
    { title: 'The month you never slept', score: (m) => (lateOnes(m).length > 2 ? lateOnes(m).length : 0), say: (m) => `Still up at ${clock(latest(lateOnes(m)).time)}` },
    { title: 'The month everything happened', score: (m) => m.photos.length, say: (m) => `${dayName(topDay(m)[0].time)} was something else` },
    { title: 'The month you went quiet', score: (m) => -m.photos.length, say: () => 'You kept these ones though' },
    { title: 'The month you chased sunsets', score: (m) => share(m.photos, (d) => d.getHours() >= 17 && d.getHours() < 19), min: 0.2, say: () => 'Out at golden hour, again' },
    { title: 'The month you got up early', score: (m) => share(m.photos, (d) => d.getHours() >= 5 && d.getHours() < 9), min: 0.15, say: (m) => `First photo at ${clock([...m.photos].filter((p) => date(p.time).getHours() >= 5).sort((x, y) => minutes(x.time) - minutes(y.time))[0].time)}` },
    { title: 'The month that started after dark', score: (m) => share(m.photos, (d) => d.getHours() >= 20), min: 0.25, say: () => 'Nothing good happened before 8 PM' },
    { title: 'The month that needed video', score: (m) => m.videos, min: 5, say: () => 'Photos were not enough' },
    { title: 'The month with that one day', score: (m) => topDay(m).length / m.photos.length, min: 0.12, say: (m) => `You know the one. ${dayName(topDay(m)[0].time)}.` },
    { title: 'The month you loved most', score: favorites, min: 3, say: () => 'So many favorites' },
    { title: 'The month you lived for weekends', score: (m) => share(m.photos, (d) => d.getDay() % 6 === 0), min: 0.3, say: () => 'Monday who?' },
  ];
  const names = months.map(() => null);
  const full = months.map((m, i) => i).filter((i) => months[i].photos.length > 2);
  if (full.length > 2) {
    for (const rule of rules) {
      const best = [...full].sort((x, y) => rule.score(months[y], y) - rule.score(months[x], x))[0];
      const value = rule.score(months[best], best);
      if (names[best] || value === 0 || value < (rule.min ?? -Infinity)) continue;
      names[best] = { title: rule.title, say: rule.say(months[best]) };
    }
  }
  let plain = 0;
  const say = (name) => name && { ...name, title: name.title.replace('month', unit) };
  return names.map((name, i) => {
    if (name || !months[i].photos.length) return say(name);
    const { photos } = months[i];
    if (photos.length < 3) return say({ title: 'The month you barely looked up', say: 'But you kept this' });
    return say({ title: PLAIN[plain++ % PLAIN.length], say: plain % 2 ? `${WEEKDAYS[common(photos, (d) => d.getDay())]}${unit === 'month' ? 's were the good ones' : ' was the good one'}` : `Mostly around ${hourName(common(photos, (d) => d.getHours()))}` });
  });
}

// The same shot over and over: the longest run with only a few seconds between photos.
export function findRetake(all) {
  let best = [];
  let run = [];
  for (const p of all) {
    const last = run[run.length - 1];
    if (last && p.time - last.time <= 15000 && p.shape === last.shape) run.push(p);
    else run = [p];
    if (run.length > best.length) best = run;
  }
  if (best.length < 5) return null;
  return { photos: best, keep: best.find((p) => p.favorite) ?? best[best.length - 1] };
}

// The most days in a row with no photo, between two photos of this year.
export function findGap(all) {
  const start = (t) => new Date(date(t).getFullYear(), date(t).getMonth(), date(t).getDate()).getTime();
  let best = null;
  for (let i = 1; i < all.length; i++) {
    const days = Math.round((start(all[i].time) - start(all[i - 1].time)) / 864e5) - 1;
    if (days > (best?.days ?? 3)) best = { days, before: all[i - 1], after: all[i] };
  }
  return best;
}

// The whole year as one day, from 5 AM to 5 AM. Each photo keeps the time it was really taken,
// and the picks come from as many different months as possible.
const sinceFive = (t) => (minutes(t) - 300 + 1440) % 1440;
export function oneDay(all, max = 24) {
  const slots = Array.from({ length: max }, () => []);
  for (const p of all) slots[Math.floor((sinceFive(p.time) / 1440) * max)].push(p);
  const months = Array(12).fill(0);
  const seen = new Set();
  const picks = [];
  slots.forEach((slot, i) => {
    const fresh = slot.filter((p) => !seen.has(p.src));
    const cost = (p) => months[date(p.time).getMonth()] * 2 - (p.favorite ? 1 : 0);
    const list = [...(fresh.length ? fresh : i % 2 ? [] : slot)].sort((x, y) => cost(x) - cost(y));
    if (!list.length) return;
    seen.add(list[0].src);
    months[date(list[0].time).getMonth()]++;
    picks.push(list[0]);
  });
  // End on the latest photo there is.
  const latest = [...all].sort((x, y) => sinceFive(y.time) - sinceFive(x.time))[0];
  if (latest && picks.length && picks[picks.length - 1] !== latest) {
    const from = Math.floor((sinceFive(latest.time) / 1440) * max);
    if (Math.floor((sinceFive(picks[picks.length - 1].time) / 1440) * max) === from) picks.pop();
    picks.push(latest);
  }
  picks.sort((x, y) => sinceFive(x.time) - sinceFive(y.time));
  // The final circle alternates between two rings, so it needs an even number.
  if (picks.length % 2) picks.splice(picks.length >> 1, 1);
  return picks;
}
// Background colors for the time of day: morning, noon, sunset, night.
// Angles on a 24-hour clock with midnight at the top, nudged apart just enough that photos do not cover each other.
export function clockAngles(minutesSinceFive) {
  const n = minutesSinceFive.length;
  const full = Math.PI * 2;
  const room = (full / n) * 0.95;
  const angles = minutesSinceFive.map((m) => ((m + 300) / 1440) * full - Math.PI / 2);
  for (let pass = 0; pass < 400; pass++) {
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      const space = angles[j] + (j ? 0 : full) - angles[i];
      if (space < room) {
        angles[i] -= (room - space) / 2;
        angles[j] += (room - space) / 2;
      }
    }
  }
  return angles;
}

export const lookAt = (minute) => { const h = (minute / 60 + 5) % 24; return h < 5 || h >= 20 ? 15 : h < 11 ? 12 : h < 16 ? 13 : 14; };

// The pieces a recap is made of: a year has 12 months, its first half has 6, a month has 4 weeks, a week has 7 days.
export function partsOf({ kind, from }) {
  const d = date(from);
  const at = (m, day) => new Date(d.getFullYear(), m, day).getTime();
  if (kind === 'year' || kind === 'half') return MONTHS.slice(0, kind === 'half' ? 6 : 12).map((name, m) => ({ name, from: at(m, 1), to: at(m + 1, 1) }));
  if (kind === 'week') return Array.from({ length: 7 }, (_, i) => ({ name: WEEKDAYS[(i + 1) % 7], from: at(d.getMonth(), d.getDate() + i), to: at(d.getMonth(), d.getDate() + i + 1) }));
  const end = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  return [[1, 7], [8, 14], [15, 21], [22, end]].map(([x, y]) => ({ name: `${x}–${y}`, from: at(d.getMonth(), x), to: at(d.getMonth(), y + 1) }));
}

// One video per piece: a favorite if there is one, otherwise the one closest to a normal length.
export function pickVideos(items, roll) {
  const odd = (v) => Math.abs(Math.log(v.seconds / 12)) - (v.favorite ? 100 : 0);
  const good = items.filter((v) => v.kind === 'video' && v.src && v.seconds >= 2 && v.seconds <= 600 && v.time);
  return partsOf(roll).map((part) => good.filter((v) => v.time >= part.from && v.time < part.to).sort((a, b) => odd(a) - odd(b))[0]).filter(Boolean);
}

// Sorts everything into the pieces of the recap, and starts the list of chapters.
function open(items, roll, moments) {
  const parts = partsOf(roll);
  const indexOf = (t) => parts.findIndex((p) => t >= p.from && t < p.to);
  const months = parts.map(() => ({ photos: [], videos: 0 }));
  for (const item of items) {
    const month = item.time ? months[indexOf(item.time)] : null;
    if (item.kind === 'photo') month?.photos.push(item);
    else if (item.kind === 'video' && month) month.videos++;
  }
  for (const m of months) m.photos.sort((a, b) => a.time - b.time);
  const all = months.flatMap((m) => m.photos);
  const clips = months.map(() => null);
  for (const v of pickVideos(items, roll)) if (moments[v.id]) clips[indexOf(v.time)] = { ...v, moment: moments[v.id] };
  const chapters = [];
  const add = (type, title, sub, seconds, more) => chapters.push({ type, title, sub, seconds, look: 0, ...more });
  const pile = (photos, clip, max = 10) => (clip ? [...choose(photos, max - 1), clip] : choose(photos, max));
  return { parts, indexOf, months, all, clips, chapters, add, pile };
}

const timeFor = (pile) => 3 + pile.length * 0.26 + (pile.some((p) => p.moment) ? 1 : 0);
const cover = (photos) => photos.find((p) => p.favorite) ?? photos[photos.length >> 1];

function addRetake(add, retake) {
  const n = retake.photos.length;
  const shown = Math.min(20, n);
  add('retake', 'The retake', dayName(retake.keep.time), 7.4, { photos: Array.from({ length: shown }, (_, j) => retake.photos[Math.floor((j * n) / shown)]), keep: retake.keep, tries: n, when: dayName(retake.keep.time), look: 6 });
}
const addGap = (add, gap) => add('gap', 'The silence', `${gap.days} days`, 7.6, { photos: [gap.before, gap.after], days: gap.days, from: dayName(gap.before.time), to: dayName(gap.after.time), look: 10 });
const addMotion = (add, moving, photo) => add('motion', 'In motion', 'Your videos', 1.7 + moving.length * 1.35 + 0.6, { photos: [photo], moving, from: 1.7, each: 1.35, look: 15 });

function addType(add, all) {
  const inside = (p, t) => { const h = date(p.time).getHours(); return (h >= t[1] && h < t[2]) || h + 24 < t[2]; };
  const kind = TYPES.map((t) => ({ t, n: all.filter((p) => inside(p, t)).length })).sort((a, b) => b.n - a.n)[0].t;
  const hours = Array(24).fill(0);
  all.forEach((p) => hours[date(p.time).getHours()]++);
  const max = Math.max(...hours);
  add('type', 'Personality', kind[0], 6, {
    photos: choose(all.filter((p) => inside(p, kind)), 3), big: kind[0], say: `You come alive from ${hourName(kind[1])} to ${hourName(kind[2])}`, look: 4,
    hours: hours.map((v, h) => ({ v: v / max, on: (h >= kind[1] && h < kind[2]) || h + 24 < kind[2] })),
  });
  return kind[0];
}

// "roll" says what the recap covers (see rolls.js). "moments" says which seconds of a video to play.
// A video without one is not shown.
export function makeStory(items, roll, { now = new Date(), moments = {} } = {}) {
  const book = open(items, roll, moments);
  if (!book.all.length) return [];
  ({ year: makeYear, half: makeHalf, month: makeMonth, week: makeWeek })[roll.kind](book, roll, now);
  return book.chapters;
}

// About 25 seconds: the seven days as strips of film, the busiest day, the latest night, then the stickers.
function makeWeek({ parts, months: days, all, clips, add, pile }, roll) {
  const best = days.map((d, i) => i).sort((a, b) => days[b].photos.length - days[a].photos.length)[0];
  const busy = days[best].photos;
  const name = parts[best].name;
  const strips = () => add('days', 'Day by day', plural(all.length, 'photo'), 6, {
    photos: [cover(all)], look: (roll.look + 5) % 12,
    days: days.map((d, i) => ({ name: parts[i].name.slice(0, 3), count: d.photos.length, photos: choose(d.photos, 5) })),
  });
  // A quiet week gets one small pile and its film, and nothing that needs more photos than there are.
  if (all.length < 7) {
    add('month', roll.title, 'A quiet week', 3 + all.length * 0.4 + 1, { photos: choose(all, 6), big: roll.short, name: `Just ${plural(all.length, 'photo')}`, say: 'Quiet week. You kept these though.', look: roll.look, slot: 'week', span: 'week', all });
    strips();
    return;
  }
  add('intro', roll.title, 'Fresh off the roll', 3.8, { photos: choose(all, 10), big: roll.short, look: roll.look });
  strips();
  const first = busy[0];
  const last = busy[busy.length - 1];
  const photos = pile(busy, clips[best], 8);
  add('month', name, 'Your busiest day', timeFor(photos), { photos, big: name, name: `${plural(busy.length, 'photo')} in one day`, say: `From ${clock(first.time)} to ${clock(last.time)}`, look: (roll.look + 2) % 12, slot: 'day', span: 'day', all: busy });
  const late = latestOf(all);
  const isLate = nightly(late.time) >= 1320;
  if (isLate) add('late', 'Latest night', clock(late.time), 4.4, { photos: [late], minute: minutes(late.time), when: `${WEEKDAYS[date(late.time).getDay()]}, ${dayName(late.time)}`, look: 15 });
  const moving = clips.map((clip, i) => clip && { clip, month: parts[i].name }).filter(Boolean);
  if (moving.length > 1) addMotion(add, moving, cover(all));
  const retake = findRetake(all);
  const loved = all.filter((p) => p.favorite).length;
  const cells = [['Busiest day', name], isLate && ['Latest night', clock(late.time)], retake && ['Most tries', `${retake.photos.length} for one`], loved > 1 && ['Favorites', String(loved)], ['Out and about', `${days.filter((d) => d.photos.length).length} of 7 days`]].filter(Boolean).slice(0, 4);
  add('recap', 'Recap', roll.title, 7, { photos: choose(all, 12), big: roll.short, cells, foot: `${plural(all.length, 'photo')} on the roll`, look: roll.look });
}

// Under a minute: the best of each week, one surprise, your videos, your personality, then the stickers.
function makeMonth({ parts, indexOf, months: weeks, all, clips, add, pile }, roll) {
  const retake = findRetake(all);
  const gap = findGap(all);
  const names = nameMonths(weeks, gap, 'week', indexOf);
  add('intro', roll.title, 'Fresh off the roll', 3.8, { photos: choose(all, 10), big: roll.title, look: roll.look });
  weeks.forEach((week, i) => {
    if (!week.photos.length) return;
    const photos = pile(week.photos, clips[i], 7);
    add('month', parts[i].name, `Week ${i + 1} of 4`, timeFor(photos), { photos, big: parts[i].name, name: names[i].title, say: names[i].say, look: (roll.look + i * 3) % 12, slot: String(i), span: 'week', all: week.photos });
    if (retake && indexOf(retake.keep.time) === i) addRetake(add, retake);
    else if (!retake && gap && indexOf(gap.after.time) === i) addGap(add, gap);
  });
  const moving = clips.map((clip, i) => clip && { clip, month: parts[i].name }).filter(Boolean);
  if (moving.length > 1) addMotion(add, moving, cover(all));
  const kind = all.length > 9 ? addType(add, all) : null;
  const late = latestOf(all);
  const top = groupDays(all)[0];
  const cells = [kind && ['You are a', kind], nightly(late.time) >= 1320 && ['Latest night', clock(late.time)], retake ? ['Most tries', `${retake.photos.length} for one`] : gap && ['Longest silence', `${gap.days} days`], ['Busiest day', `${MONTHS[date(top[0].time).getMonth()].slice(0, 3)} ${date(top[0].time).getDate()}`]].filter(Boolean);
  add('recap', 'Recap', roll.title, 8, { photos: choose(all, 12), big: roll.title, cells, foot: `${plural(all.length, 'photo')} on the roll`, look: roll.look });
}

// A bit over a minute: six months, the same minute in two of them, your videos, the race, then the stickers.
function makeHalf({ parts, indexOf, months, all, clips, add, pile }, roll) {
  const year = date(roll.from).getFullYear();
  const retake = findRetake(all);
  const gap = findGap(all);
  const silence = !retake && gap?.days > 6 ? gap : null;
  const names = nameMonths(months, gap);
  add('intro', roll.title, `Six months of ${year}`, 3.8, { photos: choose(all, 10), big: roll.short, look: roll.look });
  months.forEach((m, i) => {
    if (!m.photos.length) return;
    const photos = pile(m.photos, clips[i], 7);
    // Other colors and layouts than the same month has in the year.
    add('month', parts[i].name, `${i + 1} of 6`, timeFor(photos), { photos, big: parts[i].name, name: names[i].title, say: names[i].say, look: i + 6, slot: String(i), span: 'month', all: m.photos });
    if (retake && indexOf(retake.keep.time) === i) addRetake(add, retake);
    if (silence && indexOf(silence.after.time) === i) addGap(add, silence);
  });
  const twins = findTwins(all);
  if (twins.length > 1) add('twins', 'Same minute', 'Months apart', 1.7 + twins.length * 2.3 + 0.3, { photos: twins.flatMap((t) => t.photos), pairs: twins.map((t) => ({ ...t, dates: t.photos.map((p) => dayName(p.time)) })), from: 1.7, each: 2.3, look: 14 });
  const moving = clips.map((clip, i) => clip && { clip, month: parts[i].name }).filter(Boolean);
  if (moving.length > 2) addMotion(add, moving, cover(all));
  const { steps, most, lead, winners } = raceMonths(months.map((m) => m.photos));
  const [first, ...others] = winners.map((i) => parts[i].name);
  if (all.length > 11 && months.filter((m) => m.photos.length).length > 2) {
    const lanes = months.map((m, i) => ({ name: parts[i].name.slice(0, 3), count: m.photos.length, steps: steps[i], won: winners.includes(i), photos: choose(m.photos, 7) }));
    add('race', 'Photo finish', 'The fullest month', 8.4, {
      photos: [cover(months[winners[0]].photos), ...lanes.flatMap((l) => l.photos)], lanes, most, from: 1.2, run: 4.2, look: 4,
      name: lead ? `${first} wins` : "It's a tie", say: lead ? `${plural(most, 'photo')}, ${num(lead)} ahead of second place` : `${[first, ...others.slice(0, -1)].join(', ')} and ${others.at(-1)}, ${plural(most, 'photo')} each`,
    });
  }
  const late = latestOf(all);
  const top = groupDays(all)[0];
  const cells = [lead > 0 && ['Fullest month', first], ['Busiest day', `${MONTHS[date(top[0].time).getMonth()].slice(0, 3)} ${date(top[0].time).getDate()}`], retake ? ['Most tries', `${retake.photos.length} for one`] : gap && ['Longest silence', `${gap.days} days`], nightly(late.time) >= 1320 && ['Latest night', clock(late.time)]].filter(Boolean);
  add('recap', 'Recap', `First half of ${year}`, 8, { photos: choose(all, 12), big: roll.short, cells, foot: `${plural(all.length, 'photo')} in six months`, look: roll.look });
}

function makeYear({ parts, months, all, clips, add }, roll, now) {
  const year = date(roll.from).getFullYear();
  const picks = months.map((m) => choose(m.photos, 10));
  const covers = picks.map((p) => p.find((x) => x.favorite) ?? p[p.length >> 1]);
  const some = covers.filter(Boolean);
  const retake = findRetake(all);
  const gap = findGap(all);
  const names = nameMonths(months, gap);

  add('intro', String(year), 'Fresh off the roll', 4.2, { photos: some, big: String(year) });
  months.forEach((m, i) => {
    if (!m.photos.length) return;
    // The video lands last, on top of the pile.
    const pile = clips[i] ? [...picks[i].slice(0, 9), clips[i]] : picks[i];
    add('month', MONTHS[i], `${i + 1} of 12`, timeFor(pile), { photos: pile, big: MONTHS[i], name: names[i].title, say: names[i].say, look: i, slot: String(i), span: 'month', all: m.photos });
    if (retake && date(retake.keep.time).getMonth() === i) addRetake(add, retake);
    if (gap && date(gap.after.time).getMonth() === i) addGap(add, gap);
  });
  const moving = clips.map((clip, i) => clip && { clip, month: parts[i].name }).filter(Boolean);
  if (moving.length > 3) addMotion(add, moving, some[0]);
  const kind = all.length > 9 ? addType(add, all) : null;
  const first = all[0];
  const newest = all[all.length - 1];
  if (dayKey(first.time) !== dayKey(newest.time)) add('ends', 'Bookends', String(year), 6, { photos: [first, newest], labels: [dayName(first.time), dayName(newest.time)], look: 8 });

  const day = all.length > 11 ? oneDay(all) : [];
  if (day.length > 7) {
    const run = Math.min(11, 2 + day.length * 0.36);
    const shots = day.map((p, i) => ({ photo: p, minute: sinceFive(p.time), when: dayName(p.time), at: 2.1 + run * (i / (day.length - 1)) ** 0.74 }));
    const soFar = year === now.getFullYear() ? Math.ceil((now - new Date(year, 0, 1)) / 864e5) : Math.round((new Date(year + 1, 0, 1) - new Date(year, 0, 1)) / 864e5);
    add('oneday', 'One day', 'Your whole year', 2.1 + run + 6.4, { photos: day, shots, ring: 2.1 + run + 1.3, days: soFar, look: 15 });
  }
  const latest = all.filter((p) => date(p.time).getHours() < 5).sort((a, b) => minutes(b.time) - minutes(a.time))[0];
  const cells = [kind && ['You are a', kind], latest && ['Latest night', clock(latest.time)], gap && ['Longest silence', `${gap.days} days`], retake && ['Most tries', `${retake.photos.length} for one`]].filter(Boolean);
  add('recap', 'Recap', String(year), 9, { photos: some, big: String(year), cells, foot: `${plural(all.length, 'photo')} on the roll` });
}
