// 棧板格式的 PCL（一個檔案有歷次出貨，每次一張工作表）。只讀最後一張
import { txt, num, round } from './cell.js';

const MONTH = 'JANFEBMARAPRMAYJUNJULAUGSEPOCTNOVDEC';
const line = R => (R ?? []).map(txt).filter(Boolean).join(' ').replace(/\s+/g, ' ');

function columns(R) {
  const at = re => (R ?? []).findIndex(v => re.test(txt(v)));
  const c = { plt: at(/^PLT\s*NO/i), no: at(/^C\/NO/i), desc: at(/^DESCRIPTION/i), qty: at(/^QUANTITY/i), pkg: at(/^PKG/i), ctn: at(/^CTNS?$/i), nw: at(/^N\.?W/i), gw: at(/^G\.?W/i) };
  return Object.values(c).every(i => i >= 0) ? c : null;
}

function shipDate(s) {
  const m = /(\d{4})\s*\/\s*([A-Z]{3}|\d{1,2})[A-Z]*\s*\/\s*(\d{1,2})/i.exec(s);
  if (!m) return '';
  const i = MONTH.indexOf(m[2].toUpperCase()), mon = /\d/.test(m[2]) ? +m[2] : i >= 0 && i % 3 === 0 ? i / 3 + 1 : 0;
  return mon ? `${m[1]}/${String(mon).padStart(2, '0')}/${m[3].padStart(2, '0')}` : '';
}

export function readPalletPCL(sheets) {
  const sheet = sheets.filter(s => !s.hidden && s.rows.some(columns)).at(-1);
  if (!sheet) return null;
  const top = sheet.rows.findIndex(columns), c = columns(sheet.rows[top]);
  const o = { sheet: txt(sheet.name), po:'', pino:'', no:'', cust:'', pdate:'', items:[], odd:[], pallet:null, mark:'', bad:[] };
  for (const R of sheet.rows.slice(0, top)) {
    const s = line(R); let m;
    if (m = /^客戶簡稱\s*[:：]\s*([^(（]+)/.exec(s)) o.cust = m[1].trim();
    if (m = /PI NO\.?\s*[:：]\s*(\S+)/i.exec(s)) o.pino = m[1];
    if (m = /VN受訂單號\s*[:：]\s*(\d\S*)/.exec(s)) o.no = m[1];
    if (/^預計交期/.test(s)) o.pdate = shipDate(s);
  }
  let head = '', last = null, total = null, palletRow = null;
  for (const R of sheet.rows.slice(top + 1)) {
    const s = line(R), words = (R ?? []).slice(c.desc, c.qty).map(txt).filter(Boolean).join(' ');
    if (!s) continue;
    if (/^TOTAL/i.test(txt(R[c.no]))) { total = R; break; }
    const po = /^PO\s*NO\.?\s*[:：]?\s*(\S+)/i.exec(words);
    if (po) { o.po ||= po[1]; continue; }
    if (/^PALLET/i.test(words)) { palletRow = R; o.pallet = round((o.pallet ?? 0) + (num(R[c.gw]) ?? 0)); last = null; continue; }
    if (/棧板/.test(s)) { last = null; continue; }
    if (num(R[c.no]) != null && num(R[c.qty]) > 0) {
      const from = num(R[c.no]), to = num(R.slice(c.no + 1, c.desc).find(v => num(v) != null)) ?? from;
      last = { text: words, head, from, to, m: num(R[c.qty]), unit: txt(R[c.qty + 1]).toUpperCase(), pkg: num(R[c.pkg]), ctn: num(R[c.ctn]), nw: num(R[c.nw]), gw: num(R[c.gw]) };
      o.items.push(last);
    } else if (num(R[c.qty]) > 0 || num(R[c.ctn]) > 0) { o.odd.push(words || s); last = null; }
    else if (words && last) last.text += ' ' + s; // 色號有時寫在數量欄下面
    else if (words && !/^\(?PI NO/i.test(words)) head = words;
  }
  const at = sheet.rows.findIndex(R => /^嘜頭/.test(txt(R?.[c.no])));
  if (at > 0) for (const R of sheet.rows.slice(at + 1, at + 5)) { const t = txt(R?.[c.no]); if (!t || /^C\/NO/i.test(t)) break; o.mark = (o.mark + ' ' + t).trim(); }
  for (const i of o.items) {
    const m = /^(.*?)[\s-]+([A-Z]{0,2}\d{3,4}[A-Z]*)\s+([A-Z][A-Z .]*)$/i.exec(i.text.replace(/\s+/g, ' ').trim());
    i.desc = (m ? m[1] : i.text).replace(/\s*-\s*(?=\s|$)/g, ' ').replace(/\s+/g, ' ').trim(); i.code = m?.[2] ?? ''; i.color = m?.[3].trim() ?? '';
    i.head = i.head.replace(/\s*\(.*$/, '');
    if (i.to - i.from + 1 !== i.ctn) o.bad.push({ id:'no', desc: i.desc, mine: i.to - i.from + 1, stated: i.ctn });
    if (i.pkg != null && i.ctn != null && Math.abs(i.pkg * i.ctn - i.m) > .01) o.bad.push({ id:'pkg', desc: i.desc, mine: round(i.pkg * i.ctn), stated: i.m });
    delete i.text;
  }
  const sum = f => round(o.items.reduce((a, i) => a + (f(i) || 0), 0));
  const mine = { m: sum(i => i.m), ctn: sum(i => i.ctn), nw: sum(i => i.ctn * i.nw), gw: round(sum(i => i.ctn * i.gw) + (o.pallet ?? 0)) };
  if (total) for (const [id, col] of [['m', c.qty], ['ctn', c.ctn], ['nw', c.nw], ['gw', c.gw]]) {
    const v = num(total[col]);
    if (v != null && Math.abs(v - mine[id]) > .01) o.bad.push({ id, desc:'', mine: mine[id], stated: v });
  }
  if (palletRow && !(o.pallet > 0)) o.bad.push({ id:'pallet', desc:'', mine: null, stated: null });
  return o.items.length || o.odd.length ? o : null;
}
