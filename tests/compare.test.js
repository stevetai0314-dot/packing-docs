import test from 'node:test';
import assert from 'node:assert/strict';
import { compare } from '../src/compare.js';
import { parseDescription, parsePartNo } from '../src/partno.js';

const pi=(desc,colorCode,qty,ctn,more={})=>({desc,heading:'',spec:parseDescription(desc,''),colorCode,colorName:'',custCode:'',qty,unit:'M',ctn,price:1,from:'',...more});
const q=(partNo,colorCode,rollLen,rolls,ctn)=>({partNo,spec:parsePartNo(partNo),colorCode,rollLen,rolls,ctn});
const count=r=>[r.matched.length,r.sizeDiff.length,r.onlyPI.length,r.onlyQuery.length];

test('全部相符', () => assert.deepEqual(count(compare([pi('25mm HOOK','A170',8500,10)],[q('C0250A1NNN1','a170',27.5,340,10)])),[1,0,0,0]));
test('總箱數相同仍列出換貨', () => {
  const r=compare([pi('50mm HOOK','0840',11000,20)],[q('C1020A1NNN1','B160',27.5,200,20)]);
  assert.equal(r.onlyPI.length,1); assert.equal(r.onlyQuery.length,1);
});
test('只有尺寸不同，歸為尺寸不符', () => {
  const r=compare([pi('1" HOOK','A990',8000,32,{unit:'Y'})],[q('C1020A1NNN1','A990',50,160,32)]);
  assert.equal(r.sizeDiff.length,1); assert.equal(r.onlyPI.length,0);
});
test('兩筆相同品項要各配一筆', () => {
  const r=compare([pi('25mm HOOK','A170',8500,10),pi('25mm HOOK','A170',8500,10)],[q('C0250A1NNN1','A170',27.5,340,10),q('C0250A1NNN1','A170',27.5,340,10)]);
  assert.equal(r.matched.length,2);
});
test('兩筆相同但查詢單只有一筆：轉單的那筆列為差異', () => {
  const r=compare([pi('50mm HOOK','0840',11000,20,{from:'429'}),pi('50mm HOOK','0840',11000,20)],[q('C0500A1NNN1','0840',27.5,440,20)]);
  assert.deepEqual(count(r),[1,0,1,0]); assert.equal(r.onlyPI[0].from,'429');
});
test('面別、色號、數量、箱數任一不同都不算相符', () => {
  const p=[pi('25mm HOOK','0840',8500,10)];
  for(const x of [q('C0250B1NNN1','0840',27.5,340,10),q('C0250A1NNN1','840',27.5,340,10),q('C0250A1NNN1','0840',27.5,341,10),q('C0250A1NNN1','0840',27.5,340,11)]) assert.deepEqual(count(compare(p,[x])),[0,0,1,1]);
});
test('PI 沒寫箱數，不可當成相符', () => assert.deepEqual(count(compare([pi('25mm HOOK','A170',8500,null)],[q('C0250A1NNN1','A170',27.5,340,10)])),[0,0,1,1]));
test('加工品留在兩邊', () => assert.deepEqual(count(compare([pi('BLACK STRAP','',5000,2,{unit:'PC'})],[q('PSCNV1','',0,5000,2)])),[0,0,1,1]));
