import test from 'node:test';
import assert from 'node:assert/strict';
import { findLeaks } from '../scripts/check-private.mjs';

test('找出禁用字，不分大小寫', () => {
  assert.deepEqual(findLeaks([{path:'a.js',text:'// acme order'}], ['ACME']), [{path:'a.js',term:'ACME'}]);
});
test('禁用的檔案類型，不看內容也要擋', () => {
  assert.deepEqual(findLeaks([{path:'x/a.xlsx',text:''}], []), [{path:'x/a.xlsx',term:'*.xlsx'}]);
});
test('空白行不算禁用字', () => {
  assert.deepEqual(findLeaks([{path:'a.js',text:'ok'}], ['', '  ']), []);
});
test('檔名含禁用字也要擋', () => {
  assert.deepEqual(findLeaks([{path:'docs/acme.md',text:''}], ['ACME']), [{path:'docs/acme.md',term:'ACME'}]);
});
