// The same tiny frames, taken by the browser, for the PC preview.
import resolveAssetSource from 'expo-video/build/resolveAssetSource';
import { COLS, ROWS, sampleTimes } from './moments';

const once = (video, name) => new Promise((resolve, reject) => {
  video.addEventListener(name, resolve, { once: true });
  video.addEventListener('error', () => reject(new Error('Could not open this video')), { once: true });
});

// The browser can say it moved before the new picture is there, so wait for the picture itself.
const drawn = (video) => new Promise((resolve) => {
  const timer = setTimeout(resolve, 400);
  video.requestVideoFrameCallback?.(() => { clearTimeout(timer); resolve(); });
});

export async function readFrames(clip, job) {
  const video = document.createElement('video');
  job.release = () => {
    job.release = () => {};
    video.removeAttribute('src');
    video.load();
  };
  try {
    video.muted = true;
    video.preload = 'auto';
    const loaded = once(video, 'loadeddata');
    video.src = typeof clip.src === 'string' ? clip.src : resolveAssetSource(clip.src).uri;
    await loaded;
    const canvas = document.createElement('canvas');
    canvas.width = COLS * 8;
    canvas.height = ROWS * 8;
    const paper = canvas.getContext('2d', { willReadFrequently: true });
    const frames = [];
    for (const t of sampleTimes(video.duration)) {
      if (job.stopped) break;
      const moved = Promise.all([once(video, 'seeked'), drawn(video)]);
      video.currentTime = t;
      await moved;
      paper.drawImage(video, 0, 0, canvas.width, canvas.height);
      const { data } = paper.getImageData(0, 0, canvas.width, canvas.height);
      const rgb = Array(COLS * ROWS * 3).fill(0);
      for (let y = 0; y < canvas.height; y++) for (let x = 0; x < canvas.width; x++) for (let c = 0; c < 3; c++) rgb[((y >> 3) * COLS + (x >> 3)) * 3 + c] += data[(y * canvas.width + x) * 4 + c] / 64;
      frames.push({ t, rgb });
    }
    return { frames, seconds: video.duration };
  } finally {
    job.release();
  }
}
