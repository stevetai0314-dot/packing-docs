import test from 'node:test';
import assert from 'node:assert/strict';
import { lock, unlock, isLocked, newPassword } from '../src/lock.js';

test('同一個密碼打得開，內容一樣；檔案裡看不到原文', async () => {
  const t=await lock('ACME 單價 0.1175 '.repeat(20000),'K7M4-P2XQ'); assert.ok(isLocked(t)); /* 密文是亂碼，會碰巧拼出短字，要比整段 */ for(const x of ['ACME 單價','0.1175','K7M4-P2XQ','K7M4P2XQ']) assert.ok(!t.includes(x));
  assert.equal(await unlock(t,'K7M4-P2XQ'),'ACME 單價 0.1175 '.repeat(20000)); assert.equal(await unlock(t,' k7m4p2xq '),'ACME 單價 0.1175 '.repeat(20000));
});
test('密碼錯、檔案被改過，都打不開', async () => {
  const t=await lock('x','abc12345'); assert.equal(await unlock(t,'abc12346'),null);
  const j=JSON.parse(t); j.data=(j.data[0]==='A'?'B':'A')+j.data.slice(1); assert.equal(await unlock(JSON.stringify(j),'abc12345'),null);
});
test('同內容同密碼，每次存出來不同', async () => assert.notEqual(await lock('x','abc12345'),await lock('x','abc12345')));
test('不是加密檔', () => { for(const t of ['','{}','null','{"type":"packing-docs-order"}']) assert.equal(isLocked(t),false); });
test('產生的密碼好念、不重複', () => { const a=new Set(Array.from({length:200},newPassword)); assert.equal(a.size,200); for(const p of a) assert.match(p,/^[2-9A-HJKMNP-Z]{4}-[2-9A-HJKMNP-Z]{4}$/); });
