// The PC preview pretends: the AI already looked at the made-up photos, and what it saw comes in much faster.
const WHOLE = 7000;
const LEAST = 1500;
export const canWrite = true;
const handedIn = {};
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

export async function lookAt(key, from) {
  const roll = handedIn[key];
  if (!roll) return {};
  const part = Math.min(1, (Date.now() - roll.at) / Math.max(LEAST, Math.min(WHOLE, roll.saw.length * 40)));
  const ready = Math.floor(roll.saw.length * part);
  return { waiting: roll.saw.length - ready, seconds: (roll.saw.length - ready) * 1.4, seen: roll.saw.slice(from, ready).map((text, i) => [from + i, text]) };
}

export async function sendPhotos(key, photos, onSent) {
  const step = Math.max(12, Math.ceil(photos.length / 25));
  handedIn[key] = { at: Infinity, saw: [] };
  for (let i = 0; i < photos.length; i += step) {
    await wait(80);
    const group = photos.slice(i, i + step);
    handedIn[key].saw.push(...group.map((p) => p.saw ?? ''));
    onSent(group.map((p) => p.id), photos.length * 1.4, Math.min(photos.length, i + step));
  }
  handedIn[key].at = Date.now();
}
