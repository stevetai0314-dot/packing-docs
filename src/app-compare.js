// 比對結果與現有裝箱程式之間的轉接，不碰畫面
import { compare } from './compare.js';

// 目前只有「以米計價的一般帶」能產生文件
export function canGenerate(items) {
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

export const forBuild = items => items.filter(i => i.spec.mm != null && i.spec.face).map((i, ord) => ({
  ord, head: i.brandHead, brand: /["“](.+?)["”]/.exec(i.brandHead)?.[1].trim() ?? '',
  mat: i.spec.tn || (i.brandHead && !/NYLON|\bNY\b/i.test(i.brandHead)) ? 'TN' : 'NY',
  sec: i.sec || i.spec.face, w: String(i.spec.mm), f: i.spec.face, code: i.colorCode, color: i.colorName,
  m: i.qty, unit: i.unit, ctn: i.ctn, price: i.price, from: i.from,
}));
