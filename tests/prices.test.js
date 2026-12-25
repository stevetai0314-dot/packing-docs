import test from 'node:test';
import assert from 'node:assert/strict';
import { applyPrices, priceRows, priceText, readPrices } from '../src/prices.js';

const it=(w,f,code,m,more={})=>({w,f,code,color:'',m,unit:'M',price:null,piPrice:null,...more});
const row=(items,more={})=>({brand:'ACME',mat:'NY',sec:'H',from:'',off:false,items,...more});
const rows=()=>[row([it('25','H','A170',5000,{color:'BLACK'}),it('25','L','A170',5000,{color:'BLACK'})],{sec:'HL'}),row([it('50','H','0840',1000)]),row([it('50','H','0840',2000)]),row([it('50','H','0840',3000)],{from:'429'})];

test('同品項合成一格，轉單的分開', () => { const g=priceRows(rows()); assert.equal(g.length,4); assert.equal(g[2].qty,3000); assert.equal(g[3].from,'429'); });
test('不同品牌分開；TN 和 NY 分開', () => assert.equal(priceRows([row([it('25','H','A1',1)]),row([it('25','H','A1',1)],{brand:'OTHER'}),row([it('25','H','A1',1)],{mat:'TN'})]).length,3));
test('延後的不列；部分延後只算要出的', () => { const r=rows(); r[1].off=true; r[3].off=true; const g=priceRows(r); assert.equal(g.length,3); assert.equal(g[2].qty,2000); });
test('同品項在 PI 有兩種單價，不可合成一格', () => assert.equal(priceRows([row([it('50','H','1',1,{piPrice:0.1})]),row([it('50','H','1',1,{piPrice:0.2})])]).length,2));
test('填的單價套用到每一列，清掉就回到 PI 的', () => {
  const r=[row([it('50','H','1',1,{piPrice:0.1})])], k=priceRows(r)[0].key;
  applyPrices(r,{[k]:0.3}); assert.equal(r[0].items[0].price,0.3); applyPrices(r,{}); assert.equal(r[0].items[0].price,0.1);
});
test('套用不碰手動品項', () => { const r=[{manual:true,off:false,items:[{desc:'STRAP',code:'',color:'',m:1,unit:'PC',price:0.5}]}]; applyPrices(r,{}); assert.equal(r[0].items[0].price,0.5); });

const fill=(t,v)=>t.split('\n').map((l,i)=>i&&l.endsWith('=')?l+' '+v[i-1]:l).join('\n');
test('文字：匯出、填好、讀回', () => {
  const g=priceRows(rows()), t=priceText(g,'LT-1'); assert.match(t,/^PO: LT-1/); assert.match(t,/ACME \| 25mm HOOK \| A170 BLACK \| 5,000 M =/); assert.match(t,/FROM 429/);
  const r=readPrices(fill(t,['0.1','0,1175','$0.2/M','0.4 USD']),g,'LT-1'); assert.deepEqual(r.errors,[]); assert.deepEqual(r.set.map(x=>x.price),[0.1,0.1175,0.2,0.4]); assert.deepEqual(r.set.map(x=>x.row),g);
});
test('文字：順序調換、數量改過、空白與大小寫不影響', () => {
  const g=priceRows(rows()); const r=readPrices(' acme |  50mm hook | 0840 | 9,999 M ＝0.5\n\nACME|25mm LOOP|A170 BLACK|5,000 M=0.6',g,'LT-1');
  assert.deepEqual(r.errors,[]); assert.deepEqual(r.set.map(x=>[g.indexOf(x.row),x.price]),[[2,0.5],[1,0.6]]);
});
test('文字：沒填的略過，不會清掉已填的', () => { const g=priceRows(rows()); assert.deepEqual(readPrices(priceText(g,'LT-1'),g,'LT-1'),{set:[],errors:[]}); });
test('文字：別張訂單整份不收', () => { const g=priceRows(rows()); const r=readPrices(fill(priceText(g,'LT-2'),[1,1,1,1]),g,'LT-1'); assert.equal(r.set.length,0); assert.equal(r.errors[0].why,'po'); });
test('文字：認不出、不是數字、重複不同價都要報', () => {
  const g=priceRows(rows()), L='ACME | 25mm HOOK | A170 BLACK | 5,000 M = ';
  const r=readPrices(`ACME | 99mm HOOK | A170 = 1\n${L}abc\n你好\nACME | 25mm LOOP | A170 BLACK = 1\nACME | 25mm LOOP | A170 BLACK = 2`,g,'LT-1');
  assert.deepEqual(r.errors.map(e=>e.why),['unknown','number','unknown','twice']); assert.equal(r.set.length,0);
});
test('文字：0 不算單價', () => { const g=priceRows(rows()); assert.equal(readPrices('ACME | 25mm HOOK | A170 BLACK = 0',g,'').errors[0].why,'number'); });
