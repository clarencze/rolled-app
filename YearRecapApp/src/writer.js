// Hands photos to the AI on your PC, and asks what it saw. The phone sends small copies over the PC's own hotspot,
// without dates, places or names. Without the phone link there is no address, and the app keeps its own text.
import { File } from 'expo-file-system';
import { Image } from 'expo-image';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';

// Smaller is a lot faster, and the AI still sees what it is.
const SIDE = 160;
const AT_ONCE = 12;
const HANDS = 4;
const PER_PHOTO = 12000;
const PER_SEND = 20000;
const PER_LOOK = 8000;
// The phone link fills this in when it packs the app.
const address = ['__PHOTO_WRITER__'].find((a) => a.startsWith('http')) ?? null;
export const canWrite = !!address;

const within = (promise, ms) => {
  let timer;
  return Promise.race([promise, new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('This took too long')), ms); })]).finally(() => clearTimeout(timer));
};

async function smallCopy(photo) {
  const full = await Image.loadAsync(typeof photo.src === 'string' ? { uri: photo.src } : photo.src, { maxWidth: 600, maxHeight: 600 });
  const small = await ImageManipulator.manipulate(full).resize(full.width > full.height ? { width: SIDE } : { height: SIDE }).renderAsync();
  const { base64, uri } = await small.saveAsync({ format: SaveFormat.JPEG, compress: 0.75, base64: true });
  small.release();
  full.release();
  // The small copy is not needed on the phone any more either.
  try { new File(uri).delete(); } catch { /* The phone clears it later. */ }
  return base64;
}

async function post(where, what, ms) {
  if (!address) throw new Error('There is no phone link');
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), ms);
  try {
    const res = await fetch(address + where, { method: 'POST', signal: stop.signal, headers: { 'content-type': 'application/json' }, body: JSON.stringify(what) });
    if (!res.ok) throw new Error(`Your PC said ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

// How far the PC is with one roll: { waiting, seconds, seen: [[number, text]] }, or {} when it does not know it.
export const lookAt = (key, from) => post('/look', { roll: key, from }, PER_LOOK);

// A few copies at the same time. A photo that will not open, for example one still in iCloud, is left out.
async function copiesOf(photos) {
  const copies = Array(photos.length).fill(null);
  let next = 0;
  await Promise.all(Array.from({ length: HANDS }, async () => {
    while (next < photos.length) {
      const i = next++;
      try { copies[i] = await within(smallCopy(photos[i]), PER_PHOTO); } catch { /* Left out. */ }
    }
  }));
  return photos.map((p, i) => ({ id: p.id, image: copies[i] })).filter((p) => p.image);
}

// Sends the photos in small groups. "onSent" hears which ones arrived, how many seconds the PC still needs, and how far
// it is. While one group is on its way the next one is made ready.
export async function sendPhotos(key, photos, onSent) {
  await activateKeepAwakeAsync('sending').catch(() => {});
  try {
    let n = 0;
    let seconds = 0;
    let ready = copiesOf(photos.slice(0, AT_ONCE));
    for (let i = 0; i < photos.length; i += AT_ONCE) {
      const group = await ready;
      ready = copiesOf(photos.slice(i + AT_ONCE, i + AT_ONCE * 2));
      if (group.length) {
        const what = { roll: key, first: n === 0, photos: group.map(({ image }, j) => ({ n: n + j, image })) };
        // The hotspot can drop one. Handing the same group in twice does no harm.
        ({ seconds } = await post('', what, PER_SEND).catch(() => post('', what, PER_SEND)));
        n += group.length;
      }
      onSent(group.map((p) => p.id), seconds, Math.min(photos.length, i + AT_ONCE));
    }
  } finally {
    deactivateKeepAwake('sending').catch(() => {});
  }
}
