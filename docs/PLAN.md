# 裝箱報關工具：上線與讀檔比對 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 把現有單檔工具安全地放上 GitHub Pages，並讓它能讀四家客戶的 PI，和查詢單逐項比對。

**Architecture:** 純靜態網頁，沒有伺服器和打包工具。先原樣上線，再把新的讀檔與比對寫成不碰 DOM 的 ES module，瀏覽器和 Node 測試共用。現有產生 Excel 的程式這次不改。

**Tech Stack:** HTML、ES modules、Node 20+ `node --test`、SheetJS 0.20.3（讀檔）、ExcelJS 4.4.0 與 JSZip 3.10.1（現有）、GitHub Pages

**Spec:** `docs/SPEC.md`

## Global Constraints
- repo 是公開的；客戶名稱、代表人、單價、重量、照片、真實 Excel 不進 commit、測試、註解。
- 真實檔案只放 `private/samples/`；測試假客戶叫 `ACME`。
- 檔案只在瀏覽器裡處理，不上傳。
- 1 米 = 1.1 碼；卷長 225 不換算；碼計價的客戶維持碼。
- 新增的畫面文字都要有中文和越南文，沿用 `L(zh,vi)`。
- localStorage 的 key 維持 `pcl.` 開頭，不改現有 key。
- 不加框架、不加打包工具。

## Review Focus
1. 同一個 PI 檔有多個工作表，第一個已經包含其他張：全部相加會重複計算 → Task 4
2. PI 檔有另一張以 KG 計價的合計表：不能當成品項 → Task 4
3. 換貨後總箱數不變：仍要列出每一項差異 → Task 5
4. 從試算表直接貼上的查詢單，前導 0 不能不見（色號 `0840`） → Task 5
5. 讀到目前還不能產生文件的客戶：下載要停用並說明，不能產出錯的報關檔 → Task 6

## 檔案
| 檔案 | 責任 |
|---|---|
| `index.html` | 現有工具；Task 6 才接上新模組 |
| `src/partno.js` | 料號與品名的解析 |
| `src/readbook.js` | 二進位檔 → 工作表陣列 |
| `src/pi.js` | 工作表 → PI 品項 |
| `src/query.js` | 查詢單（檔案或貼上文字）→ 列 |
| `src/compare.js` | PI 和查詢單比對 |
| `scripts/check-private.mjs` | 外洩檢查 |
| `vendor/xlsx.mjs` | SheetJS 0.20.3 |

---

### Task 1: 外洩檢查（第一次 commit 之前）

**Files:** Create `package.json`、`scripts/check-private.mjs`、`tests/check-private.test.js`、`.githooks/pre-push`

**Interfaces:**
- Produces: `findLeaks(files: {path:string, text:string}[], terms: string[]): {path:string, term:string}[]`

- [ ] **Step 1:** `git init -b main`。請使用者把 `settings-private.json` 和真實檔案放進 `private/`，並建立 `private/denylist.txt`，一行一個不能外洩的字（客戶名、代表人、同事名、銀行帳號）。確認 `git status` 沒有列出 `private/`。
- [ ] **Step 2: 寫測試**
```js
test('找出禁用字，不分大小寫', () => {
  assert.deepEqual(findLeaks([{path:'a.js',text:'// acme order'}], ['ACME']), [{path:'a.js',term:'ACME'}]);
});
test('禁用的檔案類型，不看內容也要擋', () => {
  assert.deepEqual(findLeaks([{path:'x/a.xlsx',text:''}], []), [{path:'x/a.xlsx',term:'*.xlsx'}]);
});
test('空白行不算禁用字', () => {
  assert.deepEqual(findLeaks([{path:'a.js',text:'ok'}], ['', '  ']), []);
});
```
- [ ] **Step 3:** 跑 `npm test`，預期 FAIL。`package.json` 設 `"type":"module"`，scripts：`test` = `node --test tests/`、`check` = `node scripts/check-private.mjs`。
- [ ] **Step 4:** 實作 `findLeaks`。CLI 檢查 `git ls-files --cached --others --exclude-standard` 列出的檔案；禁用類型 `.xls .xlsx .xlsm .pdf`。`private/denylist.txt` 不存在或是空的，要以 exit 1 結束，不能當作通過。`.githooks/pre-push` 執行 `npm run check`，並設 `git config core.hooksPath .githooks`。
- [ ] **Step 5:** 跑 `npm test` 預期 PASS；跑 `npm run check` 預期 exit 0。
- [ ] **Step 6:** `git add -A`，把 `git status` 給使用者看過，再 `git commit -m "add packing docs tool and leak check"`。

### Task 2: 上線 GitHub Pages

**Files:** 無程式變更

- [ ] **Step 1:** 跑 `npm run check`，必須通過。
- [ ] **Step 2:** 問使用者 repo 名稱（建議 `packing-docs`），說明 repo 和網頁都是公開的，得到同意後才執行 `gh repo create <名稱> --public --source=. --push`。
- [ ] **Step 3:** 開啟 Pages：`gh api repos/{owner}/<名稱>/pages -X POST -f "source[branch]=main" -f "source[path]=/"`
- [ ] **Step 4:** 打開網址驗證：匯入 `private/settings-private.json`，放入 `private/samples/a-pi.xlsx`。預期畫面顯示 824 箱、549,250 米，並要求填轉單貨的起始箱號。
- [ ] **Step 5:** 用無痕視窗開同一網址，確認看不到任何客戶資料。

### Task 3: 料號與品名解析

**Files:** Create `src/partno.js`、`tests/partno.test.js`

**Interfaces:**
- Produces:
  - `type Spec = {mm:number|null, face:'H'|'L'|'X'|null, kind:'std'|'soft'|'unloop'|'mixed'|'unslit'|'fr'|'ps'|'processed', tn:boolean}`（`X` = 勾毛同體）
  - `parsePartNo(code:string): Spec|null`（不是 `C` 開頭的料號回傳 null）
  - `parseDescription(text:string, heading:string): Spec`（`heading` 是品項上方的分組標題，用來判斷 TN）

- [ ] **Step 1: 寫測試**
```js
const s=(mm,face,kind='std',tn=false)=>({mm,face,kind,tn});
for (const [code,want] of [
  ['C0250A1NNN1',s(25,'H')], ['C0125B1NNN1',s(12.5,'L')], ['C0500A4NNN1',s(50,'H','soft')],
  ['C0250B2NNN1',s(25,'L','unloop')], ['C0250C2NNN1',s(25,'X','mixed')], ['C0320AANNN1',s(32,'H','std',true)],
  ['C1502BANNN9',s(150,'L','unslit',true)], ['C0380B1FNN1',s(38,'L','fr')], ['C0250A1N9S1023524',s(25,'H','ps')],
  ['PSCNV030000860235',null],
]) test(code,()=>assert.deepEqual(parsePartNo(code),want));
for (const [text,head,want] of [
  ['32mm HOOK','100% NYLON',s(32,'H')], ['50mm SOFT HOOK','',s(50,'H','soft')], ['25mm UN LOOP','',s(25,'L','unloop')],
  ['25mm H&L MIXED','',s(25,'X','mixed')], ['38mm TN LOOP','REGULAR TN TAPE -25M/R',s(38,'L','std',true)],
  ['UNSLIT TAPE- 100X1 + 25X1 NY LOOP','NY TAPE - 225M/R',s(127,'L','unslit')],
  ['UNSLIT TAPE- 50X3 TN HOOK','TN TAPE -225M/R',s(150,'H','unslit',true)],
  ['1.5"  LOOP STD BLACK','',s(38,'L')], ['3/4" BLACK HOOK SQ','',s(20,'H')], ['1 1/2" BLACK LOOP SQ','',s(38,'L')],
  ['2" BLACK SQ FLAME RETARDANT LOOP','',s(50,'L','fr')], ['1" HOOK RBPS BLACK AD-D91','',s(25,'H','ps')],
  ['2" BLACK HOOK PS','',s(50,'H','ps')], ['1.25" x 11.25" BLACK STRAP','',s(null,null,'processed')],
  ['7" HOOK','',s(null,'H')],
]) test(text,()=>assert.deepEqual(parseDescription(text,head),want));
```
- [ ] **Step 2:** 跑 `npm test`，預期 FAIL。
- [ ] **Step 3:** 依 SPEC 的料號表、英吋表、母卷規則實作。英吋表沒有的尺寸回傳 `mm:null`，不要四捨五入到最接近的。
- [ ] **Step 4:** 跑 `npm test`，預期 PASS。Commit：`add part number and description parsing`

### Task 4: 讀 PI（.xls 與 .xlsx）

**Files:** Create `vendor/xlsx.mjs`、`src/readbook.js`、`src/pi.js`、`tests/pi.test.js`、`tests/samples.test.js`

**Interfaces:**
- Consumes: `parseDescription`、`Spec`
- Produces:
  - `readBook(data:Uint8Array): {name:string, hidden:boolean, rows:any[][]}[]`
  - `type PiItem = {desc:string, heading:string, spec:Spec, colorCode:string, colorName:string, custCode:string, qty:number, unit:'M'|'Y'|'PC', ctn:number|null, price:number, from:string}`
  - `readPI(sheets): {piNos:string[], items:PiItem[], totals:{qty:Record<string,number>, ctn:number, amount:number}, unknown:string[]}`（`unknown` 是認不出尺寸的品名，不含加工品）

- [ ] **Step 1:** 下載 `https://cdn.sheetjs.com/xlsx-0.20.3/package/xlsx.mjs` 到 `vendor/`。不要改用 npm 的 `xlsx`，那裡停在 0.18.5。
- [ ] **Step 2: 寫假資料測試**，用陣列直接組工作表：
```js
test('第一張已包含其他張，只算第一張', () => { /* 三張：A=[1,2]、B=[1]、C=[2] */ assert.equal(readPI(sheets).items.length, 2); });
test('各張內容不同，要合併', () => { /* A=[1]、B=[2] */ assert.equal(readPI(sheets).items.length, 2); });
test('兩張各有一筆完全相同的品項，但第一張不含其他張全部內容，不可去重', () => { /* A=[1,3]、B=[1,2] */ assert.equal(readPI(sheets).items.length, 4); });
test('KG 計價的合計表不算品項', () => { /* A=[1]、B 的單位是 KG */ assert.equal(readPI(sheets).items.length, 1); });
test('隱藏工作表不讀', () => { /* B hidden */ assert.equal(readPI(sheets).items.length, 1); });
test('轉單註記', () => assert.equal(readPI(fromSheet).items[0].from, '429')); // PO NO 欄寫 "from 429"
test('數字色號轉成文字', () => assert.equal(readPI(numColor).items[0].colorCode, '2936'));
```
- [ ] **Step 3: 寫真實檔案測試**，檔案不存在時 `t.skip()`：

| `private/samples/` | 品項 | 數量 | 箱數 | 金額 |
|---|---|---|---|---|
| `a-pi.xlsx` | 44 | M 549250 | 824 | 69715.21 |
| `b-pi.xls` | 25 | M 245500 | 486 | 62881.42 |
| `c-pi.xlsx` | 27 | Y 524500 | 776 | 60586.61 |
| `d-pi.xls` | 37 | Y 408900、PC 11000 | 842 | 65929.00 |

四份的 `unknown` 都必須是空陣列；金額比到小數 2 位。
- [ ] **Step 4:** 跑 `npm test`，預期 FAIL。
- [ ] **Step 5:** 實作。表頭用文字找（`DESCRIPTION`、`QUANTITY`、`CTNS`、`UNIT PRICE`、`CODE NO`、`PO NO`），不寫死欄位；單位在 QUANTITY 右邊一欄；色號在 DESCRIPTION 右邊第 2 欄。遇到 `SAY TOTAL`、`REMARK`、`U.S. DOLLARS` 停止。「包含」的判斷用品名、色號、數量、單價逐筆扣除（multiset），不是去重。
- [ ] **Step 6:** 跑 `npm test`，預期 PASS。Commit：`read proforma invoices in xls and xlsx`

### Task 5: 查詢單與比對

**Files:** Create `src/query.js`、`src/compare.js`、`tests/query.test.js`、`tests/compare.test.js`；Modify `tests/samples.test.js`

**Interfaces:**
- Consumes: `parsePartNo`、`readBook`、`readPI`、`PiItem`
- Produces:
  - `type QueryRow = {partNo:string, spec:Spec|null, colorCode:string, rollLen:number, rolls:number, ctn:number}`
  - `readQuerySheet(sheets): QueryRow[]`、`readQueryText(tsv:string): QueryRow[]`
  - `qtyOf(row:QueryRow, unit:'M'|'Y'|'PC'): number`
  - `compare(items:PiItem[], rows:QueryRow[]): {matched:{item,row}[], sizeDiff:{item,row}[], onlyPI:PiItem[], onlyQuery:QueryRow[]}`

- [ ] **Step 1: 寫測試**
```js
test('公司換算', () => { assert.equal(qtyOf({rollLen:27.5,rolls:340},'M'),8500); assert.equal(qtyOf({rollLen:55,rolls:60},'M'),3000); });
test('母卷不換算', () => assert.equal(qtyOf({rollLen:225,rolls:134},'M'),30150));
test('碼維持碼', () => assert.equal(qtyOf({rollLen:50,rolls:200},'Y'),10000));
test('貼上的色號保留前導 0', () => assert.equal(readQueryText(tsv)[0].colorCode,'0840'));
test('箱數可以是小數', () => assert.equal(readQueryText(tsv)[1].ctn,2.5));
test('總箱數相同仍列出換貨', () => { /* PI: 50mm 20 箱；查詢單: 102mm 20 箱，顏色不同 */ assert.equal(r.onlyPI.length,1); assert.equal(r.onlyQuery.length,1); });
test('只有尺寸不同，歸為尺寸不符', () => { /* PI 寫 1"，料號 102mm，其他都相同 */ assert.equal(r.sizeDiff.length,1); assert.equal(r.onlyPI.length,0); });
test('兩筆相同品項要各配一筆', () => assert.equal(r.matched.length,2));
```
- [ ] **Step 2: 真實檔案測試**，不存在時跳過：

| 檔案 | matched | sizeDiff | onlyPI | onlyQuery |
|---|---|---|---|---|
| `a-pi.xlsx` + `a-query.txt` | 43 | 0 | 1 | 2 |
| `d-pi.xls` + `d-query.xlsx` | 33 | 2 | 2 | 1 |

`d-query.xlsx` 只讀工作表 `Sheet1` 的 36 列。加工品沒有可比對的尺寸，所以留在 onlyPI 和 onlyQuery。
- [ ] **Step 3:** 跑 `npm test`，預期 FAIL。
- [ ] **Step 4:** 實作。兩種版面都用表頭文字找欄位：系統匯出版用 `料號／顏色／片長卷長／片數卷數／箱數`；表格版用 `料號／顏色／卷長／片捲數／箱數`。比對兩輪：第一輪 `spec` 全部欄位、色號、數量、箱數相同（數字誤差 0.01 以內）；第二輪除了 `mm` 其他都相同，歸入 `sizeDiff`。
- [ ] **Step 5:** 跑 `npm test`，預期 PASS。Commit：`compare proforma invoice with order list`

### Task 6: 接到畫面

**Files:** Modify `index.html`；Create `src/app-compare.js`

**Interfaces:**
- Consumes: `readBook`、`readPI`、`readQuerySheet`、`readQueryText`、`compare`
- Produces: `canGenerate(items:PiItem[]): {ok:boolean, reason:'unit'|'kind'|null}`；全部是 `unit:'M'` 且 `kind:'std'` 才是 `ok:true`

- [ ] **Step 1:** 測試 `canGenerate`：米＋一般帶 → `ok:true`；含 `Y` → `reason:'unit'`；含 `unslit` → `reason:'kind'`。
- [ ] **Step 2:** 檔案選擇器接受 `.xls`；PI 改用 `readPI`，再轉成現有 `build()` 需要的格式。原本 PCL 和舊報關檔的讀法不變。
- [ ] **Step 3:** 第 1 區加一個貼上框「貼上查詢單 / Dán phiếu tra cứu」，放入查詢單檔案也可以。
- [ ] **Step 4:** 第 4 區前加「PI 和查詢單的差異 / Khác biệt giữa PI và phiếu tra cứu」。三組，沒有內容的不顯示：
  - 尺寸不符 / Khác kích thước：同時顯示 PI 品名和料號
  - PI 有、查詢單沒有 / Có trong PI, không có trong phiếu
  - 查詢單有、PI 沒有 / Có trong phiếu, không có trong PI

  每一項有「已確認 / Đã xác nhận」勾選框。有任何一項沒勾，「下載報關檔」停用。沒有放查詢單時不擋，但顯示「還沒和查詢單比對 / Chưa so với phiếu tra cứu」。
- [ ] **Step 5:** `canGenerate` 為 false 時，兩個下載按鈕都停用，顯示「這個客戶可以比對，還不能產生文件 / Khách này so sánh được, chưa tạo được chứng từ」。
- [ ] **Step 6:** 所有檔案內容用現有的 `esc()` 處理後才放進 HTML。
- [ ] **Step 7:** 在瀏覽器驗證：
  - `a` 客戶：3 項差異，全部勾選後才能下載；PCL 印 2 張，合約 3 張、發票 2 張、裝箱單 2 張
  - `b`、`c` 客戶：讀得到品項，下載停用
  - `d` 客戶：看得到 2 項尺寸不符
  - 切換越南文沒有遺漏的中文；手機寬度 380px 沒有左右捲動
- [ ] **Step 8:** 版本改為 `1.2`，跑 `npm test` 和 `npm run check`，commit：`show differences between invoice and order list`，得到使用者同意後 push。

---

## 之後的計畫（這次不做）
每一項另外寫計畫，要先有答案才能開始：

| 計畫 | 要先確認 |
|---|---|
| 共用設定：Google 試算表＋Apps Script | 用哪個公司 Google 帳號、誰能修改 |
| 重量表用料號查 | 誰維護、能否跨客戶共用 |
| 其他客戶的報關檔與 PCL 版面 | 調貨先改哪一份、報關料號規則 |
| 報關檔 PDF、簽名區高度、頁尾單號 | 實際印章尺寸 |
