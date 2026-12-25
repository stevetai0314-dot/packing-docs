// 箱號與短出
import { round } from './cell.js';

// 每列加上 s~e（箱號）、rs（扣短出前的起始箱號）、skip（前面的空號）、shortGap（短出留下的空號）
export function numbered(rows) {
  let n = 1;
  return rows.map(w => {
    const short = w.short || 0, rs = w.start ?? (w.from ? null : n);
    const s = rs == null ? null : rs + (w.front ? short : 0), e = s != null && w.ctn ? s + w.ctn - 1 : null;
    const skip = !w.from && rs > n ? [n, rs - 1] : null;
    const shortGap = short && e != null ? (w.front ? [rs, s - 1] : [e + 1, e + short]) : null;
    if (!w.from && e != null) n = Math.max(e, shortGap?.[1] ?? 0) + 1;
    return { ...w, rs, s, e, skip, shortGap };
  });
}

// 短出 n 箱：米數按箱數比例扣，箱號留空號。n = 0 還原。整列都沒出請用「延後」
export function setShort(w, n, front = false) {
  const full = w.full ?? { ctn: w.ctn, m: w.items.map(i => i.m) };
  if (!Number.isInteger(n) || n < 0 || !(n < full.ctn)) return false;
  w.ctn = round(full.ctn - n);
  w.items.forEach((i, k) => { i.m = round(full.m[k] * w.ctn / full.ctn); });
  if (n) Object.assign(w, { full, short: n, front });
  else for (const k of ['full', 'short', 'front']) delete w[k];
  return true;
}
