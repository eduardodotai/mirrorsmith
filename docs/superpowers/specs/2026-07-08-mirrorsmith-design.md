# mirrorsmith — Design Spec (v1)

**Date:** 2026-07-08
**Status:** Approved (design), pre-implementation
**Author:** Eduardo Santos + Claude (Opus 4.8)
**Repo:** `/Users/eduardosantos/projects/mirrorsmith-skill`

---

## 1. Overview

`mirrorsmith` is a Claude Code skill that takes a **live website URL** and produces one of two artifacts:

- a **faithful offline mirror** that runs locally without depending on the live site, or
- a **clean, editable recreation** of the site as maintainable source.

It then **validates** the result against the live target with a **measured perceptual fidelity score** and an **honest report of everything it could not reproduce**. It ships with a **self-eval harness** that regression-tests the skill against a curated set of hard sites.

It is the open, local, measured answer to closed "site cloning" products (e.g. NT Site Mirror). It differentiates on: integrated design-token extraction, measured-not-claimed fidelity, brutal honesty about gaps, and a built-in eval loop.

### Goals
1. Reliably mirror/recreate three site classes: **no-code/builders** (Framer, Webflow, Wix…), **standard modern web** (React/Next/Vue/Nuxt/Astro SSR/SSG), and **award/experimental** (heavy WebGL/Three.js/GSAP, canvas, preloaders).
2. Produce a **locally runnable** result with an explicit **serving contract**.
3. **Prove** offline-independence (the mirror must not secretly call the live origin).
4. Emit a **fidelity report** (score + diff images + gap list) — never claim perfection it did not achieve.
5. Provide an **editability map** (safe-to-patch vs recreate) and patch-first guidance.
6. Include a **measured eval harness** so reliability is tracked across versions.

### Non-goals (v1)
- **Codex packaging** — fast-follow via `skill-forge-convert`.
- **Bypassing auth / paywalls / DRM / bot-walls** — explicitly refused; reported as a gap.
- **Backend/API cloning** — API calls are stubbed or replayed from captured responses and documented; no server logic is reproduced.
- **Perfect fidelity where physically impossible** (live-only data, signed asset URLs, geo/AB variance) — reported, not faked.
- **Deep multi-page crawls by default** — v1 mirrors the entry route + explicitly discovered routes; unbounded crawling is opt-in.

---

## 2. Users & primary flows

**User:** a developer/designer (the repo owner) cloning sites for own projects, client work, migrations, rebrands, or reference — with the right to do so.

**Flow A — "mirror this" (preserve):**
`mirrorsmith <url>` → discovery → auto-picks Mirror mode → captures assets → rewrites URLs → serves locally → validates (fidelity %, offline check) → report.

**Flow B — "rebuild this cleanly" (recreate):**
`mirrorsmith <url> --recreate` → discovery → extracts tokens + structure → generates componentized source (via `impeccable`/`frontend-design`) → serves → validates → report + editability map.

**Flow C — "rebrand this":**
Recreate mode + a rebrand manifest (color/logo/font/copy/media swaps) applied during generation → validated against the *intended* look, not the original.

**Flow D — "how good is the skill?" (dev/eval):**
`mirrorsmith-eval` runs the skill over `assets/eval-set/`, aggregates a `benchmark.json`, and diffs against the previous version to catch regressions.

---

## 3. Architecture (Approach C — hybrid, skill-forge Tier 3)

A cohesive **spine** skill handles the shared pipeline and routing; **four sub-skills** isolate the genuinely complex/separable work; **references** hold domain knowledge loaded on demand; **scripts** are the executable core.

```
mirrorsmith-skill/                        ← git repo (development)
├── mirrorsmith/                          ← SPINE skill (installable)
│   ├── SKILL.md                          ← intake → discovery → route mode → serve → report
│   ├── references/
│   │   ├── framework-fingerprints.md     ← detect Framer/Webflow/Wix/Next/Nuxt/Vite/Astro/WP/static
│   │   ├── capture-playbook.md           ← network sweep, late-loaded, scroll-triggered, routes
│   │   ├── runtime-assets.md             ← JS chunks, workers, WASM, fonts, HDR/Draco/KTX2
│   │   ├── webgl-wasm.md                 ← canvas/Three.js/shaders/WASM offline gotchas
│   │   ├── video-audio.md                ← media capture + range serving + posters
│   │   ├── multi-route.md                ← route discovery + per-route capture + SPA router rehydration
│   │   ├── editability-map.md            ← taxonomy: safe-to-patch / risky / recreate
│   │   └── mode-selection.md             ← rubric: mirror vs recreate
│   ├── scripts/
│   │   ├── capture.mjs                   ← drives chrome-devtools MCP capture + curl; writes manifest.json
│   │   ├── rewrite-urls.mjs              ← absolute→relative, chunk paths, strip integrity/crossorigin/SW
│   │   ├── serve.mjs                     ← static server, SPA fallback, byte-range for media
│   │   ├── screenshot-diff.mjs           ← pixelmatch (+optional SSIM) → fidelity %; emits diff PNGs
│   │   └── offline-check.mjs             ← serve with network blocked; flag any live-origin request
│   └── assets/
│       └── eval-set/                     ← curated hard test sites + expected-report fixtures
├── mirrorsmith-runtime-mirror/SKILL.md   ← SUB: high-fidelity offline mirror (the hard engineering)
├── mirrorsmith-recreate/SKILL.md         ← SUB: editable recreation (uses impeccable/frontend-design)
├── mirrorsmith-validate/SKILL.md         ← SUB: perceptual diff + offline + gate checks + report
├── mirrorsmith-eval/SKILL.md             ← SUB: regression eval over eval-set → benchmark.json
├── docs/superpowers/specs/2026-07-08-mirrorsmith-design.md
├── .gitignore
└── README.md                             ← install + usage
```

> **Claude Code packaging note.** Installed skills live flat in `~/.claude/skills/`. The spine invokes sub-skills **by name**. During development all five folders live in the repo; a `scripts/install.sh` (or the publish step) copies each of the five skill folders into `~/.claude/skills/`. Sub-skills are independently invocable but documented as "internal to mirrorsmith."

### Component responsibilities (isolation contract)

| Unit | Does | Inputs | Outputs | Depends on |
|---|---|---|---|---|
| **spine `SKILL.md`** | Orchestrates the pipeline; decides mode; calls scripts + sub-skills; assembles final report | URL, flags | `report.md` + artifacts dir | all references, all scripts, all sub-skills |
| **runtime-mirror** | Turn captured assets into an offline-runnable copy | `manifest.json`, raw assets | `mirror/` dir + `serving-contract.json` | rewrite-urls, serve, refs (runtime-assets, webgl-wasm, video-audio, multi-route) |
| **recreate** | Generate clean editable source from observation | discovery data, tokens, approved assets | `recreation/` project | impeccable/frontend-design, editability refs |
| **validate** | Measure fidelity, prove offline, check gates | live URL + local serve URL | `fidelity.json` + diff PNGs + gap list | screenshot-diff, offline-check, serve |
| **eval** | Run skill over eval-set, aggregate, regress | `assets/eval-set/` | `benchmark.json` + comparison | validate, skill-forge-eval/benchmark |
| **capture.mjs** | Collect HTML/CSS/JS/media/fonts/routes incl. late/scroll-triggered | URL, viewport, route list | `manifest.json` + `raw/` assets | chrome-devtools MCP, curl |
| **rewrite-urls.mjs** | Make assets self-contained & offline | `raw/` + manifest | rewritten `mirror/` | — |
| **serve.mjs** | Serve a dir locally with SPA + range | dir, port | running server | node http |
| **screenshot-diff.mjs** | Compare two screenshots → % + diff image | 2 PNGs | score + diff PNG | pixelmatch/pngjs |
| **offline-check.mjs** | Detect live-origin dependence | mirror dir | pass/fail + offending URLs | node http + CDP |

---

## 4. The spine pipeline (phases)

**Phase 0 — Intake & consent.** Parse URL + flags (`--recreate`, `--rebrand <manifest>`, `--viewport`, `--routes`, `--mode`). Require the user to affirm they have the right to clone (see §9). Choose target viewport(s) (default desktop 1440 + mobile 390).

**Phase 1 — Discovery.** Load the URL in chrome-devtools MCP. Detect:
- framework fingerprint (via `framework-fingerprints.md`),
- routes (nav links, sitemap, router config),
- asset inventory from the network log (document, stylesheet, script, font, image, media, xhr/fetch, wasm, worker),
- **animation systems** (CSS keyframes/transitions, Framer Motion, GSAP, Lenis, Three.js/WebGL, Lottie),
- **experience gates** (preloaders, progress bars, click-to-enter, cookie walls),
- **late-loaded & scroll-triggered** resources (scroll pass + network delta),
- external dependencies (third-party origins, APIs, analytics).
Output: `discovery.json`.

**Phase 2 — Mode decision.** Apply `mode-selection.md` rubric → suggest Mirror or Recreate → confirm with user (unless `--mode` given). Heuristics: heavy runtime/WebGL/canvas → Mirror; want edits/rebrand/clean code, or mostly static content → Recreate.

**Phase 3 — Build.**
- **3a Mirror** → `mirrorsmith-runtime-mirror`: `capture.mjs` → `rewrite-urls.mjs` → `mirror/`.
- **3b Recreate** → `mirrorsmith-recreate`: extract tokens (reuse `site-identity-snapshot` technique) + structure → generate componentized source with `impeccable`/`frontend-design` → apply rebrand manifest if present.

**Phase 4 — Serve.** `serve.mjs` on the artifact; produce `serving-contract.json` (command, port, SPA?, headers, entry route).

**Phase 5 — Validate** → `mirrorsmith-validate`: perceptual diff at each viewport across several scroll positions and routes; offline check; experience-gate reachability. Output `fidelity.json` + diff PNGs.

**Phase 6 — Report.** Assemble `report.md`: fidelity % per viewport/route, blocked assets, external deps, serving contract, editability map, patch-first guidance, and an explicit **"not reproduced"** section.

---

## 5. Data artifacts (schemas)

- **`discovery.json`** — `{ url, framework, routes[], assets[], animationSystems[], experienceGates[], externalDeps[], viewportsTargeted[] }`
- **`manifest.json`** — every captured asset: `{ url, localPath, type, status, bytes, fromLateLoad, fromScroll, route }`
- **`serving-contract.json`** — `{ command, port, spaFallback, rangeSupport, entry, notes }`
- **`fidelity.json`** — `{ perViewport: [{ viewport, route, scrollPos, scorePct, diffImage }], overallPct, offline: {pass, offendingUrls[]}, gates: [{name, reached}] }`
- **`editability-map.json`** — `{ items: [{ selector/area, verdict: "safe|risky|recreate", reason }] }`
- **`report.md`** — human-readable synthesis (the primary deliverable).
- **`benchmark.json`** (eval) — `{ version, runs: [{ site, mode, overallPct, offlinePass, seconds, failures[] }], aggregate: {...} }`

---

## 6. Mode-selection rubric (summary)

| Signal | Lean Mirror | Lean Recreate |
|---|---|---|
| Heavy WebGL/Three.js/canvas/WASM | ✅ | |
| Complex bespoke JS animation you can't easily re-derive | ✅ | |
| User wants to edit/rebrand/maintain | | ✅ |
| Mostly static content / marketing | | ✅ |
| No-code builder (Framer/Webflow) | ✅ default (runtime preserved) | ✅ if rebrand/edit |
| Source is missing/messy and must become clean | | ✅ |

Ambiguous → suggest Mirror first (lower risk of losing behavior), offer Recreate as follow-up.

---

## 7. Validation methodology (the differentiator)

- **Perceptual diff** (`screenshot-diff.mjs`): capture live vs local at each target viewport, at N scroll positions (top / mid / bottom, configurable) and each route. Use `pixelmatch` for a mismatch ratio → `scorePct = 100·(1 − mismatch)`. Emit side-by-side + diff PNGs. Optional SSIM for structural similarity.
- **Offline check** (`offline-check.mjs`): serve the mirror with outbound network blocked (CDP request interception / `--offline`), reload, and record any request that targets the live origin or an uncaptured third-party. Any such request → offline **fail** with the offending URLs listed.
- **Experience-gate check**: confirm preloaders/click-to-enter/cookie walls advance to real content locally (not stuck).
- **Honesty rule (hard):** the report MUST NOT state 100%/complete if any gap, blocked asset, offline failure, or unreached gate exists. Gaps are enumerated with cause.

**Fidelity thresholds (guidance, not gates):** ≥98% excellent, 90–98% good (minor), 75–90% partial (investigate), <75% poor (likely capture miss). These are reported, not enforced.

---

## 8. Eval harness (v1)

- **`assets/eval-set/`**: ~6–10 curated sites spanning the classes — e.g. a Framer template (Mattis-like), a Webflow site, a Next.js marketing site, a Nuxt site, an Awwwards-grade WebGL site, a classic static/WordPress site. Each entry: `{ url, expectedMode, knownGaps[], minAcceptablePct }`.
- **`mirrorsmith-eval`**: runs the full skill on each entry, records `overallPct`, `offlinePass`, `seconds`, `failures`; writes `benchmark.json`; compares against the committed previous benchmark to flag regressions.
- Integrates with `skill-forge-eval` / `skill-forge-benchmark` for triggering-accuracy and variance analysis.

---

## 9. Ethics / legal gate (enforced in-flow)

Phase 0 requires the user to affirm rights to clone. The skill **refuses** and explains when it detects: login/paywall walls, explicit `robots.txt`/ToS prohibition signals, or obvious DRM. It never bypasses protection; blocked content is reported as a gap. (Same stance as NT's disclaimer, but enforced as a step, not just documented.)

---

## 10. Tooling & environment

- **Capture:** chrome-devtools MCP (primary — network log, evaluate, screenshots, navigate) + `curl` (asset download). `npx --yes playwright` only if headless scripting beyond MCP is needed.
- **Serve:** `node scripts/serve.mjs` (SPA + byte-range); `python3 -m http.server` fallback.
- **Diff:** `pixelmatch` + `pngjs` via `npx --yes` (no global install).
- Confirmed present: node 24, npm 11, npx, python3 3.14, curl 8.7. (`wget` absent — curl covers it.)

---

## 11. Error handling & edge cases

- **JS-rendered/SSR:** prefer rendered DOM (chrome-devtools) over raw curl; note post-render in report.
- **Hashed chunk URLs / absolute paths:** `rewrite-urls.mjs` maps them to local paths and strips SRI `integrity`/`crossorigin` that would block offline.
- **Service workers:** unregister/neutralize in the mirror (they cause offline cache confusion).
- **CORS/late assets:** capture from the network log after a full scroll pass; retry missed assets via curl with the page referer.
- **Fonts with subsets:** capture all requested subsets (learn from the site-identity-snapshot Latin-only limitation).
- **Cross-origin protected sheets:** read via computed styles / rendered DOM when `cssRules` throws.
- **API/XHR:** snapshot responses to `mocks/` and replay via the local server; document any that can't be replayed.
- **Cloudflare / bot-walls:** try realistic UA; if blocked, report rather than evade.
- **Huge pages/videos:** cap captured media resolution; note size in report.

---

## 12. Testing strategy

- **Script unit sanity:** each `.mjs` runs standalone on a fixture (e.g. `screenshot-diff` on two known PNGs returns expected %).
- **Golden path:** run the full skill on the already-captured **Mattis** site (we have ground-truth assets/screenshots) as the first integration test.
- **Eval-set:** the regression harness (§8) is the ongoing test.
- **Offline proof:** the offline-check must pass on the Mattis mirror before v1 is "done."

---

## 13. Success criteria (acceptance)

1. `mirrorsmith <url>` on a Framer/Webflow/Next/static site yields a **locally runnable** mirror with a `report.md` and `serving-contract.json`.
2. `offline-check` passes (no live-origin dependency) **or** the report lists exactly what still depends on the live site.
3. `--recreate` yields a clean, componentized project that builds/serves and is visually close (validated).
4. `mirrorsmith-eval` produces a `benchmark.json` and detects a deliberately-introduced regression.
5. Fidelity is always **measured and reported**, never asserted.
6. Runs entirely locally with the confirmed toolchain; no paid dependency.

---

## 14. Implementation phasing (rough)

1. **Scaffold** all five skill folders + `references/` stubs + `scripts/` stubs + README.
2. **Scripts first (executable core):** `serve.mjs`, `screenshot-diff.mjs`, `capture.mjs`, `rewrite-urls.mjs`, `offline-check.mjs` — each tested on a fixture.
3. **runtime-mirror sub-skill** wired to scripts; prove on Mattis (offline pass).
4. **validate sub-skill** + report assembly.
5. **spine SKILL.md** end-to-end (mirror path) green on Mattis.
6. **recreate sub-skill** (tokens + impeccable) on a simpler site.
7. **eval sub-skill** + `eval-set` + `benchmark.json`.
8. **Harden** edge cases (WebGL/WASM/multi-route) using references; polish reports.
9. **Docs + install script**; optional `skill-forge-review` pass.

---

## 15. Risks & open questions

- **Runtime-mirror fidelity for heavy SPAs** is the hardest part (hydration, SW, API replay). Mitigation: start with builders/static (high success), harden SPA/WebGL iteratively behind the eval-set.
- **chrome-devtools MCP capture completeness** vs a dedicated crawler — may need `npx playwright` for some late/streamed assets. Decide during Phase 2 scripting.
- **Recreate quality** depends on `impeccable`/`frontend-design` output; validation keeps it honest.
- **Eval-set selection** — must be representative and stable (sites change/disappear). Consider snapshotting expected screenshots.
```
