# Multi-route capture

v1 mirrors the entry route by default. Capture more routes only when asked or when discovery finds an obvious small set (nav links, sitemap).

## Discovery
- Collect in-site links: `[...document.querySelectorAll('a[href]')]` filtered to same-origin, deduped, normalized (drop hashes/query).
- Check `/sitemap.xml` and `/robots.txt`.
- Cap at a sane number (e.g. 10) and **log which routes were captured vs skipped** — never silently truncate.

## Per-route capture
- Repeat the capture playbook per route → write each rendered doc to its local path (`/about/index.html`, etc.).
- Assets are shared: accumulate into one `manifest.json` (dedupe by URL) so common chunks/fonts download once.

## SPA routers (client-side routing)
- For history-API SPAs, serving `index.html` for unknown paths (serve.mjs `--spa`) lets the client router take over — deep links resolve.
- For hard-navigation multi-page sites, keep real per-route HTML files.
- Note in the serving contract which model applies.
