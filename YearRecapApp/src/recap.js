// Puts a recap together: picks the photos, and writes about every part from what the AI saw in all of them.
// No screens or phone code in here.
import { countThings, newMemory, remember, writePart } from './notes';
import { photosOf, withLabels } from './seen';
import { makeStory } from './story';
import { subjectOf } from './topics';

// Goes up when the text is written in a new way. Text from before that is written again, your own edits stay.
export const STYLE = 3;
const MOST_ROLLS = 80;

// "seen" is what the AI saw, "saved" is the text this roll already had, and "shown" is what earlier rolls used:
// [{ key, ids, about, titles }], in the order you opened them. Gives back { story, words, shown }.
export function makeRecap(items, roll, { now, moments, seen, saved = {}, shown = [] }) {
  const mine = shown.findIndex((s) => s.key === roll.key);
  const before = mine < 0 ? shown : shown.slice(0, mine);
  const labels = new Map(withLabels(photosOf(items, roll), seen).map((p) => [p.id, p.label]));
  const parts = makeStory(items, roll, { now, moments }).filter((c) => c.type === 'month');
  const all = parts.map((c) => c.all.map((p) => ({ ...p, label: labels.get(p.id) })));
  const whole = [...labels.values()].every((l) => l !== undefined);
  const counts = whole ? all.map(countThings) : null;

  const memory = newMemory(before);
  const words = {};
  const about = new Set();
  parts.forEach((c, i) => {
    const old = saved[c.slot];
    const mark = `${STYLE}:${all[i].filter((p) => p.label !== undefined).length}:${all[i].length}`;
    if (old?.mine) { words[c.slot] = old; return; }
    const line = old?.mark === mark && old.about ? old : writePart({ photos: all[i], span: c.span, others: counts?.filter((_, j) => j !== i), memory, until: roll.kind === 'half' ? ' up to June' : '' });
    if (!line) return;
    remember(memory, line);
    words[c.slot] = { ...line, mark };
    line.ids.forEach((id) => about.add(id));
  });

  // Photos an earlier roll showed make room for new ones, and what the text is about comes first.
  const used = new Set(before.flatMap((s) => s.ids));
  const worth = (p) => (used.has(p.id) ? 0 : 4) + (p.favorite ? 2 : 0) + (about.has(p.id) ? 2 : 0) + (labels.get(p.id) ? subjectOf(labels.get(p.id))?.fun ?? -1 : 0);
  const story = makeStory(items.map((p) => (labels.has(p.id) ? { ...p, worth: worth(p) } : p)), roll, { now, moments });
  const ids = [...new Set(story.filter((c) => c.type === 'month').flatMap((c) => c.photos.filter((p) => !p.moment).map((p) => p.id)))];
  const written = Object.values(words).filter((w) => w.about);
  const record = { key: roll.key, ids, about: written.flatMap((w) => w.about), titles: written.map((w) => w.title.toLowerCase()) };
  return { story, words, shown: (mine < 0 ? [...shown, record] : shown.map((s, i) => (i === mine ? record : s))).slice(-MOST_ROLLS) };
}
