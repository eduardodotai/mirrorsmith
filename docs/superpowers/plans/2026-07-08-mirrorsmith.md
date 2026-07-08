# mirrorsmith Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a Claude Code skill that mirrors OR cleanly recreates a live website from a URL, serves it locally, and validates the result with a measured perceptual-fidelity score and honest gap reporting.

**Architecture:** Hybrid Tier-3 skill — a spine `mirrorsmith/SKILL.md` orchestrates discovery → mode routing → serve → report; four sub-skills isolate the hard/separable work (runtime-mirror, recreate, validate, eval). Browser work (load/scroll/network log/screenshots) is done by the agent via **chrome-devtools MCP** inside the SKILL files; the five `scripts/*.mjs` are **pure, browser-free, unit-tested** helpers (download, rewrite, serve, diff, offline-scan).

**Tech Stack:** Node 24 ESM, `node:test` runner, `pixelmatch` + `pngjs` (repo deps), `curl`/global `fetch`, chrome-devtools MCP, Python `http.server` (fallback). Markdown for skill content.

## Global Constraints

- Runtime: **Node ≥ 24, ESM only** (`"type": "module"`). Test with built-in `node --test`. Copy verbatim.
- **No global installs**; libraries (`pixelmatch`, `pngjs`) are repo `dependencies` in `package.json`.
- **No paid dependencies.** Everything runs locally.
- **Scripts must be browser-free and pure** (deterministic I/O, unit-testable). All browser interaction lives in SKILL.md files via chrome-devtools MCP.
- **Honesty rule (hard):** no report may claim 100%/complete when any gap, blocked asset, offline failure, or unreached experience-gate exists. Enumerate gaps with cause.
- **Ethics gate:** Phase 0 requires the user to affirm the right to clone; refuse auth/paywall/DRM bypass; report blocked content as a gap.
- **Default viewports:** desktop `1440×900`, mobile `390×844`.
- **"Done" for the mirror path requires an offline proof** (offline-check pass on the golden-path site).
- Skills install flat to `~/.claude/skills/`; dev lives in this repo; `scripts/install.sh` copies the 5 skill folders on publish.

---

## File Structure

```
mirrorsmith-skill/
├── package.json                         # ESM, deps: pixelmatch pngjs; scripts.test
├── README.md
├── mirrorsmith/
│   ├── SKILL.md                         # spine
│   ├── references/*.md                  # 8 reference modules
│   ├── scripts/
│   │   ├── serve.mjs        + serve.test.mjs
│   │   ├── screenshot-diff.mjs + screenshot-diff.test.mjs
│   │   ├── capture.mjs      + capture.test.mjs
│   │   ├── rewrite-urls.mjs + rewrite-urls.test.mjs
│   │   ├── offline-check.mjs + offline-check.test.mjs
│   │   ├── __fixtures__/                # test fixtures
│   │   └── install.sh
│   └── assets/eval-set/eval-set.json
├── mirrorsmith-runtime-mirror/SKILL.md
├── mirrorsmith-recreate/SKILL.md
├── mirrorsmith-validate/SKILL.md
└── mirrorsmith-eval/SKILL.md
```

Task order builds the executable core first (Tasks 1–6), then wires it into skills proven on a real golden-path site (Tasks 7–9), then recreate + eval + docs (Tasks 10–12).

---

### Task 1: Repo scaffold & toolchain

**Files:**
- Create: `package.json`, `mirrorsmith/scripts/__fixtures__/.gitkeep`, folder tree above.

**Interfaces:**
- Produces: `npm test` runs `node --test`; `pixelmatch`/`pngjs` importable.

- [ ] **Step 1: Create `package.json`**

```json
{
  "name": "mirrorsmith",
  "version": "0.1.0",
  "private": true,
  "type": "module",
  "engines": { "node": ">=24" },
  "scripts": {
    "test": "node --test mirrorsmith/scripts/"
  },
  "dependencies": {
    "pixelmatch": "^6.0.0",
    "pngjs": "^7.0.0"
  }
}
```

- [ ] **Step 2: Create folders**

Run:
```bash
cd /Users/eduardosantos/projects/mirrorsmith-skill
mkdir -p mirrorsmith/{references,scripts/__fixtures__,assets/eval-set} \
  mirrorsmith-runtime-mirror mirrorsmith-recreate mirrorsmith-validate mirrorsmith-eval
touch mirrorsmith/scripts/__fixtures__/.gitkeep
```

- [ ] **Step 3: Install deps**

Run: `cd /Users/eduardosantos/projects/mirrorsmith-skill && npm install`
Expected: `node_modules/` populated, `pixelmatch` + `pngjs` present, exit 0.

- [ ] **Step 4: Sanity test the runner**

Create `mirrorsmith/scripts/smoke.test.mjs`:
```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
test('runner works', () => { assert.equal(1 + 1, 2); });
```
Run: `npm test`
Expected: 1 test pass. Then delete `smoke.test.mjs`.

- [ ] **Step 5: Commit**

```bash
git add -A && git commit -m "chore: scaffold mirrorsmith repo + toolchain"
```

---

### Task 2: `serve.mjs` — local static server (SPA + byte-range)

**Files:**
- Create: `mirrorsmith/scripts/serve.mjs`, `mirrorsmith/scripts/serve.test.mjs`

**Interfaces:**
- Produces:
  - `export function createServer(rootDir, { spa = false } = {})` → `http.Server` (not listening)
  - `export async function startServer(rootDir, { port = 4321, spa = false } = {})` → `{ server, port, url }`
- Consumes: none.

- [ ] **Step 1: Write failing tests**

`mirrorsmith/scripts/serve.test.mjs`:
```js
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { startServer } from './serve.mjs';

let ctx;
before(async () => {
  const dir = mkdtempSync(join(tmpdir(), 'serve-'));
  writeFileSync(join(dir, 'index.html'), '<h1>home</h1>');
  mkdirSync(join(dir, 'css'));
  writeFileSync(join(dir, 'css', 'app.css'), 'body{color:red}');
  writeFileSync(join(dir, 'movie.bin'), Buffer.from('0123456789'));
  ctx = await startServer(dir, { port: 0, spa: true });
});
after(() => ctx.server.close());

test('serves index.html', async () => {
  const r = await fetch(`${ctx.url}/`);
  assert.equal(r.status, 200);
  assert.match(await r.text(), /home/);
});
test('serves nested asset with content-type', async () => {
  const r = await fetch(`${ctx.url}/css/app.css`);
  assert.equal(r.status, 200);
  assert.match(r.headers.get('content-type'), /css/);
});
test('SPA fallback returns index for unknown route', async () => {
  const r = await fetch(`${ctx.url}/does/not/exist`);
  assert.equal(r.status, 200);
  assert.match(await r.text(), /home/);
});
test('byte-range request returns 206 + partial body', async () => {
  const r = await fetch(`${ctx.url}/movie.bin`, { headers: { Range: 'bytes=2-4' } });
  assert.equal(r.status, 206);
  assert.equal(await r.text(), '234');
  assert.equal(r.headers.get('content-range'), 'bytes 2-4/10');
});
test('blocks path traversal', async () => {
  const r = await fetch(`${ctx.url}/../../etc/passwd`);
  assert.ok([403, 404].includes(r.status));
});
```

- [ ] **Step 2: Run — verify fail**

Run: `node --test mirrorsmith/scripts/serve.test.mjs`
Expected: FAIL (`Cannot find module './serve.mjs'`).

- [ ] **Step 3: Implement `serve.mjs`**

```js
import http from 'node:http';
import { createReadStream, statSync } from 'node:fs';
import { join, normalize, extname, resolve } from 'node:path';

const MIME = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png',
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif',
  '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf',
  '.mp4': 'video/mp4', '.webm': 'video/webm', '.mp3': 'audio/mpeg', '.wasm': 'application/wasm',
  '.bin': 'application/octet-stream',
};

function safeJoin(rootDir, urlPath) {
  const decoded = decodeURIComponent(urlPath.split('?')[0]);
  const p = normalize(join(rootDir, decoded));
  if (!p.startsWith(resolve(rootDir))) return null; // traversal guard
  return p;
}

export function createServer(rootDir, { spa = false } = {}) {
  const root = resolve(rootDir);
  return http.createServer((req, res) => {
    let filePath = safeJoin(root, req.url === '/' ? '/index.html' : req.url);
    if (!filePath) { res.writeHead(403); return res.end('forbidden'); }
    let st;
    try { st = statSync(filePath); if (st.isDirectory()) { filePath = join(filePath, 'index.html'); st = statSync(filePath); } }
    catch {
      if (spa) { filePath = join(root, 'index.html'); try { st = statSync(filePath); } catch { res.writeHead(404); return res.end('not found'); } }
      else { res.writeHead(404); return res.end('not found'); }
    }
    const type = MIME[extname(filePath).toLowerCase()] || 'application/octet-stream';
    const range = req.headers.range;
    if (range) {
      const m = /bytes=(\d+)-(\d*)/.exec(range);
      const start = Number(m[1]);
      const end = m[2] ? Number(m[2]) : st.size - 1;
      res.writeHead(206, {
        'Content-Type': type,
        'Content-Range': `bytes ${start}-${end}/${st.size}`,
        'Accept-Ranges': 'bytes',
        'Content-Length': end - start + 1,
      });
      return createReadStream(filePath, { start, end }).pipe(res);
    }
    res.writeHead(200, { 'Content-Type': type, 'Content-Length': st.size, 'Accept-Ranges': 'bytes' });
    createReadStream(filePath).pipe(res);
  });
}

export function startServer(rootDir, { port = 4321, spa = false } = {}) {
  const server = createServer(rootDir, { spa });
  return new Promise((res) => server.listen(port, () => res({ server, port: server.address().port, url: `http://localhost:${server.address().port}` })));
}

// CLI
if (import.meta.url === `file://${process.argv[1]}`) {
  const dir = process.argv[2] || '.';
  const spa = process.argv.includes('--spa');
  const portArg = process.argv.indexOf('--port');
  const port = portArg > -1 ? Number(process.argv[portArg + 1]) : 4321;
  startServer(dir, { port, spa }).then(({ url }) => console.log(`serving ${dir} at ${url} (spa=${spa})`));
}
```

- [ ] **Step 4: Run — verify pass**

Run: `node --test mirrorsmith/scripts/serve.test.mjs`
Expected: 5 tests PASS.

- [ ] **Step 5: Commit**

```bash
git add mirrorsmith/scripts/serve.mjs mirrorsmith/scripts/serve.test.mjs
git commit -m "feat: local static server with SPA fallback and byte-range"
```

---

### Task 3: `screenshot-diff.mjs` — perceptual diff → fidelity %

**Files:**
- Create: `mirrorsmith/scripts/screenshot-diff.mjs`, `mirrorsmith/scripts/screenshot-diff.test.mjs`

**Interfaces:**
- Produces: `export async function diffImages(pathA, pathB, { outPath } = {})` → `{ scorePct, mismatched, total, width, height }`. When sizes differ, compares the overlapping top-left region and counts the non-overlapping area as mismatched (honest penalty).
- Consumes: `pixelmatch`, `pngjs`.

- [ ] **Step 1: Write failing tests** (fixtures generated in-test)

`mirrorsmith/scripts/screenshot-diff.test.mjs`:
```js
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PNG } from 'pngjs';
import { diffImages } from './screenshot-diff.mjs';

function makePng(path, w, h, fill) {
  const png = new PNG({ width: w, height: h });
  for (let i = 0; i < w * h; i++) { const o = i * 4; png.data[o]=fill[0]; png.data[o+1]=fill[1]; png.data[o+2]=fill[2]; png.data[o+3]=255; }
  writeFileSync(path, PNG.sync.write(png));
}
let dir;
before(() => { dir = mkdtempSync(join(tmpdir(), 'diff-')); });

test('identical images score 100%', async () => {
  const a = join(dir,'a.png'), b = join(dir,'b.png');
  makePng(a, 10, 10, [0,0,0]); makePng(b, 10, 10, [0,0,0]);
  const r = await diffImages(a, b);
  assert.equal(r.scorePct, 100);
});
test('fully different images score near 0%', async () => {
  const a = join(dir,'c.png'), b = join(dir,'d.png');
  makePng(a, 10, 10, [0,0,0]); makePng(b, 10, 10, [255,255,255]);
  const r = await diffImages(a, b);
  assert.ok(r.scorePct < 5);
});
test('size mismatch penalizes score and still returns', async () => {
  const a = join(dir,'e.png'), b = join(dir,'f.png');
  makePng(a, 10, 10, [0,0,0]); makePng(b, 10, 5, [0,0,0]);
  const r = await diffImages(a, b);
  assert.ok(r.scorePct > 0 && r.scorePct < 100);
});
```

- [ ] **Step 2: Run — verify fail**

Run: `node --test mirrorsmith/scripts/screenshot-diff.test.mjs`
Expected: FAIL (module not found).

- [ ] **Step 3: Implement `screenshot-diff.mjs`**

```js
import { readFileSync, writeFileSync } from 'node:fs';
import { PNG } from 'pngjs';
import pixelmatch from 'pixelmatch';

export async function diffImages(pathA, pathB, { outPath } = {}) {
  const a = PNG.sync.read(readFileSync(pathA));
  const b = PNG.sync.read(readFileSync(pathB));
  const width = Math.min(a.width, b.width);
  const height = Math.min(a.height, b.height);
  const total = Math.max(a.width, a.height ? a.width * a.height : 0, b.width * b.height, width * height);
  const fullTotal = Math.max(a.width * a.height, b.width * b.height);

  // Crop both to the overlapping region
  const crop = (img) => {
    if (img.width === width && img.height === height) return img;
    const out = new PNG({ width, height });
    for (let y = 0; y < height; y++)
      for (let x = 0; x < width; x++) {
        const s = (img.width * y + x) * 4, d = (width * y + x) * 4;
        out.data[d]=img.data[s]; out.data[d+1]=img.data[s+1]; out.data[d+2]=img.data[s+2]; out.data[d+3]=img.data[s+3];
      }
    return out;
  };
  const ca = crop(a), cb = crop(b);
  const diff = new PNG({ width, height });
  const mismatchedInRegion = pixelmatch(ca.data, cb.data, diff.data, width, height, { threshold: 0.1 });
  // Non-overlapping pixels count as mismatched (honest size penalty)
  const nonOverlap = fullTotal - width * height;
  const mismatched = mismatchedInRegion + nonOverlap;
  const scorePct = Math.max(0, Math.round((1 - mismatched / fullTotal) * 10000) / 100);
  if (outPath) writeFileSync(outPath, PNG.sync.write(diff));
  return { scorePct, mismatched, total: fullTotal, width, height };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const [a, b] = process.argv.slice(2);
  const outIdx = process.argv.indexOf('--out');
  const outPath = outIdx > -1 ? process.argv[outIdx + 1] : undefined;
  diffImages(a, b, { outPath }).then((r) => console.log(JSON.stringify(r, null, 2)));
}
```

- [ ] **Step 4: Run — verify pass**

Run: `node --test mirrorsmith/scripts/screenshot-diff.test.mjs`
Expected: 3 tests PASS.

- [ ] **Step 5: Commit**

```bash
git add mirrorsmith/scripts/screenshot-diff.mjs mirrorsmith/scripts/screenshot-diff.test.mjs
git commit -m "feat: perceptual screenshot diff with honest size penalty"
```

---

### Task 4: `capture.mjs` — asset downloader + manifest

**Files:**
- Create: `mirrorsmith/scripts/capture.mjs`, `mirrorsmith/scripts/capture.test.mjs`

**Interfaces:**
- Produces:
  - `export function localPathFor(url, origin)` → safe relative path (e.g. `https://x.com/a/b.js?v=1` → `a/b.js`)
  - `export async function downloadAssets(entries, outDir, { referer, concurrency = 6 } = {})` where `entries = [{ url, type }]` → writes files under `outDir` and returns `manifest = [{ url, localPath, type, status, bytes }]`, also writes `outDir/manifest.json`.
- Consumes: `serve.mjs` (test only, to host a fixture). Uses global `fetch`.
- **Note:** the URL list comes from the agent's chrome-devtools MCP network sweep (SKILL layer); this script only downloads.

- [ ] **Step 1: Write failing tests** (download from a local fixture server — no real network)

`mirrorsmith/scripts/capture.test.mjs`:
```js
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
```

- [ ] **Step 2: Run — verify fail**

Run: `node --test mirrorsmith/scripts/capture.test.mjs`
Expected: FAIL (module not found).

- [ ] **Step 3: Implement `capture.mjs`**

```js
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

export function localPathFor(url, origin) {
  let u; try { u = new URL(url, origin); } catch { return null; }
  let p = u.pathname;
  if (p.endsWith('/')) p += 'index.html';
  if (p === '' ) p = 'index.html';
  return p.replace(/^\/+/, '');
}

async function pool(items, n, fn) {
  const out = []; let i = 0;
  const workers = Array.from({ length: Math.min(n, items.length) }, async () => {
    while (i < items.length) { const idx = i++; out[idx] = await fn(items[idx]); }
  });
  await Promise.all(workers);
  return out;
}

export async function downloadAssets(entries, outDir, { referer, concurrency = 6 } = {}) {
  const origin = referer ? new URL(referer).origin : undefined;
  const manifest = await pool(entries, concurrency, async ({ url, type }) => {
    const localPath = localPathFor(url, origin);
    const entry = { url, localPath, type, status: 0, bytes: 0 };
    if (!localPath) return entry;
    try {
      const res = await fetch(url, { headers: referer ? { Referer: referer } : {} });
      entry.status = res.status;
      if (res.ok) {
        const buf = Buffer.from(await res.arrayBuffer());
        entry.bytes = buf.length;
        const dest = join(outDir, localPath);
        mkdirSync(dirname(dest), { recursive: true });
        writeFileSync(dest, buf);
      }
    } catch (e) { entry.status = -1; entry.error = String(e.message || e); }
    return entry;
  });
  mkdirSync(outDir, { recursive: true });
  writeFileSync(join(outDir, 'manifest.json'), JSON.stringify(manifest, null, 2));
  return manifest;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const [listPath, outDir] = process.argv.slice(2);
  const refIdx = process.argv.indexOf('--referer');
  const referer = refIdx > -1 ? process.argv[refIdx + 1] : undefined;
  const entries = JSON.parse(readFileSync(listPath, 'utf8'));
  downloadAssets(entries, outDir, { referer }).then((m) => console.log(`downloaded ${m.filter(x=>x.status===200).length}/${m.length}`));
}
import { readFileSync } from 'node:fs';
```

- [ ] **Step 4: Run — verify pass**

Run: `node --test mirrorsmith/scripts/capture.test.mjs`
Expected: 3 tests PASS.

- [ ] **Step 5: Commit**

```bash
git add mirrorsmith/scripts/capture.mjs mirrorsmith/scripts/capture.test.mjs
git commit -m "feat: asset downloader with manifest and concurrency pool"
```

---

### Task 5: `rewrite-urls.mjs` — make assets self-contained

**Files:**
- Create: `mirrorsmith/scripts/rewrite-urls.mjs`, `mirrorsmith/scripts/rewrite-urls.test.mjs`

**Interfaces:**
- Produces:
  - `export function buildAssetMap(manifest, origin)` → `Map<absoluteUrl, relativeLocalPath>`
  - `export function rewriteHtml(html, assetMap, origin)` → string (rewrites `src`/`href`, strips `integrity`/`crossorigin`, neutralizes `serviceWorker.register`)
  - `export function rewriteCss(css, origin, assetMap)` → string (rewrites `url(...)`)
- Consumes: manifest from Task 4.

- [ ] **Step 1: Write failing tests**

`mirrorsmith/scripts/rewrite-urls.test.mjs`:
```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildAssetMap, rewriteHtml, rewriteCss } from './rewrite-urls.mjs';

const origin = 'https://site.com';
const manifest = [
  { url: 'https://site.com/a/app.js?v=1', localPath: 'a/app.js' },
  { url: 'https://cdn.site.com/x.css', localPath: 'cdn.site.com/x.css' },
  { url: 'https://site.com/img/hero.jpg', localPath: 'img/hero.jpg' },
];
const map = buildAssetMap(manifest, origin);

test('rewrites absolute same-origin src to relative', () => {
  const out = rewriteHtml('<script src="https://site.com/a/app.js?v=1"></script>', map, origin);
  assert.match(out, /src="\/a\/app\.js"/);
});
test('strips integrity and crossorigin', () => {
  const out = rewriteHtml('<link href="https://cdn.site.com/x.css" integrity="sha384-x" crossorigin="anonymous">', map, origin);
  assert.doesNotMatch(out, /integrity/);
  assert.doesNotMatch(out, /crossorigin/);
});
test('neutralizes service worker registration', () => {
  const out = rewriteHtml('<script>navigator.serviceWorker.register("/sw.js")</script>', map, origin);
  assert.doesNotMatch(out, /serviceWorker\.register\("\/sw\.js"\)/);
});
test('rewrites css url()', () => {
  const out = rewriteCss('.h{background:url("https://site.com/img/hero.jpg")}', origin, map);
  assert.match(out, /url\("\/img\/hero\.jpg"\)/);
});
```

- [ ] **Step 2: Run — verify fail**

Run: `node --test mirrorsmith/scripts/rewrite-urls.test.mjs`
Expected: FAIL.

- [ ] **Step 3: Implement `rewrite-urls.mjs`**

```js
export function buildAssetMap(manifest, origin) {
  const map = new Map();
  for (const { url, localPath } of manifest) {
    if (!localPath) continue;
    map.set(url, '/' + localPath.replace(/^\/+/, ''));
    try { const u = new URL(url, origin); map.set(u.href, '/' + localPath.replace(/^\/+/, '')); } catch {}
  }
  return map;
}

function resolveLocal(ref, assetMap, origin) {
  if (!ref || ref.startsWith('data:') || ref.startsWith('#')) return null;
  let abs; try { abs = new URL(ref, origin).href; } catch { return null; }
  if (assetMap.has(abs)) return assetMap.get(abs);
  if (assetMap.has(ref)) return assetMap.get(ref);
  return null;
}

export function rewriteHtml(html, assetMap, origin) {
  let out = html
    .replace(/\s+integrity=("|')[^"']*\1/gi, '')
    .replace(/\s+crossorigin(=("|')[^"']*\2)?/gi, '');
  // rewrite src/href attributes
  out = out.replace(/\b(src|href)=("|')(.*?)\2/gi, (m, attr, q, ref) => {
    const local = resolveLocal(ref, assetMap, origin);
    return local ? `${attr}=${q}${local}${q}` : m;
  });
  // neutralize service workers
  out = out.replace(/navigator\.serviceWorker\.register\([^)]*\)/g, '/* sw disabled by mirrorsmith */ Promise.resolve()');
  return out;
}

export function rewriteCss(css, origin, assetMap) {
  return css.replace(/url\((\s*["']?)([^"')]+)(["']?\s*)\)/gi, (m, pre, ref, post) => {
    const local = resolveLocal(ref, assetMap, origin);
    return local ? `url(${pre}${local}${post})` : m;
  });
}

if (import.meta.url === `file://${process.argv[1]}`) {
  console.log('rewrite-urls: import as a module; see rewriteHtml/rewriteCss/buildAssetMap');
}
```

- [ ] **Step 4: Run — verify pass**

Run: `node --test mirrorsmith/scripts/rewrite-urls.test.mjs`
Expected: 4 tests PASS.

- [ ] **Step 5: Commit**

```bash
git add mirrorsmith/scripts/rewrite-urls.mjs mirrorsmith/scripts/rewrite-urls.test.mjs
git commit -m "feat: URL rewriter for offline self-contained assets"
```

---

### Task 6: `offline-check.mjs` — static scan for live-origin dependence

**Files:**
- Create: `mirrorsmith/scripts/offline-check.mjs`, `mirrorsmith/scripts/offline-check.test.mjs`

**Interfaces:**
- Produces: `export async function scanForExternalRefs(dir, { allowOrigins = [] } = {})` → `[{ file, ref, origin }]` — scans `.html/.css/.js` for absolute `http(s)://` refs whose origin is not in `allowOrigins`.
- Consumes: none. (The runtime offline proof — loading with network blocked — is done by the agent via chrome-devtools MCP in the validate SKILL; this is the cheap static gate.)

- [ ] **Step 1: Write failing tests**

`mirrorsmith/scripts/offline-check.test.mjs`:
```js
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
```

- [ ] **Step 2: Run — verify fail**

Run: `node --test mirrorsmith/scripts/offline-check.test.mjs`
Expected: FAIL.

- [ ] **Step 3: Implement `offline-check.mjs`**

```js
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, extname } from 'node:path';

function walk(dir) {
  const out = [];
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) out.push(...walk(p));
    else out.push(p);
  }
  return out;
}

export async function scanForExternalRefs(dir, { allowOrigins = [] } = {}) {
  const allow = new Set(allowOrigins);
  const refs = [];
  const re = /https?:\/\/[^\s"')]+/gi;
  for (const file of walk(dir)) {
    if (!['.html', '.css', '.js', '.mjs'].includes(extname(file).toLowerCase())) continue;
    const text = readFileSync(file, 'utf8');
    let m;
    while ((m = re.exec(text))) {
      let origin; try { origin = new URL(m[0]).origin; } catch { continue; }
      if (!allow.has(origin)) refs.push({ file, ref: m[0], origin });
    }
  }
  return refs;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const dir = process.argv[2] || '.';
  scanForExternalRefs(dir).then((refs) => {
    console.log(JSON.stringify(refs, null, 2));
    process.exit(refs.length ? 1 : 0);
  });
}
```

- [ ] **Step 4: Run — verify pass**

Run: `node --test mirrorsmith/scripts/offline-check.test.mjs`
Expected: 2 tests PASS.

- [ ] **Step 5: Full script suite green + commit**

Run: `npm test`
Expected: all script tests PASS.
```bash
git add mirrorsmith/scripts/offline-check.mjs mirrorsmith/scripts/offline-check.test.mjs
git commit -m "feat: offline dependency static scanner"
```

---

### Task 7: `mirrorsmith-runtime-mirror` sub-skill + golden-path proof

**Files:**
- Create: `mirrorsmith-runtime-mirror/SKILL.md`
- Uses: `capture.mjs`, `rewrite-urls.mjs`, `serve.mjs`

**Interfaces:**
- Consumes: `discovery.json` + a network URL list produced by the agent via chrome-devtools MCP.
- Produces: a runnable `mirror/` dir + `serving-contract.json`.

- [ ] **Step 1: Author `mirrorsmith-runtime-mirror/SKILL.md`**

Required frontmatter (`name: mirrorsmith-runtime-mirror`, `description:` triggering on internal use by the spine). Required content sections, each with concrete agent instructions:
1. **Purpose & when the spine calls this.**
2. **Input contract** — expects `<artifacts>/discovery.json` and `<artifacts>/network.json` (URL list `[{url,type}]`) from the spine.
3. **Capture procedure** — agent uses chrome-devtools MCP: `new_page(url)` → full scroll pass (trigger late/scroll assets) → `list_network_requests` → dedupe into `network.json`; save rendered `document.documentElement.outerHTML` to `raw/index.html`.
4. **Download** — run `node mirrorsmith/scripts/capture.mjs network.json <artifacts>/mirror --referer <url>`.
5. **Rewrite** — load `manifest.json`; for each HTML/CSS file run `rewriteHtml`/`rewriteCss` (via a tiny inline node one-liner or a `rewrite-run.mjs` helper) using `buildAssetMap`.
6. **Serve** — `node mirrorsmith/scripts/serve.mjs <artifacts>/mirror --spa --port 4321`; write `serving-contract.json`.
7. **Framework specifics** — link `references/runtime-assets.md`, `webgl-wasm.md`, `video-audio.md`, `multi-route.md`.
8. **Handoff** — return artifacts path + serving contract to spine.

Acceptance: file has YAML frontmatter with `name` + `description`; all 8 sections present; every command references a real script path from Tasks 2–6.

- [ ] **Step 2: Golden-path integration test (Mattis)**

We already have a captured Mattis reference at `/Users/eduardosantos/projects/brainstorm/reference/mattis/`. Use it as an offline fixture to validate the download→rewrite→serve chain without re-hitting the network:
Run (manually, following the SKILL): build a small `network.json` from the existing Mattis `index.html` asset list, run `capture.mjs` against the live `framerusercontent.com` URLs into a temp `mirror/`, run the rewrite, then `serve.mjs`.
Expected: `mirror/index.html` served at `http://localhost:4321` renders the hero.

- [ ] **Step 3: Verify with chrome-devtools MCP**

Load `http://localhost:4321` in chrome-devtools MCP, screenshot, confirm the hero + layout render (compare visually to `reference/mattis/screenshots/desktop-hero.png`).
Expected: recognizable mirror.

- [ ] **Step 4: Commit**

```bash
git add mirrorsmith-runtime-mirror/SKILL.md
git commit -m "feat: runtime-mirror sub-skill + Mattis golden-path proof"
```

---

### Task 8: `mirrorsmith-validate` sub-skill + report assembly

**Files:**
- Create: `mirrorsmith-validate/SKILL.md`
- Uses: `screenshot-diff.mjs`, `offline-check.mjs`, chrome-devtools MCP

**Interfaces:**
- Consumes: live URL + local serve URL + `mirror/` dir.
- Produces: `fidelity.json`, diff PNGs, and the `report.md` skeleton.

- [ ] **Step 1: Author `mirrorsmith-validate/SKILL.md`** with sections:
1. **Screenshot capture** — agent screenshots live and local at each viewport (1440×900, 390×844) at scroll positions top/mid/bottom and per route, via chrome-devtools MCP.
2. **Perceptual diff** — run `node mirrorsmith/scripts/screenshot-diff.mjs <live.png> <local.png> --out diff.png` per pair; collect `scorePct` into `fidelity.json`.
3. **Offline static scan** — `node mirrorsmith/scripts/offline-check.mjs <mirror>`; record offending refs.
4. **Runtime offline proof** — reload local in chrome-devtools MCP with `emulate` network `Offline`; `list_network_requests`; any failed request to the live origin → offline fail.
5. **Experience-gate check** — confirm preloader/click-to-enter reaches content locally.
6. **Report assembly** — write `report.md` per the schema in the spec (§5), enforcing the honesty rule.

Acceptance: frontmatter present; all 6 sections; commands reference real scripts; report template embeds a "Not reproduced" section.

- [ ] **Step 2: Integration test** — run validation on the Task 7 Mattis mirror.
Expected: `fidelity.json` produced with per-viewport scores; offline scan lists any `framerusercontent.com` refs still absolute (these become documented gaps or get added to capture).

- [ ] **Step 3: Commit**

```bash
git add mirrorsmith-validate/SKILL.md
git commit -m "feat: validate sub-skill (perceptual diff + offline proof + report)"
```

---

### Task 9: Spine `mirrorsmith/SKILL.md` + references + end-to-end

**Files:**
- Create: `mirrorsmith/SKILL.md`, `mirrorsmith/references/{framework-fingerprints,capture-playbook,runtime-assets,webgl-wasm,video-audio,multi-route,editability-map,mode-selection}.md`

**Interfaces:**
- Produces: the user-facing entry point; orchestrates Phases 0–6 from the spec (§4).

- [ ] **Step 1: Author the 8 reference modules.** Each is a focused knowledge doc with concrete, actionable content (no placeholders):
  - `framework-fingerprints.md` — detection signals table (Framer: `generator` meta + `framerusercontent.com`; Webflow: `data-wf-*`; Next: `/_next/`; Nuxt: `__NUXT__`; Vite: module preload; WP: `wp-content`). 
  - `capture-playbook.md` — the MCP capture recipe (scroll pass, network dedupe, route discovery, late-asset retry).
  - `runtime-assets.md` — chunk/worker/WASM/font handling + SRI/SW neutralization.
  - `webgl-wasm.md` — canvas/Three.js offline notes; when to Mirror not Recreate.
  - `video-audio.md` — media capture + range serving + posters.
  - `multi-route.md` — per-route capture + SPA router rehydration.
  - `editability-map.md` — safe/risky/recreate taxonomy + output schema.
  - `mode-selection.md` — the rubric table from spec §6.

- [ ] **Step 2: Author `mirrorsmith/SKILL.md`** (the spine) with YAML frontmatter (`name: mirrorsmith`, a `description` that triggers on "mirror/clone/recreate/copy this site" + URLs) and sections implementing Phases 0–6: intake+consent (ethics gate), discovery (MCP + fingerprint), mode decision (link mode-selection), route to runtime-mirror or recreate, serve, invoke validate, assemble final report. Include a usage example.

Acceptance: frontmatter valid; every phase present; links to all sub-skills + references resolve to real files; ethics gate is a required step.

- [ ] **Step 3: End-to-end golden path** — from a clean state, follow `mirrorsmith/SKILL.md` on `https://mattis.framer.website/` (mirror mode) all the way to `report.md`.
Expected: mirror serves offline; `report.md` shows measured fidelity per viewport and an honest gap list.

- [ ] **Step 4: Commit**

```bash
git add mirrorsmith/SKILL.md mirrorsmith/references/
git commit -m "feat: spine SKILL + reference modules + end-to-end mirror path"
```

---

### Task 10: `mirrorsmith-recreate` sub-skill

**Files:**
- Create: `mirrorsmith-recreate/SKILL.md`

**Interfaces:**
- Consumes: discovery data + approved assets + optional rebrand manifest.
- Produces: a clean componentized project (`recreation/`), validated.

- [ ] **Step 1: Author `mirrorsmith-recreate/SKILL.md`** with sections:
1. **Token & structure extraction** — reuse the `site-identity-snapshot` technique (computed styles → tokens) to seed the rebuild.
2. **Generation** — invoke `impeccable`/`frontend-design` to produce clean HTML or React (user choice; default HTML+CSS for fidelity, React if asked) matching structure + tokens.
3. **Rebrand application** — apply `--rebrand` manifest (color/logo/font/copy/media swaps).
4. **Serve + validate** — same validate sub-skill; note fidelity is secondary to editability but still measured.
5. **Editability map** — emit `editability-map.json`.

Acceptance: frontmatter; 5 sections; links resolve; explicitly documents that recreate validates against the *intended* look when rebranding.

- [ ] **Step 2: Integration test** — recreate a simple static page (use a small fixture or a lightweight real site) and serve it.
Expected: `recreation/` builds/serves; validate produces a fidelity score.

- [ ] **Step 3: Commit**

```bash
git add mirrorsmith-recreate/SKILL.md
git commit -m "feat: editable recreation sub-skill with token extraction + rebrand"
```

---

### Task 11: `mirrorsmith-eval` sub-skill + eval-set + benchmark

**Files:**
- Create: `mirrorsmith-eval/SKILL.md`, `mirrorsmith/assets/eval-set/eval-set.json`

**Interfaces:**
- Consumes: `eval-set.json`.
- Produces: `benchmark.json` + regression comparison.

- [ ] **Step 1: Create `eval-set.json`** — 6 curated entries across classes:
```json
[
  { "url": "https://mattis.framer.website/", "class": "no-code", "expectedMode": "mirror", "minAcceptablePct": 90, "knownGaps": ["live clock", "template badges"] },
  { "url": "<a Webflow site>", "class": "no-code", "expectedMode": "mirror", "minAcceptablePct": 88, "knownGaps": [] },
  { "url": "<a Next.js marketing site>", "class": "modern-web", "expectedMode": "mirror", "minAcceptablePct": 85, "knownGaps": [] },
  { "url": "<a Nuxt site>", "class": "modern-web", "expectedMode": "recreate", "minAcceptablePct": 80, "knownGaps": [] },
  { "url": "<an Awwwards WebGL site>", "class": "award", "expectedMode": "mirror", "minAcceptablePct": 70, "knownGaps": ["live shaders may differ"] },
  { "url": "<a classic static/WP site>", "class": "static", "expectedMode": "mirror", "minAcceptablePct": 92, "knownGaps": [] }
]
```
(Fill the `<...>` URLs during execution with stable, publicly-cloneable examples the user approves.)

- [ ] **Step 2: Author `mirrorsmith-eval/SKILL.md`** — runs the spine on each entry, records `{ overallPct, offlinePass, seconds, failures }`, writes `benchmark.json`, compares against the last committed benchmark, flags any site dropping below `minAcceptablePct` or regressing >5 points. Documents integration with `skill-forge-eval`/`skill-forge-benchmark`.

- [ ] **Step 3: Regression self-test** — run eval on the Mattis entry, commit `benchmark.json`; then deliberately break `rewrite-urls.mjs` (comment out the src rewrite), re-run, confirm eval flags a regression; revert.
Expected: eval catches the regression.

- [ ] **Step 4: Commit**

```bash
git add mirrorsmith-eval/SKILL.md mirrorsmith/assets/eval-set/eval-set.json mirrorsmith/assets/eval-set/benchmark.json
git commit -m "feat: eval harness + eval-set + regression detection"
```

---

### Task 12: README, install script, review pass

**Files:**
- Create: `README.md`, `mirrorsmith/scripts/install.sh`

- [ ] **Step 1: Write `install.sh`** — copies the 5 skill folders into `~/.claude/skills/`:
```bash
#!/usr/bin/env bash
set -euo pipefail
SRC="$(cd "$(dirname "$0")/../.." && pwd)"
DEST="$HOME/.claude/skills"
for s in mirrorsmith mirrorsmith-runtime-mirror mirrorsmith-recreate mirrorsmith-validate mirrorsmith-eval; do
  rm -rf "$DEST/$s"; cp -R "$SRC/$s" "$DEST/$s"
  echo "installed $s"
done
echo "done. node deps: run 'npm install' in $SRC if scripts are called from there."
```

- [ ] **Step 2: Write `README.md`** — what it is, install (`bash mirrorsmith/scripts/install.sh` + `npm install`), usage (`mirror this: <url>` / `--recreate` / `--rebrand`), the two modes, the honesty/ethics stance, how validation + eval work, and limitations.

- [ ] **Step 3: Optional quality pass** — run `skill-forge-review` on `mirrorsmith/SKILL.md`; apply high-value fixes.

- [ ] **Step 4: Final verification**

Run: `npm test` (all script suites green) and confirm `install.sh` copies folders to a temp `HOME` without error.
Expected: green.

- [ ] **Step 5: Commit**

```bash
git add README.md mirrorsmith/scripts/install.sh
git commit -m "docs: README + install script + review pass"
```

---

## Self-Review

**1. Spec coverage:**
- Two modes → Tasks 7 (mirror), 10 (recreate). ✓
- Measured fidelity + honesty → Tasks 3, 8 (honesty rule enforced in report). ✓
- Offline proof → Tasks 6 (static) + 8 (runtime via MCP). ✓
- Discovery/fingerprint/animation/gates → Task 9 references + spine Phase 1. ✓
- Serving contract → Tasks 2, 7. ✓
- Editability map → Tasks 9 (ref) + 10 (emit). ✓
- Eval harness + eval-set → Task 11. ✓
- Ethics gate → Task 9 spine Phase 0. ✓
- References (8 modules) → Task 9. ✓
- Tooling (node/pixelmatch/MCP) → Task 1 + throughout. ✓
- Codex = non-goal → not planned (correct). ✓

**2. Placeholder scan:** Script tasks contain full code. Markdown-authoring tasks (7–11) specify exact sections + acceptance + integration verification rather than transcribing final prose — this is deliberate (prose skills are validated structurally + by integration, not unit tests). The only intentional `<...>` placeholders are the eval-set URLs in Task 11, explicitly flagged to fill with user-approved sites at execution.

**3. Type consistency:** Signatures are consistent across tasks: `startServer`/`createServer` (T2), `diffImages` (T3), `downloadAssets`/`localPathFor` (T4), `buildAssetMap`/`rewriteHtml`/`rewriteCss` (T5), `scanForExternalRefs` (T6). Sub-skills consume `manifest.json`/`discovery.json`/`network.json` consistently.

**Note:** `capture.mjs` `import { readFileSync }` appears after usage only in the CLI block — move it to the top of the file during implementation (ESM hoists imports, so it works, but put it up top for cleanliness).
