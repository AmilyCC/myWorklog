// MCP 伺服器對 Google Drive 的日誌讀寫。格式定義與網站共用 src/utils/journalUtils.js。
import * as drive from '../../src/utils/driveApi.js'
import * as demo from '../../src/utils/demoApi.js'
import { FOLDER_ID, HIGHLIGHTS_FILE } from '../../src/config.js'
import {
  journalFilename, dateFromFilename, parseJournalMd, buildJournalMd, splitEntry,
  parseHighlightsMd, buildHighlightsMd, mergeDayHighlights,
} from '../../src/utils/journalUtils.js'

// MCP_DEMO=1 時改用記憶體假資料（本機測試用）
const api = process.env.MCP_DEMO === '1' ? demo : drive

export const isDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s || '')

// 伺服器在 UTC，日期要用使用者的時區算
export function today() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: process.env.JOURNAL_TZ || 'Asia/Taipei' }).format(new Date())
}

export async function listDates(tok, { from, to } = {}) {
  const files = await api.listAllJournalFiles(tok, FOLDER_ID)
  return files
    .map(f => ({ date: dateFromFilename(f.name), id: f.id, modifiedTime: f.modifiedTime }))
    .filter(f => isDate(f.date) && (!from || f.date >= from) && (!to || f.date <= to))
}

export async function readDay(tok, date) {
  const file = await api.findJournalFile(tok, FOLDER_ID, date)
  if (!file) return null
  return api.readFile(tok, file.id)
}

async function syncHighlights(tok, date, dayHighlights) {
  const file = await api.findFile(tok, FOLDER_ID, HIGHLIGHTS_FILE)
  const existing = parseHighlightsMd(file ? await api.readFile(tok, file.id) : '')
  if (dayHighlights.length === 0 && !existing.some(h => h.date === date)) return
  const md = buildHighlightsMd(mergeDayHighlights(existing, date, dayHighlights))
  await api.saveFile(tok, FOLDER_ID, HIGHLIGHTS_FILE, md, file?.id)
}

// 寫入某天的日誌；那天的亮點有變時，同步到亮點匯整
export async function writeDay(tok, date, md, previousMd) {
  const [monthFolderId, existing] = await Promise.all([
    api.getOrCreateMonthFolder(tok, FOLDER_ID, date.slice(0, 7)),
    api.findJournalFile(tok, FOLDER_ID, date),
  ])
  await api.saveFile(tok, monthFolderId, journalFilename(date), md, existing?.id)
  const hl = (s) => JSON.stringify(parseJournalMd(s || '').highlights)
  if (hl(previousMd) !== hl(md)) await syncHighlights(tok, date, parseJournalMd(md).highlights)
}

export async function readHighlights(tok) {
  const file = await api.findFile(tok, FOLDER_ID, HIGHLIGHTS_FILE)
  return parseHighlightsMd(file ? await api.readFile(tok, file.id) : '')
}

// 一次讀很多天：同時最多 8 個請求
export async function readMany(tok, files) {
  const out = new Array(files.length)
  let next = 0
  async function worker() {
    while (next < files.length) {
      const i = next++
      const md = await api.readFile(tok, files[i].id).catch(() => null)
      out[i] = md == null ? null : { date: files[i].date, md, ...parseJournalMd(md) }
    }
  }
  await Promise.all(Array.from({ length: 8 }, worker))
  return out.filter(Boolean)
}

export { parseJournalMd, buildJournalMd, splitEntry }
