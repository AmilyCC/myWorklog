import { createContext, useContext, useState, useEffect, useCallback, useMemo, useRef } from 'react'
import { useDrive } from '../hooks/useDrive'
import { getCache, setCache, removeCache } from '../utils/cache'
import { dateFromFilename, journalFilename, parseJournalMd, splitEntry, appendEntryToMd } from '../utils/journalUtils'
import { HIGHLIGHT_CATEGORIES } from '../config'

// 全站共用的日誌資料：檔案清單＋每一天的內容。
// 先用本機快取立刻顯示，背景再跟 Google Drive 比對修改時間，只重抓有變動的檔案。
// 搜尋、回顧頁需要「全部日誌」，所以這裡會在背景把所有日誌抓齊。
const JournalContext = createContext(null)

const isReal = (f) => !String(f.id).startsWith('optimistic-')

function loadCachedDocs(files) {
  const docs = {}
  for (const f of files) {
    const date = dateFromFilename(f.name)
    const md = getCache(`entry_${date}`)
    if (md != null) docs[date] = md
  }
  return docs
}

export function JournalProvider({ children }) {
  const drive = useDrive()
  const [files, setFiles]   = useState(() => getCache('files') || [])
  const [docs, setDocs]     = useState(() => loadCachedDocs(getCache('files') || []))
  const [listed, setListed] = useState(false)   // 這次開站後是否已向 Drive 拿過清單
  const [error, setError]   = useState('')
  const [saving, setSaving] = useState(0)        // 進行中的寫入數
  const [highlightsRev, setHighlightsRev] = useState(0) // 亮點匯整被日誌存檔改動時 +1
  const lastRefresh = useRef(0)

  const refresh = useCallback(async () => {
    lastRefresh.current = Date.now()
    try {
      const f = await drive.listJournals()
      // 還在存檔中的樂觀項目先留著，不要被舊清單蓋掉
      setFiles(prev => {
        const names = new Set(f.map(x => x.name))
        return [...f, ...prev.filter(x => !isReal(x) && !names.has(x.name))]
      })
      setListed(true)
      setError('')
    } catch (e) {
      setError(e.message || String(e))
    }
  }, [drive])

  useEffect(() => { refresh() }, [refresh])

  // 回到這個分頁時重新比對（排程或 MCP 可能在別處寫了新日誌），一分鐘內不重複
  useEffect(() => {
    const onFocus = () => {
      if (document.visibilityState === 'visible' && Date.now() - lastRefresh.current > 60_000) refresh()
    }
    document.addEventListener('visibilitychange', onFocus)
    window.addEventListener('focus', onFocus)
    return () => {
      document.removeEventListener('visibilitychange', onFocus)
      window.removeEventListener('focus', onFocus)
    }
  }, [refresh])

  // 背景抓取：沒快取、或 Drive 上的修改時間跟快取不同的檔案，新的先抓
  useEffect(() => {
    if (!listed) return
    const todo = files.filter(isReal).filter(f => {
      const date = dateFromFilename(f.name)
      return getCache(`entry_${date}`) == null || getCache(`mt_${date}`) !== f.modifiedTime
    })
    if (todo.length === 0) return
    let cancelled = false
    let next = 0
    async function worker() {
      while (!cancelled && next < todo.length) {
        const f = todo[next++]
        const date = dateFromFilename(f.name)
        try {
          const md = await drive.loadJournalById(f.id, date)
          if (cancelled) return
          setCache(`mt_${date}`, f.modifiedTime)
          setDocs(d => (d[date] === md ? d : { ...d, [date]: md }))
        } catch { /* 單一檔案失敗不影響其他檔案，下次比對會再試 */ }
      }
    }
    Promise.all([worker(), worker(), worker()])
    return () => { cancelled = true }
  }, [files, listed, drive])

  const save = useCallback(async (date, md) => {
    const before = docs[date]
    // 樂觀更新：畫面立刻顯示新內容，不等 Drive 回應
    setDocs(d => ({ ...d, [date]: md }))
    setCache(`entry_${date}`, md)
    setFiles(prev => prev.some(f => dateFromFilename(f.name) === date)
      ? prev
      : [{ id: `optimistic-${date}`, name: journalFilename(date), modifiedTime: '' }, ...prev])

    // 只有這天的亮點內容真的有變，才去改亮點匯整（避免蓋掉在亮點頁另外修過的文字）
    const hl = (s) => JSON.stringify(parseJournalMd(s || '').highlights)
    const highlightsChanged = hl(before) !== hl(md)

    setSaving(n => n + 1)
    try {
      const [result] = await Promise.all([
        drive.saveJournal(date, md),
        highlightsChanged ? drive.syncJournalHighlights(date, md).then(() => setHighlightsRev(r => r + 1)) : null,
      ])
      setCache(`mt_${date}`, result.modifiedTime)
      setFiles(prev => {
        const rest = prev.filter(f => dateFromFilename(f.name) !== date)
        const real = { id: result.id, name: journalFilename(date), modifiedTime: result.modifiedTime }
        const next = [...rest, real].sort((a, b) => b.name.localeCompare(a.name))
        setCache('files', next.filter(isReal))
        return next
      })
    } finally {
      setSaving(n => n - 1)
    }
  }, [docs, drive])

  const addEntry = useCallback((date, entry) => save(date, appendEntryToMd(docs[date], date, entry)), [docs, save])

  const remove = useCallback(async (date) => {
    // 只刪日誌檔；亮點匯整裡那天的亮點保留，要刪請到亮點頁
    await drive.deleteJournal(date)
    setDocs(d => { const n = { ...d }; delete n[date]; return n })
    setFiles(prev => {
      const next = prev.filter(f => dateFromFilename(f.name) !== date)
      setCache('files', next.filter(isReal))
      return next
    })
    removeCache(`entry_${date}`)
  }, [drive])

  const value = useMemo(() => {
    const dates = [...new Set(files.map(f => dateFromFilename(f.name)))].sort()
    // 全部日誌解析後的結果，新到舊
    const days = dates.filter(d => docs[d] != null).map(d => {
      const parsed = parseJournalMd(docs[d])
      return { date: d, md: docs[d], ...parsed, items: parsed.entries.map(splitEntry) }
    }).reverse()

    const counts = {}
    for (const day of days) for (const it of day.items) {
      if (it.category) counts[it.category] = (counts[it.category] || 0) + 1
    }
    // 用過的分類依使用次數排序，再補上預設分類
    const categories = [...new Set([
      ...Object.keys(counts).sort((a, b) => counts[b] - counts[a]),
      ...HIGHLIGHT_CATEGORIES,
    ])]

    return {
      dates, dateSet: new Set(dates), docs, days, categories, categoryCounts: counts,
      indexed: { done: days.length, total: dates.length, ready: listed && days.length >= dates.length },
      listed, error, saving: saving > 0, highlightsRev,
      refresh, save, addEntry, remove,
    }
  }, [files, docs, listed, error, saving, highlightsRev, refresh, save, addEntry, remove])

  return <JournalContext.Provider value={value}>{children}</JournalContext.Provider>
}

export const useJournals = () => useContext(JournalContext)
