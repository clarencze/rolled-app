// Keeps track of the rolls that are being developed on the PC, also after the app was closed.
import { useEffect, useSyncExternalStore } from 'react';
import { AppState } from 'react-native';
import { alarmIn, settle } from './jobs';
import { addSeen, keepDarkroom, readDarkroom } from './keep';
import { STYLE } from './recap';
import { forgetReady, tellWhenReady } from './remind';
import { lookAt, sendPhotos } from './writer';

const EVERY = 4000;
const MISSES = 3;
const saved = readDarkroom();
// "done" says when a roll was developed and whether it was seen since. "sending" is the roll that is on its way to the
// PC: { key, sent, total }. "away" means the PC does not answer.
let state = { done: {}, ...saved, jobs: Object.fromEntries(Object.entries(saved.jobs ?? {}).filter(([, j]) => Array.isArray(j?.ids))), sending: null, away: false, now: Date.now() };
const listeners = new Set();
const change = (next) => {
  state = { ...state, ...next, now: Date.now() };
  if (next.jobs || next.done) keepDarkroom({ jobs: state.jobs, done: state.done });
  listeners.forEach((tell) => tell());
};
const without = (key) => Object.fromEntries(Object.entries(state.jobs).filter(([k]) => k !== key));
const subscribe = (tell) => { listeners.add(tell); return () => listeners.delete(tell); };

const finish = (key) => change({ jobs: without(key), done: { ...state.done, [key]: { at: Date.now(), seen: false, style: STYLE } } });
export const markSeen = (key) => { if (state.done[key] && !state.done[key].seen) change({ done: { ...state.done, [key]: { ...state.done[key], seen: true } } }); };

// Hands the photos to the PC. The app has to stay open until this is done, after that it may be closed.
export async function handIn(roll, photos) {
  if (state.sending) return;
  const start = Date.now();
  const update = (more) => {
    const job = { ...(state.jobs[roll.key] ?? { key: roll.key, title: roll.title, ids: [], got: 0, whole: false, sentAt: start }), ...more };
    change({ jobs: { ...state.jobs, [roll.key]: job }, away: false });
    return job;
  };
  change({ sending: { key: roll.key, sent: 0, total: photos.length }, jobs: without(roll.key), away: false });
  try {
    const ids = [];
    await sendPhotos(roll.key, photos, (sent, seconds, tried) => {
      ids.push(...sent);
      if (sent.length) update({ ids: [...ids], readyAt: Date.now() + seconds * 1000 });
      change({ sending: { key: roll.key, sent: tried, total: photos.length } });
    });
    if (ids.length) {
      const job = update({ whole: true });
      tellWhenReady(roll.key, roll.title, alarmIn(job, Date.now()));
    } else finish(roll.key);
  } finally {
    change({ sending: null });
  }
}

let checking = false;
let misses = 0;
async function check() {
  if (checking) return;
  checking = true;
  try {
    for (const { key } of Object.values(state.jobs)) {
      const before = state.jobs[key];
      const status = await lookAt(key, before.got);
      const job = state.jobs[key];
      if (job?.got !== before.got || job.sentAt !== before.sentAt) continue;
      const now = Date.now();
      const next = settle(job, status, now);
      if (Object.keys(next.seen).length) addSeen(next.seen);
      const sending = state.sending?.key === key;
      if (next.state === 'developing' || sending) {
        if (!next.job) continue;
        // Only moves the alarm when the time really changed.
        if (!sending && Math.abs(next.job.readyAt - job.readyAt) > 15000) tellWhenReady(key, job.title, alarmIn(next.job, now));
        change({ jobs: { ...state.jobs, [key]: next.job } });
      } else {
        // When not every photo made it to the PC, the roll can go in again for the rest.
        forgetReady(key);
        if (next.state === 'ready' && job.whole) finish(key);
        else change({ jobs: without(key) });
      }
    }
    misses = 0;
    if (state.away) change({ away: false });
  } catch {
    if (++misses >= MISSES && !state.away) change({ away: true });
  }
  checking = false;
}

export function useDarkroom() {
  const now = useSyncExternalStore(subscribe, () => state);
  const busy = Object.keys(now.jobs).length > 0;
  useEffect(() => {
    if (!busy) return undefined;
    check();
    const timer = setInterval(check, EVERY);
    const back = AppState.addEventListener('change', (s) => { if (s === 'active') check(); });
    return () => { clearInterval(timer); back.remove(); };
  }, [busy]);
  return now;
}
