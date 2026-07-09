# mirrorsmith

Mirror or cleanly recreate a live website from its URL — then serve it locally and **validate the result with a measured perceptual-fidelity score and an honest gap report**. Open, local, and honest about what it can't reproduce.

An open alternative to closed "site cloning" products: measured (not claimed) fidelity, integrated design-token extraction, a built-in self-eval harness, and brutal honesty about gaps.

## What it does

Give it a URL and it runs a structured pipeline — **intake → discovery → mode → build → serve → validate → report** — producing one of:

- **Mirror** — a faithful, offline-runnable copy of the deployed site (preserves runtime behavior/animations).
- **Recreate** — clean, componentized, editable source (ideal for migration, rebuild, or rebrand).

It targets **no-code builders** (Framer, Webflow, Wix), **modern SSR web** (Next, Nuxt, Vite, Astro), and **heavy WebGL/award sites**.

## Requirements

- **Node ≥ 24** and **npm**
- **chrome-devtools MCP** (the skill drives the browser through it for capture, screenshots, and the offline proof)

## Install

```bash
git clone <this repo>   # or copy the folder
cd mirrorsmith-skill
npm install                                   # dev deps for running the test suite
bash mirrorsmith/scripts/install.sh           # copies skills → ~/.claude/skills + installs runtime deps
```

Then restart Claude Code and say: **`mirror this site: https://example.com`**

> Install into a custom location for testing: `CLAUDE_SKILLS_DIR=/tmp/skills bash mirrorsmith/scripts/install.sh`

## Usage

```
mirror this site: https://example.com              # Mirror mode (default) — offline-runnable copy
recreate https://example.com in clean code         # Recreate mode — editable source
rebrand https://example.com                        # Recreate + color/logo/font/copy swaps
```

Flags the skill understands: `--recreate`, `--rebrand <manifest>`, `--viewport <wxh>` (repeatable), `--routes <n|list>`, `--mode mirror|recreate`.

## How fidelity is measured

- Screenshots of live vs. local at each viewport (default `1440×900` + `390×844`) and several scroll positions → **`pixelmatch` diff → fidelity %** + diff images.
- **Offline proof:** a static scan for live-origin references + a runtime reload with the network blocked. If the mirror secretly needs the live site, that's a **fail**, reported with the offending URLs.
- **Honesty rule:** the report never claims 100% when any gap exists. Everything not reproduced (blocked assets, live-only data, streamed/DRM media, un-localized JS chunks) is listed with its reason.

## Architecture

Hybrid (skill-forge Tier 3): a **spine** `mirrorsmith/SKILL.md` orchestrates; four sub-skills isolate the hard/separable work.

```
mirrorsmith/                    spine SKILL.md + references/ + scripts/ + assets/
mirrorsmith-runtime-mirror/     capture → rewrite → offline-runnable mirror
mirrorsmith-recreate/           clean editable rebuild (+ rebrand)
mirrorsmith-validate/           perceptual diff + offline proof + report
mirrorsmith-eval/               regression-test the skill vs a site set
```

Browser work is done by the agent via chrome-devtools MCP (inside the SKILL files). The five `scripts/*.mjs` are **pure, unit-tested** helpers:

| Script | Role |
|---|---|
| `serve.mjs` | Local static server (SPA fallback, byte-range for media) |
| `capture.mjs` | Download an asset list → local files + `manifest.json` |
| `rewrite-urls.mjs` | Point assets at local copies (query-insensitive + srcset), strip SRI/SW |
| `rewrite-js-imports.mjs` | Rewrite absolute imports inside `.mjs`/`.js` chunks → local (offline SPA) |
| `screenshot-diff.mjs` | Perceptual diff → fidelity % (honest size penalty) |
| `offline-check.mjs` | Scan a mirror for live-origin dependence |
| `benchmark.mjs` | Aggregate eval runs + detect regressions across skill versions |

Run the tests: `npm test` (Node's built-in runner).

## Status (v1.1)

- ✅ Executable core — **7 scripts, 30/30 tests green**.
- ✅ **Mirror path proven** on a live Framer site (mattis.framer.website): capture → rewrite → serve renders faithfully; measured **96.7%** hero fidelity.
- ✅ Spine + all four sub-skills (runtime-mirror, recreate, validate, eval) + 8 reference modules.
- ✅ **Recreate mode** — clean editable rebuild + rebrand.
- ✅ **Eval harness** — `benchmark.mjs` aggregates runs and flags regressions (below-min / fidelity-drop / offline-broke); self-test caught a synthetic 96.7%→60% drop.
- ✅ **Offline-SPA hardening** — `rewrite-js-imports` rewrites absolute module imports inside `.mjs`/`.js` chunks so heavy runtimes resolve locally.
- 🔭 Ongoing: grow the eval-set with permitted sites; runtime `fetch()` of live JSON/data (beyond module imports) is still reported as a gap, not faked.

## Ethics & licensing

Use only on sites you have the right to clone (your own, client, demo, migration, or permitted work). The skill **refuses** auth/paywall/DRM bypass and respects `robots`/ToS. Respect copyrights, licenses, and trademarks.

## License / provenance

Built with Claude (Opus 4.8). Design spec and implementation plan live in `docs/superpowers/`.
