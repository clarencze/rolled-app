// Shares the app with your iPhone over this PC's own hotspot, and nowhere else. Run: npm run phone
import crypto from 'node:crypto';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { toQR } from 'toqr';
import { stayAwake } from './awake.mjs';
import { openDarkroom } from './darkroom.mjs';
import { openDoor } from './door.mjs';
import { packApp } from './pack.mjs';
import { startWriter } from './writer.mjs';

const HOST = '192.168.137.1'; // The address Windows gives its own hotspot.
const PORT = 8092;
const MINUTES = 60;
const PATIENCE = 15;
const LONGEST = 8 * 60;
const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const hotspotOn = () => Object.values(os.networkInterfaces()).flat().some((n) => n.address === HOST);

function drawCode(text) {
  const dots = toQR(text);
  const size = Math.sqrt(dots.length);
  const dark = (x, y) => x >= 0 && y >= 0 && x < size && y < size && dots[y * size + x];
  let out = '';
  for (let y = -2; y < size + 2; y += 2) {
    out += '  \x1b[30;107m';
    for (let x = -2; x < size + 2; x++) out += dark(x, y) ? (dark(x, y + 1) ? '█' : '▀') : dark(x, y + 1) ? '▄' : ' ';
    out += '\x1b[0m\n';
  }
  return out;
}

if (!hotspotOn()) {
  console.log('\nThe hotspot on this PC is off, so nothing was shared.\nTurn it on in Settings > Network & internet > Mobile hotspot, then run this again.\n');
  process.exit(1);
}
try {
  console.log('\nPacking the app. This takes about half a minute.');
  const writer = await startWriter();
  const writePath = writer ? `/write/${crypto.randomBytes(16).toString('hex')}` : '';
  const pack = await packApp({ root, host: HOST, port: PORT, needAccount: true, writePath });
  const log = (text) => console.log(`${new Date().toLocaleTimeString()}  ${text}`);
  const darkroom = writer && openDarkroom({ ask: writer.look, onEvent: log });
  let known = null;
  const open = () => openDoor({
    host: HOST, port: PORT, pack, known, write: darkroom && { path: writePath, add: (photos) => darkroom.add(photos), look: darkroom.look },
    allow: (address) => /^192\.168\.137\.\d+$/.test(address) && address !== HOST,
    onEvent: log,
    onVisit: (from) => {
      known = from;
      console.log('Your phone is connected. No other device can load the app now.');
    },
  });
  let server = await open();
  const close = (why) => {
    console.log(`\n${why} The app is no longer shared.`);
    darkroom?.close();
    writer?.stop();
    server?.hangUp();
    process.exit(0);
  };
  console.log(`\n${drawCode(`exp://${HOST}:${PORT}`)}\n  Sign in to Expo Go on your iPhone as "${pack.account}" first. The names must match.\n  Join this PC's hotspot on your iPhone, then scan this with the Camera.\n  ${writer ? 'The AI is ready to look at your photos. It runs on this PC, offline.' : 'The AI is not installed, so the months use the normal text.'}\n  Stops by itself after ${MINUTES} minutes, or when your rolls are done. Press Ctrl+C to stop now.\n`);
  // A roll that is still being developed, or that the phone still has to pick up, gets the time it needs.
  const since = Date.now();
  const needed = () => (darkroom?.busy || darkroom?.full) && Date.now() - since < LONGEST * 60000;
  setInterval(() => { if (Date.now() - since > MINUTES * 60000 && !needed()) close('Time is up.'); }, 5000);
  let awake = null;
  setInterval(() => {
    if (darkroom?.busy && !awake) awake = stayAwake();
    else if (awake && !darkroom.busy) { awake.stop(); awake = null; }
  }, 2000);
  // Windows turns the hotspot off by itself when the phone sleeps. The AI keeps going, and the same phone may come back.
  let offSince = null;
  setInterval(async () => {
    const on = hotspotOn();
    if (!on && !offSince) {
      offSince = Date.now();
      server?.hangUp();
      server = null;
      console.log(`\nThe hotspot went off. ${darkroom?.busy ? 'The AI keeps working. ' : ''}Turn it back on ${darkroom?.busy || darkroom?.full ? 'to get your roll' : `within ${PATIENCE} minutes to go on`}.`);
    } else if (!on && Date.now() - offSince > PATIENCE * 60000 && !needed()) close('The hotspot stayed off.');
    else if (on && offSince && !server) {
      try {
        server = await open();
        offSince = null;
        console.log('The hotspot is back, and so is the app.');
      } catch { /* Windows needs a moment. It tries again. */ }
    }
  }, 2000);
  process.on('SIGINT', () => close('Stopped.'));
} catch (error) {
  console.log(`\nNothing was shared: ${error.message}\n`);
  process.exit(1);
}
