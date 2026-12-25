// The waiting line for the AI. The phone hands in its photos and can leave, and picks up what was seen in them later.
// Photos are only kept in memory, and only until the AI has looked at them.
const AT_ONCE = 12;
const MOST_WAITING = 12000;
const PER_LOOK = 120000;
const FIRST_GUESS = 1400;
const MOST_ANSWERS = 400;

// "ask" gets a few pictures and gives back what is in each, in the same order.
export function openDarkroom({ ask, onEvent = () => {}, perLook = PER_LOOK }) {
  const rolls = new Map();
  const line = [];
  const times = [];
  let now = null;
  let closed = false;
  const each = () => (times.length ? times.reduce((a, b) => a + b, 0) / times.length : FIRST_GUESS);

  // Counts everything that is in front of it too.
  const secondsFor = (record) => {
    const last = line.findLastIndex((p) => p.record === record);
    const current = now && (now.record === record || last >= 0) ? Math.max(1000, each() * now.size - (Date.now() - now.since)) : 0;
    return Math.ceil((current + (last + 1) * each()) / 1000);
  };

  async function lookAt(photos) {
    const stop = new AbortController();
    now.stop = stop;
    const timer = setTimeout(() => stop.abort(), perLook);
    try {
      const answers = await ask(photos.map((p) => p.image), stop.signal);
      return Array.isArray(answers) && answers.length === photos.length ? answers : null;
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
    }
  }
  async function work() {
    if (now || closed || !line.length) return;
    const { record } = line[0];
    let size = 1;
    while (size < AT_ONCE && line[size]?.record === record) size++;
    const photos = line.splice(0, size);
    now = { record, size, since: Date.now(), stop: null };
    const answers = await lookAt(photos);
    if (answers) photos.forEach((p, i) => record.seen.push([p.n, String(answers[i])]));
    else {
      // When it mixes them up, it gets them one by one. A photo that still fails counts as seen, with nothing in it.
      for (const p of photos) {
        if (closed) return;
        const one = photos.length > 1 ? await lookAt([p]) : null;
        record.seen.push([p.n, one ? String(one[0]) : '']);
      }
    }
    if (closed) return;
    times.push((Date.now() - now.since) / size);
    if (times.length > 12) times.shift();
    now = null;
    const left = line.filter((p) => p.record === record).length;
    if (!left || record.seen.length % 60 < size) onEvent(`the AI has seen ${record.seen.length} photos, ${left} to go`);
    work();
  }

  return {
    // Gives back how many seconds the roll still needs, or null when the line is full. "first" starts the roll over.
    add({ roll, first, photos }) {
      if (closed || line.length + photos.length > MOST_WAITING) return null;
      if (first || !rolls.has(roll)) {
        const old = rolls.get(roll);
        for (let i = line.length - 1; i >= 0; i--) if (line[i].record === old) line.splice(i, 1);
        rolls.set(roll, { known: new Set(), seen: [], fetched: 0 });
      }
      const record = rolls.get(roll);
      for (const { n, image } of photos) {
        if (record.known.has(n)) continue;
        record.known.add(n);
        line.push({ record, n, image });
      }
      work();
      return secondsFor(record);
    },
    // How far one roll is, and what was seen from number "from" on. Gives null when nothing was handed in for it.
    look(roll, from = 0) {
      const record = rolls.get(roll);
      if (!record) return null;
      const seen = record.seen.slice(from, from + MOST_ANSWERS);
      record.fetched = Math.max(record.fetched, from + seen.length);
      return { waiting: record.known.size - record.seen.length, seconds: secondsFor(record), seen };
    },
    get busy() { return !!now || line.length > 0; },
    // Whether the phone still has to come and get something.
    get full() { return [...rolls.values()].some((r) => r.fetched < r.seen.length); },
    close() {
      closed = true;
      line.length = 0;
      now?.stop?.abort();
    },
  };
}
