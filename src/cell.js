export const txt = v => v == null ? '' : String(v).trim();
export const num = v => {
  const s = txt(v).replace(/,/g, '');
  return s !== '' && Number.isFinite(+s) ? +s : null;
};
export const round = (n, d = 6) => Math.round((n + Number.EPSILON) * 10 ** d) / 10 ** d;
