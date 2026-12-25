// 業務填單價：同品牌、同品名、同色號、同單位（轉單另計）是一格
import { typed, round } from './cell.js';

const norm = s => String(s ?? '').trim().replace(/\s+/g, ' ').toUpperCase();
const FACE = { H:'HOOK', L:'LOOP' };

function group(rows) {
  const same = new Map();
  for (const w of rows) for (const i of w.items) {
    const name = i.desc || `${w.mat === 'NY' ? '' : w.mat + ' '}${+i.w}mm ${FACE[i.f]}`;
    const key = JSON.stringify([w.manual ? '*' : norm(w.brand), norm(name), norm(i.code), i.unit, w.from ?? '']);
    if (!same.has(key)) same.set(key, []);
    same.get(key).push({ w, i, name });
  }
  // PI 對同一品項開了兩種單價時要分開，不能用一格蓋掉
  return [...same].flatMap(([key, list]) => {
    const pis = [...new Set(list.map(x => x.i.piPrice).filter(p => p != null))];
    if (pis.length < 2) return [{ key, list, note:'' }];
    return [...new Set(list.map(x => x.i.piPrice ?? null))].map(p => ({ key: `${key}@${p}`, list: list.filter(x => (x.i.piPrice ?? null) === p), note: `PI ${p ?? '-'}` }));
  });
}

export function priceRows(rows) {
  return group(rows).map(({ key, list, note }) => {
    const live = list.filter(x => !x.w.off), { w, i, name } = live[0] ?? list[0];
    return { key, note, manual: !!w.manual, brand: w.brand ?? '', name, color: `${i.code} ${i.color}`.trim(), from: w.from ?? '', unit: i.unit,
      qty: round(live.reduce((a, x) => a + (x.i.m || 0), 0)), price: i.price ?? null, piPrice: i.piPrice ?? null, items: list.map(x => x.i), live: live.length > 0 };
  }).filter(g => g.live);
}

export function applyPrices(rows, prices) {
  for (const { key, list } of group(rows.filter(w => !w.manual))) for (const { i } of list) i.price = prices[key] ?? i.piPrice ?? null;
}

const label = g => [g.brand, g.name, g.color, g.from && `FROM ${g.from}`, g.note].filter(Boolean).join(' | ');

export const priceText = (list, po) => [`PO: ${po || '-'} (USD)`, ...list.map(g => `${label(g)} | ${g.qty.toLocaleString('en-US')} ${g.unit} =${g.price ? ' ' + g.price : ''}`)].join('\n');

export function readPrices(text, list, po) {
  const parts = s => s.split('|').map(norm).filter(Boolean), QTY = /^[\d.,]+ ?(M|Y|PC)$/;
  const found = new Map(), errors = [];
  for (const raw of String(text).split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    const head = /^PO\s*[:：]\s*(\S+)/i.exec(line);
    if (head) {
      if (po && head[1] !== '-' && norm(head[1]) !== norm(po)) return { set:[], errors:[{ why:'po', line: head[1] }] };
      continue;
    }
    const at = Math.max(line.lastIndexOf('='), line.lastIndexOf('＝')), cells = parts(at < 0 ? line : line.slice(0, at));
    const unit = QTY.exec(cells.at(-1) ?? '')?.[1], want = (unit ? cells.slice(0, -1) : cells).join('|');
    const hits = list.filter(g => parts(label(g)).join('|') === want && (!unit || g.unit === unit));
    if (at < 0 || hits.length !== 1) { errors.push({ why:'unknown', line }); continue; }
    const value = line.slice(at + 1).replace(/USD|\$|\/\s*(M|Y|PC)\b/gi, '').trim();
    if (!value) continue;
    const price = typed(value);
    if (!price) { errors.push({ why:'number', line }); continue; }
    if (found.has(hits[0]) && found.get(hits[0]) !== price) { errors.push({ why:'twice', line }); found.set(hits[0], null); continue; }
    found.set(hits[0], price);
  }
  return { set: [...found].filter(x => x[1] != null).map(([row, price]) => ({ row, price })), errors };
}
