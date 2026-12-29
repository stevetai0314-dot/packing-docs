// 真實檔案只在 private/，沒有就跳過
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { readBook } from '../src/readbook.js';
import { readPI } from '../src/pi.js';
import { readPalletPCL } from '../src/pcl-pallet.js';
import { readQuerySheet, readQueryText } from '../src/query.js';
import { compare } from '../src/compare.js';

const P=f=>new URL('../private/samples/'+f,import.meta.url), book=f=>readBook(new Uint8Array(readFileSync(P(f))));
for (const [f,n,qty,ctn,amount] of [
  ['a-pi.xlsx',44,{M:549250},824,69715.21], ['b-pi.xls',25,{M:245500},486,62881.42],
  ['c-pi.xlsx',27,{Y:524500},776,60586.61], ['d-pi.xls',37,{Y:408900,PC:11000},842,65929],
]) test(f, t => { if(!existsSync(P(f))) return t.skip();
  const r=readPI(book(f)); assert.equal(r.items.length,n); assert.deepEqual(r.totals.qty,qty); assert.equal(r.totals.ctn,ctn);
  assert.equal(r.totals.amount.toFixed(2),amount.toFixed(2)); assert.deepEqual(r.unknown,[]); });
for (const [f,qf,...want] of [['a-pi.xlsx','a-query.txt',43,0,1,2],['d-pi.xls','d-query.xlsx',33,2,2,1]]) test(f+' + '+qf, t => {
  if(!existsSync(P(f))||!existsSync(P(qf))) return t.skip();
  const rows=qf.endsWith('.txt')?readQueryText(readFileSync(P(qf),'utf8')):readQuerySheet(book(qf)), r=compare(readPI(book(f)).items,rows);
  assert.deepEqual([r.matched.length,r.sizeDiff.length,r.onlyPI.length,r.onlyQuery.length],want); });
test('棧板格式', t => { if(!existsSync(P('e-pi.xls'))||!existsSync(P('e-pcl.xls'))) return t.skip();
  const pi=readPI(book('e-pi.xls')), c=readPalletPCL(book('e-pcl.xls')); assert.equal(pi.items.length,1); assert.equal(pi.sayBad.length,1); assert.deepEqual(pi.unknown,[]);
  assert.deepEqual([c.po===pi.header.po,c.bad,c.odd,c.items.length],[true,[],[],1]); assert.equal(c.items[0].m,pi.items[0].qty); assert.equal(c.items[0].ctn,pi.items[0].ctn); });
test('棧板格式：歷次出貨每張都讀得到', t => { if(!existsSync(P('e-pcl.xls'))) return t.skip();
  for(const s of book('e-pcl.xls').slice(-6)){const c=readPalletPCL([s]);assert.ok(c.items.length,s.name);assert.deepEqual(c.bad,[],s.name);assert.ok(c.items[0].code,s.name)} });
test('其他 PI 的大寫金額不誤報', t => { for(const f of ['a-pi.xlsx','b-pi.xls','d-pi.xls']) if(existsSync(P(f))) assert.deepEqual(readPI(book(f)).sayBad,[],f); if(existsSync(P('c-pi.xlsx'))) assert.equal(readPI(book('c-pi.xlsx')).sayBad.length,1); });
