// 把裝箱列整理成可以對照的品項清單：業務確認、和業務最後文件對照都用這份
import { round } from './cell.js';

const norm = s => String(s ?? '').trim().replace(/\s+/g, ' ').toUpperCase();

export function snapshot(rows) {
  const all = new Map();
  for (const w of rows) {
    if (w.off) continue;
    for (const i of w.items) {
      const name = i.desc || `${w.mat === 'NY' ? '' : w.mat + ' '}${+i.w}mm ${i.f === 'H' ? 'HOOK' : 'LOOP'}`;
      const key = JSON.stringify([w.manual ? '*' : norm(w.brand), norm(name), norm(i.code), w.from ?? '']);
      const x = all.get(key) ?? { key, label: [w.brand, name, i.code, w.from && `FROM ${w.from}`].filter(Boolean).join(' '), unit: i.unit ?? null, qty:0, ctn:0, nw:0, gw:0, price:[] };
      const c = w.ctn || 0;
      x.qty = round(x.qty + (i.m || 0)); x.ctn = round(x.ctn + c); x.nw = round(x.nw + c * (w.nw || 0)); x.gw = round(x.gw + c * (w.gw || 0));
      const p = i.price || null;
      if (!x.price.includes(p)) x.price = [...x.price, p].sort((a, b) => a - b);
      all.set(key, x);
    }
  }
  return [...all.values()];
}

// price / weight = false：那一項不比
export function diffSnap(mine, theirs, { price = true, weight = true } = {}) {
  const other = new Map(theirs.map(x => [x.key, x])), out = [], near = (a, b) => Math.abs(a - b) <= 0.01;
  for (const a of mine) {
    const b = other.get(a.key);
    if (!b) { out.push({ side:'mine', item: a, fields: [] }); continue; }
    other.delete(a.key);
    const fields = ['qty', 'ctn', ...(weight ? ['nw', 'gw'] : [])].filter(k => !near(a[k], b[k])).map(id => ({ id, mine: a[id], theirs: b[id] }));
    if (a.unit && b.unit && a.unit !== b.unit) fields.push({ id:'unit', mine: a.unit, theirs: b.unit });
    if (price && JSON.stringify(a.price) !== JSON.stringify(b.price)) fields.push({ id:'price', mine: a.price.map(p => p ?? '-').join('/'), theirs: b.price.map(p => p ?? '-').join('/') });
    if (fields.length) out.push({ side:'both', item: a, fields });
  }
  return [...out, ...[...other.values()].map(item => ({ side:'theirs', item, fields: [] }))];
}
