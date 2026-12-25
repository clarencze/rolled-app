// A made-up 2026 in the same shape the real photo library gives us.
import photos, { clips, tries } from './demoPhotos';
import { sawPhotos, sawTries } from './demoSeen';

// The day the made-up photos pretend it is: a Friday in December.
export const DEMO_NOW = new Date(2026, 11, 25, 12);

const COUNTS = [64, 41, 88, 102, 97, 121, 192, 133, 92, 118, 73, 141];
// The favorite scene of each month, so the covers show different things.
const COVERS = [0, 3, 0, 2, 1, 1, 2, 1, 3, 4, 4, 0];
// When each kind of scene would really be photographed.
const HOURS = {
  fireworks: [21, 22, 23], snow: [8, 9, 16], food: [8, 9, 12, 13, 19, 20], mountains: [6, 7, 15], city: [19, 20, 21, 23], cake: [19, 20, 21], concert: [20, 21, 22, 23],
  flowers: [9, 10, 11, 14], road: [16, 17, 18], forest: [7, 8, 10, 15], beach: [11, 12, 14, 15], sunset: [17, 18, 18, 18], pool: [12, 13, 14, 15], xmas: [18, 20, 22],
};
const LATE = { concert: [1, 2], city: [0, 2, 4], fireworks: [0, 1] };

// Fourteen different scenes for the film on the start screen, with dates for the corner.
const REEL = [[8, 3], [3, 2], [0, 0], [5, 1], [1, 1], [9, 4], [6, 1], [2, 0], [11, 0], [7, 1], [4, 1], [0, 2], [10, 4], [1, 3]];
export const demoReel = REEL.map(([m, i], n) => ({ id: `reel-${n}`, src: (photos[m][i] ?? photos[m][0]).src, time: new Date(2026, m, 3 + ((n * 11) % 25), 12).getTime() }));

export function demoItems(year) {
  let seed = 26;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const pick = (list) => list[Math.floor(random() * list.length)];
  const items = [];
  const add = (m, day, hour, minute, second, kind, src, favorite = false, saw = undefined) => items.push({ id: `demo-${items.length}`, src, time: new Date(year, m, day, hour, minute, second).getTime(), kind, favorite, shape: '3x4', seconds: kind === 'video' ? 6 : 0, saw });
  COUNTS.forEach((count, m) => {
    const last = m === 11 ? 24 : new Date(year, m + 1, 0).getDate();
    const party = m === 6 ? 14 : 1 + Math.floor(random() * last);
    // Eleven days in November with nothing at all.
    const day = () => { const d = 1 + Math.floor(random() * last); return m === 10 && d > 8 && d < 20 ? (d % 2 ? 1 + (d % 8) : 20 + (d % 10)) : d; };
    for (let i = 0; i < count; i++) {
      const n = i % photos[m].length;
      const { src, scene } = photos[m][n];
      const late = LATE[scene] && random() < (m === 4 ? 0.5 : 0.06);
      add(m, i < count * 0.12 && m !== 10 ? party : day(), late ? pick(LATE[scene]) : pick(HOURS[scene]), Math.floor(random() * 60), Math.floor(random() * 60), 'photo', src, n === COVERS[m] && random() < 0.5, sawPhotos[m][n]);
    }
    for (let i = 0; i < count / (m === 7 ? 4 : 9); i++) add(m, day(), 15, 0, 0, 'video', i ? null : clips[m]);
    for (let i = 0; i < count / 6; i++) add(m, day(), 12, 0, 0, 'screenshot', null);
  });
  // July 18: twenty-three goes at one sunset. The last one worked.
  for (let i = 0; i < 23; i++) add(6, 18, 18, 41 + Math.floor((i * 7) / 60), (i * 7) % 60, 'photo', i === 22 ? photos[6][0].src : tries[i % 8], i === 22, i === 22 ? sawPhotos[6][0] : sawTries[i % 8]);
  add(6, 14, 4, 38, 0, 'photo', photos[8][3].src, false, sawPhotos[8][3]);
  add(0, 1, 0, 2, 0, 'photo', photos[0][0].src, false, sawPhotos[0][0]);
  add(11, 25, 9, 14, 0, 'photo', photos[11][0].src, false, sawPhotos[11][0]);
  return items;
}
