// Plays the phone, a second device and a stranger, all on this PC. Nothing leaves it.
import { Buffer } from 'node:buffer';
import http from 'node:http';
import net from 'node:net';

export const HOST = '127.0.0.2';
export const PHONE = '127.0.0.3';
export const OTHER = '127.0.0.4';
export const STRANGER = '127.0.0.1';
export const allow = (address) => /^127\.0\.0\.[3-9]$/.test(address);
// A Mac only has 127.0.0.1, so it cannot play several devices.
export const skip = process.platform === 'darwin' && 'needs Windows or Linux';

export const freePort = (host) => new Promise((resolve, reject) => {
  const probe = net.createServer().once('error', reject).listen(0, host, () => {
    const { port } = probe.address();
    probe.close(() => resolve(port));
  });
});

export function visitor(port) {
  const ask = (path, { from = PHONE, method = 'GET', headers = {}, body } = {}) => new Promise((resolve) => {
    const req = http.request({ host: HOST, port, path, method, localAddress: from, headers }, (res) => {
      const parts = [];
      res.on('data', (part) => parts.push(part)).on('end', () => resolve({ code: res.statusCode, headers: res.headers, body: Buffer.concat(parts) }));
    });
    req.on('error', (error) => resolve({ code: error.code }));
    req.setTimeout(5000, () => req.destroy());
    req.end(body);
  });
  // Sends bytes as they are, and gives back the first line of the answer.
  const raw = (text) => new Promise((resolve) => {
    let got = '';
    const socket = net.connect({ host: HOST, port, localAddress: PHONE }, () => socket.write(text));
    socket.on('data', (part) => { got += part; }).on('error', () => {}).on('close', () => resolve(got.split('\r\n')[0] || 'closed'));
    setTimeout(() => socket.destroy(), 3000);
  });
  return { ask, raw };
}
