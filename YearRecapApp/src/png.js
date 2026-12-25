// Reads the tiny PNG frames the phone makes, because JavaScript there cannot look at pixels directly.
import { unzlibSync } from 'fflate';

const CODES = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
function bytesOf(base64) {
  const text = base64.replace(/[^A-Za-z0-9+/]/g, '');
  const out = new Uint8Array(Math.floor((text.length * 3) / 4));
  let bits = 0;
  let count = 0;
  let n = 0;
  for (const c of text) {
    bits = ((bits << 6) | CODES.indexOf(c)) & 0xffffff;
    count += 6;
    if (count >= 8) {
      count -= 8;
      out[n++] = (bits >> count) & 255;
    }
  }
  return out;
}

export function readPng(base64) {
  const b = bytesOf(base64);
  const int = (i) => ((b[i] << 24) | (b[i + 1] << 16) | (b[i + 2] << 8) | b[i + 3]) >>> 0;
  let head = null;
  const parts = [];
  for (let i = 8; i + 8 <= b.length; ) {
    const size = int(i);
    const name = String.fromCharCode(b[i + 4], b[i + 5], b[i + 6], b[i + 7]);
    if (name === 'IHDR') head = { width: int(i + 8), height: int(i + 12), depth: b[i + 16], type: b[i + 17], interlaced: b[i + 20] };
    if (name === 'IDAT') parts.push(b.subarray(i + 8, i + 8 + size));
    if (name === 'IEND') break;
    i += size + 12;
  }
  const channels = { 0: 1, 2: 3, 4: 2, 6: 4 }[head?.type];
  if (!channels || head.interlaced || head.depth < 8) throw new Error('This frame format is not supported');
  const packed = new Uint8Array(parts.reduce((sum, p) => sum + p.length, 0));
  let offset = 0;
  for (const p of parts) {
    packed.set(p, offset);
    offset += p.length;
  }
  const raw = unzlibSync(packed);
  const wide = head.depth / 8;
  const step = channels * wide;
  const line = head.width * step;
  const rows = new Uint8Array(line * head.height);
  for (let y = 0; y < head.height; y++) {
    const filter = raw[y * (line + 1)];
    for (let x = 0; x < line; x++) {
      const left = x >= step ? rows[y * line + x - step] : 0;
      const up = y ? rows[(y - 1) * line + x] : 0;
      const corner = y && x >= step ? rows[(y - 1) * line + x - step] : 0;
      let add = 0;
      if (filter === 1) add = left;
      else if (filter === 2) add = up;
      else if (filter === 3) add = (left + up) >> 1;
      else if (filter === 4) {
        const p = left + up - corner;
        const [a, c, d] = [Math.abs(p - left), Math.abs(p - up), Math.abs(p - corner)];
        add = a <= c && a <= d ? left : c <= d ? up : corner;
      }
      rows[y * line + x] = raw[y * (line + 1) + 1 + x] + add;
    }
  }
  const rgb = [];
  for (let i = 0; i < rows.length; i += step) for (let c = 0; c < 3; c++) rgb.push(rows[i + (channels < 3 ? 0 : c * wide)]);
  return { width: head.width, height: head.height, rgb };
}
