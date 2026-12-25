// Writes about one part of a recap: a month, a week or a day. It goes by every photo in it, and only says what those
// photos and their times prove. No screens or phone code in here.
import { bare, subjectOf } from './topics';

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const LONGEST = 145;
const TITLE = 30;
// A few remarks per roll are fun, more get old.
const ASIDES = 3;
const date = (t) => new Date(t);
const dayStart = (t) => new Date(date(t).getFullYear(), date(t).getMonth(), date(t).getDate()).getTime();
const ordinal = (n) => `${n}${n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'}`;
const capital = (t) => t.charAt(0).toUpperCase() + t.slice(1);
const plural = (n) => `${n} photo${n === 1 ? '' : 's'}`;
const hourOf = (t) => { const h = date(t).getHours(); return h === 0 ? 'just after midnight' : h === 12 ? 'around noon' : `at ${h % 12} ${h < 12 ? 'in the morning' : h < 18 ? 'in the afternoon' : h < 21 ? 'in the evening' : 'at night'}`; };
const short = (t) => { const h = date(t).getHours(); return `${h % 12 || 12} ${h < 12 ? 'AM' : 'PM'}`; };
const clock = (t) => `${date(t).getHours() % 12 || 12}:${String(date(t).getMinutes()).padStart(2, '0')} ${date(t).getHours() < 12 ? 'AM' : 'PM'}`;
const onDay = (t, span) => (span === 'month' ? `on the ${ordinal(date(t).getDate())}` : `on ${DAYS[date(t).getDay()]}`);

function group(photos, key) {
  const groups = new Map();
  for (const p of photos) { const k = key(p); if (k !== null) groups.set(k, [...(groups.get(k) ?? []), p]); }
  return groups;
}
function thingsIn(photos) {
  const about = new Map();
  const found = group(photos, (p) => { const s = p.label && subjectOf(p.label); if (!s) return null; about.set(s.it, s); return s.it; });
  return [...found].map(([it, own]) => ({ ...about.get(it), own, days: [...group(own, (p) => dayStart(p.time)).keys()] }))
    .filter((t) => !t.rare || t.days.length > 1 || t.own.length > 3);
}

// Remembers what was said before, in this roll and in the ones you opened earlier.
export const newMemory = (before = []) => ({ said: new Set(before.flatMap((b) => b.about)), titles: new Set(before.flatMap((b) => b.titles)), kinds: {}, leads: {}, asides: new Set() });
export function remember(memory, line) {
  line.about.forEach((a) => memory.said.add(a));
  memory.titles.add(line.title.toLowerCase());
  line.kinds?.forEach((kind, i) => { memory.kinds[kind] = (memory.kinds[kind] ?? 0) + (i ? 0.6 : 1); });
  if (line.lead) memory.leads[line.lead] = (memory.leads[line.lead] ?? 0) + 1;
}

// Everything true there is to say, with how much it is worth. "about" is what it is about, so nothing is told twice.
function ideasFor(photos, span, others, memory, until) {
  const ideas = [];
  const add = (kind, worth, things, about, titles, text, own) => ideas.push({ kind, worth, things, about, titles, text, own });
  const things = thingsIn(photos);
  const days = [...group(photos, (p) => dayStart(p.time))].sort((a, b) => b[1].length - a[1].length);
  const on = (t) => onDay(t, span);

  // More of it than in any other month of the year, or any other week of the month.
  if (others?.length > 1) {
    for (const t of things.filter((x) => x.own.length > 3)) {
      const rest = others.map((o) => o.get(t.it) ?? 0);
      const usual = rest.reduce((a, b) => a + b, 0) / rest.length;
      if (t.own.length > Math.max(...rest) && t.own.length >= usual * 1.7) add('most', 3.6 + t.fun / 2 + Math.min(2, t.own.length / (usual + 1) / 2), [t], [`${t.it} most`], [`The ${bare(t.it)} ${span}`], `${plural(t.own.length)} of ${t.it}, more than in any other ${span}${until}.`, t.own);
    }
  }
  // One day that took over.
  const [top, own] = days[0];
  if (days.length > 1 && own.length > 7 && own.length >= photos.length / 6) {
    const main = thingsIn(own).filter((t) => t.own.length >= own.length / 6).sort((a, b) => b.own.length * b.fun - a.own.length * a.fun).slice(0, 2);
    const part = main.reduce((n, t) => n + t.own.length, 0) / own.length;
    const what = main.map((t) => t.it).join(' and ');
    add('day', 3.4 + (own.length / photos.length) * 3 + (main[0]?.fun ?? -1) / 2, main, [`day ${top}`], main.length ? [`${capital(bare(main[0].it))} day`, `The ${ordinal(date(top).getDate())}`] : ['That one day', `The ${ordinal(date(top).getDate())}`],
      main.length ? `${plural(own.length)} ${on(top)} alone, ${part > 0.5 ? 'mostly' : 'with'} ${what}.` : `${plural(own.length)} ${on(top)} alone, from ${short(own[0].time)} to ${short(own.at(-1).time)}.`, own);
  }
  for (const t of things) {
    const name = capital(bare(t.it));
    const n = t.days.length;
    if (n > 2) {
      const weekdays = new Set(t.days.map((d) => date(d).getDay()));
      const same = weekdays.size === 1 ? `, all of them ${DAYS[[...weekdays][0]]}s` : '';
      const aside = t.aside && memory.asides.size < ASIDES && !memory.asides.has(t.id) ? ` ${t.aside}` : '';
      add('again', 2.2 + t.fun / 2 + Math.min(2, n * 0.3) + (same ? 1.5 : 0), [t], [`${t.it} again`], [`${name} on repeat`, `${name}, ${n} times`, `So much ${bare(t.it)}`], `${capital(t.it)} on ${n} different days${same}.${aside}`, t.own);
    } else if (n === 2) {
      add('twice', 1.6 + t.fun / 2 + 0.5, [t], t.days.map((d) => `${t.it} ${d}`), [`${name}, twice`, `Back for ${bare(t.it)}`], `${capital(t.it)} ${on(t.days[0])}, and again ${on(t.days[1])}.`, t.own);
    } else if (!t.rare) {
      const first = t.own[0];
      add('once', 1 + t.fun * 0.7 + Math.min(1.5, t.own.length * 0.15) + (t.own.some((p) => p.favorite) ? 0.6 : 0), [t], [`${t.it} ${t.days[0]}`], [`${name} at ${short(first.time)}`, name], `${capital(t.it)}${span === 'day' ? '' : ` ${on(first.time)}`} ${hourOf(first.time)}.${t.own.length > 3 ? ` ${plural(t.own.length)} of just that.` : ''}`, t.own);
    }
  }
  const night = photos.filter((p) => date(p.time).getHours() < 5).sort((a, b) => (b.time - dayStart(b.time)) - (a.time - dayStart(a.time)));
  if (night.length) {
    const s = night[0].label && subjectOf(night[0].label);
    const t = s && !s.rare ? s : null;
    const when = `at ${clock(night[0].time)}${span === 'day' ? '' : ` ${on(night[0].time)}`}`;
    add('night', 3.2 + Math.min(1.2, night.length * 0.08), t ? [t] : [], [`night ${dayStart(night[0].time)}`], [`Up at ${clock(night[0].time)}`, 'Sleep can wait'], `${t ? capital(t.it) : 'Still taking photos'} ${when}.${night.length > 3 ? ` ${plural(night.length)} after midnight in total.` : ''}`, [night[0]]);
  }
  // How it began and how it ended.
  const known = (p) => { const s = p.label && subjectOf(p.label); return s && !s.rare ? s : null; };
  const [a, b] = [known(photos[0]), known(photos.at(-1))];
  if (a && b && a.it !== b.it && (span === 'day' ? photos.at(-1).time - photos[0].time > 3 * 3600000 : days.length > 3)) {
    const at = span === 'day' ? hourOf : on;
    add('ends', span === 'day' ? 3.6 : 2.3, [a, b], [`ends ${dayStart(photos[0].time)}`], [`From ${bare(a.it)} to ${bare(b.it)}`, 'Start to finish'], `It started with ${a.it} ${at(photos[0].time)} and ended with ${b.it} ${at(photos.at(-1).time)}.`, [photos[0], photos.at(-1)]);
  }
  const big = [...things].sort((x, y) => y.own.length - x.own.length).slice(0, 3);
  if (big.length === 3 && big[2].own.length > 2) {
    add('mix', 2.4, big, [`mix ${dayStart(photos[0].time)}`], big[0].own.length > photos.length * 0.4 ? [`Mostly ${bare(big[0].it)}`] : ['A bit of everything', 'All over the place', 'No theme needed'], `${plural(big[0].own.length)} of ${big[0].it}, ${big[1].own.length} of ${big[1].it} and ${big[2].own.length} of ${big[2].it}.`, big.flatMap((t) => t.own));
  }
  const loved = photos.filter((p) => p.favorite);
  if (loved.length > 2) add('loved', 1.4, [], [`loved ${dayStart(photos[0].time)}`], [`${loved.length} favorites`], `${loved.length} favorites in total.`, loved);
  add('count', 0.5, [], [`count ${dayStart(photos[0].time)}`], [plural(photos.length), `The whole ${span}`], days.length > 2 ? `${plural(photos.length)} on ${days.length} different days.` : days.length === 1 && photos.length > 1 && short(photos[0].time) !== short(photos.at(-1).time) ? `${plural(photos.length)}, from ${short(photos[0].time)} to ${short(photos.at(-1).time)}.` : `${plural(photos.length)}, and you kept ${photos.length === 1 ? 'it' : 'them'}.`, photos);
  return ideas;
}

// "photos" is every photo of this part, with a "label" when the AI has seen it. "others" says how often each thing is in
// the other parts, and is only given when the AI has seen all of them. "until" says so when those are not all months of
// the year. Gives back { title, text, about, kinds, lead, ids }.
export function writePart({ photos, span, others = null, memory = newMemory(), until = '' }) {
  if (!photos.some((p) => p.label !== undefined)) return null;
  const ideas = ideasFor(photos, span, others, memory, until);
  const worth = (i) => i.worth - (i.about.some((a) => memory.said.has(a)) ? 3 : 0) - (memory.kinds[i.kind] ?? 0) * 0.7 - (memory.leads[i.things[0]?.it] ?? 0) * 1.3;
  ideas.sort((a, b) => worth(b) - worth(a));
  const free = (i) => i.titles.find((t) => t.length <= TITLE && !memory.titles.has(t.toLowerCase()));
  const first = ideas.find(free) ?? ideas[0];
  const told = new Set(first.things.map((t) => t.it));
  const used = [first];
  let text = first.text;
  for (const i of ideas) {
    if (used.length > 2 || used.some((u) => u.kind === i.kind) || (['count', 'loved'].includes(i.kind) && (used.length > 1 || memory.kinds[i.kind] > 1)) || i.things.some((t) => told.has(t.it)) || i.about.some((a) => memory.said.has(a)) || text.length + 1 + i.text.length > LONGEST) continue;
    used.push(i);
    text += ` ${i.text}`;
    i.things.forEach((t) => told.add(t.it));
  }
  used.filter((i) => i.kind === 'again').forEach((i) => memory.asides.add(i.things[0].id));
  return { title: free(first) ?? first.titles[0].slice(0, TITLE), text, about: used.flatMap((i) => i.about), kinds: used.map((i) => i.kind), lead: first.things[0]?.it ?? null, ids: used.flatMap((i) => i.own.map((p) => p.id)) };
}
export const countThings = (photos) => new Map(thingsIn(photos).map((t) => [t.it, t.own.length]));
