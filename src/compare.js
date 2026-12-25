import { qtyOf } from './query.js';

const near = (a, b) => a != null && b != null && Math.abs(a - b) <= 0.01;
const samePack = (i, r) => i.spec.kind !== 'processed' && r.spec && i.spec.face === r.spec.face && i.spec.kind === r.spec.kind && i.spec.tn === r.spec.tn
  && i.colorCode.toUpperCase() === r.colorCode.toUpperCase() && near(i.qty, qtyOf(r, i.unit)) && near(i.ctn, r.ctn);

export function compare(items, rows) {
  const pairs = new Map(), used = new Set();
  // 自己訂單的先配；同樣兩筆只配到一筆時，留下的會是轉單那筆
  const order = [...items.filter(i => !i.from), ...items.filter(i => i.from)];
  const pass = ok => order.forEach(item => {
    if (pairs.has(item)) return;
    const row = rows.find(r => !used.has(r) && ok(item, r));
    if (row) { used.add(row); pairs.set(item, row); }
  });
  // 加工品沒有尺寸可比，靠同事填的料號
  pass((i, r) => !!i.partNo && i.partNo.toUpperCase() === r.partNo.toUpperCase() && near(i.qty, qtyOf(r, i.unit)) && near(i.ctn, r.ctn)
    && (!i.colorCode || !r.colorCode || i.spec.kind === 'processed' && !i.manual || i.colorCode.toUpperCase() === r.colorCode.toUpperCase()));
  pass((i, r) => samePack(i, r) && i.spec.mm != null && near(i.spec.mm, r.spec.mm));
  const exact = new Set(pairs.keys());
  pass(samePack);
  const list = keep => items.filter(keep).map(item => ({ item, row: pairs.get(item) }));
  return {
    matched: list(i => exact.has(i)), sizeDiff: list(i => pairs.has(i) && !exact.has(i)),
    onlyPI: items.filter(i => !pairs.has(i)), onlyQuery: rows.filter(r => !used.has(r)),
  };
}
