// Which recaps there are right now: the ones that are ready, and the ones still filling up.
import { choose, MONTHS } from './story';

const DAY = 864e5;
export const ENOUGH = 3;
export const WEEKS_BACK = 4;
const day = (y, m, d, h = 0) => new Date(y, m, d, h).getTime();
const short = (t) => `${MONTHS[new Date(t).getMonth()].slice(0, 3)} ${new Date(t).getDate()}`;
const nights = (from, to) => Math.round((new Date(to).setHours(0, 0, 0, 0) - new Date(from).setHours(0, 0, 0, 0)) / DAY);

// Weeks run from Monday to Sunday and are ready on Sunday at 6 in the evening.
export function weekOf(time) {
  const d = new Date(time);
  const [y, m, monday] = [d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7)];
  const from = day(y, m, monday);
  const to = day(y, m, monday + 7);
  const last = new Date(day(y, m, monday + 6));
  const start = new Date(from);
  const id = `${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, '0')}-${String(start.getDate()).padStart(2, '0')}`;
  const sameMonth = start.getMonth() === last.getMonth();
  return {
    kind: 'week', key: `week-${id}`, from, to, readyAt: day(y, m, monday + 6, 18), days: 7, look: Math.round(from / DAY / 7) % 12,
    title: `${short(from)}–${sameMonth ? last.getDate() : short(last)}`, short: `${start.getDate()}–${last.getDate()}`,
  };
}
const monthOf = (y, m) => {
  const from = day(y, m, 1);
  const to = day(y, m + 1, 1);
  const d = new Date(from);
  return { kind: 'month', key: `month-${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`, from, to, readyAt: to, days: nights(from, to), look: d.getMonth(), title: MONTHS[d.getMonth()], short: MONTHS[d.getMonth()] };
};
// The year opens in December, while there is still some of it left to talk about.
export const yearOf = (y) => ({ kind: 'year', key: `year-${y}`, from: day(y, 0, 1), to: day(y + 1, 0, 1), readyAt: day(y, 11, 1), days: nights(day(y, 0, 1), day(y + 1, 0, 1)), look: 6, title: String(y), short: String(y) });
// January up to and including June. Ready the moment July starts.
export const halfOf = (y) => ({ kind: 'half', key: `half-${y}`, from: day(y, 0, 1), to: day(y, 6, 1), readyAt: day(y, 6, 1), days: nights(day(y, 0, 1), day(y, 6, 1)), look: 13, title: 'Halfway', short: 'Halfway' });

function waitFor(roll, now) {
  const left = nights(now, roll.readyAt);
  if (left < 1) return 'Ready tonight';
  if (left === 1) return 'Ready tomorrow';
  return left > 60 ? `Ready in ${MONTHS[new Date(roll.readyAt).getMonth()]}` : `${left} days left`;
}

// The shelf in order: the year while it is new with its half year, then all weeks, then all months, and older years at
// the end. Weeks are always there, because that is where you pick one.
const NEW_YEAR = 62 * DAY;
export function groupsOf(ready, now = Date.now()) {
  if (!ready.length) return [];
  const long = ready.filter((r) => r.kind === 'year' || r.kind === 'half');
  const fresh = new Set([new Date(now).getFullYear(), ...long.filter((r) => r.kind === 'year' && now - r.readyAt < NEW_YEAR).map((r) => new Date(r.from).getFullYear())]);
  const top = (r) => fresh.has(new Date(r.from).getFullYear());
  return [
    { key: 'top', title: null, data: long.filter(top) },
    { key: 'weeks', title: 'Weeks', data: ready.filter((r) => r.kind === 'week') },
    { key: 'months', title: 'Months', data: ready.filter((r) => r.kind === 'month') },
    { key: 'older', title: 'Last year', data: long.filter((r) => !top(r)) },
  ].filter((group) => group.data.length || group.key === 'weeks');
}

// The first day the phone has to be asked about.
export const firstDay = (now) => day(new Date(now).getFullYear() - 1, 0, 1);

// "picked" are the keys of the older weeks you asked for yourself.
const weekFrom = (key) => { const d = /^week-(\d{4})-(\d\d)-(\d\d)$/.exec(key); return d && weekOf(day(Number(d[1]), d[2] - 1, Number(d[3]), 12)); };
export function rollsOf(items, now = Date.now(), picked = []) {
  const today = new Date(now);
  const [y, m] = [today.getFullYear(), today.getMonth()];
  const photos = items.filter((p) => p.kind === 'photo' && p.time && p.time <= now).sort((a, b) => a.time - b.time);
  const recent = Array.from({ length: WEEKS_BACK + 1 }, (_, i) => weekOf(day(y, m, today.getDate() - i * 7, 12)));
  // On Sunday evening this week is ready too, and then it is one of the four.
  const last = recent.filter((r) => now >= r.readyAt).slice(0, WEEKS_BACK);
  const own = picked.map(weekFrom).filter((r) => r && now >= r.readyAt && r.from >= firstDay(now) && !last.some((x) => x.key === r.key));
  const weeks = [...recent.filter((r) => now < r.readyAt), ...last, ...new Map(own.map((r) => [r.key, r])).values()];
  const months = Array.from({ length: 13 }, (_, i) => monthOf(y, m - i));
  const all = [...weeks, halfOf(y), halfOf(y - 1), ...months, yearOf(y), yearOf(y - 1)].map((roll) => {
    const own = photos.filter((p) => p.time >= roll.from && p.time < roll.to);
    return { ...roll, count: own.length, covers: choose(own, 5), ready: now >= roll.readyAt };
  });
  const thisWeek = recent[0].from;
  const ago = (roll) => { const n = Math.round((thisWeek - roll.from) / DAY / 7); return n < 1 ? 'This week' : n === 1 ? 'Last week' : n > WEEKS_BACK && new Date(roll.from).getFullYear() < y ? String(new Date(roll.from).getFullYear()) : `${n} weeks ago`; };
  const line = (roll) => (roll.kind === 'week' ? ago(roll) : roll.kind === 'year' ? 'The whole year' : roll.kind === 'half' ? `January to June${new Date(roll.from).getFullYear() === y ? '' : ' ' + new Date(roll.from).getFullYear()}` : new Date(roll.from).getFullYear() === y ? 'The whole month' : String(new Date(roll.from).getFullYear()));
  return {
    // Hardly any photos make a sad recap, so those weeks and months only show up inside the longer ones.
    ready: all.filter((r) => r.ready && r.count >= (r.kind === 'year' ? 1 : ENOUGH)).map((r) => ({ ...r, line: line(r), fresh: now - r.readyAt < 7 * DAY }))
      .sort((a, b) => (b.kind === 'year' && b.from === day(y, 0, 1)) - (a.kind === 'year' && a.from === day(y, 0, 1)) || b.readyAt - a.readyAt),
    filling: all.filter((r) => !r.ready && now >= r.from).map((r) => ({ ...r, name: r.kind === 'week' ? 'This week' : r.title, line: waitFor(r, now), part: Math.min(1, (now - r.from) / (r.readyAt - r.from)) })).sort((a, b) => a.days - b.days),
  };
}
