// Remembers a few small things on this phone: the text of your recaps, and which rolls you have opened.
import { File, Paths } from 'expo-file-system';

const fits = (w) => w && typeof w.title === 'string' && typeof w.text === 'string' && w.title && w.text;
const read = (name) => {
  try {
    const file = new File(Paths.document, name);
    return file.exists ? JSON.parse(file.textSync()) : null;
  } catch {
    return null;
  }
};
const write = (name, value) => {
  try {
    const file = new File(Paths.document, name);
    if (!file.exists) file.create();
    file.writeSync(JSON.stringify(value));
  } catch { /* It still shows this time. */ }
};

// The year keeps the file name it always had, so text from before is not lost.
const nameOf = (key) => (key.startsWith('year-') ? `months-${key.slice(5)}.json` : `words-${key}.json`);
export const readWords = (key) => Object.fromEntries(Object.entries(read(nameOf(key)) ?? {}).filter(([, w]) => fits(w)));
export const keepWords = (key, words) => write(nameOf(key), words);

export function readOpened() {
  const list = read('opened.json');
  return Array.isArray(list) ? list.filter((k) => typeof k === 'string') : [];
}
export const keepOpened = (keys) => write('opened.json', keys.slice(-60));

// The older weeks you picked yourself, and which parts of the shelf are folded away.
const listOf = (name) => { const list = read(name); return Array.isArray(list) ? list.filter((k) => typeof k === 'string') : []; };
export const readPicked = () => listOf('picked.json');
export const keepPicked = (keys) => write('picked.json', keys.slice(-60));
export const readFolded = () => listOf('folded.json');
export const keepFolded = (keys) => write('folded.json', keys);

// Which rolls are on the PC right now, and which are done.
const isBox = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
export function readDarkroom() {
  const { jobs, done } = read('darkroom.json') ?? {};
  return { jobs: isBox(jobs) ? jobs : {}, done: isBox(done) ? done : {} };
}
export const keepDarkroom = (value) => write('darkroom.json', value);

// The best seconds of the videos, so a roll opens right away the next time.
const MOST_MOMENTS = 200;
export function readMoments() {
  const saved = read('moments.json');
  return isBox(saved) ? saved : {};
}
export const keepMoments = (moments) => write('moments.json', Object.fromEntries(Object.entries(moments).slice(-MOST_MOMENTS)));

// What the AI saw in your photos, so it never has to look at one twice. It stays on this phone.
const MOST_SEEN = 40000;
let seen = null;
export const readSeen = () => (seen ??= Object.fromEntries(Object.entries(read('seen.json') ?? {}).filter(([, text]) => typeof text === 'string')));
export function addSeen(more) {
  seen = Object.fromEntries(Object.entries({ ...readSeen(), ...more }).slice(-MOST_SEEN));
  write('seen.json', seen);
}

// Which photos and stories earlier rolls already used, so the next one brings something new.
export function readShown() {
  const list = read('shown.json');
  return Array.isArray(list) ? list.filter((s) => isBox(s) && typeof s.key === 'string' && [s.ids, s.about, s.titles].every(Array.isArray)) : [];
}
export const keepShown = (shown) => write('shown.json', shown);
