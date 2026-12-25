import test from 'node:test';
import assert from 'node:assert/strict';
import { parsePartNo, parseDescription } from '../src/partno.js';

const s=(mm,face,kind='std',tn=false)=>({mm,face,kind,tn});
for (const [code,want] of [
  ['C0250A1NNN1',s(25,'H')], ['C0125B1NNN1',s(12.5,'L')], ['C0500A4NNN1',s(50,'H','soft')],
  ['C0250B2NNN1',s(25,'L','unloop')], ['C0250C2NNN1',s(25,'X','mixed')], ['C0320AANNN1',s(32,'H','std',true)],
  ['C1502BANNN9',s(150,'L','unslit',true)], ['C0380B1FNN1',s(38,'L','fr')], ['C0250A1N9S1023524',s(25,'H','ps')],
  ['C0250A1NNNX',s(25,'H')], ['C0250A1NNNH',s(25,'H')],
  ['PSCNV030000860235',null],
  // 認不出的面別、帶種，或兩種特殊規格疊在一起：不猜，交給人看
  ['C0250Z9NNN1',null], ['C0250A1ZZZ1',null], ['C0500A4N9S1048024',null], ['',null],
]) test('料號 '+code,()=>assert.deepEqual(parsePartNo(code),want));

for (const [text,head,want] of [
  ['32mm HOOK','100% NYLON',s(32,'H')], ['50mm SOFT HOOK','',s(50,'H','soft')], ['25mm UN LOOP','',s(25,'L','unloop')],
  ['25mm H&L MIXED','',s(25,'X','mixed')], ['38mm TN LOOP','REGULAR TN TAPE -25M/R',s(38,'L','std',true)],
  ['32mm LOOP','REGULAR TN TAPE -25M/R',s(32,'L','std',true)],
  ['UNSLIT TAPE- 100X1 + 25X1 NY LOOP','NY TAPE - 225M/R',s(127,'L','unslit')],
  ['UNSLIT TAPE- 50X3 TN HOOK','TN TAPE -225M/R',s(150,'H','unslit',true)],
  ['1.5"  LOOP STD BLACK','',s(38,'L')], ['3/4" BLACK HOOK SQ','',s(20,'H')], ['1 1/2" BLACK LOOP SQ','',s(38,'L')],
  ['2" BLACK SQ FLAME RETARDANT LOOP','',s(50,'L','fr')], ['1" HOOK RBPS BLACK AD-D91','',s(25,'H','ps')],
  ['2" BLACK HOOK PS','',s(50,'H','ps')], ['1.25" x 11.25" BLACK STRAP','',s(null,null,'processed')],
  ['1x18in Strap w/grommet','PROCESSED ITEMS',s(null,null,'processed')],
  ['7" HOOK','',s(null,'H')],
  ['25mm HOK','',s(25,null)], ['2" SOFT HOOK PS','',s(null,'H','ps')],
]) test('品名 '+text,()=>assert.deepEqual(parseDescription(text,head),want));
