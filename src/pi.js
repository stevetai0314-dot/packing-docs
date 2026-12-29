import { txt, num, round } from './cell.js';
import { parseDescription } from './partno.js';
import { sayAmount } from './say.js';

const UNIT = { M:'M', MTR:'M', MTRS:'M', Y:'Y', YD:'Y', YDS:'Y', PC:'PC', PCS:'PC' };
const MONTH = 'JANFEBMARAPRMAYJUNJULAUGSEPOCTNOVDEC';
const section = s => /TAPE/i.test(s) ? '' : /HOOK\s*&\s*LOOP\s*$/i.test(s) ? 'HL' : /^HOOK\s*ONLY/i.test(s) ? 'H' : /^LOOP\s*ONLY/i.test(s) ? 'L' : '';

function columns(row) {
  const at = re => row.findIndex(v => re.test(txt(v)));
  const c = { desc:at(/^DESCRIPTION/i), qty:at(/^QUANTITY/i), ctn:at(/^CTNS?/i), price:at(/^UNIT\s+PRICE/i), amount:at(/^AMOUNT/i), code:at(/^CODE\s*NO/i), po:at(/^PO\s*NO/i) };
  return c.desc >= 0 && c.qty >= 0 && c.price >= 0 ? c : null;
}

function readHeader(rows, end) {
  const h = { pino:'', po:'', buyer:'', a1:'', a2:'', pay:'', pdate:'' };
  for (let r = 0; r < end; r++) (rows[r] ?? []).forEach((v, c) => {
    const s = txt(v), right = () => rows[r].slice(c + 1, c + 4).map(txt).find(Boolean) ?? '';
    if (/^P\/I\s*NO/i.test(s)) h.pino = right();
    else if (/^P\/O\s*NO/i.test(s)) h.po = right();
    else if (/^MESSERS/i.test(s)) { h.buyer = right(); h.a1 = txt(rows[r + 1]?.[c + 1]); h.a2 = txt(rows[r + 2]?.[c + 1]); }
    else if (/^DELIVER TO/i.test(s)) h.to = right();
    else if (/^PAYMENT/i.test(s)) h.pay = right();
    else if (/^DELIVERY/i.test(s)) {
      const m = /([A-Z]{3})[A-Z]*\.?\s*(\d{1,2})\w*,?\s*(\d{4})/i.exec(right()), i = m ? MONTH.indexOf(m[1].toUpperCase()) : -1;
      if (i >= 0 && i % 3 === 0) h.pdate = `${m[3]}/${String(i / 3 + 1).padStart(2, '0')}/${m[2].padStart(2, '0')}`;
    }
  });
  return h;
}

function readSheet(rows) {
  const start = rows.findIndex(r => r && columns(r));
  if (start < 0) return null;
  const col = columns(rows[start]), items = [], odd = [], weighed = [];
  let heading = '', brandHead = '', sec = '', stated = null, grand = null;
  for (const R of rows.slice(start + 1)) {
    if (!R) continue;
    const desc = txt(R[col.desc]), qty = num(R[col.qty]);
    if (/^SAY TOTAL|^REMARK|^U\.?S\.? DOLLARS/i.test(desc)) break;
    if (R.some(v => /^(SUB-?|GRAND )?TOTAL/i.test(txt(v)))) {
      if (col.amount >= 0) grand = num(R[col.amount]) ?? grand;
      if (!stated && qty != null) stated = { qty, ctn: col.ctn < 0 ? null : num(R[col.ctn]), amount: col.amount < 0 ? null : num(R[col.amount]) };
      continue;
    }
    if (!desc) continue;
    if (!(qty > 0)) {
      if (section(desc)) sec = section(desc);
      else { heading = desc; if (/["“].+["”]/.test(desc)) { brandHead = desc; sec = ''; } }
      continue;
    }
    const rawUnit = txt(R[col.qty + 1]).toUpperCase().replace(/\.$/, ''), unit = UNIT[rawUnit];
    if (!unit) { (/^KGS?$/.test(rawUnit) ? weighed : odd).push(`${desc} (${rawUnit || '?'})`); continue; }
    const spec = parseDescription(desc, heading), po = col.po < 0 ? '' : txt(R[col.po]);
    items.push({
      desc, heading, spec, colorCode: txt(R[col.desc + 2]), colorName: txt(R[col.desc + 3]), custCode: col.code < 0 ? '' : txt(R[col.code]),
      qty, unit, ctn: col.ctn < 0 ? null : num(R[col.ctn]), price: num(R[col.price]) ?? 0, from: /from\s*(\S+)/i.exec(po)?.[1] ?? '',
      brandHead, sec: sec || spec.face || '',
    });
  }
  if (items.length) odd.push(...weighed); // 整張都是 KG 才是合計表；混在品項裡的要報出來
  const said = sayAmount(rows.slice(start + 1).flatMap(R => R ?? []).map(txt).find(v => /^\(?SAY TOTAL.*DOLLARS/i.test(v)));
  return items.length || odd.length ? { said, grand, header: readHeader(rows, start), items, odd, stated } : null;
}

const same = i => JSON.stringify([i.desc, i.colorCode, i.qty, i.unit, i.price]);

// 第一張是否已經包含其他張的每一筆（逐筆扣除，不是去重）
function firstHasAll([first, ...rest]) {
  const left = new Map();
  for (const i of first.items) left.set(same(i), (left.get(same(i)) ?? 0) + 1);
  return rest.every(s => !s.odd.length && s.items.every(i => { const n = left.get(same(i)) ?? 0; left.set(same(i), n - 1); return n > 0; }));
}

export function readPI(sheets) {
  const all = sheets.filter(s => !s.hidden).map(s => readSheet(s.rows)).filter(Boolean);
  const used = all.length > 1 && firstHasAll(all) ? [all[0]] : all;
  const items = used.flatMap(s => s.items), qty = {};
  let ctn = 0, amount = 0;
  for (const i of items) { qty[i.unit] = round((qty[i.unit] ?? 0) + i.qty); ctn += i.ctn ?? 0; amount += i.qty * i.price; }
  const list = k => [...new Set(used.map(s => s.header[k]).filter(Boolean))];
  const sum = k => used.length && used.every(s => s.stated?.[k] != null) ? round(used.reduce((a, s) => a + s.stated[k], 0)) : null;
  return {
    piNos: list('pino'), items, totals: { qty, ctn: round(ctn), amount: round(amount) },
    unknown: [...used.flatMap(s => s.odd), ...items.filter(i => i.spec.kind !== 'processed' && (i.spec.mm == null || !i.spec.face)).map(i => i.desc)],
    header: used[0] ? { ...used[0].header, pino: list('pino').join(', '), po: list('po').join(', ') } : null,
    sayBad: used.filter(s => s.said != null && s.grand != null && Math.abs(s.said - s.grand) > .015).map(s => ({ said: s.said, total: round(s.grand, 2) })),
    stated: { qty: sum('qty'), ctn: sum('ctn'), amount: sum('amount') },
  };
}
