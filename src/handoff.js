// 交接檔：把一張單的全部進度交給下一位同事。含單價和客戶資料，只能私下傳
const TYPE = 'packing-docs-order';
const n = v => v == null || v === '' || !Number.isFinite(+v) ? null : +v;
const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v);

export const packOrder = (order, profile, version, now = new Date()) => ({ type: TYPE, version, savedAt: now.toISOString(), order, profile });

// 不是交接檔或內容不完整時回傳 null；數字欄位只收數字
export function openOrder(text) {
  let j;
  try { j = JSON.parse(text); } catch { return null; }
  const o = j?.order;
  if (j?.type !== TYPE || !isObj(o) || !isObj(o.ship) || !Array.isArray(o.rows)) return null;
  for (const w of o.rows) {
    if (!isObj(w) || !Array.isArray(w.items) || !w.items.length) return null;
    for (const k of ['start', 'ctn', 'nw', 'gw']) w[k] = n(w[k]);
    if ('short' in w && !(Number.isInteger(w.short) && w.short > 0 && isObj(w.full) && n(w.full.ctn) > w.short && Array.isArray(w.full.m) && w.full.m.length === w.items.length && w.full.m.every(x => typeof x === 'number'))) for (const k of ['short', 'full', 'front']) delete w[k];
    for (const i of w.items) {
      if (!isObj(i) || !['M', 'Y', 'PC'].includes(i.unit)) return null;
      i.m = n(i.m) ?? 0; i.price = n(i.price);
      if ('piPrice' in i) i.piPrice = n(i.piPrice);
    }
  }
  if (o.pi && (!Array.isArray(o.pi.raw) || !Array.isArray(o.pi.items) || !isObj(o.pi.totals))) return null;
  if (o.query && !Array.isArray(o.query)) return null;
  o.prices = Object.fromEntries(Object.entries(isObj(o.prices) ? o.prices : {}).map(([k, v]) => [k, n(v)]).filter(x => x[1] != null));
  const snapOk = x => Array.isArray(x) && x.every(i => isObj(i) && Array.isArray(i.price));
  if (o.confirm && !(typeof o.confirm.name === 'string' && snapOk(o.confirm.snap))) o.confirm = null;
  if (o.check && !snapOk(o.check.snap)) o.check = null;
  return { order: o, profile: isObj(j.profile) ? j.profile : {}, savedAt: String(j.savedAt ?? '') };
}

export function mergeProfile(mine = {}, theirs) {
  const given = Object.fromEntries(Object.entries(theirs).filter(([k, v]) => k !== 'spec' && v !== '' && v != null));
  const spec = Object.fromEntries(Object.entries(theirs.spec ?? {}).filter(([, v]) => Array.isArray(v) && v.length === 3 && v.every(x => typeof x === 'number')));
  return { ...mine, ...given, spec: { ...mine.spec, ...spec } };
}
