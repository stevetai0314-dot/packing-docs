import test from 'node:test';
import assert from 'node:assert/strict';
import { readPI } from '../src/pi.js';
import { readBook } from '../src/readbook.js';
import * as XLSX from '../vendor/xlsx.mjs';

const line = {
  1:['25mm HOOK',null,'A170','BLACK',null,null,5000,'M',5,0.1,500],
  2:['50mm LOOP',null,'0840',null,null,null,3000,'M',6,0.2,600],
  3:['38mm HOOK',null,'A990','WHITE',null,null,7000,'M',10,0.3,2100],
};
const head = no => [
  ['PROFORMA INVOICE'], ['P/I NO. :',no], ['P/O NO. :','PO-'+no], ['MESSERS :','ACME TRADING'], [null,'1 TEST ROAD'], [null,'TEST CITY'],
  ['PAYMENT :','T/T'], ['DELIVERY :','BY SEA, ON/ABOUT NOV. 5TH, 2026'],
  ['DESCRIPTION',null,null,null,'PO NO.',null,'QUANTITY',null,'CTNS','UNIT  PRICE','AMOUNT'],
  ['100% NYLON HOOK & LOOP FASTENING TAPE "ACME"'], ['HOOK ONLY']];
const sheet = (name, rows, extra={}) => ({name, hidden:false, rows:[...head(name), ...rows, ['SAY TOTAL : ...'], ['25mm HOOK',null,'A170',null,null,null,999,'M',9,9,9]], ...extra});
const S = (name, ...ids) => sheet(name, ids.map(i=>line[i]));
const kg = sheet('KG', [['HOOK TAPE',null,null,null,null,null,800,'KG',null,6,4800]]);

test('第一張已包含其他張，只算第一張', () => assert.equal(readPI([S('A',1,2),S('B',1),S('C',2)]).items.length, 2));
test('各張內容不同，要合併', () => { const r=readPI([S('A',1),S('B',2)]); assert.equal(r.items.length, 2); assert.deepEqual(r.piNos,['A','B']); });
test('兩張各有一筆相同，但第一張不含全部，不可去重', () => assert.equal(readPI([S('A',1,3),S('B',1,2)]).items.length, 4));
test('同一張裡重複的品項，另一張只有一筆，仍算包含', () => assert.equal(readPI([S('A',1,1,2),S('B',1,2)]).items.length, 3));
test('另一張的重複筆數比第一張多，不算包含', () => assert.equal(readPI([S('A',1),S('B',1,1)]).items.length, 3));
test('KG 計價的合計表不算品項', () => { const r=readPI([S('A',1),kg]); assert.equal(r.items.length, 1); assert.deepEqual(r.unknown,[]); });
test('隱藏工作表不讀', () => assert.equal(readPI([S('A',1),{...S('B',2),hidden:true}]).items.length, 1));
test('轉單註記', () => { const l=[...line[1]]; l[4]='from 429'; assert.equal(readPI([sheet('A',[l])]).items[0].from, '429'); });
test('數字色號轉成文字', () => { const l=[...line[1]]; l[2]=2936; assert.equal(readPI([sheet('A',[l])]).items[0].colorCode, '2936'); });
test('停在 SAY TOTAL；小計列不算品項', () => {
  const r=readPI([sheet('A',[line[1],[null,null,null,null,null,'SUB-TOTAL :',5000,'M',5,'USD',500]])]);
  assert.equal(r.items.length,1); assert.deepEqual(r.totals,{qty:{M:5000},ctn:5,amount:500}); assert.deepEqual(r.stated,{qty:5000,ctn:5,amount:500});
});
test('單位認不出或沒寫的品項要報出來，不可默默略過', () => {
  const a=[...line[1]],b=[...line[2]]; a[7]='ROLL'; b[7]=null; const r=readPI([sheet('A',[a,b,line[3]])]);
  assert.equal(r.items.length,1); assert.equal(r.unknown.length,2);
});
test('認不出尺寸列入 unknown，加工品不列', () => {
  const a=[...line[1]],b=[...line[2]]; a[0]='7" HOOK'; b[0]='BLACK STRAP'; assert.deepEqual(readPI([sheet('A',[a,b])]).unknown,['7" HOOK']);
});
test('單位寫法 YDS、PCS', () => { const a=[...line[1]],b=[...line[2]]; a[7]='YDS'; b[7]='PCS'; assert.deepEqual(readPI([sheet('A',[a,b])]).items.map(i=>i.unit),['Y','PC']); });
test('表頭資料與分組', () => {
  const r=readPI([S('A',1)]);
  assert.deepEqual(r.header,{pino:'A',po:'PO-A',buyer:'ACME TRADING',a1:'1 TEST ROAD',a2:'TEST CITY',pay:'T/T',pdate:'2026/11/05'});
  assert.equal(r.items[0].sec,'H'); assert.match(r.items[0].heading,/"ACME"/); assert.equal(r.items[0].custCode,'');
});
test('不是 PI：沒有品項', () => assert.equal(readPI([{name:'x',hidden:false,rows:[['a']]}]).items.length,0));
for (const type of ['xls','xlsx']) test('readBook '+type+'：隱藏、前導 0、數字', () => {
  const wb=XLSX.utils.book_new(), ws=XLSX.utils.aoa_to_sheet([['a',840],[null,2.5]]); ws.B1.z='0000';
  XLSX.utils.book_append_sheet(wb,ws,'A'); XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet([['x']]),'B'); wb.Workbook={Sheets:[{Hidden:0},{Hidden:1}]};
  const r=readBook(new Uint8Array(XLSX.write(wb,{type:'array',bookType:type})));
  assert.deepEqual(r.map(s=>[s.name,s.hidden]),[['A',false],['B',true]]); assert.equal(r[0].rows[0][1],'0840'); assert.equal(r[0].rows[1][1],2.5);
});
