// The two things only the half year has. No screens or phone code in here.
const minuteOf = (p) => { const d = new Date(p.time); return d.getHours() * 60 + d.getMinutes(); };
const monthOf = (p) => new Date(p.time).getMonth();
const HOUR = 60;

// Two photos taken at exactly the same minute of the day, at least two months apart. Each pair is from
// another part of the day, and no photo is used twice.
export function findTwins(all, most = 3) {
  const byMinute = new Map();
  for (const p of all) byMinute.set(minuteOf(p), [...(byMinute.get(minuteOf(p)) ?? []), p]);
  const pairs = [];
  for (const [minute, photos] of byMinute) {
    let best = null;
    for (const a of photos) {
      for (const b of photos) {
        const apart = monthOf(b) - monthOf(a);
        if (apart < 2 || a.src === b.src) continue;
        const worth = apart + (a.favorite ? 1 : 0) + (b.favorite ? 1 : 0);
        if (!best || worth > best.worth) best = { minute, photos: [a, b], worth };
      }
    }
    if (best) pairs.push(best);
  }
  const used = new Set();
  const picks = [];
  for (const { minute, photos } of pairs.sort((a, b) => b.worth - a.worth || a.minute - b.minute)) {
    if (picks.length === most) break;
    if (photos.some((p) => used.has(p.src)) || picks.some((x) => Math.abs(x.minute - minute) < HOUR)) continue;
    photos.forEach((p) => used.add(p.src));
    picks.push({ minute, photos });
  }
  return picks.sort((a, b) => a.minute - b.minute);
}

// How many photos each month had after its first day, its second day, and so on. "lead" is how far the
// winner is ahead of the next one, and 0 when there is more than one winner.
const LONGEST = 31;
export function raceMonths(months) {
  const steps = months.map((photos) => {
    const days = Array(LONGEST).fill(0);
    for (const p of photos) days[new Date(p.time).getDate() - 1]++;
    let sum = 0;
    return days.map((n) => (sum += n));
  });
  const counts = months.map((photos) => photos.length);
  const [most, next = 0] = [...counts].sort((a, b) => b - a);
  return { steps, most, lead: most - next, winners: counts.flatMap((n, i) => (n === most ? [i] : [])) };
}
