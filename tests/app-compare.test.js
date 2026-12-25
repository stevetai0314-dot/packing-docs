import test from 'node:test';
import assert from 'node:assert/strict';
import { canGenerate, differences, forBuild } from '../src/app-compare.js';
import { parseDescription } from '../src/partno.js';

const pi=(desc,unit='M',more={})=>({desc,heading:'',spec:parseDescription(desc,''),colorCode:'A170',colorName:'BLACK',custCode:'',qty:5000,unit,ctn:5,price:0.1,from:'',brandHead:'',sec:'H',...more});
test('米＋一般帶可以產生', () => assert.deepEqual(canGenerate([pi('25mm HOOK'),pi('25mm LOOP')]),{ok:true,reason:null}));
test('碼不能產生', () => assert.deepEqual(canGenerate([pi('25mm HOOK'),pi('25mm HOOK','Y')]),{ok:false,reason:'unit'}));
test('母卷不能產生', () => assert.deepEqual(canGenerate([pi('25mm HOOK'),pi('UNSLIT TAPE- 25X5 NY HOOK')]),{ok:false,reason:'kind'}));
test('差異每一項有自己的確認鍵，兩筆相同也分開', () => {
  const d=differences([pi('25mm HOOK'),pi('25mm HOOK')],[]);
  assert.equal(d.groups[1].list.length,2); assert.equal(d.keys.length,2); assert.notEqual(d.keys[0],d.keys[1]);
});
test('沒有差異', () => assert.deepEqual(differences([],[]).keys,[]));
test('轉成裝箱用的格式', () => {
  const [i]=forBuild([pi('12.5mm HOOK','M',{brandHead:'100% NYLON HOOK & LOOP FASTENING TAPE "ACME"',from:'429'})]);
  assert.deepEqual(i,{ord:0,head:'100% NYLON HOOK & LOOP FASTENING TAPE "ACME"',brand:'ACME',mat:'NY',sec:'H',w:'12.5',f:'H',code:'A170',color:'BLACK',m:5000,unit:'M',ctn:5,price:0.1,from:'429'});
});
test('認不出尺寸的品項不帶入裝箱表', () => assert.equal(forBuild([pi('7" HOOK')]).length,0));
