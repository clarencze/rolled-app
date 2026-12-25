// Runs the AI on this PC and asks it what is in a few photos at a time. It works offline, answers only this PC,
// keeps the photos in memory only, and stops together with the phone link.
import { spawn } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';

const ENGINE = path.join(process.env.LOCALAPPDATA ?? '', 'Programs/Ollama/lib/ollama/llama-server.exe');
const MODELS = path.join(os.homedir(), '.ollama/models');
const MODEL = 'registry.ollama.ai/library/qwen3-vl/2b-instruct';

const LOOK = `Say in 2 to 5 plain words what is in each photo. Give every photo its own numbered line, in order, also when two look the same. Name the actual thing and where it is, like "ramen with egg", "house in the snow" or "friends at the beach". Never describe how a person looks, and never read out names, numbers or other text.`;

function findModel() {
  try {
    const { layers } = JSON.parse(fs.readFileSync(path.join(MODELS, 'manifests', MODEL), 'utf8'));
    const file = (kind) => path.join(MODELS, 'blobs', layers.find((l) => l.mediaType.endsWith(`.${kind}`)).digest.replace(':', '-'));
    const found = { model: file('model'), eyes: file('projector') };
    return [ENGINE, found.model, found.eyes].every((f) => fs.existsSync(f)) ? found : null;
  } catch {
    return null;
  }
}
const freePort = () => new Promise((resolve, reject) => {
  const s = net.createServer().once('error', reject).listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => resolve(port)); });
});

// Gives back null when the AI is not installed. The app then uses its own text.
export async function startWriter() {
  const files = findModel();
  if (!files) return null;
  const port = await freePort();
  const key = crypto.randomBytes(24).toString('hex');
  const threads = String(Math.max(2, Math.min(8, os.cpus().length >> 1)));
  const engine = spawn(ENGINE, [
    '-m', files.model, '--mmproj', files.eyes, '--host', '127.0.0.1', '--port', String(port), '--offline', '--no-ui', '--no-slots',
    '-np', '2', '-c', '8192', '-t', threads, '-tb', threads, '--image-min-tokens', '16', '--image-max-tokens', '200', '--device', 'none', '--cache-ram', '0', '--log-disable',
  ], { stdio: 'ignore', windowsHide: true, env: { ...process.env, LLAMA_API_KEY: key } });
  let ended = false;
  engine.once('exit', () => { ended = true; });
  engine.once('error', () => { ended = true; });
  const stop = () => { if (!ended) engine.kill(); };
  process.once('exit', stop);
  const address = `http://127.0.0.1:${port}`;
  for (let i = 0; ; i++) {
    if (ended || i > 300) { stop(); return null; }
    if (await fetch(`${address}/health`).then((r) => r.ok, () => false)) break;
    await new Promise((r) => setTimeout(r, 200));
  }
  const ask = async (messages, { signal, ...more }) => {
    const res = await fetch(`${address}/v1/chat/completions`, {
      method: 'POST', signal, headers: { 'content-type': 'application/json', authorization: `Bearer ${key}` },
      body: JSON.stringify({ messages, ...more }),
    });
    if (!res.ok) throw new Error(`The AI answered ${res.status}`);
    return String((await res.json()).choices[0].message.content);
  };

  // Gives back one line per photo.
  async function look(images, signal) {
    const content = images.flatMap((image, i) => [{ type: 'text', text: `Photo ${i + 1}:` }, { type: 'image_url', image_url: { url: `data:image/jpeg;base64,${image.toString('base64')}` } }]);
    const text = await ask([{ role: 'user', content: [...content, { type: 'text', text: LOOK }] }], { signal, id_slot: 0, temperature: 0.2, max_tokens: 40 * images.length });
    return text.split('\n').map((l) => l.trim()).filter(Boolean).slice(0, images.length);
  }
  return { look, stop };
}
