import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildAssetMap } from './rewrite-urls.mjs';
import { rewriteJsImports } from './rewrite-js-imports.mjs';

const origin = 'https://mattis.framer.website';
const manifest = [
  { url: 'https://framerusercontent.com/sites/ID/react.ChuBhxDh.mjs', localPath: 'framerusercontent.com/sites/ID/react.ChuBhxDh.mjs' },
  { url: 'https://framerusercontent.com/sites/ID/motion.BXiHYJgL.mjs', localPath: 'framerusercontent.com/sites/ID/motion.BXiHYJgL.mjs' },
];
const map = buildAssetMap(manifest, origin);

test('rewrites static import from an absolute URL', () => {
  const out = rewriteJsImports('import R from "https://framerusercontent.com/sites/ID/react.ChuBhxDh.mjs";', map, origin);
  assert.match(out, /import R from "\/framerusercontent\.com\/sites\/ID\/react\.ChuBhxDh\.mjs"/);
});
test('rewrites bare side-effect import (minified, no space)', () => {
  const out = rewriteJsImports('import"https://framerusercontent.com/sites/ID/motion.BXiHYJgL.mjs";', map, origin);
  assert.match(out, /import"\/framerusercontent\.com\/sites\/ID\/motion\.BXiHYJgL\.mjs"/);
});
test('rewrites dynamic import() and preserves the closing paren', () => {
  const out = rewriteJsImports('const m = import("https://framerusercontent.com/sites/ID/motion.BXiHYJgL.mjs");', map, origin);
  assert.match(out, /import\("\/framerusercontent\.com\/sites\/ID\/motion\.BXiHYJgL\.mjs"\)/);
});
test('rewrites export ... from', () => {
  const out = rewriteJsImports('export {x} from "https://framerusercontent.com/sites/ID/react.ChuBhxDh.mjs";', map, origin);
  assert.match(out, /from "\/framerusercontent\.com\/sites\/ID\/react\.ChuBhxDh\.mjs"/);
});
test('leaves relative and unmapped specifiers alone', () => {
  const code = 'import x from "./local.mjs"; import y from "https://other.com/z.mjs";';
  const out = rewriteJsImports(code, map, origin);
  assert.match(out, /"\.\/local\.mjs"/);
  assert.match(out, /"https:\/\/other\.com\/z\.mjs"/);
});
test('does not touch Array.from("...") with a non-URL string', () => {
  const out = rewriteJsImports('const a = Array.from("abc");', map, origin);
  assert.equal(out, 'const a = Array.from("abc");');
});
