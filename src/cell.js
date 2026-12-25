export const txt = v => v == null ? '' : String(v).trim();
export const num = v => {
  const s = txt(v).replace(/,/g, '');
  return s !== '' && Number.isFinite(+s) ? +s : null;
};
export const round = (n, d = 6) => Math.round((n + Number.EPSILON) * 10 ** d) / 10 ** d;
// 人手打的數字：越南習慣用逗號當小數點。whole = 數量欄，5.000 視為五千
export function typed(v, whole = false) {
  let s = txt(v).replace(/\s/g, '');
  if (/^[1-9]\d{0,2}(,\d{3})+(\.\d+)?$/.test(s)) s = s.replace(/,/g, '');
  else if (/^\d+,\d+$/.test(s)) s = s.replace(',', '.');
  else if (whole && /^[1-9]\d{0,2}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
  return /^\d+(\.\d+)?$/.test(s) ? +s : null;
}
