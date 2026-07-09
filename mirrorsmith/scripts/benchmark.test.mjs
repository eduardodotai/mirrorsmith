import { test } from 'node:test';
import assert from 'node:assert/strict';
import { aggregate, compareBenchmarks } from './benchmark.mjs';

test('aggregate computes n, meanPct, minPct, offlinePassRate', () => {
  const runs = [
    { url: 'a', overallPct: 90, offlinePass: true },
    { url: 'b', overallPct: 80, offlinePass: false },
  ];
  const a = aggregate(runs);
  assert.equal(a.n, 2);
  assert.equal(a.meanPct, 85);
  assert.equal(a.minPct, 80);
  assert.equal(a.offlinePassRate, 50);
});

test('compareBenchmarks flags a fidelity drop beyond threshold', () => {
  const prev = [{ url: 'a', overallPct: 95, offlinePass: true }];
  const curr = [{ url: 'a', overallPct: 85, offlinePass: true }];
  const r = compareBenchmarks(prev, curr, { regressionThreshold: 5 });
  assert.equal(r.length, 1);
  assert.equal(r[0].kind, 'fidelity-drop');
});

test('compareBenchmarks flags below-min and offline-broke too', () => {
  const prev = [{ url: 'a', overallPct: 95, offlinePass: true }];
  const curr = [{ url: 'a', overallPct: 70, offlinePass: false }];
  const r = compareBenchmarks(prev, curr, { regressionThreshold: 5, minByUrl: { a: 90 } });
  const kinds = r.map((x) => x.kind).sort();
  assert.deepEqual(kinds, ['below-min', 'fidelity-drop', 'offline-broke']);
});

test('no regressions when fidelity improves and offline holds', () => {
  const prev = [{ url: 'a', overallPct: 80, offlinePass: true }];
  const curr = [{ url: 'a', overallPct: 92, offlinePass: true }];
  assert.equal(compareBenchmarks(prev, curr, { minByUrl: { a: 75 } }).length, 0);
});
