// 料號與品名 → 規格。認不出來的回傳 null，不猜；null 會在比對時列成差異給人看。
const INCH = { 0.5:12.5, 0.625:16, 0.75:20, 1:25, 1.25:30, 1.5:38, 2:50, 2.25:57, 3:75, 4:102, 6:153 };
const FACE = {
  A1:['H','std'], B1:['L','std'], A4:['H','soft'], B2:['L','unloop'], C2:['X','mixed'],
  AA:['H','std',true], BA:['L','std',true],
};
const TAIL = [[/^NNN[1XH]$/,'std'], [/^NNN9$/,'unslit'], [/^FNN1$/,'fr'], [/^N9S/,'ps']];

export function parsePartNo(code) {
  const m = /^C(\d{4})([A-Z][A-Z\d])(.+)$/.exec(String(code ?? '').trim().toUpperCase());
  const face = m && FACE[m[2]], tail = m && TAIL.find(([re]) => re.test(m[3]))?.[1];
  if (!face || !tail || (face[1] !== 'std' && tail !== 'std')) return null;
  return { mm: m[1] === '0125' ? 12.5 : +m[1].slice(0, 3), face: face[0], kind: tail === 'std' ? face[1] : tail, tn: !!face[2] };
}

function inches(text) {
  const m = /(?:(\d+)[\s-]+)?(\d+)\/(\d+)\s*["”″]|(\d+(?:\.\d+)?)\s*["”″]/.exec(text);
  if (!m) return null;
  return INCH[m[4] ? +m[4] : +(m[1] ?? 0) + m[2] / m[3]] ?? null;
}

export function parseDescription(text, heading) {
  const s = String(text ?? '').toUpperCase(), h = String(heading ?? '').toUpperCase();
  if (/STRAP|GROMMET|QUICK\s*LOOP/.test(s) || /PROCESSED/.test(h)) return { mm:null, face:null, kind:'processed', tn:false };

  const face = /MIXED/.test(s) ? 'X' : /\bHOOK\b/.test(s) ? 'H' : /\bLOOP\b/.test(s) ? 'L' : null;
  const kinds = [[/UNSLIT/,'unslit'], [/\b(FLAME|FIRE)\s+RETARDANT\b|\bFR\b/,'fr'], [/\b(RB)?PS\b|SELF-ADHESIVE/,'ps'],
    [/\bSOFT\b/,'soft'], [/\bUN\s*LOOP\b/,'unloop'], [/MIXED/,'mixed']].filter(([re]) => re.test(s)).map(k => k[1]);

  let mm = null;
  if (kinds[0] === 'unslit') {
    for (const [, w, n] of s.matchAll(/(\d+(?:\.\d+)?)\s*X\s*(\d+)/g)) mm = (mm ?? 0) + (+w === 100 ? 102 : +w) * n;
  } else {
    const m = /(\d+(?:\.\d+)?)\s*MM\b/.exec(s);
    mm = m ? +m[1] : inches(s);
  }
  if (kinds.length > 1) mm = null; // 兩種特殊規格疊在一起，沒有規則可用
  return { mm, face, kind: kinds[0] ?? 'std', tn: /\bTN\b/.test(s) || (/\bTN\b/.test(h) && !/\bNY\b|NYLON/.test(s)) };
}
