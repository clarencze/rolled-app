// Builds the app once for iPhone and keeps every file it needs in memory. The build server is stopped before anything is shared.
import { Buffer } from 'node:buffer';
import { spawn } from 'node:child_process';
import os from 'node:os';

const SLOT = '__PHOTO_WRITER__';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
// The file a phone asks for, taken from an address such as /assets/?unstable_path=.%2Fassets%2Fdemo/a.jpg?platform=ios
function assetOf(url) {
  const at = url.indexOf('unstable_path=');
  if (!url.startsWith('/assets/?') || at < 0) return null;
  try {
    return decodeURIComponent(url.slice(at + 14).split(/[?&]/)[0]);
  } catch {
    return null;
  }
}

export async function packApp({ root, host, port, needAccount = false, writePath = '', buildPort = 8093 }) {
  const inside = `http://127.0.0.1:${buildPort}`;
  const outside = `http://${host}:${port}`;
  const build = spawn(process.execPath, ['node_modules/expo/bin/cli', 'start', '--localhost', '--no-dev', '--minify', '--port', String(buildPort)], {
    cwd: root, stdio: 'ignore', env: { ...process.env, CI: '1', EXPO_NO_TELEMETRY: '1', EXPO_PACKAGER_PROXY_URL: outside },
  });
  let ended = false;
  build.once('exit', () => { ended = true; });
  const stop = async () => {
    build.kill();
    for (let i = 0; i < 50 && !ended; i++) await wait(100);
  };
  const get = async (path, headers = {}) => {
    const res = await fetch(inside + path, { headers: { 'expo-platform': 'ios', ...headers } });
    if (!res.ok) throw new Error(`The app could not be built (${res.status} for ${path.slice(0, 80)})`);
    return { type: res.headers.get('content-type') ?? 'application/octet-stream', body: Buffer.from(await res.arrayBuffer()) };
  };
  try {
    for (let i = 0; ; i++) {
      if (ended || i > 120) throw new Error(`The build server did not start. Is port ${buildPort} in use?`);
      if (await fetch(`${inside}/status`).then((r) => r.ok, () => false)) break;
      await wait(500);
    }
    const manifest = JSON.parse((await get('/', { accept: 'application/expo+json,application/json' })).body);
    // Expo Go on an iPhone only opens the app if this PC is signed in to the same Expo account.
    const account = JSON.stringify(manifest.extra?.expoGo ?? {}).match(/"username":"([^"]+)"/)?.[1] ?? null;
    if (needAccount && !account) throw new Error('this PC is not signed in to Expo. Run "npx expo login" first, then try again.');
    const bundleUrl = new URL(manifest.launchAsset.url);
    if (bundleUrl.origin !== outside) throw new Error('The app points at the wrong address');
    const bundlePath = bundleUrl.pathname + bundleUrl.search;
    const built = (await get(bundlePath)).body.toString('utf8').replaceAll(`127.0.0.1:${buildPort}`, `${host}:${port}`);
    // Tells the app where it may ask the AI on this PC. Empty when there is none.
    if (built.split(SLOT).length !== 2) throw new Error('The place for the AI address is missing');
    const code = built.replace(SLOT, writePath ? `${outside}${writePath}` : '');
    // The phone does not need to know where the project lives on this PC.
    delete manifest.extra?.expoGo?.developer?.projectRoot;
    delete manifest.extra?.expoClient?._internal;

    const files = new Map();
    const places = [...code.matchAll(/"?httpServerLocation"?:\s*"([^"]+)"[^{}]*?"?scales"?:\s*\[([\d.,\s]*)\][^{}]*?"?name"?:\s*"([^"]+)"[^{}]*?"?type"?:\s*"([^"]+)"/g)];
    // Both counts must agree, and there is always at least the font, so nothing can go missing quietly.
    if (!places.length || places.length !== [...code.matchAll(/httpServerLocation"?:\s*"/g)].length) throw new Error('Some pictures or videos could not be listed');
    for (const [, place, scales, name, type] of places) {
      for (const scale of scales.split(',').map((s) => s.trim())) {
        const url = `${place}/${name}${scale === '1' ? '' : `@${scale}x`}.${type}`;
        const key = assetOf(url);
        if (!key) throw new Error(`Unexpected file address: ${url}`);
        const { type: kind, body } = await get(`${url}?platform=ios`);
        files.set(key, { body, headers: { 'content-type': kind } });
      }
    }
    const icon = manifest.extra?.expoClient?.iconUrl && new URL(manifest.extra.expoClient.iconUrl).pathname;
    const fixed = new Map([
      ['/', { body: Buffer.from(JSON.stringify(manifest)), headers: { 'content-type': 'application/expo+json', 'expo-protocol-version': '0', 'expo-sfv-version': '0' } }],
      [bundlePath, { body: Buffer.from(code), headers: { 'content-type': 'application/javascript; charset=UTF-8' } }],
      // Open this in Safari to check that the phone can reach this PC at all.
      ['/hello', { body: Buffer.from('<!doctype html><meta name="viewport" content="width=device-width"><body style="font:700 28px system-ui;padding:40px">It works. Your iPhone can reach your PC.'), headers: { 'content-type': 'text/html; charset=utf-8' } }],
      ['/status', { body: Buffer.from('packager-status:running'), headers: { 'content-type': 'text/plain' } }],
    ]);
    if (icon) {
      const { type, body } = await get(icon);
      fixed.set(icon, { body, headers: { 'content-type': type } });
    }
    const user = os.userInfo().username;
    const text = fixed.get('/').body.toString() + code;
    if (new RegExp(`Users[\\\\/]+${user.replace(/[^\w]/g, '\\$&')}`, 'i').test(text)) throw new Error('The app still contains a folder path from this PC');
    const total = [...fixed.values(), ...files.values()].reduce((sum, f) => sum + f.body.length, 0);
    return { find: (url) => fixed.get(url) ?? files.get(assetOf(url)), account, count: fixed.size + files.size, total, bundlePath, files };
  } finally {
    await stop();
  }
}
