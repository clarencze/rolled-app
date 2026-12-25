// Hands out one fixed copy of the app, from memory, to one phone. It never reads files on request. The only thing
// it accepts is small photos, at one secret address, from that same phone. They go to the AI on this PC and are never saved.
import { Buffer } from 'node:buffer';
import crypto from 'node:crypto';
import http from 'node:http';

const MOST_BYTES = 1500000;
const AT_ONCE = 12;
// Enough for every photo of two busy years, and still an end to it.
const MOST_PHOTOS = 20000;
const MOST_LINES = 4;
const ROLL = /^(week-\d{4}-\d\d-\d\d|month-\d{4}-\d\d|(half|year)-\d{4})$/;

// Reads the size out of a JPEG, or gives null when it is not a small, normal one.
function smallJpeg(b) {
  if (b.length < 200 || b.length > 250000 || b[0] !== 0xff || b[1] !== 0xd8) return null;
  for (let i = 2; i + 9 < b.length;) {
    if (b[i] !== 0xff) return null;
    const kind = b[i + 1];
    if (kind >= 0xc0 && kind <= 0xc3) {
      const [height, width] = [b.readUInt16BE(i + 5), b.readUInt16BE(i + 7)];
      return width > 0 && height > 0 && width <= 640 && height <= 640 ? b : null;
    }
    if (kind === 0xda) return null;
    i += 2 + b.readUInt16BE(i + 2);
  }
  return null;
}
const whole = (v, from, to) => Number.isInteger(v) && v >= from && v <= to;

// Only exactly the expected shape gets through to the AI. Everything else gives null.
export function readPhotos(text) {
  let m;
  try { m = JSON.parse(text); } catch { return null; }
  if (!Array.isArray(m?.photos) || m.photos.length < 1 || m.photos.length > AT_ONCE || typeof m.first !== 'boolean') return null;
  if (typeof m.roll !== 'string' || !ROLL.test(m.roll)) return null;
  const photos = m.photos.map((p) => {
    if (!p || !whole(p.n, 0, MOST_PHOTOS) || typeof p.image !== 'string' || !/^[A-Za-z0-9+/]+={0,2}$/.test(p.image)) return null;
    const image = smallJpeg(Buffer.from(p.image, 'base64'));
    return image && { n: p.n, image };
  });
  return photos.every(Boolean) ? { roll: m.roll, first: m.first, photos } : null;
}

export function openDoor({ host, port, pack, allow, write = null, known = null, onVisit = () => {}, onEvent = () => {} }) {
  // "known" is the phone that was already connected, for when the hotspot was off for a moment.
  let phone = known;
  let busy = false;
  let asked = 0;
  const reply = (res, code, what) => {
    const body = Buffer.from(JSON.stringify(what));
    res.writeHead(code, { 'content-type': 'application/json', 'content-length': body.length, 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' });
    res.end(body);
  };
  // Reads what was sent, up to "most" bytes. Gives null when it was refused.
  async function read(req, res, most) {
    if (req.headers['content-type'] !== 'application/json') return refuse(res, 415, 'not JSON');
    if (!(Number(req.headers['content-length']) <= most)) return refuse(res, 413, 'too big');
    const parts = [];
    let size = 0;
    for await (const part of req) {
      size += part.length;
      if (size > most) return refuse(res, 413, 'too big');
      parts.push(part);
    }
    return Buffer.concat(parts).toString('utf8');
  }
  // Some photos of a roll. The answer comes right away, and the AI does the work later.
  async function takePhotos(req, res) {
    if (busy) return refuse(res, 429, 'still reading the last one');
    if (asked >= MOST_PHOTOS) return refuse(res, 429, 'asked too often');
    busy = true;
    try {
      const text = await read(req, res, MOST_BYTES);
      if (text === null) return;
      const some = readPhotos(text);
      asked += some?.photos.length ?? 1;
      if (!some) return refuse(res, 400, 'not photos');
      const seconds = write.add(some);
      if (seconds === null) return refuse(res, 429, 'too many are waiting');
      reply(res, 202, { seconds });
    } catch {
      if (!res.headersSent && !res.destroyed) refuse(res, 500, 'could not take this one');
    } finally {
      busy = false;
    }
  }
  // How far one roll is, with what the AI saw. Only ever answers with those words, never with photos.
  async function tellHowFar(req, res) {
    try {
      const text = await read(req, res, 200);
      if (text === null) return;
      let roll; let from;
      try { ({ roll, from } = JSON.parse(text)); } catch { /* Refused below. */ }
      if (typeof roll !== 'string' || !ROLL.test(roll) || !whole(from, 0, MOST_PHOTOS)) return refuse(res, 400, 'not a roll');
      reply(res, 200, write.look(roll, from) ?? {});
    } catch {
      if (!res.headersSent && !res.destroyed) refuse(res, 500, 'could not look');
    }
  }
  const refuse = (res, code, why) => {
    onEvent(`refused ${res.req.socket.remoteAddress} (${why}): ${JSON.stringify(res.req.url.replace(/^\/write\/.*/, '/write').slice(0, 90))}`);
    res.writeHead(code, { 'content-type': 'text/plain', connection: 'close' });
    res.end('No');
    return null;
  };
  const server = http.createServer({ maxHeaderSize: 16384, headersTimeout: 10000, requestTimeout: 15000 }, (req, res) => {
    const from = req.socket.remoteAddress;
    if (!allow(from)) return refuse(res, 403, 'not on the hotspot');
    if (phone && phone !== from) return refuse(res, 403, 'another phone is already connected');
    if (req.headers.host !== `${host}:${port}`) return refuse(res, 403, 'wrong address');
    if (write && phone && req.method === 'POST' && req.url === write.path) return void takePhotos(req, res);
    if (write && phone && req.method === 'POST' && req.url === `${write.path}/look`) return void tellHowFar(req, res);
    if (req.method !== 'GET' && req.method !== 'HEAD') return refuse(res, 405, 'only reading is allowed');
    const file = pack.find(req.url);
    if (!file) return refuse(res, 404, 'no such file');
    if (!phone) {
      phone = from;
      onVisit(from);
    }
    const size = file.body.length;
    const headers = { 'x-content-type-options': 'nosniff', 'cache-control': 'no-store', ...file.headers, 'accept-ranges': 'bytes' };
    const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range ?? '');
    let [start, end, code] = [0, size - 1, 200];
    if (range && (range[1] || range[2])) {
      start = range[1] ? Number(range[1]) : Math.max(0, size - Number(range[2]));
      end = range[1] && range[2] ? Math.min(Number(range[2]), size - 1) : size - 1;
      if (start > end || start >= size) {
        res.writeHead(416, { 'content-range': `bytes */${size}` });
        return res.end();
      }
      code = 206;
      headers['content-range'] = `bytes ${start}-${end}/${size}`;
    }
    onEvent(`sent ${JSON.stringify(req.url.slice(0, 90))} (${Math.ceil((end - start + 1) / 1024)} KB)`);
    res.writeHead(code, { ...headers, 'content-length': end - start + 1 });
    res.end(req.method === 'HEAD' ? undefined : file.body.subarray(start, end + 1));
  });
  server.maxConnections = 40;
  server.on('connection', (socket) => onEvent(`knock from ${socket.remoteAddress}`));
  // Expo Go wants a live line to the PC. When it is refused, a bug in React Native makes the iPhone try again more and
  // more often, up to 85 times a second. So the paired phone gets its line, but nothing is ever said on it, and
  // whatever comes in is thrown away unread.
  const lines = new Set();
  server.on('upgrade', (req, socket) => {
    const from = socket.remoteAddress;
    const key = req.headers['sec-websocket-key'];
    socket.on('error', () => {});
    const fine = phone && from === phone && allow(from) && req.method === 'GET' && req.headers.host === `${host}:${port}` && /^\/message(\?|$)/.test(req.url)
      && /^websocket$/i.test(req.headers.upgrade) && /^[A-Za-z0-9+/]{22}==$/.test(key ?? '') && lines.size < MOST_LINES;
    if (!fine) {
      onEvent(`refused a live line from ${from}: ${JSON.stringify(req.url.replace(/^\/write\/.*/, '/write').slice(0, 90))}`);
      return socket.destroy();
    }
    lines.add(socket);
    socket.once('close', () => lines.delete(socket));
    socket.once('end', () => socket.destroy());
    // Notices when the phone is gone without saying so.
    socket.setKeepAlive(true, 30000);
    socket.resume();
    const accept = crypto.createHash('sha1').update(`${key}258EAFA5-E914-47DA-95CA-C5AB0DC85B11`).digest('base64');
    socket.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${accept}\r\n\r\n`);
    onEvent('the live line is open, and stays silent');
  });
  // Node does not close these by itself.
  server.hangUp = () => { for (const socket of lines) socket.destroy(); server.closeAllConnections(); server.close(); };
  server.on('clientError', (error, socket) => socket.destroy());
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, host, () => resolve(server));
  });
}
