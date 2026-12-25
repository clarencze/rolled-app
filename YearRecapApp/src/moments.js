// Finds the best few seconds of a video from small still frames. Simple scoring, no AI model.
export const COLS = 8;
export const ROWS = 6;
const luma = (r, g, b) => 0.299 * r + 0.587 * g + 0.114 * b;
const mean = (list) => list.reduce((a, b) => a + b, 0) / list.length;
const ramp = (v, from, to) => Math.max(0, Math.min(1, (v - from) / (to - from)));

// When to look: about twice a second, and never more than 16 frames.
export function sampleTimes(seconds) {
  const n = Math.max(4, Math.min(16, Math.round(seconds * 2)));
  return Array.from({ length: n }, (_, i) => ((i + 0.5) * seconds) / n);
}

// A frame is { t, rgb }, where rgb holds COLS x ROWS pixels.
function measure(rgb) {
  const l = [];
  const color = [];
  for (let i = 0; i < rgb.length; i += 3) {
    l.push(luma(rgb[i], rgb[i + 1], rgb[i + 2]));
    color.push(Math.max(rgb[i], rgb[i + 1], rgb[i + 2]) - Math.min(rgb[i], rgb[i + 1], rgb[i + 2]));
  }
  const light = mean(l);
  const edges = [];
  l.forEach((v, i) => {
    if (i % COLS < COLS - 1) edges.push(Math.abs(v - l[i + 1]));
    if (i + COLS < l.length) edges.push(Math.abs(v - l[i + COLS]));
  });
  return { light, contrast: Math.sqrt(mean(l.map((v) => (v - light) ** 2))), detail: mean(edges), color: mean(color) };
}
const change = (a, b) => mean(a.map((v, i) => Math.abs(v - b[i])));

export function bestMoment(frames, seconds, want = 2.4) {
  const length = Math.min(want, seconds);
  if (!frames.length) return null;
  const info = frames.map((f) => measure(f.rgb));
  const top = (key) => Math.max(1, ...info.map((f) => f[key]));
  const [contrast, detail, color] = [top('contrast'), top('detail'), top('color')];
  // How different each frame is from its most similar neighbor. A thumb over the lens or a swing stands out.
  const jumps = frames.map((f, i) => Math.min(...[frames[i - 1], frames[i + 1]].filter(Boolean).map((o) => change(f.rgb, o.rgb)), 255));
  const usual = [...jumps].sort((a, b) => a - b)[jumps.length >> 1];
  const scores = info.map((f, i) => {
    const exposed = ramp(f.light, 8, 28) * (1 - ramp(f.light, 225, 250));
    const look = 0.4 * (f.contrast / contrast) + 0.4 * (f.detail / detail) + 0.2 * (f.color / color);
    const shaky = ramp(jumps[i], usual * 1.6 + 6, usual * 3 + 20);
    const lively = ramp(jumps[i], 1, 12) * (1 - shaky);
    return exposed * (look + 0.12 * lively) * (1 - 0.6 * shaky);
  });
  // Slide a window over the video. One bad frame inside it spoils it.
  const near = Math.max(0.15, seconds / frames.length / 2 + 0.02);
  let best = null;
  for (let at = 0; at <= seconds - length + 0.001; at += 0.1) {
    const inside = scores.filter((_, i) => frames[i].t >= at - near && frames[i].t <= at + length + near);
    if (!inside.length) continue;
    const score = mean(inside) + Math.min(...inside);
    if (!best || score > best.score + 0.001) best = { at: Math.round(at * 100) / 100, length, score };
  }
  return best ?? { at: Math.max(0, (seconds - length) / 2), length, score: 0 };
}
