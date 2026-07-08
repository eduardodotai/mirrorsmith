import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, extname } from 'node:path';

// Static gate: scan a mirror directory for absolute http(s) references whose
// origin is not allow-listed. Any hit means the mirror still depends on a live
// origin. (The runtime offline proof — reload with network blocked — is done by
// the agent via chrome-devtools MCP in the validate sub-skill.)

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
      let origin;
      try { origin = new URL(m[0]).origin; } catch { continue; }
      if (!allow.has(origin)) refs.push({ file, ref: m[0], origin });
    }
  }
  return refs;
}

// CLI: node offline-check.mjs <mirrorDir> — exits 1 if external refs found.
if (import.meta.url === `file://${process.argv[1]}`) {
  const dir = process.argv[2] || '.';
  scanForExternalRefs(dir).then((refs) => {
    console.log(JSON.stringify(refs, null, 2));
    process.exit(refs.length ? 1 : 0);
  });
}
