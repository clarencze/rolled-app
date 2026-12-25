// Goes through one video per month, week or day of a recap and remembers its best few seconds. Everything happens on the phone.
import { readFrames } from './frames';
import { bestMoment } from './moments';
import { pickVideos } from './story';

const PER_VIDEO = 9000;
const IN_TOTAL = 35000;

// Videos in "known" were already watched, so they are skipped.
export async function watchVideos(items, roll, onStep, atOnce = 2, known = {}) {
  const waiting = pickVideos(items, roll).filter((v) => !known[v.id]);
  const total = waiting.length;
  const moments = {};
  const stopAt = Date.now() + IN_TOTAL;
  let done = 0;
  const work = async () => {
    while (waiting.length && Date.now() < stopAt) {
      const clip = waiting.shift();
      const job = { stopped: false, release: () => {} };
      let timer;
      try {
        const late = new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('This video took too long')), Math.min(PER_VIDEO, stopAt - Date.now())); });
        const reading = readFrames(clip, job);
        reading.catch(() => {});
        const { frames, seconds } = await Promise.race([reading, late]);
        const moment = bestMoment(frames, seconds);
        if (moment) moments[clip.id] = moment;
      } catch {
        // A video that will not open is left out. The month still has its photos.
        job.stopped = true;
        job.release();
      }
      clearTimeout(timer);
      onStep?.(++done, total);
    }
  };
  onStep?.(0, total);
  await Promise.all(Array.from({ length: atOnce }, work));
  return moments;
}
