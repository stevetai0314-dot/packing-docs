import test from 'node:test';
import assert from 'node:assert/strict';
import { snapshot, diffSnap } from '../src/snapshot.js';
import { numbered, setShort } from '../src/numbering.js';

const it=(w,f,code,m,price=0.1)=>({w,f,code,color:'',m,unit:'M',price});
const row=(items,ctn,more={})=>({brand:'ACME',mat:'NY',sec:'H',from:'',start:null,gap:'',off:false,ctn,nw:10,gw:12,items,...more});
const rows=()=>[row([it('25','H','A1',1000)],10),row([it('50','H','B1',2000)],20),row([it('38','L','C1',500)],5)];
const both=(a,b,o)=>diffSnap(snapshot(a),snapshot(b),o);

test('一樣就沒有差異；拆成兩列、品牌大小寫不影響', () => {
  assert.deepEqual(both(rows(),rows()),[]);
  const r=rows(); r[1].ctn=12; r[1].items[0].m=1200; r.push(row([it('50','H','b1',800)],8,{brand:'Acme'})); assert.deepEqual(both(r,rows()),[]);
});
test('數量、箱數、單價不同都列出', () => {
  const r=rows(); r[0].items[0].m=900; r[0].ctn=9; r[2].items[0].price=0.2; const d=both(r,rows());
  assert.deepEqual(d.map(x=>x.fields.map(f=>f.id)),[['qty','ctn','nw','gw'],['price']]); assert.deepEqual([d[0].fields[0].mine,d[0].fields[0].theirs],[900,1000]);
});
test('多的、少的品項', () => { const r=rows(); r.pop(); assert.deepEqual(both(r,rows()).map(d=>d.side),['theirs']); assert.deepEqual(both(rows(),r).map(d=>d.side),['mine']); });
test('延後的不算', () => { const r=rows(); r[2].off=true; assert.equal(both(r,rows()).length,1); });
test('業務文件沒有單價：不比單價', () => { const r=rows(); for(const w of r)w.items[0].price=null; assert.equal(both(rows(),r).length,3); assert.deepEqual(both(rows(),r,{price:false}),[]); });
test('業務確認只看數量、箱數、單價，改重量不取消', () => { const r=rows(); r[0].nw=11; assert.equal(both(r,rows()).length,1); assert.deepEqual(both(r,rows(),{weight:false}),[]); });
test('加工品：PCL 沒寫單位就不比單位', () => {
  const m=u=>({manual:true,from:'',off:false,ctn:2,nw:9,gw:11,items:[{desc:'BLACK  STRAP',code:'',color:'',m:5000,unit:u,price:0.5}]});
  assert.deepEqual(both([m('PC')],[m(null)]),[]); assert.equal(both([m('PC')],[m('M')]).length,1);
});

test('箱號：原本的接續、延後、轉單不變', () => {
  const r=rows(); r.push(row([it('50','H','B1',100)],2,{from:'9',start:7})); assert.deepEqual(numbered(r).map(w=>[w.s,w.e]),[[1,10],[11,30],[31,35],[7,8]]);
  r[2].start=40; assert.deepEqual(numbered(r)[2].skip,[31,39]);
});
test('短出從後面扣，留空號，後面不重編', () => {
  const r=rows(); setShort(r[1],5); const n=numbered(r);
  assert.equal(r[1].ctn,15); assert.equal(r[1].items[0].m,1500); assert.deepEqual([n[1].s,n[1].e,n[1].shortGap],[11,25,[26,30]]); assert.deepEqual([n[2].s,n[2].skip],[31,null]);
});
test('短出從前面扣', () => { const r=rows(); setShort(r[1],5,true); const n=numbered(r); assert.deepEqual([n[1].s,n[1].e,n[1].shortGap],[16,30,[11,15]]); assert.equal(n[2].s,31); });
test('改短出箱數從原數量重算；改成 0 完全還原', () => { const r=rows(); setShort(r[1],5); setShort(r[1],3); assert.equal(r[1].items[0].m,1700); setShort(r[1],0); assert.deepEqual(r,rows()); });
test('配裝兩面一起扣', () => { const w=row([it('25','H','A',525),it('25','L','A',525)],3); setShort(w,1); assert.deepEqual(w.items.map(i=>i.m),[350,350]); });
test('短出箱數不合理就不動', () => { for(const n of [20,21,-1,1.5,NaN]){ const r=rows(); assert.equal(setShort(r[1],n),false); assert.deepEqual(r,rows()); } });
