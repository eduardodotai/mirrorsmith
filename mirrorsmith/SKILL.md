---
name: mirrorsmith
description: Mirror or cleanly recreate a live website from its URL, then serve it locally and validate the result with a measured perceptual-fidelity score and an honest gap report. Use when the user wants to clone, mirror, copy, duplicate, replicate, snapshot, rebuild, recreate, migrate, or rebrand a site or landing page — especially "clone this site", "mirror this URL", "rebuild this in editable code", "make a local copy", "recreate this page", "rebrand this site", or when the original source is missing/messy. Handles no-code builders (Framer, Webflow, Wix), modern SSR web (Next, Nuxt, Vite, Astro), and heavy WebGL/award sites. Requires chrome-devtools MCP. Not for extracting only design tokens (use site-identity-snapshot) or scraping data.
---

# mirrorsmith

Turn a live URL into either a **faithful offline mirror** or a **clean editable recreation**, served locally and validated with numbers. Open, local, and honest about what it can't reproduce.

> **Scripts:** the five helpers live in `<skill-dir>/scripts/`. Run `npm install --omit=dev` inside `<skill-dir>` once so `pixelmatch`/`pngjs` resolve (the install script does this). Everything else is stdlib.

## Sub-skills it orchestrates
- `mirrorsmith-runtime-mirror` — capture → rewrite → offline-runnable mirror.
- `mirrorsmith-recreate` — clean componentized rebuild (+ optional rebrand).
- `mirrorsmith-validate` — perceptual diff + offline proof + report.
- `mirrorsmith-eval` — regression-test the skill itself against a site set.

## Pipeline

### Phase 0 — Intake & consent
- Parse the URL and flags: `--recreate`, `--rebrand <manifest>`, `--viewport <wxh>` (repeatable), `--routes <n|list>`, `--mode mirror|recreate`.
- **Ethics gate (required):** confirm the user has the right to clone this site (own/client/permitted). If the page is behind auth/paywall/DRM or `robots`/ToS clearly forbid it, **refuse** and explain — never bypass protection. Blocked content is reported as a gap, not circumvented.
- Choose target viewports (default desktop `1440×900` + mobile `390×844`). Create an artifacts dir for this run.

### Phase 1 — Discovery (chrome-devtools MCP)
- Load the URL; fingerprint the stack (`references/framework-fingerprints.md`).
- Enumerate routes, assets, animation systems, media, WebGL, experience gates, late/scroll-loaded resources, and external deps — following `references/capture-playbook.md`.
- Write `discovery.json`. List analytics/editor/chat/consent hosts as `externalDeps` (never downloaded).

### Phase 2 — Mode decision
- Apply `references/mode-selection.md`; suggest Mirror or Recreate and confirm with the user (unless `--mode` given). State the choice and why.

### Phase 3 — Build
- **Mirror** → invoke `mirrorsmith-runtime-mirror` (produces `mirror/` + `serving-contract.json`). Consult `references/{runtime-assets,webgl-wasm,video-audio,multi-route}.md` for hard cases.
- **Recreate** → invoke `mirrorsmith-recreate` (produces clean `recreation/`; applies `--rebrand` if given).

### Phase 4 — Serve
- Ensure the artifact serves locally:
  ```
  node <skill-dir>/scripts/serve.mjs <artifacts>/<mirror|recreation> --spa --port 4321
  ```
- Confirm `serving-contract.json` describes exactly how to run it.

### Phase 5 — Validate
- Invoke `mirrorsmith-validate` with the live URL + local serve URL → `fidelity.json`, diff images, offline result.

### Phase 6 — Report
- Present `report.md`: mode + why, measured fidelity per viewport/route, offline pass/fail, serving command, editability map, and an explicit **"Not reproduced"** section. Obey the honesty rule — no fake 100%.

## Usage
```
mirror this site: https://example.com                 # → Mirror mode (default), offline-runnable copy
recreate https://example.com in clean code            # → Recreate mode, editable source
rebrand https://example.com  (with a rebrand manifest) # → Recreate + color/logo/font/copy swaps
```

## Boundaries
- Not a design-token extractor (that's `site-identity-snapshot`) — though Recreate reuses that technique internally.
- Never bypasses auth/paywall/DRM/bot-walls; reports them as gaps.
- Backend/API is stubbed/replayed from captured responses, never reproduced.
- Where perfect fidelity is physically impossible (live data, signed URLs, non-deterministic canvas), it reports the gap instead of faking success.
