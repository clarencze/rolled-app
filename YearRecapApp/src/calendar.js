// The calendar you pick a week from. No screens or phone code in here.
import { ENOUGH, firstDay, weekOf } from './rolls';

const noon = (y, m, d) => new Date(y, m, d, 12).getTime();
const dayStart = (t) => new Date(new Date(t).getFullYear(), new Date(t).getMonth(), new Date(t).getDate()).getTime();

// How many photos every day has.
export function countDays(items) {
  const days = new Map();
  for (const p of items) if (p.kind === 'photo' && p.time) days.set(dayStart(p.time), (days.get(dayStart(p.time)) ?? 0) + 1);
  return days;
}

// The months you can go to: from your first photo, or the first day the app looks at, up to now.
export function monthRange(items, now) {
  const first = items.reduce((low, p) => (p.kind === 'photo' && p.time ? Math.min(low, p.time) : low), now);
  const index = (t) => new Date(t).getFullYear() * 12 + new Date(t).getMonth();
  return [index(Math.max(first, firstDay(now))), index(now)];
}

// The weeks of a month, from Monday to Sunday. "why" says why a week cannot be a roll, and is empty when it can.
export function weeksIn(month, days, now) {
  const [y, m] = [Math.floor(month / 12), month % 12];
  const last = new Date(y, m + 1, 0).getDate();
  const weeks = [];
  for (let d = 1 - ((new Date(y, m, 1, 12).getDay() + 6) % 7); d <= last; d += 7) {
    const roll = weekOf(noon(y, m, d));
    const cells = Array.from({ length: 7 }, (_, i) => {
      const t = new Date(y, m, d + i).getTime();
      return { day: new Date(t).getDate(), here: new Date(t).getMonth() === m, count: days.get(t) ?? 0 };
    });
    const count = cells.reduce((sum, c) => sum + c.count, 0);
    const why = roll.from > now ? 'later' : now < roll.readyAt ? 'busy' : roll.from < firstDay(now) ? 'old' : count < ENOUGH ? 'few' : '';
    weeks.push({ key: roll.key, title: roll.title, cells, count, why });
  }
  return weeks;
}
