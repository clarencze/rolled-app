// Takes a few tiny frames out of a video, on the phone itself.
import { createVideoPlayer } from 'expo-video';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { COLS, ROWS, sampleTimes } from './moments';
import { readPng } from './png';

function ready(player) {
  return new Promise((resolve, reject) => {
    const check = (status, error) => {
      if (status === 'readyToPlay') resolve();
      else if (status === 'error') reject(new Error(error?.message ?? 'Could not open this video'));
    };
    player.addListener('statusChange', (e) => check(e.status, e.error));
    check(player.status);
  });
}

// "job.stopped" is set when a video takes too long, so its player can be let go right away.
export async function readFrames(clip, job) {
  const player = createVideoPlayer(clip.src);
  player.muted = true;
  job.release = () => {
    job.release = () => {};
    player.release();
  };
  try {
    await ready(player);
    const seconds = player.duration || clip.seconds;
    const shots = await player.generateThumbnailsAsync(sampleTimes(seconds), { maxWidth: 96, maxHeight: 96 });
    const frames = [];
    for (const shot of shots) {
      if (job.stopped) break;
      const small = await ImageManipulator.manipulate(shot).resize({ width: COLS, height: ROWS }).renderAsync();
      const { base64 } = await small.saveAsync({ format: SaveFormat.PNG, base64: true });
      const { width, height, rgb } = readPng(base64);
      if (width === COLS && height === ROWS) frames.push({ t: shot.actualTime ?? shot.requestedTime, rgb });
      small.release();
      shot.release();
    }
    return { frames, seconds };
  } finally {
    job.release();
  }
}
