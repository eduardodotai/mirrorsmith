# Capture playbook (chrome-devtools MCP)

The agent drives the browser; the scripts only download. Goal: a complete, deduped asset list that includes late/scroll-loaded resources.

## Steps
1. `new_page(<url>)`, wait for load. If a preloader/click-to-enter gate exists, advance it (see `webgl-wasm.md` / experience gates) so real content mounts.
2. **Full scroll pass** to trigger lazy assets and IntersectionObserver reveals:
   ```
   evaluate_script: async () => { const s=ms=>new Promise(r=>setTimeout(r,ms));
     const h=document.body.scrollHeight; for(let y=0;y<=h;y+=600){scrollTo(0,y);await s(120);} scrollTo(0,0); await s(500); return h; }
   ```
3. `list_network_requests` with `resourceTypes: [document, stylesheet, script, font, image, media, xhr, fetch, other]`. Include manifest/wasm/workers.
4. Dedupe by URL. Split into **site assets** (download) vs **externalDeps** (analytics/editor/chat/CDN-widgets — never download; list them).
5. Save the **rendered** entry document (post-hydration DOM) as `index.html`:
   ```
   evaluate_script: () => document.documentElement.outerHTML
   ```
   For SSR builders (Framer/Next), `curl -sL <url>` also yields complete HTML — either is fine; note "post-render" in the report if you used the DOM.
6. Write `network.json` = `[{ url, type }]` (site assets only).

## Gotchas
- **srcset / query variants:** capture the URLs as requested; `rewrite-urls` matches by pathname so any variant resolves. Prefer the largest variant per image.
- **Data-URI SVGs / inline styles:** already in the HTML — nothing to download.
- **Blocked/opaque requests (status 0/-1):** keep them in `network.json` so validate reports them as gaps.
- **Multiple routes:** see `multi-route.md`.
