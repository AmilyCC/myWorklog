// 示範模式用的假 Google Drive：介面跟 driveApi.js 一樣，資料只存在記憶體，重新整理就還原。
// 內容是虛構的範例，不是真的日誌。
import { buildJournalMd, buildHighlightsMd, toDateStr, addDays, journalFilename } from './journalUtils.js'

const wait = (ms = 120) => new Promise(r => setTimeout(r, ms))
const store = new Map() // id → { id, name, parent, content, modifiedTime, folder }
let seq = 1
const ROOT = 'demo-root'

function put(name, parent, content, folder = false) {
  const id = `demo-${seq++}`
  store.set(id, { id, name, parent, content, folder, modifiedTime: new Date().toISOString() })
  return id
}

const SAMPLE = [
  [0, ['[需求協調] 訂單匯出改版：跟工程師確認欄位順序與檔名規則，三個待確認問題都已回覆，規格與票同步更新。',
       '[問題排除] 客服回報後台搜尋偶爾查不到剛成立的訂單，查出是索引延遲約一分鐘，已請工程師評估是否改成即時寫入。'],
      [], ['需求協調', '問題排除']],
  [1, ['[跨部門協作] 與行銷對齊檔期活動頁的上線時程，確認素材交付日與驗收人。',
       '[風險判斷] 檢視優惠券疊加規則，發現兩種券可同時套用導致折到零元，先關閉其中一種並開票修正。',
       '[資料治理] 整理報表指標定義，把「有效訂單」的算法寫進說明文件。'],
      [{ problem: '兩種優惠券可疊加，訂單金額可能被折到零元', solution: '先停用其中一種券並通知行銷，同時開票補上疊加上限檢查', result: '當天止血，沒有產生零元訂單', category: '風險判斷' }],
      ['跨部門協作', '風險判斷', '資料治理']],
  [2, ['[客服處理] 使用者反映收不到驗證信，確認是信箱服務商擋信，提供替代驗證方式並回覆客服範本。',
       '[需求協調] 通知中心第二階段範圍討論（接續前一天）：決定先做站內通知，推播延後。'],
      [], ['客服處理', '需求協調']],
  [4, ['[金流] 對帳發現一筆退款狀態不同步，請金流商補發通知後恢復正常。',
       '[議題討論] 週會：討論下季重點，會員等級制度先做訪談再決定。'],
      [{ problem: '退款後訂單狀態沒有更新，客服無法確認是否已退', solution: '比對金流商後台與系統紀錄，請對方補發通知，並加上每日對帳提醒', result: '當日修正，之後同類問題可在隔天早上發現', category: '金流' }],
      ['金流', '議題討論']],
  [5, ['[問題排除] 手機版結帳按鈕被鍵盤遮住，重現後附上錄影開票。',
       '[進度追蹤] 匯出改版進入測試，列出驗收項目十二項。'], [], ['問題排除', '進度追蹤']],
  [8, ['[法規評估] 檢視新的個資告知文字，整理需要調整的三個頁面。',
       '[跨部門協作] 與設計確認表單錯誤提示的統一寫法。'], [], ['法規評估', '跨部門協作']],
  [9, ['[需求協調] 搜尋結果排序規則定案：先比相關度，再比上架時間。'], [], ['需求協調']],
  [12, ['[資料治理] 清掉重複的測試帳號兩百多筆，並補上建立來源欄位。',
        '[風險判斷] 評估開放訪客結帳的風險，列出需要的防護：頻率限制與異常下單警報。'],
       [{ problem: '訪客結帳可能被腳本大量下單', solution: '列出頻率限制、異常警報兩項防護，並設定每兩小時的監控報表', result: '上線前補齊防護，異常可在兩小時內被發現', category: '風險判斷' }],
       ['資料治理', '風險判斷']],
  [15, ['[客服處理] 整理本月前十大客服問題，三項可以用介面文字改善。'], [], ['客服處理']],
  [33, ['[需求協調] 通知中心第一階段規格初稿完成，送工程評估。',
        '[技術問題] 圖片上傳偶爾逾時，確認是檔案過大，先加上前端壓縮。'], [], ['需求協調', '技術問題']],
  [40, ['[跨部門協作] 與財務確認發票開立時點，決定維持付款成功後開立。'], [], ['跨部門協作']],
]

function seed() {
  if (store.size) return
  const today = toDateStr()
  const months = new Map()
  const allHl = []
  for (const [ago, entries, highlights, tags] of SAMPLE) {
    const date = addDays(today, -ago)
    const ym = date.slice(0, 7)
    if (!months.has(ym)) months.set(ym, put(ym, ROOT, null, true))
    put(journalFilename(date), months.get(ym), buildJournalMd(date, entries, highlights, tags))
    highlights.forEach(h => allHl.push({ ...h, date }))
  }
  put('亮點匯整.md', ROOT, buildHighlightsMd(allHl))
}
seed()

const children = (parent) => [...store.values()].filter(f => f.parent === parent)

export async function getOrCreateMonthFolder(_t, rootId, yearMonth) {
  await wait()
  const f = children(ROOT).find(x => x.folder && x.name === yearMonth)
  return f ? f.id : put(yearMonth, ROOT, null, true)
}

export async function findJournalFile(_t, rootId, date) {
  await wait()
  const name = journalFilename(date)
  const f = [...store.values()].find(x => !x.folder && x.name === name)
  return f ? { id: f.id, name: f.name, parentFolderId: f.parent } : null
}

export async function listAllJournalFiles() {
  await wait(250)
  return [...store.values()]
    .filter(f => !f.folder && f.name.startsWith('工作日誌_'))
    .map(({ id, name, modifiedTime }) => ({ id, name, modifiedTime }))
    .sort((a, b) => b.name.localeCompare(a.name))
}

export async function findFile(_t, folderId, name) {
  await wait()
  const f = children(ROOT).find(x => !x.folder && x.name === name)
  return f ? { id: f.id, name: f.name, modifiedTime: f.modifiedTime } : null
}

export async function readFile(_t, fileId) {
  await wait()
  const f = store.get(fileId)
  if (!f) throw new Error('Drive API 404: demo file not found')
  return f.content
}

export async function saveFile(_t, folderId, name, content, existingId = null) {
  await wait(200)
  if (existingId && store.has(existingId)) {
    const f = store.get(existingId)
    f.content = content
    f.modifiedTime = new Date().toISOString()
    return { id: f.id, name: f.name, modifiedTime: f.modifiedTime }
  }
  const id = put(name, folderId === 'demo-root' || store.has(folderId) ? folderId : ROOT, content)
  const f = store.get(id)
  return { id, name, modifiedTime: f.modifiedTime }
}

export async function deleteFile(_t, fileId) {
  await wait()
  store.delete(fileId)
}
