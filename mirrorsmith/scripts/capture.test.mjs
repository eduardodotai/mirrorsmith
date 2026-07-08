import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, mkdirSync, existsSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { startServer } from './serve.mjs';
import { downloadAssets, localPathFor } from './capture.mjs';

let src, ctx, out;
before(async () => {
  src = mkdtempSync(join(tmpdir(), 'src-'));
  writeFileSync(join(src, 'index.html'), '<h1>hi</h1>');
  mkdirSync(join(src, 'assets'));
  writeFileSync(join(src, 'assets', 'app.js'), 'console.log(1)');
  ctx = await startServer(src, { port: 0 });
  out = mkdtempSync(join(tmpdir(), 'out-'));
});
after(() => ctx.server.close());

test('localPathFor strips query and origin', () => {
  assert.equal(localPathFor('http://x.com/assets/app.js?v=2', 'http://x.com'), 'assets/app.js');
  assert.equal(localPathFor('http://x.com/', 'http://x.com'), 'index.html');
});
test('localPathFor namespaces cross-origin assets under host', () => {
  assert.equal(localPathFor('https://cdn.other.com/x.css', 'http://x.com'), 'cdn.other.com/x.css');
});
test('downloads assets and writes manifest', async () => {
  const entries = [
    { url: `${ctx.url}/index.html`, type: 'document' },
    { url: `${ctx.url}/assets/app.js`, type: 'script' },
  ];
  const manifest = await downloadAssets(entries, out, { referer: ctx.url });
  assert.equal(manifest.length, 2);
  assert.ok(manifest.every((m) => m.status === 200 && m.bytes > 0));
  assert.ok(existsSync(join(out, 'assets', 'app.js')));
  assert.ok(existsSync(join(out, 'manifest.json')));
  assert.match(readFileSync(join(out, 'index.html'), 'utf8'), /hi/);
});
test('records failed downloads without throwing', async () => {
  const manifest = await downloadAssets([{ url: `${ctx.url}/missing.css`, type: 'stylesheet' }], out, {});
  assert.equal(manifest[0].status, 404);
});
