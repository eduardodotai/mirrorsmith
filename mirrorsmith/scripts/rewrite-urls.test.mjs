import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildAssetMap, rewriteHtml, rewriteCss } from './rewrite-urls.mjs';

const origin = 'https://site.com';
const manifest = [
  { url: 'https://site.com/a/app.js?v=1', localPath: 'a/app.js' },
  { url: 'https://cdn.site.com/x.css', localPath: 'cdn.site.com/x.css' },
  { url: 'https://site.com/img/hero.jpg', localPath: 'img/hero.jpg' },
];
const map = buildAssetMap(manifest, origin);

test('rewrites absolute same-origin src to relative', () => {
  const out = rewriteHtml('<script src="https://site.com/a/app.js?v=1"></script>', map, origin);
  assert.match(out, /src="\/a\/app\.js"/);
});
test('strips integrity and crossorigin', () => {
  const out = rewriteHtml('<link href="https://cdn.site.com/x.css" integrity="sha384-x" crossorigin="anonymous">', map, origin);
  assert.doesNotMatch(out, /integrity/);
  assert.doesNotMatch(out, /crossorigin/);
});
test('neutralizes service worker registration', () => {
  const out = rewriteHtml('<script>navigator.serviceWorker.register("/sw.js")</script>', map, origin);
  assert.doesNotMatch(out, /serviceWorker\.register\("\/sw\.js"\)/);
});
test('rewrites css url()', () => {
  const out = rewriteCss('.h{background:url("https://site.com/img/hero.jpg")}', origin, map);
  assert.match(out, /url\("\/img\/hero\.jpg"\)/);
});
