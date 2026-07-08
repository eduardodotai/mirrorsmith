import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { scanForExternalRefs } from './offline-check.mjs';

let dir;
before(() => {
  dir = mkdtempSync(join(tmpdir(), 'mirror-'));
  writeFileSync(join(dir, 'index.html'), '<img src="/img/a.jpg"><script src="https://live.com/app.js"></script>');
  mkdirSync(join(dir, 'css'));
  writeFileSync(join(dir, 'css', 'x.css'), '.a{background:url(https://cdn.live.com/b.png)} .c{background:url(/local.png)}');
});

test('flags external absolute refs, ignores local', async () => {
  const refs = await scanForExternalRefs(dir);
  const origins = refs.map((r) => r.origin).sort();
  assert.deepEqual([...new Set(origins)], ['https://cdn.live.com', 'https://live.com']);
});
test('respects allowOrigins', async () => {
  const refs = await scanForExternalRefs(dir, { allowOrigins: ['https://live.com', 'https://cdn.live.com'] });
  assert.equal(refs.length, 0);
});
