import test from 'node:test';
import assert from 'node:assert/strict';
import { typed } from '../src/cell.js';
import { canGenerate, differences, manualRow, place, missingManual, withManual, unresolved } from '../src/app-compare.js';
import { parseDescription, parsePartNo } from '../src/partno.js';

const pi=(desc,unit='M',more={})=>({desc,heading:'',spec:parseDescription(desc,''),colorCode:'A170',colorName:'BLACK',custCode:'',qty:5000,unit,ctn:2,price:0.1,from:'',brandHead:'',sec:'',...more});
const q=(partNo,rolls,ctn)=>({partNo,spec:parsePartNo(partNo),colorCode:'',rollLen:0,rolls,ctn});
const form=(more={})=>({desc:'BLACK STRAP',partNo:'PSCNV1',cus:'',code:'',color:'',qty:5000,unit:'PC',ctn:2,nw:9,gw:11,price:0.1,...more});

test('手打數字：逗號小數與千分位', () => {
  for (const [v,want] of [['0,1175',0.1175],['0,117',0.117],['10,5',10.5],['5,000',5000],['1,234,567.5',1234567.5],['0.12',0.12],['',null],['abc',null],['-5',null]]) assert.equal(typed(v),want,v);
  assert.equal(typed('5.000',true),5000); assert.equal(typed('5.000'),5); assert.equal(typed('2.5',true),2.5);
});
test('PI 有加工品不擋文件，但一般帶用碼仍要擋', () => {
  assert.equal(canGenerate([pi('25mm HOOK'),pi('BLACK STRAP','PC')]).ok,true);
  assert.equal(canGenerate([pi('25mm HOOK','Y'),pi('BLACK STRAP','PC')]).reason,'unit');
});
test('PI 的加工品自動帶成手動列；已有的不重複帶', () => {
  const raw=[pi('25mm HOOK'),pi('BLACK STRAP','PC'),pi('BLACK STRAP','PC')], one=missingManual(raw,[]);
  assert.equal(one.length,2); assert.equal(one[0].items[0].m,5000); assert.equal(one[0].items[0].unit,'PC'); assert.equal(one[0].nw,null);
  assert.equal(missingManual(raw,one.slice(0,1)).length,1);
});
test('改過品名的列仍對得回 PI', () => { const w=missingManual([pi('BLACK STRAP','PC')],[])[0], e=manualRow(form({desc:'STRAP 30x280'}),w.piDesc); assert.equal(missingManual([pi('BLACK STRAP','PC')],[e]).length,0); });
test('填了料號就能和查詢單比對，數量用 PI 的', () => {
  const raw=[pi('BLACK STRAP','PC')], rows=[manualRow(form())];
  assert.equal(differences(withManual(raw,rows),[q('PSCNV1',5000,2)]).matched,1);
  const bad=differences(withManual(raw,rows),[q('PSCNV1',6000,2)]); assert.equal(bad.matched,0); assert.equal(bad.keys.length,2);
});
test('沒填料號仍列為差異', () => assert.equal(differences(withManual([pi('BLACK STRAP','PC')],[manualRow(form({partNo:''}))]),[q('PSCNV1',5000,2)]).keys.length,2));
test('PI 沒有的手動品項也參加比對', () => {
  const items=withManual([],[manualRow(form())]); assert.equal(items.length,1); assert.equal(items[0].manual,true);
  assert.equal(differences(items,[q('PSCNV1',5000,2)]).matched,1);
});
test('手動品項不會頂替同名的一般帶', () => assert.equal(withManual([pi('25mm HOOK')],[manualRow(form({desc:'25mm HOOK'}))]).length,2));
test('看不懂的品項，手動補上同名的一筆就解決一筆', () => {
  assert.deepEqual(unresolved(['7" HOOK','BOX (SET)','BOX (SET)'],[manualRow(form({desc:'box'}))]),['7" HOOK','BOX (SET)']);
});
test('手動列排在自己訂單最後、轉單之前', () => assert.deepEqual(place([{from:''},{from:'429'}],[{manual:true}]).map(w=>w.manual?'m':w.from),['','m','429']));
