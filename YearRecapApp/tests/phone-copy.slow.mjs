// Packs the real iPhone version and loads it the way a phone does. Takes about half a minute. Run: npm run test:phone
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { after, before, describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { openDoor } from '../scripts/door.mjs';
import { packApp } from '../scripts/pack.mjs';
import { allow, freePort, HOST, skip, visitor } from './visitor.mjs';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const SECRET = `/write/${crypto.randomBytes(16).toString('hex')}`;

describe('the iPhone version', { skip }, () => {
  let pack; let server; let ask; let port; let buildPort; let code;
  before(async () => {
    port = await freePort(HOST);
    buildPort = await freePort('127.0.0.1');
    pack = await packApp({ root, host: HOST, port, buildPort, writePath: SECRET });
    server = await openDoor({ host: HOST, port, pack, allow, write: { path: SECRET, add: () => null, look: () => null } });
    ({ ask } = visitor(port));
  });
  after(() => { server?.hangUp(); });

  test('the build server is gone before anything is shared', async () => {
    await assert.rejects(fetch(`http://127.0.0.1:${buildPort}/status`));
  });
  test('the phone gets the app, and it is whole', async () => {
    const info = await ask('/', { headers: { accept: 'multipart/mixed,application/expo+json,application/json', 'expo-platform': 'ios' } });
    assert.equal(info.code, 200);
    assert.doesNotMatch(info.body.toString(), /[\\/](Users|home)[\\/]/);
    const url = new URL(JSON.parse(info.body).launchAsset.url);
    const app = await ask(url.pathname + url.search);
    assert.equal(app.code, 200);
    code = app.body.toString();
    assert.ok(code.length > 2e6);
    new vm.Script(code);
  });
  test('nothing about this PC is inside', () => {
    assert.ok(!code.includes(`127.0.0.1:${buildPort}`));
    assert.ok(!code.includes(root) && !code.includes(root.replaceAll('\\', '/')) && !code.includes(root.replaceAll('\\', '\\\\')));
    assert.equal(code.split(`http://${HOST}:${port}${SECRET}`).length, 2, 'the AI address should be in the app once');
    assert.ok(!code.includes('__PHOTO_WRITER__'));
  });
  test('every picture, video and font arrives unchanged', async () => {
    const hash = (data) => crypto.createHash('sha256').update(data).digest('hex');
    assert.ok(pack.files.size > 99);
    for (const file of pack.files.keys()) {
      const cut = file.lastIndexOf('/');
      const got = await ask(`/assets/?unstable_path=${encodeURIComponent(file.slice(0, cut))}/${file.slice(cut + 1)}?platform=ios&hash=abc`);
      assert.equal(got.code, 200, file);
      assert.equal(hash(got.body), hash(fs.readFileSync(path.join(root, file))), file);
    }
  });
  test('files outside the app stay closed', async () => {
    const paths = ['/package.json', '/App.js', '/src/library.js', '/.git/config', '/../../../Windows/win.ini', '/%2e%2e/%2e%2e/Windows/win.ini', '/assets/?unstable_path=../../../../../Windows/win.ini', '/assets/?unstable_path=.%2F..%2F..%2Fpackage.json', '/assets/?unstable_path=.%2Fpackage.json', '/assets/?unstable_path=%E0%A4%A', '/assets/?unstable_path=constructor', '/index.bundle?platform=android', '/App.bundle?platform=ios', '/open-url', '/open-stack-frame', '/symbolicate', '/debugger-ui', '/json/list', '/inspector/debug', '/_expo/plugins', '/message', '/hot', '//', '/__proto__'];
    for (const file of paths) assert.equal((await ask(file)).code, 404, file);
  });
});
