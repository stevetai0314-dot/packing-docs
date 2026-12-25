import test from 'node:test';
import assert from 'node:assert/strict';
import { packOrder, openOrder, mergeProfile } from '../src/handoff.js';

const order=()=>({cust:'ACME',pi:null,query:null,ack:['k'],prices:{a:0.1},pclOdd:[],src:'pcl',pclPo:'LT-1',files:[],ship:{po:'LT-1',pino:'',buyer:'ACME CO'},
  rows:[{brand:'ACME',mat:'NY',sec:'H',from:'',start:null,ctn:2,nw:9,gw:10,gap:'',off:false,items:[{w:'25',f:'H',code:'A1',color:'',m:100,unit:'M',price:0.1,piPrice:null}]}]});
const text=(o=order(),p={rep:'X',spec:{}})=>JSON.stringify(packOrder(o,p,'1.4',new Date('2026-12-25T07:00:00Z')));

test('存檔再打開，整單進度一樣', () => { const r=openOrder(text()); assert.deepEqual(r.order,order()); assert.equal(r.profile.rep,'X'); assert.equal(r.savedAt,'2026-12-25T07:00:00.000Z'); });
test('設定檔、壞檔、別的 json 都不收', () => { for(const t of ['{"version":"1.1","profiles":{}}','不是 json','null','[]','{"type":"packing-docs-order"}']) assert.equal(openOrder(t),null,t); });
test('裝箱列缺品項、單位不對就不收', () => {
  const a=order(); delete a.rows[0].items; assert.equal(openOrder(text(a)),null);
  const b=order(); b.rows[0].items[0].unit='ROLL'; assert.equal(openOrder(text(b)),null);
});
test('數字欄位被塞文字時清掉，不帶進畫面', () => {
  const o=order(); o.rows[0].items[0].price='<img src=x>'; o.rows[0].start='<b>'; o.rows[0].nw='9.5'; o.prices.b='x'; o.prices.a='0.2';
  const r=openOrder(text(o)).order; assert.equal(r.rows[0].items[0].price,null); assert.equal(r.rows[0].start,null); assert.equal(r.rows[0].nw,9.5); assert.deepEqual(r.prices,{a:0.2});
});
test('客戶固定資料：交接檔有寫的為準，空白不蓋掉本機的', () => {
  assert.deepEqual(mergeProfile({rep:'舊',pay:'T/T',spec:{a:[1,2,3],b:[1,1,1]}},{rep:'新',pay:'',spec:{a:[4,5,6],c:['x',1,2]}}),{rep:'新',pay:'T/T',spec:{a:[4,5,6],b:[1,1,1]}});
  assert.deepEqual(mergeProfile(undefined,{rep:'新',spec:{}}),{rep:'新',spec:{}});
});
test('短出、業務確認跟著交接檔走；壞的內容清掉', () => {
  const o=order(); Object.assign(o.rows[0],{ctn:1,short:1,front:false,full:{ctn:2,m:[200]}}); o.confirm={name:'A',at:'2026-12-25T07:00:00.000Z',po:'LT-1',snap:[]}; o.check=null;
  assert.deepEqual(openOrder(text(o)).order,o);
  o.rows[0].full={ctn:'x'}; o.confirm={name:'A'}; const r=openOrder(text(o)).order; assert.equal(r.rows[0].short,undefined); assert.equal(r.confirm,null);
});
