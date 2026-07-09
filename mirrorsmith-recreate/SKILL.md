---
name: mirrorsmith-recreate
description: Internal to mirrorsmith. Rebuilds a site as clean, componentized, editable source from observation (not a preserved runtime) — ideal for migration, maintainable rebuilds, and rebrands. Extracts design tokens + structure, generates idiomatic HTML/CSS or React via the impeccable/frontend-design skills, applies an optional rebrand manifest, then serves and validates. Invoked by the mirrorsmith spine when Recreate mode is chosen. Not a standalone entry point.
---

# mirrorsmith-recreate

Produce **source code you own** that reproduces the site's look and structure — clean enough to edit, extend, and rebrand. Fidelity is validated but *secondary to editability* (that's the trade vs. Mirror mode).

## When the spine calls this
Recreate mode: user wants clean/maintainable code, a rebrand, a layout refresh, or the original source is missing/messy. Confirmed via `references/mode-selection.md`.

## Inputs
- `discovery.json` (framework, routes, structure).
- Approved assets (images/fonts/video) — captured like Mirror, but only the *content* assets, not the runtime JS.
- Optional `--rebrand <manifest>`: `{ colors?, logo?, fonts?, copy?, media? }` swaps.
- Target output: `html` (default — highest fidelity, no build step) or `react` (if the user asks).

## Procedure

### 1. Extract tokens & structure
Reuse the **site-identity-snapshot** technique on the live page (chrome-devtools MCP `evaluate_script` over computed styles):
- Colors (semantic groups), typography scale, spacing/radii/shadows, breakpoints, motion timings — write `tokens.json`.
- Capture the section outline (hero, features, pricing, footer…) and per-section content (headings, copy, image slots) → `structure.json`.
- Download the content assets via `capture.mjs` into `recreation/assets/`.

### 2. Generate clean source
Invoke **impeccable** (or **frontend-design**) to build the page from `tokens.json` + `structure.json`:
- Componentized, semantic markup; tokens as CSS custom properties; responsive at the captured breakpoints.
- Recreate motion with the observed timings/easings (CSS or a light lib) — approximate, not byte-identical.
- Output to `recreation/` (`index.html` + `styles.css` + `assets/`, or a small component tree for React).
- **Do not** copy minified builder classes/inline styles — write fresh, idiomatic code.

### 3. Apply rebrand (if `--rebrand`)
Swap per the manifest: colors → token values; logo/media → provided files; fonts → new families (update `@font-face`/links); copy → replacement text. Validate against the **intended** look, not the original.

### 4. Serve
```
node <skill-dir>/scripts/serve.mjs <artifacts>/recreation --spa --port 4321
```
Write `serving-contract.json` (note: if `react`, include the build/dev command).

### 5. Validate + editability map
- Invoke `mirrorsmith-validate` → fidelity vs. the live original (or, when rebranding, note which diffs are *intended* brand changes vs. regressions).
- Emit `editability-map.json` per `references/editability-map.md` — for a recreation almost everything is **safe** (that's the point), which is the key advantage to report.

## Honesty
Recreate reproduces *appearance and structure*, not exact runtime behavior. Bespoke WebGL/canvas/complex JS interactions are approximated or omitted — list them as intended limitations. If the user needs exact behavior, recommend **Mirror** mode instead.
