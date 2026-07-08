import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

// Map a remote asset URL to a safe local relative path.
// Same-origin assets keep their pathname; cross-origin assets are namespaced
// under their host so different origins can't collide (e.g. two "/app.js").
export function localPathFor(url, origin) {
  let u;
  try { u = new URL(url, origin); } catch { return null; }
  let p = u.pathname;
  if (p.endsWith('/')) p += 'index.html';
  if (p === '') p = 'index.html';
  p = p.replace(/^\/+/, '');
  if (origin) {
    try { if (u.origin !== new URL(origin).origin) p = `${u.host}/${p}`; } catch { /* keep p */ }
  }
  return p;
}

async function pool(items, n, fn) {
  const out = [];
  let i = 0;
  const workers = Array.from({ length: Math.min(n, items.length) }, async () => {
    while (i < items.length) { const idx = i++; out[idx] = await fn(items[idx]); }
  });
  await Promise.all(workers);
  return out;
}

// Download a list of assets into outDir, returning (and writing) a manifest.
// entries: [{ url, type }] — typically produced by the agent's chrome-devtools
// MCP network sweep (this script does no browser work, only downloading).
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
    } catch (e) {
      entry.status = -1;
      entry.error = String(e.message || e);
    }
    return entry;
  });
  mkdirSync(outDir, { recursive: true });
  writeFileSync(join(outDir, 'manifest.json'), JSON.stringify(manifest, null, 2));
  return manifest;
}

// CLI: node capture.mjs <network.json> <outDir> [--referer <url>]
if (import.meta.url === `file://${process.argv[1]}`) {
  const [listPath, outDir] = process.argv.slice(2);
  const refIdx = process.argv.indexOf('--referer');
  const referer = refIdx > -1 ? process.argv[refIdx + 1] : undefined;
  const entries = JSON.parse(readFileSync(listPath, 'utf8'));
  downloadAssets(entries, outDir, { referer }).then((m) =>
    console.log(`downloaded ${m.filter((x) => x.status === 200).length}/${m.length} → ${outDir}`)
  );
}
