---
name: mirrorsmith-validate
description: Internal to mirrorsmith. Measures how faithfully a local mirror/recreation matches the live target — perceptual screenshot diff (fidelity %) at the declared viewports, a proof that the result runs offline (no live-origin dependency), and experience-gate reachability — then assembles an honest report that never claims 100% when gaps exist. Invoked by the spine after Serve. Not a standalone entry point.
---

# mirrorsmith-validate

Prove — with numbers — how close the mirror is, and report every gap honestly.

## Inputs
- The **live URL** (target) and the **local serve URL** (from serving-contract.json).
- `<artifacts>/mirror/` (or `recreation/`) and its `manifest.json`.
- Target viewports (default desktop `1440×900`, mobile `390×844`).

## Procedure

### 1. Screenshot pairs (chrome-devtools MCP)
For each viewport, and at scroll positions top / mid / bottom (and per route if multi-route):
1. `emulate` the viewport; load the **live** URL; scroll to position; `take_screenshot` → `<artifacts>/shots/live-<vp>-<pos>.png`.
2. Load the **local** URL; same viewport + scroll; `take_screenshot` → `<artifacts>/shots/local-<vp>-<pos>.png`.
Keep positions identical so the diff is meaningful.

### 2. Perceptual diff (script)
Per pair:
```
node <skill-dir>/scripts/screenshot-diff.mjs <live.png> <local.png> --out <artifacts>/shots/diff-<vp>-<pos>.png
```
Collect each `scorePct` into `fidelity.json`. Compute `overallPct` (mean, or worst-case — state which). Save diff PNGs for visual inspection.

### 3. Offline proof (two layers)
- **Static scan (script):**
  ```
  node <skill-dir>/scripts/offline-check.mjs <artifacts>/mirror
  ```
  Any absolute `http(s)://` ref to the live origin or an uncaptured host is listed. (Allow-list intentional externals, e.g. a kept CDN, with `allowOrigins`.)
- **Runtime proof (MCP):** load the local URL, `emulate` network `Offline`, reload, `list_network_requests` → any **failed** request means the mirror still depends on the network. Record offenders.

### 4. Experience-gate check
If discovery found a preloader / click-to-enter, confirm it advances to real content locally (not stuck). Screenshot before/after.

### 5. Assemble the report (honesty rule)
Write `<artifacts>/report.md`:
- **Mode** used and why.
- **Fidelity**: overall % + per-viewport/route/scroll table; embed/link diff PNGs.
- **Offline**: pass/fail + offending URLs.
- **Serving contract**: exact command to run it.
- **Editability map** (from `editability-map.json`).
- **Not reproduced** (REQUIRED if anything is imperfect): blocked assets, external deps, live-only data, streamed/DRM media, JS-runtime chunks not localized — each with the reason.

**Hard rule:** never write "100%" / "complete" / "perfect" if any gap, blocked asset, offline failure, or unreached gate exists. A high score with honest caveats beats a fake 100%.

## Notes
- WebGL/canvas/video frames are non-deterministic → expect lower diff scores even on a good mirror; say so, don't misreport as failure.
- Live clocks / A-B variants cause small diffs; note them.
