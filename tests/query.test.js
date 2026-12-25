import test from 'node:test';
import assert from 'node:assert/strict';
import { qtyOf, readQuerySheet, readQueryText } from '../src/query.js';

const tsv = '規格\t料號\t顏色\t卷長\t片捲數\t箱數\r\n1\tC0500A1NNN1\t0840\t27.5\t440\t20\r\n2\tC0125A1NNN1\tA170\t27.5\t200\t2.5\r\n\r\n';
test('公司換算', () => { assert.equal(qtyOf({rollLen:27.5,rolls:340},'M'),8500); assert.equal(qtyOf({rollLen:55,rolls:60},'M'),3000); });
test('母卷不換算', () => assert.equal(qtyOf({rollLen:225,rolls:134},'M'),30150));
test('碼維持碼', () => assert.equal(qtyOf({rollLen:50,rolls:200},'Y'),10000));
test('個數就是片數', () => assert.equal(qtyOf({rollLen:0,rolls:5000},'PC'),5000));
test('貼上的色號保留前導 0', () => assert.equal(readQueryText(tsv)[0].colorCode,'0840'));
test('箱數可以是小數', () => assert.equal(readQueryText(tsv)[1].ctn,2.5));
test('空白列不算', () => assert.equal(readQueryText(tsv).length,2));
test('數量有千分位', () => assert.equal(readQueryText(tsv.replace('\t440\t','\t"1,440"\t'))[0].rolls,1440));
test('沒有表頭就讀不到，不猜欄位', () => assert.deepEqual(readQueryText(tsv.split('\r\n')[1]),[]));
test('系統匯出版面：合計之後不讀，隱藏表不讀', () => {
  const rows=[['查詢單號：'],['項次','料號',null,null,'顏色','品質','裁沖','片長卷長','單位','片數卷數','箱數'],
    [1,'C0200A1NNN1',null,null,'A170',null,null,50,'碼',200,8],[2,'PSCNV1',null,null,null,null,null,null,'個',5000,2],
    [null,null,null,null,null,null,null,'合　計：',null,null,10],[3,'C0200A1NNN1',null,null,'A170',null,null,50,'碼',200,8]];
  const r=readQuerySheet([{name:'a',hidden:false,rows},{name:'b',hidden:true,rows}]);
  assert.equal(r.length,2); assert.equal(r[1].spec,null); assert.deepEqual([r[0].rollLen,r[0].rolls,r[0].ctn],[50,200,8]);
});
test('同檔另有整理用的工作表：只讀系統匯出的那張', () => {
  const h=['料號','顏色','卷長','片捲數','箱數'], a=['C0200A1NNN1','A170',50,200,8];
  const sys={name:'a',hidden:false,rows:[['查詢單號：','1'],h,a]}, calc={name:'b',hidden:false,rows:[h,a]};
  assert.equal(readQuerySheet([calc,sys]).length,1); assert.equal(readQuerySheet([calc]).length,1);
});
