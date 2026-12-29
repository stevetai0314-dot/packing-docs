// 英文大寫金額 → 數字；看不懂回傳 null，不猜
const ONES = 'ZERO ONE TWO THREE FOUR FIVE SIX SEVEN EIGHT NINE TEN ELEVEN TWELVE THIRTEEN FOURTEEN FIFTEEN SIXTEEN SEVENTEEN EIGHTEEN NINETEEN'.split(' ');
const TENS = 'TWENTY THIRTY FORTY FIFTY SIXTY SEVENTY EIGHTY NINETY'.split(' ');

function whole(words) {
  let sum = 0, part = 0, any = false;
  for (const w of words) {
    const one = ONES.indexOf(w), ten = TENS.indexOf(w);
    if (one >= 0) part += one;
    else if (ten >= 0) part += (ten + 2) * 10;
    else if (w === 'HUNDRED') part *= 100;
    else if (w === 'THOUSAND') { sum += part * 1e3; part = 0; }
    else if (w === 'MILLION') { sum += part * 1e6; part = 0; }
    else if (w === 'AND') continue;
    else return null;
    any = true;
  }
  return any ? sum + part : null;
}

export function sayAmount(text) {
  const s = String(text ?? '').toUpperCase().replace(/^.*?DOLLARS?/, '').replace(/\bONLY\b.*$/, '').replace(/[^A-Z]+/g, ' ').trim();
  const [a, b, more] = s.split(/\bCENTS?\b/);
  if (more !== undefined) return null;
  const list = x => x.trim().split(' ').filter(Boolean), n = whole(list(a).filter((w, i, l) => !(w === 'AND' && i === l.length - 1)));
  const c = b === undefined ? 0 : whole(list(b));
  return n == null || c == null || c > 99 ? null : n + c / 100;
}
