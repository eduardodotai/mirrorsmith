# Runtime assets (JS chunks, workers, WASM, fonts)

Modern runtimes (Framer/Next/Nuxt/Vite) ship many hashed ES module chunks that import each other. Getting a page to *run offline* means all of them are present AND their cross-imports resolve locally.

## JS module chunks
- Download every `.mjs`/`.js` chunk from the site's own asset host (e.g. `framerusercontent.com/sites/<id>/…`, `/_next/static/…`, `/assets/…`).
- `rewrite-urls` fixes `src`/`href` in HTML, but **import specifiers *inside* .mjs files** (e.g. `import x from "https://cdn/…/chunk.mjs"`) are NOT rewritten by the HTML/CSS rewriter. For a true offline runtime mirror you must also rewrite absolute import URLs inside the JS to local paths (or add an **import map** in `index.html` mapping remote chunk URLs → local files). This is the highest-effort part of a runtime mirror — do it when offline fidelity is required; otherwise document that JS loads from the live CDN (mirror is online-dependent) as a gap.
- Strip `integrity`/`crossorigin` (rewriter does this) — SRI hashes fail once URLs change.

## Service workers
- Neutralize `navigator.serviceWorker.register(...)` (rewriter does this). A live SW can hijack requests and mask what's actually cached.

## WASM
- `.wasm` is fetched by JS at runtime; capture it and ensure the JS points at the local copy. Served with `application/wasm` (serve.mjs does this). Streaming compilation needs correct MIME.

## Fonts
- Capture **every requested subset** (Latin + Cyrillic/Greek/Vietnamese if used). Missing subsets = missing glyphs. `@font-face` `src` in captured CSS is rewritten to local.

## Rule
If any chunk/subset/wasm can't be captured, it's a **gap** — hand it to validate, don't pretend the mirror is complete.
