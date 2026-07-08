# Framework fingerprints

Detect the stack early — it drives mode choice and capture strategy. Check the raw HTML + a few network URLs.

| Framework | Signals |
|---|---|
| **Framer** | `<meta name="generator" content="Framer …">`; assets on `framerusercontent.com`; `/sites/<id>/*.mjs` module chunks; `events.framer.com` analytics; `framer.com/edit*` = editor overlay (EXCLUDE) |
| **Webflow** | `data-wf-page` / `data-wf-site` attrs; `assets.website-files.com` / `*.webflow.io`; `webflow.js` |
| **Wix** | `static.parastorage.com`; `wix-*` classes; `X-Wix-*` headers |
| **Next.js** | `/_next/static/…`; `__NEXT_DATA__` script; `next/…` chunks |
| **Nuxt** | `window.__NUXT__`; `/_nuxt/…` assets |
| **Vite (generic SPA)** | `<script type="module" crossorigin src="/assets/…">`; `modulepreload` |
| **Astro** | `astro-island` custom elements; `_astro/…` |
| **WordPress** | `/wp-content/…`, `/wp-includes/…`; `wp-*` classes |
| **Classic static** | plain `<link>`/`<script>`; no build hashes; assets same-origin |

**Use it to decide:**
- Builder (Framer/Webflow/Wix) or heavy SPA runtime → **Mirror** preserves behavior best.
- Static / WP / simple marketing → **Recreate** is clean and low-risk.

**Always EXCLUDE** (not part of the site): analytics (`events.framer.com`, GA, Segment), editor overlays (`framer.com/edit`, `app.framerstatic.com/editorbar`), chat widgets, cookie-consent, A/B tools. Record them under `externalDeps`, never download.
