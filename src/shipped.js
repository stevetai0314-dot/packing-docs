// PI 和這次實際出貨逐項對照。只給人看，不擋下載：最後出貨本來就可能和 PI 不同
import { round } from './cell.js';

const norm = s => String(s ?? '').trim().replace(/\s+/g, ' ').toUpperCase();
const FACE = { H:'HOOK', L:'LOOP' };

// pi = { raw, items }：raw 是 PI 全部品項，items 是轉成裝箱格式的一般帶
export function shippedDiff(pi, rows) {
  const all = new Map(), add = (side, brand, name, code, unit, qty, ctn) => {
    const key = JSON.stringify([norm(brand), norm(name), norm(code), unit]);
    const x = all.get(key) ?? { label: [brand, name, code].filter(Boolean).join(' '), unit, pi: 0, out: 0, inPI: false, inOut: false };
    x[side] = round(x[side] + (qty || 0)); x[side === 'pi' ? 'inPI' : 'inOut'] = true;
    all.set(key, x);
  };
  const tape = i => `${i.mat === 'NY' || !i.mat ? '' : i.mat + ' '}${+i.w}mm ${FACE[i.f]}`;
  for (const i of pi.items) add('pi', i.brand, tape(i), i.code, i.unit, i.m);
  for (const i of pi.raw) if (i.spec.kind === 'processed' || i.spec.mm == null || !i.spec.face) add('pi', '', i.desc, i.colorCode, i.unit, i.qty);
  for (const w of rows) if (!w.off) for (const i of w.items)
    add('out', w.manual ? '' : w.brand, w.manual ? w.piDesc || i.desc : tape({ ...i, mat: w.mat }), i.code, i.unit, i.m);
  const list = [...all.values()], pick = f => list.filter(f);
  return {
    same: pick(x => x.inPI && x.inOut && Math.abs(x.pi - x.out) <= .01).length,
    changed: pick(x => x.inPI && x.inOut && Math.abs(x.pi - x.out) > .01),
    missing: pick(x => x.inPI && !x.inOut), added: pick(x => !x.inPI),
  };
}
