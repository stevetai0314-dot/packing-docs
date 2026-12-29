import test from 'node:test';
import assert from 'node:assert/strict';
import { readPalletPCL } from '../src/pcl-pallet.js';
import { sayAmount } from '../src/say.js';
import { readPI } from '../src/pi.js';
import { missingManual, palletRows, adoptPI, canGenerate } from '../src/app-compare.js';

const sheet=(name,{po='PO1',end=10,ctn=10,m=6000,gw=57.9,two=false}={})=>({name,hidden:false,rows:[
  ['客戶簡稱 : ACME  SPAIN (測試)'],['PI NO.: 9001'],['VN受訂單號 : 請等確認'],['預計交期(SHIPMENT DATE) : 2026/NOV/3(SEA)'],[null,null,'ACME PACKING  LIST'],
  ['PLT NO. ','C/NO',null,null,'DESCRIPTION',null,null,'QUANTITY',null,'PKG',' CTN',' N.W.','G.W.',"M'NT"],
  [null,null,null,null,'(PI NO.9001;'],[null,null,null,null,'PO NO. '+po],[null,null,null,null,'2QK X030 (LOOSE PACKING : 600 M ) '],
  [1,1,'-',end,'30MM ',two?'QUICKLOOP-':'QUICKLOOP A990 WHITE ',null,m,'M',600,ctn,3.5,4.5,2],
  ...(two?[[null,null,null,null,'WITH RED CENTER LINE ',null,null,'A990 WHITE ']]:[]),
  [null,null,null,null,null,null,null,null,null,null,null,'棧板尺寸: 1 x 1'],[null,null,null,null,'PALLET @12.9 KGS * 1 PCS ',null,null,null,null,null,null,null,12.9],
  [null,'TOTAL:',null,ctn,'CTNS',null,null,m,'M',null,ctn,35,gw,60],[null,'嘜頭 : '],[null,'ACME, S.A. '],[null,'SPAIN '],[null,'C/NO. 1- 10']]});
const pi=(say='SIX HUNDRED')=>[{name:'A',hidden:true,rows:[['P/I NO. :','9001'],['DESCRIPTION',null,null,null,null,'QUANTITY',null,'CTNS','UNIT  PRICE','AMOUNT'],['30mm QUICKLOOP',null,'A990','WHITE',null,6000,'M',10,9,54000]]},
 {name:'B',hidden:false,rows:[['P/I NO. :','9001'],['P/O NO. :','PO1'],['MESSERS :','ACME TRADING',null,null,null,null,'Deliver to:','ACME SPAIN'],['DESCRIPTION',null,null,null,null,'QUANTITY',null,'CTNS','UNIT  PRICE','AMOUNT'],['2QK X030 (LOOSE PACKING (600))'],['30mm QUICKLOOP',null,'A990','WHITE',null,6000,'M',10,0.1,600],[null,null,null,null,null,null,null,'GRAND TOTAL :','USD',600],['REMARK :'],[`SAY TOTAL : U.S. DOLLARS ${say} ONLY.`]]}];

test('只讀最後一張，取到箱號、重量、棧板', () => {
  const r=readPalletPCL([sheet('old',{po:'PO0'}),sheet('new ')]);
  assert.deepEqual([r.sheet,r.po,r.pino,r.no,r.cust,r.pdate,r.pallet,r.bad,r.odd,r.mark],['new','PO1','9001','','ACME SPAIN','2026/11/03',12.9,[],[],'ACME, S.A. SPAIN']);
  assert.deepEqual(r.items,[{head:'2QK X030',from:1,to:10,m:6000,unit:'M',pkg:600,ctn:10,nw:3.5,gw:4.5,desc:'30MM QUICKLOOP',code:'A990',color:'WHITE'}]);
});
test('隱藏的不讀；品名分幾行寫也接得起來', () => {
  const r=readPalletPCL([sheet('a',{two:true}),{...sheet('b'),hidden:true}]);
  assert.deepEqual([r.sheet,r.items[0].desc,r.items[0].code,r.items[0].color],['a','30MM QUICKLOOP WITH RED CENTER LINE','A990','WHITE']);
});
test('箱號、每箱米數、合計對不上要報', () => {
  assert.deepEqual(readPalletPCL([sheet('a',{end:9})]).bad.map(b=>b.id),['no']);
  assert.deepEqual(readPalletPCL([sheet('a',{m:5400})]).bad.map(b=>b.id),['pkg']);
  assert.deepEqual(readPalletPCL([sheet('a',{gw:45})]).bad.map(b=>[b.id,b.mine,b.stated]),[['gw',57.9,45]]);
});
test('不是這種格式', () => assert.equal(readPalletPCL([{name:'x',hidden:false,rows:[['C/NO.','DESCRIPTION']]}]),null));

test('英文大寫金額', () => {
  assert.equal(sayAmount('SAY TOTAL : U.S. DOLLARS ONE THOUSAND TWO HUNDRED EIGHTY SEVEN AND CENTS THIRTY NINE ONLY.'),1287.39);
  assert.equal(sayAmount('U.S. DOLLARS NINE HUNDRED THIRTY-TWO AND CENTS SEVENTY-ONE ONLY.'),932.71); assert.equal(sayAmount('US DOLLARS SIXTY-NINE THOUSAND SEVEN HUNDRED AND FIVE ONLY'),69705);
  assert.equal(sayAmount('U.S. DOLLARS ONE MILLION ONLY'),1e6); for(const s of ['','U.S. DOLLARS','U.S. DOLLARS FOO ONLY'])assert.equal(sayAmount(s),null);
});
test('PI：隱藏單價不讀、收貨方、大寫金額不符', () => {
  const r=readPI(pi()); assert.deepEqual([r.items.length,r.items[0].price,r.header.to,r.unknown,r.sayBad],[1,0.1,'ACME SPAIN',[],[]]); assert.ok(canGenerate(r.items).ok);
  assert.deepEqual(readPI(pi('SEVEN HUNDRED')).sayBad,[{said:700,total:600}]);
});
test('PI 單價帶到 PCL，先放哪一份都一樣；同事填過的不蓋掉', () => {
  const raw=readPI(pi()).items,rows=palletRows(readPalletPCL([sheet('a')]));
  assert.deepEqual(adoptPI(rows,raw),[]); const i=rows[0].items[0]; assert.deepEqual([i.desc,i.price,i.piPrice,i.head,rows[0].ctn,rows[0].start],['30mm QUICKLOOP',0.1,0.1,'2QK X030',10,null]); assert.equal(missingManual(raw,rows).length,0);
  i.price=0.2; adoptPI(rows,raw); assert.equal(i.price,0.2);
  const other=palletRows(readPalletPCL([sheet('a')])); other[0].items[0].code='B1'; assert.equal(adoptPI(other,raw).length,1); assert.equal(other[0].items[0].price,null);
});
test('只有 PI：標題用 PI 的，不寫加工品', () => assert.equal(missingManual(readPI(pi()).items,[])[0].items[0].head,'2QK X030'));
