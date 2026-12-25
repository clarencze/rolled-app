// What happens while a roll is being developed. No screens or phone code in here.
// A job is one roll that is on the PC: { key, title, ids, got, whole, sentAt, readyAt }. "ids" are the photos that were
// sent, in order, "got" is how many answers are back, and "whole" says that every photo was sent.
import { STYLE } from './recap';
import { isPrivate, tidy } from './topics';

const PER_PHOTO = 1.4;
export const secondsFor = (photos) => 10 + photos * PER_PHOTO;
const hours = (minutes) => (minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} hr${minutes % 60 ? ` ${minutes % 60} min` : ''}`);
export const timeFor = (photos) => { const m = Math.ceil(secondsFor(photos) / 60); return m === 1 ? 'a minute' : hours(m); };

// "left" is how many photos the AI has not seen. A roll is only asked about once. The year opens in December, so it
// gets one more go when it is over.
export function needsDeveloping(roll, left, done, now) {
  const mine = done[roll.key];
  if (mine?.style === STYLE) return left > 0 && roll.kind === 'year' && mine.at < roll.to && now >= roll.to;
  return left > 0;
}

// Takes over what the PC saw. "status" is what the PC knows about the roll.
export function settle(job, status, now) {
  // A PC that knows nothing about it was started again in the meantime. What came back before that is kept.
  if (!Array.isArray(status?.seen)) return { state: 'lost', seen: {} };
  const seen = {};
  for (const one of status.seen) {
    const id = Array.isArray(one) && Number.isInteger(one[0]) ? job.ids[one[0]] : undefined;
    if (typeof id !== 'string' || typeof one[1] !== 'string') continue;
    const text = tidy(one[1]);
    seen[id] = isPrivate(text) ? '' : text;
  }
  const next = { ...job, got: job.got + status.seen.length, readyAt: now + status.seconds * 1000 };
  return { state: !status.waiting && next.got >= job.ids.length ? 'ready' : 'developing', seen, job: next };
}

export function leftOf(job, now) {
  const minutes = Math.ceil((job.readyAt - now) / 60000);
  return minutes > 1 ? `About ${hours(minutes)} left` : minutes === 1 ? 'About a minute left' : 'Almost ready';
}
export const partDone = (job, now) => Math.max(0.04, Math.min(0.97, (now - job.sentAt) / Math.max(1, job.readyAt - job.sentAt)));
// The phone sleeps while the PC works, so it sets its own alarm for when the PC should be done, a bit on the late side.
export const alarmIn = (job, now) => Math.max(5, Math.round(((job.readyAt - now) / 1000) * 1.15 + 10));
