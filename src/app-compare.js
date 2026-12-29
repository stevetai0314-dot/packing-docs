// 比對結果與現有裝箱程式之間的轉接，不碰畫面
import { compare } from './compare.js';

const name = s => String(s ?? '').trim().replace(/\s+/g, ' ').toUpperCase();
const buildable = i => i.spec.kind !== 'processed' && i.spec.mm != null && !!i.spec.face;

// 目前只有「以米計價的一般帶」能產生文件；加工品另外走手動列
export function canGenerate(all) {
  const items = all.filter(i => i.spec.kind !== 'processed');
  if (items.some(i => i.unit !== 'M')) return { ok:false, reason:'unit' };
  if (items.some(i => i.spec.kind !== 'std')) return { ok:false, reason:'kind' };
  return { ok:true, reason:null };
}

export function differences(items, rows) {
  const r = compare(items, rows), seen = {};
  const key = (group, item, row) => {
    const k = JSON.stringify([group, item && [item.desc, item.colorCode, item.qty, item.ctn, item.from], row && [row.partNo, row.colorCode, row.rollLen, row.rolls, row.ctn]]);
    seen[k] = (seen[k] ?? 0) + 1;
    return `${k}#${seen[k]}`;
  };
  const groups = [
    { id:'size', list: r.sizeDiff.map(({ item, row }) => ({ item, row, key: key('size', item, row) })) },
    { id:'pi', list: r.onlyPI.map(item => ({ item, key: key('pi', item) })) },
    { id:'query', list: r.onlyQuery.map(row => ({ row, key: key('query', null, row) })) },
  ];
  return { matched: r.matched.length, groups, keys: groups.flatMap(g => g.list.map(x => x.key)) };
}

export const forBuild = items => items.filter(buildable).map((i, ord) => ({
  ord, head: i.brandHead, brand: /["“](.+?)["”]/.exec(i.brandHead)?.[1].trim() ?? '',
  mat: i.spec.tn || (i.brandHead && !/NYLON|\bNY\b/i.test(i.brandHead)) ? 'TN' : 'NY',
  sec: i.sec || i.spec.face, w: String(i.spec.mm), f: i.spec.face, code: i.colorCode, color: i.colorName,
  m: i.qty, unit: i.unit, ctn: i.ctn, price: i.price, from: i.from,
}));

/* ---------- 手動新增的品項（加工品、加工帶） ---------- */
export const manualRow = (x, piDesc = x.desc) => ({
  manual: true, piDesc, brand:'', mat:'NY', sec:'X', from:'', start:null, gap:'', off:false, ctn: x.ctn, nw: x.nw, gw: x.gw,
  items: [{ w:'', f:'', desc: x.desc, partNo: x.partNo, cus: x.cus, code: x.code, color: x.color, m: x.qty, unit: x.unit, price: x.price, head: x.head || 'PROCESSED ITEMS', ord:null }],
});

export const place = (rows, manual) => [...rows.filter(w => !w.from), ...manual, ...rows.filter(w => w.from)];

// 一筆手動列只抵一筆同名的
function claim(names, rows) {
  const left = rows.filter(w => w.manual);
  return names.map(n => { const i = left.findIndex(w => name(w.piDesc) === name(n)); return i < 0 ? null : left.splice(i, 1)[0]; });
}

// 快速帶不是加工品，標題用 PI 上的（去掉括號裡的包裝說明）
const quickHead = i => /QUICK\s*LOOP/i.test(i.desc) ? i.heading.replace(/\s*\(.*$/, '') : '';

// PI 上的加工品還沒有對應手動列的，先帶一列出來，重量和料號由同事填
export function missingManual(raw, rows) {
  const items = raw.filter(i => i.spec.kind === 'processed'), got = claim(items.map(i => i.desc), rows);
  return items.filter((_, k) => !got[k]).map(i => manualRow({ desc:i.desc, partNo:'', cus:'', code:i.colorCode, color:i.colorName, qty:i.qty, unit:i.unit, ctn:i.ctn, nw:null, gw:null, price:i.price, head: quickHead(i) }));
}

export function unresolved(odd, rows) {
  const got = claim(odd.map(s => s.replace(/ \([^()]*\)$/, '')), rows);
  return odd.filter((_, k) => !got[k]);
}

// 比對用的品項：PI 的加工品補上料號，PI 沒有的手動品項也加進來
export function withManual(raw, rows) {
  const hard = raw.filter(i => !buildable(i)), got = claim(hard.map(i => i.desc), rows), used = new Set(got.filter(Boolean));
  return [
    ...raw.map(i => { const w = got[hard.indexOf(i)]; return w ? { ...i, partNo: w.items[0].partNo } : i; }),
    ...rows.filter(w => w.manual && !used.has(w)).map(w => { const i = w.items[0]; return { desc:i.desc, heading:'', spec:{ mm:null, face:null, kind:'processed', tn:false }, colorCode:i.code, colorName:i.color, custCode:'', qty:i.m, unit:i.unit, ctn:w.ctn, price:i.price, from:'', partNo:i.partNo, manual:true }; }),
  ];
}

/* ---------- 棧板格式的 PCL ---------- */
export function palletRows(pcl) {
  let next = 1;
  return pcl.items.map(i => {
    const w = { ...manualRow({ ...i, partNo:'', cus:'', qty:i.m, price:null }), plt: true, start: i.from === next ? null : i.from };
    next = i.to + 1;
    return w;
  });
}

// PCL 的列對回 PI：同寬度、同色號才算。回傳 PI 有、PCL 沒有的品項
export function adoptPI(rows, raw) {
  const mm = s => +(/(\d+(?:\.\d+)?)\s*MM/i.exec(s)?.[1] ?? NaN), left = [...raw];
  for (const w of rows) {
    if (!w.plt) continue;
    const i = w.items[0], k = left.findIndex(p => mm(p.desc) === mm(i.desc) && name(p.colorCode) === name(i.code) && p.unit === i.unit);
    if (k < 0) continue;
    const [p] = left.splice(k, 1);
    if (name(p.desc) === name(i.desc)) i.desc = p.desc;
    w.piDesc = p.desc; i.piPrice = p.price || null; i.price ??= i.piPrice;
  }
  return left;
}
