---
name: mirrorsmith-eval
description: Internal to mirrorsmith. Regression-tests the skill itself — runs the mirrorsmith pipeline over a curated eval-set of sites, records fidelity %, offline pass/fail, and time per site, aggregates a benchmark.json, and flags regressions vs the previous benchmark (fidelity drops, below-floor scores, offline breaks). Use to measure reliability across skill versions. Not a site-cloning entry point.
---

# mirrorsmith-eval

Turn "I think it got better" into a number. Reliability is **measured**, not claimed.

## Inputs
- `mirrorsmith/assets/eval-set/eval-set.json` — `{ sites: [{ url, class, expectedMode, minAcceptablePct, knownGaps }] }`. Only sites you have the right to clone.
- Optional prior `benchmark.json` to compare against (regression detection).

## Procedure

### 1. Run the skill per site
For each `sites[]` entry, run the full **mirrorsmith** spine (mirror mode unless `expectedMode: recreate`) in a clean artifacts dir. Capture from each run:
```json
{ "url": "...", "mode": "mirror", "overallPct": 0, "offlinePass": false, "seconds": 0, "failures": [] }
```
- `overallPct` from `fidelity.json` (validate).
- `offlinePass` from the offline proof (static scan + runtime-blocked reload).
- `seconds` wall-clock; `failures` = anything that errored or fell short.
Collect into `runs.json` (an array).

> These runs are agent-driven (each needs chrome-devtools MCP), so this step is a procedure the agent executes — not a single script call.

### 2. Aggregate + detect regressions (script)
```
node <skill-dir>/scripts/benchmark.mjs runs.json \
  --eval-set mirrorsmith/assets/eval-set/eval-set.json \
  --prev <previous benchmark.json> \
  --out benchmark.json
```
- Writes `benchmark.json` = `{ aggregate: { n, meanPct, minPct, offlinePassRate }, runs, regressions }`.
- **Exits non-zero if there are regressions**: a site below its `minAcceptablePct`, a fidelity drop > 5 points vs prev, or an offline pass→fail.
- Prints the aggregate + regressions.

### 3. Report
Summarize: mean/min fidelity, offline pass rate, and each regression with its cause. Stamp the skill version + date (pass them in — the scripts avoid nondeterministic clocks). Commit `benchmark.json` so the next run compares against it.

## Integration
Composes with `skill-forge-eval` / `skill-forge-benchmark` for triggering-accuracy and variance analysis across trials. Keep the eval-set small, stable, and representative; when a site changes or dies, snapshot its expected screenshots or replace it and note the change.

## Honesty
A benchmark that only ever goes up is suspect — if a hard site was dropped or a check skipped, say so. Never inflate the aggregate by removing the sites that fail.
