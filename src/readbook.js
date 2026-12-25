import * as XLSX from '../vendor/xlsx.mjs';

// .xls / .xlsx → 工作表陣列；rows 從 0 起算
export function readBook(data) {
  const wb = XLSX.read(data, { type:'array', cellNF:true });
  return wb.SheetNames.map((name, i) => {
    const ws = wb.Sheets[name];
    // 格式是 0000 的數字，畫面上看到的是 0840，要照看到的讀
    for (const a in ws) if (a[0] !== '!' && ws[a].t === 'n' && /^0{2,}$/.test(ws[a].z ?? ''))
      ws[a] = { t:'s', v:String(ws[a].v).padStart(ws[a].z.length, '0') };
    return { name, hidden: !!wb.Workbook?.Sheets?.[i]?.Hidden, rows: ws['!ref'] ? XLSX.utils.sheet_to_json(ws, { header:1, raw:true, blankrows:true }) : [] };
  });
}
