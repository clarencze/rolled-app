// The PC stays awake while the AI works, and may sleep again right after.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { stayAwake } from '../scripts/awake.mjs';

test('Windows agrees to stay awake, and the helper goes away again', { skip: process.platform !== 'win32' && 'Only on Windows' }, async () => {
  const { ready, stop, helper } = stayAwake();
  assert.equal(await ready, true);
  assert.equal(helper.exitCode, null);
  const gone = new Promise((resolve) => { helper.once('exit', resolve); });
  stop();
  assert.equal(await gone, 0);
});
