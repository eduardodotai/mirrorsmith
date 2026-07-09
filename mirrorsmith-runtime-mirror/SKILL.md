---
name: mirrorsmith-runtime-mirror
description: Internal to mirrorsmith. Produces a faithful, offline-runnable static/runtime mirror of a live site by capturing every reachable asset (HTML, CSS, JS chunks, fonts, media, WASM, workers, late/scroll-loaded resources), rewriting URLs to local paths, and serving it locally. Invoked by the mirrorsmith spine when Mirror mode is chosen. Not a standalone entry point.
---

# mirrorsmith-runtime-mirror

Preserve the deployed frontend as closely as possible so it runs **offline**. This is the harder of the two modes and where fidelity comes from.

## When the spine calls this
Mirror mode is selected (heavy runtime/WebGL/bespoke JS, or "preserve exactly"). The spine has already produced `<artifacts>/discovery.json`.

## Input contract
Read from the shared artifacts dir (`<artifacts>/`):
- `discovery.json` — `{ url, framework, routes[], externalDeps[], ... }` (from the spine).
- You will produce `network.json` — the deduped asset URL list `[{ url, type }]`.

## Procedure

### 1. Capture the network graph (chrome-devtools MCP — agent does this, not a script)
1. `new_page(<url>)`; wait for load.
2. **Full scroll pass** to trigger lazy/scroll-loaded assets:
   ```
   evaluate_script: async () => { const s=ms=>new Promise(r=>setTimeout(r,ms));
     const h=document.body.scrollHeight; for(let y=0;y<=h;y+=600){scrollTo(0,y);await s(120);} scrollTo(0,0); await s(500); return h; }
   ```
3. `list_network_requests` (resourceTypes: document, stylesheet, script, image, font, media, xhr, fetch, other). Include `manifest`, `.wasm`, workers.
4. Save the **rendered** DOM as the entry document:
   ```
   evaluate_script: () => document.documentElement.outerHTML   // → write to <artifacts>/mirror/index.html later
   ```
5. Dedupe request URLs → write `<artifacts>/network.json` as `[{url,type}]`. Record any cross-origin/API/analytics hosts as `externalDeps` (do NOT download analytics; see spine ethics/gaps).
6. For extra routes in `discovery.routes`, repeat 1–5 per route (see `references/multi-route.md`).

### 2. Download assets (script)
```
node mirrorsmith/scripts/capture.mjs <artifacts>/network.json <artifacts>/mirror --referer <url>
```
Writes assets under `<artifacts>/mirror/` (origin-aware paths; cross-origin namespaced by host) and `<artifacts>/mirror/manifest.json`. Then overwrite `<artifacts>/mirror/index.html` with the rendered DOM from step 1.4.

### 3. Rewrite for offline (script functions)
For the entry HTML and every captured `.css`, rewrite remote URLs to local and strip offline-blockers. Run a short inline node program that imports the helpers:
```
node --input-type=module -e '
import { readFileSync, writeFileSync } from "node:fs";
import { buildAssetMap, rewriteHtml, rewriteCss } from "./mirrorsmith/scripts/rewrite-urls.mjs";
import { rewriteJsImports } from "./mirrorsmith/scripts/rewrite-js-imports.mjs";
const dir = process.argv[1];                    // <artifacts>/mirror
const origin = process.argv[2];                 // e.g. https://mattis.framer.website
const manifest = JSON.parse(readFileSync(dir+"/manifest.json","utf8"));
const map = buildAssetMap(manifest, origin);
// entry document
writeFileSync(dir+"/index.html", rewriteHtml(readFileSync(dir+"/index.html","utf8"), map, origin));
// css → rewrite url(); js modules → rewrite absolute imports so the runtime resolves offline
for (const m of manifest) {
  if (!m.localPath) continue;
  const f = dir+"/"+m.localPath;
  if (m.localPath.endsWith(".css")) writeFileSync(f, rewriteCss(readFileSync(f,"utf8"), origin, map));
  else if (m.localPath.endsWith(".mjs") || m.localPath.endsWith(".js")) writeFileSync(f, rewriteJsImports(readFileSync(f,"utf8"), map, origin));
}
' <artifacts>/mirror <origin>
```
Notes: this strips `integrity`/`crossorigin`, neutralizes `serviceWorker.register`, points `src`/`href`/`url()`/`srcset` at local copies, AND rewrites absolute module imports inside `.mjs`/`.js` chunks to local paths (offline SPA resolution — see `references/runtime-assets.md`). Any runtime `fetch()` of live JSON/data that isn't a module import remains a gap → hand it to validate.

### 4. Serve
```
node mirrorsmith/scripts/serve.mjs <artifacts>/mirror --spa --port 4321
```
Write `<artifacts>/serving-contract.json`:
```json
{ "command": "node mirrorsmith/scripts/serve.mjs <mirror> --spa --port 4321", "port": 4321, "spaFallback": true, "rangeSupport": true, "entry": "/index.html", "notes": "..." }
```

### 5. Framework specifics
Consult the reference module matching `discovery.framework`:
- `references/runtime-assets.md` — JS chunks, workers, WASM, font subsets, SRI/SW.
- `references/webgl-wasm.md` — canvas/Three.js/shader/WASM offline notes.
- `references/video-audio.md` — media + range serving + posters.
- `references/multi-route.md` — per-route capture + SPA router.

## Handoff
Return to the spine: `<artifacts>/mirror/` path, `serving-contract.json`, and the local serve URL — then the spine invokes `mirrorsmith-validate`.

## Honesty
Anything you could not capture (blocked host, streamed/DRM media, runtime-only API data) is NOT silently dropped — record it in `network.json` as `status:-1`/blocked and pass it to validate so it lands in the report's "Not reproduced" section.
