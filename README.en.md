<div align="center">

[🇧🇷 Português](README.md) · **🇺🇸 English**

![mirrorsmith](assets/cover.png)

# mirrorsmith

**Mirror or recreate live websites from a URL — with measured fidelity and an honest gap report.**

Clone a site as an **offline-runnable copy** _or_ rebuild it into **clean, editable source**, serve it locally, and validate the result with a **perceptual fidelity score** + an honest list of what it _couldn't_ reproduce. The open, local, measured answer to paid "site cloning" products.

[![License: MIT](https://img.shields.io/badge/license-MIT-amber.svg)](./LICENSE)
[![Claude Code](https://img.shields.io/badge/Claude%20Code-skill-orange.svg)](https://docs.claude.com/en/docs/claude-code/skills)
[![Chrome DevTools MCP](https://img.shields.io/badge/requires-Chrome%20DevTools%20MCP-teal.svg)](https://github.com/anthropics/claude-code/blob/main/docs/mcp.md)
[![Node](https://img.shields.io/badge/node-%E2%89%A524-339933.svg)](https://nodejs.org)
[![Tests](https://img.shields.io/badge/tests-30%2F30-brightgreen.svg)](#-architecture)
[![EN](https://img.shields.io/badge/docs-EN-blue.svg)](#)

</div>

---

## ⚡ What it does

You need a site in hand — to migrate without the source code, rebuild a landing page, clone a reference to edit, or run a rebrand. Say:

```
mirror this site: https://mattis.framer.website
```

And in minutes you get a **local copy that runs** — with a number telling you how faithful it is:

> _"Detected the stack (Framer), mapped 86 requests, separated the site's own assets from editor/analytics noise. Downloaded HTML + CSS + JS chunks + fonts + images + video, rewrote URLs to local, served at `localhost:4321`. Measured fidelity at the target viewport: **96.71%**. Reported gaps: live hero clock (non-deterministic), Framer editor badges (excluded on purpose). Serving contract in `serving-contract.json`."_

It's not "download and pray." It's **capture → rewrite → serve → measured validation → honest report**. It never fakes 100% when there's a gap.

## 🎭 Two modes

Same pipeline, two outcomes — the skill picks one (and confirms with you):

| | **Mirror** 🪞 | **Recreate** ✏️ |
|---|---|---|
| **What you get** | The _deployed_ experience, running offline | Clean source you **own** |
| **Best for** | Exact preservation, animations/WebGL intact | Migration, rebuild, rebrand, maintenance |
| **Editable?** | Barely (content/color patches) | Fully (componentized) |
| **Fidelity** | Maximum (preserves the runtime) | High, but secondary to editability |

> When in doubt, it suggests **Mirror** (lowest risk of losing behavior) and offers Recreate as a follow-up.

## 🎯 Why it's worth it

Cloning a site usually falls into two extremes:

❌ **"Save the page and copy the CSS"** — breaks on modern sites, loses the animations, and you find out in the browser that half of it doesn't load  
❌ **A closed product that "clones"** — hands you a copy and claims it's great, without showing you _where_ it lied

**This is different** — the edge is **measured honesty**:

- 📊 **Fidelity is a number, not a claim** — screenshot the live version vs. local, perceptual diff (`pixelmatch`) → **% at the target viewport** + diff images
- 🔌 **Offline proof** — reload with the network blocked; if the mirror secretly depends on the live site, that's a **reported failure**, with the offending URLs
- 🧾 **Brutally honest gap report** — anything not reproduced (live data, blocked asset, DRM, un-localized chunk) shows up with its reason — **never a fake 100%**
- 🧠 **Knows when it can't** — refuses to bypass login/paywall/DRM and reports it as a gap instead of circumventing
- 🆓 **Open, local, transparent** — runs on your machine, no cost, all the code in plain sight
- 🔁 **Reliability you can measure** — an eval harness that runs the skill against a site set and **catches regressions** between versions

## 🛠 How it works (the pipeline)

```
URL ──► 1 Intake ──► 2 Discovery ──► 3 Mode ──► 4 Build ──► 5 Serve ──► 6 Validate ──► 7 Report
         consent      fingerprint     mirror/     capture+     local        diff % +        fidelity +
         viewport     routes/assets   recreate    rewrite      +contract     offline proof   honest gaps
```

| # | Phase | What it does | Tool |
|---|-------|--------------|------|
| 1 | **Intake** | URL + flags; **ethics gate** (do you have the right to clone?); pick viewports | — |
| 2 | **Discovery** | Fingerprint the stack, enumerate routes/assets/animations/gates, split off external deps | Chrome DevTools MCP |
| 3 | **Mode** | Mirror vs Recreate rubric; suggest and confirm | — |
| 4 | **Build** | Download assets, rewrite URLs (incl. imports inside `.mjs`) or generate clean code | `capture` · `rewrite-urls` · `rewrite-js-imports` |
| 5 | **Serve** | Spin up a local server (SPA + byte-range) and declare the serving contract | `serve` |
| 6 | **Validate** | Perceptual diff per viewport/scroll + offline proof + experience gates | `screenshot-diff` · `offline-check` |
| 7 | **Report** | Fidelity %, serving contract, editability map, and **"Not reproduced"** | — |

## 📊 Real proof — Mattis at 96.7%

The skill was born from a concrete case: mirroring the Framer template [**mattis.framer.website**](https://mattis.framer.website/) — a portfolio with a cinematic hero, marquees, parallax, and ~31 JS chunks.

**What the pipeline delivered, actually running:**

| Step | Result |
|------|--------|
| Live capture | 9/9 assets downloaded (HTML + CSS + fonts + images + video), all 200 |
| Rewrite | URLs → local, incl. query-insensitive + `srcset` matching (Framer uses variants) |
| Serve | `localhost:4321` rendered the hero **faithfully** (card, wordmark, orange signature, nav) |
| **Measured fidelity** | **96.71%** vs. the original hero (`screenshot-diff`) |
| Reported gaps | live clock · Framer editor badges · heavy JS still from the CDN (hardening frontier) |

The 3.3% difference? The live hero clock and hydration timing — reported, not hidden. **That's the whole point: measure honestly.**

## 🧱 Architecture

Hybrid (Tier 3): a **spine** orchestrates; four sub-skills isolate the real complexity. Browser work is done by the agent via Chrome DevTools MCP _inside_ the SKILLs; the scripts are **pure and tested** (`npm test` → 30/30).

```
mirrorsmith/                    spine SKILL.md + references/ + scripts/ + assets/eval-set/
mirrorsmith-runtime-mirror/     capture → rewrite → offline-runnable mirror
mirrorsmith-recreate/           clean, editable rebuild (+ rebrand)
mirrorsmith-validate/           perceptual diff + offline proof + report
mirrorsmith-eval/               regression-test the skill vs a site set
```

| Script | Role |
|--------|------|
| `serve.mjs` | Local static server (SPA fallback, byte-range for media) |
| `capture.mjs` | Download an asset list → local files + `manifest.json` |
| `rewrite-urls.mjs` | Point assets at local copies (query-insensitive + `srcset`), strip SRI/SW |
| `rewrite-js-imports.mjs` | Rewrite absolute imports inside `.mjs`/`.js` chunks → local (offline SPA) |
| `screenshot-diff.mjs` | Perceptual diff → fidelity % (with an honest size penalty) |
| `offline-check.mjs` | Scan the mirror for live-origin dependence |
| `benchmark.mjs` | Aggregate eval runs + detect regressions across versions |

> The spec and implementation plan live in `docs/superpowers/` (built spec → plan → TDD).

## 🚀 Install

### Option 1 — Personal

```bash
git clone https://github.com/eduardodotai/mirrorsmith.git
cd mirrorsmith
npm install                                 # deps to run the test suite
bash mirrorsmith/scripts/install.sh         # copies the 5 skills → ~/.claude/skills + installs runtime deps
```

Restart Claude Code. Done — say `mirror this site: <url>`.

### Option 2 — Team / shared project

```bash
cd your-project
git submodule add https://github.com/eduardodotai/mirrorsmith.git .claude/skills-src/mirrorsmith
bash .claude/skills-src/mirrorsmith/mirrorsmith/scripts/install.sh
```

### Option 3 — Test location (without touching your real dir)

```bash
CLAUDE_SKILLS_DIR=/tmp/skills bash mirrorsmith/scripts/install.sh
```

## 📋 Requirements

- [Claude Code](https://claude.ai/code) CLI or IDE extension
- [Chrome DevTools MCP](https://github.com/anthropics/claude-code/blob/main/docs/mcp.md) enabled — **required** (capture, screenshots, and the offline proof)
- **Node ≥ 24** and **npm** (ESM scripts; tests via `node --test`)

## 🎮 Usage

Inside Claude Code, once installed:

```bash
# Mirror (default) — offline-runnable copy + fidelity report
mirror this site: https://example.com

# Recreate — clean, editable source
recreate https://example.com in clean code

# Rebrand — recreate + color/logo/font/copy/media swaps
rebrand https://example.com
```

Flags the skill understands: `--recreate`, `--rebrand <manifest>`, `--viewport <wxh>` (repeatable), `--routes <n|list>`, `--mode mirror|recreate`.

**Bonus:** the skill auto-triggers on phrases like _"clone this site"_, _"mirror this URL"_, _"make a local copy"_, _"recreate this page"_, _"rebrand this site"_, or when the original source is missing/messy.

## 🔬 How fidelity is measured

1. **Screenshots** of live vs. local at each viewport (default `1440×900` + `390×844`) and several scroll positions (and per route).
2. **Perceptual diff** with `pixelmatch` → `scorePct = 100·(1 − mismatch)` + diff images.
3. **Offline proof** in two layers: a static scan for live-origin refs **+** a reload with the network blocked (CDP). Any request to the live origin = **fail**, with the URLs.
4. **Honesty rule (hard):** the report **never** writes 100%/complete if any gap exists. Everything not reproduced comes with its reason.

## 🧪 What it preserves vs. reports as a gap

**Captures & makes offline:** HTML (SSR or rendered DOM), CSS, JS/`.mjs` chunks (imports rewritten), fonts (all subsets), images (incl. `srcset` variants), video/audio (with byte-range), WASM.

**Excluded on purpose** (listed as `externalDeps`, never downloaded): analytics (GA, `events.framer.com`), editor overlays (`framer.com/edit`), chat widgets, cookie-consent, A/B testing.

**Reported as an honest gap** (not faked): runtime live data via `fetch()`, streamed/DRM media, blocked assets, signed/expiring URLs, non-deterministic WebGL/canvas frames.

## ⚖️ Ethics & license

Use only on sites you have the right to clone — your own, client, demo, migration, or permitted work. The skill **refuses** to bypass auth/paywall/DRM and respects `robots`/ToS; blocked content becomes a gap, not something to circumvent. Respect copyrights, licenses, and trademarks.

Code under [MIT](./LICENSE).

## 🗺 Status & roadmap

- ✅ Executable core — **7 scripts, 30/30 tests**
- ✅ **Mirror proven** on live Mattis — **96.7%** hero fidelity
- ✅ Spine + 4 sub-skills (runtime-mirror, recreate, validate, eval) + 8 reference modules
- ✅ **Recreate mode** (editable rebuild + rebrand)
- ✅ **Eval harness** — `benchmark.mjs` catches regressions (below-min / fidelity-drop / offline-broke)
- ✅ **Offline-SPA hardening** — import rewriting inside `.mjs` chunks
- 🔭 Next: grow the eval-set with permitted sites · run a full real rebuild in recreate mode · runtime `fetch()` of live data stays reported as a gap · Codex port (via `skill-forge-convert`)

## 🔗 Related skills

- 🎨 [**site-identity-snapshot**](https://github.com/eduardodotai/site-identity-snapshot) — captures a site's complete visual identity (tokens, guide, assets). mirrorsmith reuses this technique in Recreate mode.
- 🧩 [**patterns-audit**](https://github.com/eduardodotai/patterns-audit) — multi-agent SOLID/DRY/GoF/code-smell audit, 0-100 score

---

<div align="center">

_Built with discipline: spec → plan → TDD → live proof → eval._ · **Measure honestly. Ship confidently.**

</div>
