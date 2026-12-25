// What the AI saw in every photo: { photo id: a few plain words }. A photo is only ever looked at once.
// No screens or phone code in here.
// Photos taken right after each other show the same thing, so the AI looks at one of them for all, up to eight.
const SAME = 15000;
const MOST_SAME = 8;
const dayOf = (t) => new Date(t).toDateString();

export const photosOf = (items, roll) => items.filter((p) => p.kind === 'photo' && p.src && p.time >= roll.from && p.time < roll.to).sort((a, b) => a.time - b.time);

function bursts(photos) {
  const list = [];
  for (const p of photos) {
    const last = list.at(-1);
    if (last && p.time - last.at(-1).time <= SAME && last.length < MOST_SAME) last.push(p);
    else list.push([p]);
  }
  return list;
}

// The photos the AI still has to look at. Every day gets a turn first, so it also makes sense when it stops halfway.
export function toLookAt(photos, seen) {
  const days = new Map();
  for (const burst of bursts(photos)) {
    if (burst.some((p) => p.id in seen)) continue;
    const p = burst.find((x) => x.favorite) ?? burst[0];
    days.set(dayOf(p.time), [...(days.get(dayOf(p.time)) ?? []), p]);
  }
  const lists = [...days.values()].map((day) => day.sort((a, b) => b.favorite - a.favorite || a.time - b.time));
  const order = [];
  for (let i = 0; lists.some((day) => day[i]); i++) for (const day of lists) if (day[i]) order.push(day[i]);
  return order;
}

// The photos with what was seen in them, for as far as that is known.
export function withLabels(photos, seen) {
  return bursts(photos).flatMap((burst) => {
    const known = burst.find((p) => p.id in seen);
    return burst.map((p) => ({ ...p, label: p.id in seen ? seen[p.id] : known ? seen[known.id] : undefined }));
  });
}
