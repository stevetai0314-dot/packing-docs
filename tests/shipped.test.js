import test from 'node:test';
import assert from 'node:assert/strict';
import { shippedDiff } from '../src/shipped.js';

const P=(w,f,code,m)=>({brand:'ACME',mat:'NY',w,f,code,m,unit:'M'});
const row=(items,more={})=>({brand:'Acme',mat:'NY',off:false,items,...more}), it=(w,f,code,m)=>({w,f,code,m,unit:'M'});
const strap={desc:'BLACK STRAP',colorCode:'',unit:'PC',qty:100,spec:{kind:'processed',mm:null,face:null}};
const pi={items:[P('25','H','A1',1000),P('50','L','B1',2000)],raw:[strap]};
const man=m=>({manual:true,piDesc:'BLACK STRAP',brand:'',mat:'NY',off:false,items:[{desc:'改過的名稱',code:'',m,unit:'PC'}]});
const n=d=>[d.same,d.changed.length,d.missing.length,d.added.length];

test('全部一樣；拆成幾列、別單轉來的合在一起算', () => assert.deepEqual(n(shippedDiff(pi,[row([it('25','H','a1',600)]),row([it('25','H','A1',400)],{from:'9'}),row([it('50','L','B1',2000)]),man(100)])),[3,0,0,0]));
test('一多一少、總數一樣也看得出來', () => { const d=shippedDiff(pi,[row([it('25','H','A1',1500)]),row([it('50','L','B1',1500)]),man(100)]); assert.deepEqual(n(d),[1,2,0,0]); assert.deepEqual(d.changed.map(x=>[x.pi,x.out]),[[1000,1500],[2000,1500]]); });
test('沒出、延後、補加的貨', () => { const d=shippedDiff(pi,[row([it('25','H','A1',1000)]),row([it('50','L','B1',2000)],{off:true}),row([it('38','H','C1',50)])]); assert.deepEqual(n(d),[1,0,2,1]); assert.equal(d.added[0].label,'Acme 38mm HOOK C1'); });
