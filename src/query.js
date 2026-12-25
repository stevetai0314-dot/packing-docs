import { txt, num, round } from './cell.js';
import { parsePartNo } from './partno.js';

const HEAD = { partNo:/^料號$/, colorCode:/^顏色$/, rollLen:/^(片長)?[卷捲]長$/, rolls:/^片數?[卷捲]數$/, ctn:/^箱數$/ };

function readRows(rows) {
  let col = null;
  const out = [];
  for (const R of rows) {
    const cells = Array.from(R ?? [], v => txt(v).replace(/\s/g, ''));
    if (!col) {
      const c = Object.fromEntries(Object.entries(HEAD).map(([k, re]) => [k, cells.findIndex(v => re.test(v))]));
      if (Object.values(c).every(i => i >= 0)) col = c;
      continue;
    }
    if (cells.some(v => /^合計/.test(v))) break;
    const partNo = txt(R?.[col.partNo]);
    if (!partNo) continue;
    out.push({ partNo, spec: parsePartNo(partNo), colorCode: txt(R[col.colorCode]), rollLen: num(R[col.rollLen]) ?? 0, rolls: num(R[col.rolls]) ?? 0, ctn: num(R[col.ctn]) ?? 0 });
  }
  return out;
}

// 同一個檔案常有同事自己整理的工作表；有系統匯出的（寫著查詢單號）就只讀那張
export function readQuerySheet(sheets) {
  const found = sheets.filter(s => !s.hidden).map(s => ({ rows: readRows(s.rows), system: s.rows.slice(0, 10).some(r => r?.some(v => /^查詢單號/.test(txt(v)))) })).filter(s => s.rows.length);
  return (found.some(s => s.system) ? found.filter(s => s.system) : found).flatMap(s => s.rows);
}

// 試算表貼上的文字；儲存格保持文字，色號 0840 的前導 0 才不會不見
export function readQueryText(tsv) {
  const rows = String(tsv).replace(/^\uFEFF/, '').split(/\r?\n/).map(l => l.split('\t').map(c => /^".*"$/.test(c) ? c.slice(1, -1).replace(/""/g, '"') : c));
  return readRows(rows);
}

// 公司換算 1 米 = 1.1 碼；母卷一大捲 225 米不換算
export function qtyOf({ rollLen, rolls }, unit) {
  if (unit === 'PC') return rolls;
  return round(rolls * (unit === 'M' && rollLen !== 225 ? rollLen / 1.1 : rollLen));
}
