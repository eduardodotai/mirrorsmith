// Turn captured markup/styles into self-contained offline assets by pointing
// remote URLs at their local copies, stripping SRI/crossorigin (which block
// offline loads), and neutralizing service-worker registration.

export function buildAssetMap(manifest, origin) {
  const map = new Map();
  for (const { url, localPath } of manifest) {
    if (!localPath) continue;
    const local = '/' + localPath.replace(/^\/+/, '');
    map.set(url, local);
    try { map.set(new URL(url, origin).href, local); } catch { /* ignore */ }
  }
  return map;
}

function resolveLocal(ref, assetMap, origin) {
  if (!ref || ref.startsWith('data:') || ref.startsWith('#')) return null;
  let abs;
  try { abs = new URL(ref, origin).href; } catch { return null; }
  if (assetMap.has(abs)) return assetMap.get(abs);
  if (assetMap.has(ref)) return assetMap.get(ref);
  return null;
}

export function rewriteHtml(html, assetMap, origin) {
  let out = html
    .replace(/\s+integrity=("|')[^"']*\1/gi, '')
    .replace(/\s+crossorigin(=("|')[^"']*\2)?/gi, '');
  out = out.replace(/\b(src|href)=("|')(.*?)\2/gi, (m, attr, q, ref) => {
    const local = resolveLocal(ref, assetMap, origin);
    return local ? `${attr}=${q}${local}${q}` : m;
  });
  out = out.replace(
    /navigator\.serviceWorker\.register\([^)]*\)/g,
    '/* sw disabled by mirrorsmith */ Promise.resolve()'
  );
  return out;
}

export function rewriteCss(css, origin, assetMap) {
  return css.replace(/url\((\s*["']?)([^"')]+)(["']?\s*)\)/gi, (m, pre, ref, post) => {
    const local = resolveLocal(ref, assetMap, origin);
    return local ? `url(${pre}${local}${post})` : m;
  });
}

if (import.meta.url === `file://${process.argv[1]}`) {
  console.log('rewrite-urls: import as a module — see buildAssetMap / rewriteHtml / rewriteCss');
}
