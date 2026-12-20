import { useMemo } from 'react'
import { useAuth } from '../contexts/AuthContext'
import { FOLDER_ID, HIGHLIGHTS_FILE } from '../config'
import { api } from '../utils/api'
import { parseJournalMd, parseHighlightsMd, buildHighlightsMd, mergeDayHighlights, journalFilename } from '../utils/journalUtils'
import { setCache, removeCache } from '../utils/cache'

// 對 Google Drive 的所有讀寫都走這裡：負責拿有效的 token、失敗時重新授權、順手更新本機快取
export function useDrive() {
  const { reauth, ensureToken } = useAuth()
  const folderId = FOLDER_ID

  return useMemo(() => {
    const guard = async (fn) => {
      try {
        const tok = await ensureToken()
        return await fn(tok)
      } catch (e) {
        if (e.isScopeError) reauth()
        throw e
      }
    }

    const saveJournal = (date, content) => guard(async (tok) => {
      // 月份資料夾（取得或建立）與既有檔案查詢互不依賴，平行送出
      const [monthFolderId, existing] = await Promise.all([
        api.getOrCreateMonthFolder(tok, folderId, date.slice(0, 7)),
        api.findJournalFile(tok, folderId, date),
      ])
      const result = await api.saveFile(tok, monthFolderId, journalFilename(date), content, existing?.id)
      setCache(`entry_${date}`, content)
      return result
    })

    const loadJournal = (date) => guard(async (tok) => {
      const file = await api.findJournalFile(tok, folderId, date)
      if (!file) return null
      const content = await api.readFile(tok, file.id)
      setCache(`entry_${date}`, content)
      return content
    })

    // 已經知道檔案 id 時直接讀，省掉找檔案的查詢
    const loadJournalById = (fileId, date) => guard(async (tok) => {
      const content = await api.readFile(tok, fileId)
      setCache(`entry_${date}`, content)
      return content
    })

    const deleteJournal = (date) => guard(async (tok) => {
      const file = await api.findJournalFile(tok, folderId, date)
      if (file) await api.deleteFile(tok, file.id)
      removeCache(`entry_${date}`)
      removeCache(`mt_${date}`)
    })

    const listJournals = () => guard(async (tok) => {
      const files = await api.listAllJournalFiles(tok, folderId)
      setCache('files', files)
      return files
    })

    const loadHighlights = () => guard(async (tok) => {
      const file = await api.findFile(tok, folderId, HIGHLIGHTS_FILE)
      if (!file) return null
      const content = await api.readFile(tok, file.id)
      setCache('highlights', content)
      return content
    })

    const saveHighlights = (content) => guard(async (tok) => {
      const existing = await api.findFile(tok, folderId, HIGHLIGHTS_FILE)
      const result = await api.saveFile(tok, folderId, HIGHLIGHTS_FILE, content, existing?.id)
      setCache('highlights', content)
      return result
    })

    // 把某天日誌裡的亮點同步進「亮點匯整.md」；回傳合併後的 Markdown
    const syncJournalHighlights = (date, journalMd) => guard(async (tok) => {
      const parsed = parseJournalMd(journalMd)
      const existingFile = await api.findFile(tok, folderId, HIGHLIGHTS_FILE).catch(() => null)
      const existingMd = existingFile ? await api.readFile(tok, existingFile.id).catch(() => null) : null
      const existing = parseHighlightsMd(existingMd || '')
      // 這天本來沒有亮點、現在也沒有 → 不用動亮點檔
      if (parsed.highlights.length === 0 && !existing.some(h => h.date === date)) return existingMd
      const mergedMd = buildHighlightsMd(mergeDayHighlights(existing, date, parsed.highlights))
      await api.saveFile(tok, folderId, HIGHLIGHTS_FILE, mergedMd, existingFile?.id)
      setCache('highlights', mergedMd)
      return mergedMd
    })

    return { folderId, saveJournal, loadJournal, loadJournalById, deleteJournal, listJournals, loadHighlights, saveHighlights, syncJournalHighlights }
  }, [reauth, ensureToken, folderId])
}
