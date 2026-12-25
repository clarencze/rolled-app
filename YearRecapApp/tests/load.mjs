// Lets the tests use the app's own files as they are. Import this first, then load a file with: await import('../src/story.js')
import fs from 'node:fs';
import { registerHooks } from 'node:module';
import { fileURLToPath } from 'node:url';

if (!registerHooks) throw new Error('The tests need Node 22.15 or newer.');
const ours = (url) => url?.startsWith('file:') && url.includes('/src/') && !url.includes('/node_modules/');
registerHooks({
  resolve: (name, context, next) => next(/^\.\.?\//.test(name) && !/\.\w+$/.test(name) && ours(context.parentURL) ? `${name}.js` : name, context),
  load(url, context, next) {
    if (!ours(url) || !url.endsWith('.js')) return next(url, context);
    // A picture is only its path here.
    return { format: 'module', shortCircuit: true, source: fs.readFileSync(fileURLToPath(url), 'utf8').replace(/require\(('[^']+')\)/g, '$1') };
  },
});

// Random numbers that are the same every time, so a failure can be repeated.
export function randomFrom(seed) {
  let n = seed;
  return () => (n = (n * 16807) % 2147483647) / 2147483647;
}
