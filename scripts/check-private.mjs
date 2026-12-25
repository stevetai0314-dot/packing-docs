// 檢查會進 GitHub 的檔案裡有沒有客戶資料。禁用字放在 private/denylist.txt，一行一個。
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const BANNED_TYPE = /\.(xls|xlsx|xlsm|pdf)$/i;

export function findLeaks(files, terms) {
  const words = terms.map(t => t.trim()).filter(Boolean);
  const leaks = [];
  for (const { path, text } of files) {
    const type = BANNED_TYPE.exec(path);
    if (type) { leaks.push({ path, term: '*' + type[0].toLowerCase() }); continue; }
    const hay = (path + '\n' + text).toLowerCase();
    for (const term of words) if (hay.includes(term.toLowerCase())) leaks.push({ path, term });
  }
  return leaks;
}

function main() {
  const list = 'private/denylist.txt';
  const terms = existsSync(list) ? readFileSync(list, 'utf8').replace(/^\uFEFF/, '').split(/\r?\n/).filter(t => t.trim()) : [];
  if (!terms.length) { console.error(`${list} 不存在或是空的，無法檢查。`); return 1; }
  const paths = execFileSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard'], { encoding: 'utf8' }).split('\0').filter(Boolean);
  const leaks = findLeaks(paths.filter(p => existsSync(p)).map(path => ({ path, text: readFileSync(path, 'utf8') })), terms);
  for (const { path, term } of leaks) console.error(`${path}：${term}`);
  console.log(leaks.length ? `發現 ${leaks.length} 處，不可以上傳。` : `檢查 ${paths.length} 個檔案，沒有客戶資料。`);
  return leaks.length ? 1 : 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) process.exitCode = main();
