import { resolveLocal } from './rewrite-urls.mjs';

// Rewrite absolute import/export specifiers and dynamic import() inside a JS
// module so a captured runtime resolves its chunks locally (offline). This is
// the piece that lets heavy SPA/builder runtimes (Framer/Next/Vite) run without
// the live CDN. Heuristic (regex, not a full parser): only specifiers present
// in the asset map are rewritten, so non-URL strings are left untouched.
//
// Matches: `from "URL"`, `import "URL"`, `import("URL")`, `export … from "URL"`.
export function rewriteJsImports(code, assetMap, origin) {
  return code.replace(/\b(from|import)(\s*\(?\s*)(["'])([^"'\n]+)\3/g, (m, kw, gap, q, spec) => {
    const local = resolveLocal(spec, assetMap, origin);
    return local ? `${kw}${gap}${q}${local}${q}` : m;
  });
}

if (import.meta.url === `file://${process.argv[1]}`) {
  console.log('rewrite-js-imports: import as a module — rewriteJsImports(code, assetMap, origin)');
}
