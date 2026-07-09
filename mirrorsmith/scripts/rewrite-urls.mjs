// Turn captured markup/styles into self-contained offline assets by pointing
// remote URLs at their local copies, stripping SRI/crossorigin (which block
// offline loads), and neutralizing service-worker registration.
//
// Matching is query-insensitive: builders like Framer reference the same image
// via many query variants (?scale-down-to=…&width=…) and in srcset, so we map
// by origin+pathname as a fallback to the exact URL.

export function buildAssetMap(manifest, origin) {
  const map = new Map();
  for (const { url, localPath } of manifest) {
    if (!localPath) continue;
    const local = '/' + localPath.replace(/^\/+/, '');
    map.set(url, local);
    try {
      const u = new URL(url, origin);
      map.set(u.href, local);
      map.set('path:' + u.origin + u.pathname, local); // query-insensitive key
    } catch { /* ignore unparseable */ }
  }
  return map;
}

export function resolveLocal(ref, assetMap, origin) {
  if (!ref || ref.startsWith('data:') || ref.startsWith('#')) return null;
  let u;
  try { u = new URL(ref, origin); } catch { return null; }
  if (assetMap.has(u.href)) return assetMap.get(u.href);
  if (assetMap.has(ref)) return assetMap.get(ref);
  const pathKey = 'path:' + u.origin + u.pathname;
  if (assetMap.has(pathKey)) return assetMap.get(pathKey);
  return null;
}

function rewriteSrcset(value, assetMap, origin) {
  return value
    .split(',')
    .map((part) => {
      const seg = part.trim();
      if (!seg) return seg;
      const bits = seg.split(/\s+/); // "<url> [descriptor]"
      const local = resolveLocal(bits[0], assetMap, origin);
      if (local) bits[0] = local;
      return bits.join(' ');
    })
    .join(', ');
}

export function rewriteHtml(html, assetMap, origin) {
  let out = html
    .replace(/\s+integrity=("|')[^"']*\1/gi, '')
    .replace(/\s+crossorigin(=("|')[^"']*\2)?/gi, '');
  // srcset (may hold several URLs) — handle before single-value src/href
  out = out.replace(/\bsrcset=("|')(.*?)\1/gi, (m, q, val) => `srcset=${q}${rewriteSrcset(val, assetMap, origin)}${q}`);
  // single-value src / href
  out = out.replace(/\b(src|href)=("|')(.*?)\2/gi, (m, attr, q, ref) => {
    const local = resolveLocal(ref, assetMap, origin);
    return local ? `${attr}=${q}${local}${q}` : m;
  });
  // neutralize service workers (they poison offline cache behavior)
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
