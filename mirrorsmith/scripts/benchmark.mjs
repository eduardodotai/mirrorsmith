import { readFileSync, writeFileSync } from 'node:fs';

// Aggregate per-site eval results and detect regressions vs a prior benchmark.
// Run results come from the agent running the mirrorsmith spine over the
// eval-set (this script does the math, not the runs).

export function aggregate(runs) {
  const n = runs.length;
  const pcts = runs.map((r) => r.overallPct);
  const meanPct = n ? Math.round((pcts.reduce((a, b) => a + b, 0) / n) * 100) / 100 : 0;
  const minPct = n ? Math.min(...pcts) : 0;
  const offlinePassRate = n ? Math.round((runs.filter((r) => r.offlinePass).length / n) * 100) : 0;
  return { n, meanPct, minPct, offlinePassRate };
}

export function compareBenchmarks(prevRuns, currRuns, { regressionThreshold = 5, minByUrl = {} } = {}) {
  const prevByUrl = new Map((prevRuns || []).map((r) => [r.url, r]));
  const regressions = [];
  for (const cur of currRuns) {
    const prev = prevByUrl.get(cur.url);
    const min = minByUrl[cur.url];
    if (min != null && cur.overallPct < min)
      regressions.push({ url: cur.url, kind: 'below-min', detail: `${cur.overallPct}% < min ${min}%` });
    if (prev && cur.overallPct < prev.overallPct - regressionThreshold)
      regressions.push({ url: cur.url, kind: 'fidelity-drop', detail: `${prev.overallPct}% → ${cur.overallPct}%` });
    if (prev && prev.offlinePass && !cur.offlinePass)
      regressions.push({ url: cur.url, kind: 'offline-broke', detail: 'offline pass → fail' });
  }
  return regressions;
}

// CLI: node benchmark.mjs <runs.json> [--prev <benchmark.json>] [--eval-set <eval-set.json>] [--out <benchmark.json>]
if (import.meta.url === `file://${process.argv[1]}`) {
  const args = process.argv.slice(2);
  const runsPath = args[0];
  const opt = (name) => { const i = args.indexOf(name); return i > -1 ? args[i + 1] : undefined; };
  const runs = JSON.parse(readFileSync(runsPath, 'utf8'));
  const prevPath = opt('--prev');
  const prev = prevPath ? JSON.parse(readFileSync(prevPath, 'utf8')).runs || [] : [];
  const evalSetPath = opt('--eval-set');
  const minByUrl = {};
  if (evalSetPath) {
    const es = JSON.parse(readFileSync(evalSetPath, 'utf8'));
    for (const s of es.sites || es) if (s.minAcceptablePct != null) minByUrl[s.url] = s.minAcceptablePct;
  }
  const regressions = compareBenchmarks(prev, runs, { minByUrl });
  const benchmark = { generatedNote: 'stamp version/time when writing', aggregate: aggregate(runs), runs, regressions };
  const outPath = opt('--out');
  if (outPath) writeFileSync(outPath, JSON.stringify(benchmark, null, 2));
  console.log(JSON.stringify({ aggregate: benchmark.aggregate, regressions }, null, 2));
  process.exit(regressions.length ? 1 : 0);
}
