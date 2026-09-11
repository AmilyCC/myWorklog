import { useState, useEffect, useCallback, useRef } from 'react'
import { useDrive } from '../hooks/useDrive'
import { useAuth } from '../contexts/AuthContext'
import { dateFromFilename, journalFilename, parseJournalMd, toDateStr } from '../utils/journalUtils'
import { getCache, setCache } from '../utils/cache'

function newJournalTemplate(date) {
  return `# 工作日誌 ${date}

## 今日工作紀錄

## 履歷亮點故事


## 關鍵字標籤`
}

function Calendar({ year, month, markedDates, selected, onSelect, onYearMonth }) {
  const [pickerOpen, setPickerOpen] = useState(false)
  const firstDay = new Date(year, month, 1).getDay()
  const daysInMonth = new Date(year, month + 1, 0).getDate()
  const prevDaysInMonth = new Date(year, month, 0).getDate()
  const today = toDateStr()
  const prevYM = month === 0 ? { y: year - 1, m: 11 } : { y: year, m: month - 1 }
  const nextYM = month === 11 ? { y: year + 1, m: 0 } : { y: year, m: month + 1 }

  // 日曆格子連著鄰月頭尾幾天一起顯示，感覺像一條連續的日期帶，而不是每月硬切
  const cells = []
  for (let i = 0; i < firstDay; i++) {
    cells.push({ d: prevDaysInMonth - firstDay + 1 + i, y: prevYM.y, m: prevYM.m, adjacent: true })
  }
  for (let d = 1; d <= daysInMonth; d++) {
    cells.push({ d, y: year, m: month, adjacent: false })
  }
  const totalCells = Math.ceil(cells.length / 7) * 7
  for (let d = 1; cells.length < totalCells; d++) {
    cells.push({ d, y: nextYM.y, m: nextYM.m, adjacent: true })
  }

  const fmt = (y, m, d) => `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`
  const DAYS = ['日', '一', '二', '三', '四', '五', '六']
  const MONTHS = ['1月', '2月', '3月', '4月', '5月', '6月', '7月', '8月', '9月', '10月', '11月', '12月']
  const years = Array.from({ length: 2035 - 2024 + 1 }, (_, i) => 2024 + i)

  const goPrevMonth = () => onYearMonth(month === 0 ? year - 1 : year, month === 0 ? 11 : month - 1)
  const goNextMonth = () => onYearMonth(month === 11 ? year + 1 : year, month === 11 ? 0 : month + 1)

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-4">
      <div className="flex items-center justify-between mb-3">
        <button
          onClick={goPrevMonth}
          aria-label="上一個月"
          className="p-1.5 rounded-lg text-slate-400 hover:text-primary-600 hover:bg-primary-50 transition"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
          </svg>
        </button>

        {pickerOpen ? (
          <div className="flex items-center gap-1">
            <select
              value={year}
              onChange={e => { onYearMonth(Number(e.target.value), month); setPickerOpen(false) }}
              className="text-sm border border-slate-200 rounded-lg px-2 py-1 focus:outline-none focus:ring-2 focus:ring-primary-300"
            >
              {years.map(y => <option key={y} value={y}>{y} 年</option>)}
            </select>
            <select
              value={month}
              onChange={e => { onYearMonth(year, Number(e.target.value)); setPickerOpen(false) }}
              className="text-sm border border-slate-200 rounded-lg px-2 py-1 focus:outline-none focus:ring-2 focus:ring-primary-300"
            >
              {MONTHS.map((m, i) => <option key={i} value={i}>{m}</option>)}
            </select>
          </div>
        ) : (
          <button
            onClick={() => setPickerOpen(true)}
            className="text-sm font-semibold text-slate-700 hover:text-primary-600 transition px-2 py-1 rounded-lg hover:bg-primary-50"
          >
            {year} 年 {month + 1} 月
          </button>
        )}

        <button
          onClick={goNextMonth}
          aria-label="下一個月"
          className="p-1.5 rounded-lg text-slate-400 hover:text-primary-600 hover:bg-primary-50 transition"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
          </svg>
        </button>
      </div>
      <div className="grid grid-cols-7 gap-1 mb-1">
        {DAYS.map(d => <div key={d} className="text-center text-xs text-slate-400 py-1">{d}</div>)}
      </div>
      <div className="grid grid-cols-7 gap-1">
        {cells.map((cell, i) => {
          const dateStr = fmt(cell.y, cell.m, cell.d)
          const hasEntry = markedDates.has(dateStr)
          const isSelected = selected === dateStr
          const isToday = dateStr === today
          // 鄰月的格子永遠可點：有日誌就直接開，沒有就只是把日曆切到那個月
          const clickable = cell.adjacent || hasEntry
          return (
            <button
              key={i}
              onClick={() => {
                if (!clickable) return
                if (cell.adjacent) onYearMonth(cell.y, cell.m)
                if (hasEntry) onSelect(dateStr)
              }}
              className={`aspect-square rounded-lg text-sm flex flex-col items-center justify-center transition
                ${isSelected ? 'bg-primary-600 text-white' : ''}
                ${!isSelected && hasEntry && !cell.adjacent ? 'text-slate-700 hover:bg-primary-50 cursor-pointer font-medium' : ''}
                ${!isSelected && hasEntry && cell.adjacent ? 'text-slate-400 hover:bg-primary-50 hover:text-slate-600 cursor-pointer font-medium' : ''}
                ${!isSelected && !hasEntry && !cell.adjacent ? 'text-slate-300 cursor-default' : ''}
                ${!isSelected && !hasEntry && cell.adjacent ? 'text-slate-300 hover:bg-slate-50 hover:text-slate-400 cursor-pointer' : ''}
                ${isToday ? 'ring-2 ring-primary-400' : ''}
              `}
            >
              {cell.d}
              {hasEntry && <span className={`w-1 h-1 rounded-full mt-0.5 ${isSelected ? 'bg-primary-200' : cell.adjacent ? 'bg-primary-300' : 'bg-primary-400'}`} />}
            </button>
          )
        })}
      </div>
    </div>
  )
}

function DatePicker({ value, onChange }) {
  const [open, setOpen] = useState(false)
  const [viewYear, setViewYear] = useState(() => Number(value.slice(0, 4)))
  const [viewMonth, setViewMonth] = useState(() => Number(value.slice(5, 7)) - 1)
  const wrapRef = useRef(null)

  useEffect(() => {
    if (!open) return
    setViewYear(Number(value.slice(0, 4)))
    setViewMonth(Number(value.slice(5, 7)) - 1)
  }, [open])

  useEffect(() => {
    function handleClickOutside(e) {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false)
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  const firstDay = new Date(viewYear, viewMonth, 1).getDay()
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate()
  const cells = []
  for (let i = 0; i < firstDay; i++) cells.push(null)
  for (let d = 1; d <= daysInMonth; d++) cells.push(d)
  const fmt = (d) => `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`
  const DAYS = ['日', '一', '二', '三', '四', '五', '六']
  const today = toDateStr()

  const goPrevMonth = () => viewMonth === 0
    ? (setViewYear(y => y - 1), setViewMonth(11))
    : setViewMonth(m => m - 1)
  const goNextMonth = () => viewMonth === 11
    ? (setViewYear(y => y + 1), setViewMonth(0))
    : setViewMonth(m => m + 1)

  return (
    <div className="relative inline-block" ref={wrapRef}>
      <button
        type="button"
        onClick={() => setOpen(o => !o)}
        className="flex items-center gap-2 text-sm border border-slate-200 rounded-xl px-3 py-2 hover:border-primary-300 focus:outline-none focus:ring-2 focus:ring-primary-300 transition text-slate-700"
      >
        <svg className="w-4 h-4 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 012.25-2.25h13.5A2.25 2.25 0 0121 7.5v11.25m-18 0A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75m-18 0v-7.5A2.25 2.25 0 015.25 9h13.5A2.25 2.25 0 0121 11.25v7.5" />
        </svg>
        <span>{value}</span>
      </button>

      {open && (
        <div className="absolute z-10 mt-2 bg-white rounded-2xl border border-slate-200 shadow-lg p-3 w-64">
          <div className="flex items-center justify-between mb-2">
            <button
              type="button" onClick={goPrevMonth} aria-label="上一個月"
              className="p-1.5 rounded-lg text-slate-400 hover:text-primary-600 hover:bg-primary-50 transition"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
              </svg>
            </button>
            <span className="text-sm font-semibold text-slate-700">{viewYear} 年 {viewMonth + 1} 月</span>
            <button
              type="button" onClick={goNextMonth} aria-label="下一個月"
              className="p-1.5 rounded-lg text-slate-400 hover:text-primary-600 hover:bg-primary-50 transition"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
              </svg>
            </button>
          </div>
          <div className="grid grid-cols-7 gap-1 mb-1">
            {DAYS.map(d => <div key={d} className="text-center text-xs text-slate-400 py-1">{d}</div>)}
          </div>
          <div className="grid grid-cols-7 gap-1">
            {cells.map((d, i) => {
              if (!d) return <div key={i} />
              const dateStr = fmt(d)
              const isSelected = value === dateStr
              const isToday = dateStr === today
              return (
                <button
                  key={i} type="button"
                  onClick={() => { onChange(dateStr); setOpen(false) }}
                  className={`aspect-square rounded-lg text-sm flex items-center justify-center transition
                    ${isSelected ? 'bg-primary-600 text-white font-medium' : 'text-slate-700 hover:bg-primary-50'}
                    ${isToday && !isSelected ? 'ring-2 ring-primary-400' : ''}
                  `}
                >
                  {d}
                </button>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}

function SectionLabel({ children, className }) {
  return (
    <p className={`text-sm font-semibold border-b-2 border-current pb-1 mb-3 ${className}`}>
      {children}
    </p>
  )
}

function JournalViewer({ parsed }) {
  return (
    <div className="space-y-5">
      {parsed?.entries.length > 0 && (
        <div>
          <SectionLabel className="text-primary-700">📋 今日工作紀錄</SectionLabel>
          <div className="bg-primary-50 rounded-xl p-4 border-l-4 border-primary-400">
            <ul className="divide-y divide-primary-200">
              {parsed.entries.map((e, i) => {
                const match = e.match(/^\[(.+?)\]\s*(.*)$/)
                return (
                  <li key={i} className="text-sm text-slate-700 leading-relaxed py-2 first:pt-0 last:pb-0 text-justify">
                    {match ? (
                      <>
                        <span className="font-bold text-primary-700">{match[1]}</span>
                        <span className="text-slate-300 mx-1.5">|</span>
                        {match[2]}
                      </>
                    ) : e}
                  </li>
                )
              })}
            </ul>
          </div>
        </div>
      )}

      {parsed?.highlights.length > 0 && (
        <div>
          <SectionLabel className="text-accent-700">✨ 履歷亮點故事</SectionLabel>
          <div className="space-y-3">
            {parsed.highlights.map((h, i) => (
              <div key={i} className="bg-accent-50 border border-accent-200 rounded-xl p-4 border-l-4 border-l-accent-400">
                <span className="inline-block mb-3 text-xs bg-accent-100 text-accent-700 px-2.5 py-0.5 rounded-full font-medium">
                  {h.category || '其他'}
                </span>
                <div className="space-y-1.5 text-sm text-justify">
                  <p className="leading-relaxed">
                    <span className="font-semibold text-accent-600">問題：</span>
                    <span className="text-slate-700">{h.problem}</span>
                  </p>
                  <p className="leading-relaxed">
                    <span className="font-semibold text-primary-600">解法：</span>
                    <span className="text-slate-700">{h.solution}</span>
                  </p>
                  <p className="leading-relaxed">
                    <span className="font-semibold text-primary-400">成效：</span>
                    <span className="text-slate-700">{h.result}</span>
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {parsed?.tags.length > 0 && (
        <div>
          <SectionLabel className="text-slate-500">🏷️ 標籤</SectionLabel>
          <div className="flex flex-wrap gap-1.5">
            {parsed.tags.map(t => (
              <span key={t} className="text-xs bg-primary-50 text-primary-600 border border-primary-200 px-3 py-1 rounded-full">
                {t}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

export default function HistoryPage() {
  const { listJournals, loadJournal, saveJournal, deleteJournal, syncJournalHighlights } = useDrive()
  const { justRefreshed } = useAuth()
  const now = new Date()
  const [year, setYear]         = useState(now.getFullYear())
  const [month, setMonth]       = useState(now.getMonth())
  // 先用上次快取的日誌清單顯示月曆標記，背景再抓新資料靜默更新
  const [files, setFiles]       = useState(() => getCache('files') || [])
  const [selected, setSelected] = useState(null)
  const [content, setContent]   = useState(null)
  const [parsed, setParsed]     = useState(null)
  const [editing, setEditing]   = useState(false)
  const [editMd, setEditMd]     = useState('')
  const [loading, setLoading]   = useState(false)
  const [saving, setSaving]     = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [calOpen, setCalOpen]   = useState(false)
  const [creating, setCreating] = useState(false)
  const [newDate, setNewDate]   = useState(toDateStr())
  const [newMd, setNewMd]       = useState('')
  // 使用者正在手動切日期／存檔時，背景預抓要讓路，避免搶頻寬拖慢正式請求
  const prefetchPaused = useRef(false)
  // 記錄「最新一次點擊的日期」，連續快速切換時，較舊、後回來的請求要被丟棄，
  // 不然回應順序跟點擊順序不一致時，畫面內容會跟標題對不上、看起來像在亂跳
  const latestRequestRef = useRef(null)

  const markedDates = new Set(files.map(f => dateFromFilename(f.name)))
  const sortedEntryDates = [...markedDates].sort()
  const selectedIdx = selected ? sortedEntryDates.indexOf(selected) : -1
  const prevEntryDate = selectedIdx > 0 ? sortedEntryDates[selectedIdx - 1] : null
  const nextEntryDate = selectedIdx >= 0 && selectedIdx < sortedEntryDates.length - 1
    ? sortedEntryDates[selectedIdx + 1] : null

  const refresh = useCallback(() => {
    listJournals().then(setFiles).catch(console.error)
  }, [listJournals])

  useEffect(() => { refresh() }, [refresh])

  // 背景預先載入「目前顯示月份」裡還沒快取過的日誌內容，
  // 這樣使用者點開某一天時大機率已經是快取好的，不用等 API
  useEffect(() => {
    const ym = `${year}-${String(month + 1).padStart(2, '0')}`
    const toPrefetch = files
      .map(f => dateFromFilename(f.name))
      .filter(d => d.slice(0, 7) === ym && getCache(`entry_${d}`) == null)

    if (toPrefetch.length === 0) return
    let cancelled = false
    let next = 0
    const wait = (ms) => new Promise(r => setTimeout(r, ms))
    async function worker() {
      while (!cancelled && next < toPrefetch.length) {
        // 有正式請求在跑（切日期／存檔）就先讓路，等它結束再繼續補抓
        if (prefetchPaused.current) { await wait(300); continue }
        const date = toPrefetch[next++]
        await loadJournal(date).catch(() => {})
        await wait(150) // 每抓完一筆喘一下，避免持續佔用連線
      }
    }
    // 只開一條背景請求，優先權最低，不跟前景搶頻寬
    worker()
    return () => { cancelled = true }
  }, [files, year, month, loadJournal])

  // Token 即將過期觸發 redirect 前，持續把草稿存入 sessionStorage
  useEffect(() => {
    if (editing && selected && editMd) {
      sessionStorage.setItem('draft_date', selected)
      sessionStorage.setItem('draft_content', editMd)
    }
  }, [editing, selected, editMd])

  // redirect 回來後（justRefreshed=true）自動還原草稿
  useEffect(() => {
    if (!justRefreshed) return
    const date    = sessionStorage.getItem('draft_date')
    const content = sessionStorage.getItem('draft_content')
    if (date && content) {
      setSelected(date)
      setEditing(true)
      setEditMd(content)
      setContent(content)
      setParsed(parseJournalMd(content))
      sessionStorage.removeItem('draft_date')
      sessionStorage.removeItem('draft_content')
    }
  }, [justRefreshed])

  function startCreating() {
    const today = toDateStr()
    setNewDate(today)
    setNewMd('')
    setCreating(true)
    setSelected(null)
    setContent(null)
    setEditing(false)
  }

  function handleNewDateChange(date) {
    setNewDate(date)
  }

  async function handleCreate() {
    if (!newDate || !newMd.trim()) return
    if (markedDates.has(newDate) && !confirm(`${newDate} 已有日誌，確定覆蓋？`)) return
    const date = newDate
    const mdToSave = newMd

    // 樂觀更新：畫面立刻切到檢視模式、月曆先標記這天，不等 API 回來才有反應
    setCreating(false)
    setSelected(date)
    setContent(mdToSave)
    setParsed(parseJournalMd(mdToSave))
    setCache(`entry_${date}`, mdToSave)
    setFiles(prev => prev.some(f => dateFromFilename(f.name) === date)
      ? prev
      : [...prev, { id: `optimistic-${date}`, name: journalFilename(date), modifiedTime: new Date().toISOString() }]
    )

    setSaving(true)
    prefetchPaused.current = true
    try {
      // 日誌檔與履歷亮點檔互不依賴，平行寫入
      await Promise.all([
        saveJournal(date, mdToSave),
        syncJournalHighlights(date, mdToSave),
      ])
      refresh() // 背景把真正的檔案清單換回來，不擋畫面
    } catch (e) {
      alert(`儲存失敗，內容還沒真的存進 Google Drive：${e.message}\n請重新整理後再試一次。`)
    } finally { setSaving(false); prefetchPaused.current = false }
  }

  async function selectDate(date) {
    // 選到的日期不在目前顯示的月份時，日曆也跟著切過去
    const [y, m] = date.split('-').map(Number)
    setYear(y)
    setMonth(m - 1)

    setSelected(date)
    setCreating(false)
    setEditing(false)
    setCalOpen(false)

    // 標記這是目前最新的一次點擊，等一下請求回來時要核對還是不是這次點的
    latestRequestRef.current = date

    // 有快取就先顯示舊內容，不用空白轉圈，背景再抓新的靜默更新
    const cached = getCache(`entry_${date}`)
    if (cached != null) {
      setContent(cached)
      setParsed(parseJournalMd(cached))
      setLoading(false)
    } else {
      setLoading(true)
    }

    prefetchPaused.current = true
    try {
      const md = await loadJournal(date)
      // 使用者點擊當下這通請求還沒回來，就已經又點了別的日期 → 這筆是過期回應，丟掉不套用
      if (latestRequestRef.current !== date) return
      setContent(md)
      setParsed(parseJournalMd(md))
    } catch (e) {
      if (latestRequestRef.current !== date) return
      console.error(e)
    } finally {
      // 只有還是最新這筆才解除 loading／解除讓路，避免過期的請求把新請求的狀態蓋掉
      if (latestRequestRef.current === date) {
        setLoading(false)
        prefetchPaused.current = false
      }
    }
  }

  async function handleSave() {
    if (!selected) return
    const date = selected
    const mdToSave = editMd

    // 樂觀更新：畫面立刻切回檢視、顯示新內容，不等 API 回來才有反應
    setContent(mdToSave)
    setParsed(parseJournalMd(mdToSave))
    setEditing(false)
    setCache(`entry_${date}`, mdToSave)
    sessionStorage.removeItem('draft_date')
    sessionStorage.removeItem('draft_content')

    setSaving(true)
    prefetchPaused.current = true
    try {
      // 日誌檔與履歷亮點檔互不依賴，平行寫入
      await Promise.all([
        saveJournal(date, mdToSave),
        syncJournalHighlights(date, mdToSave),
      ])
    } catch (e) {
      alert(`儲存失敗，內容還沒真的存進 Google Drive：${e.message}\n請重新編輯後再試一次。`)
    } finally { setSaving(false); prefetchPaused.current = false }
  }

  async function handleDelete() {
    if (!selected || !confirm(`確定刪除 ${selected} 的日誌？`)) return
    setDeleting(true)
    try {
      await deleteJournal(selected)
      setSelected(null)
      setContent(null)
      refresh()
    } catch (e) { alert('刪除失敗：' + e.message) }
    finally { setDeleting(false) }
  }

  return (
    <div className="max-w-4xl mx-auto px-4 py-6 grid grid-cols-1 md:grid-cols-[300px_1fr] gap-6">

      {/* 左側欄 */}
      <div className="space-y-3">
        <button
          onClick={startCreating}
          className="w-full py-2.5 rounded-xl bg-primary-600 text-white text-sm font-semibold hover:bg-primary-700 transition"
        >
          + 新增日誌
        </button>

        {/* 行動版：收合日曆按鈕 */}
        <button
          onClick={() => setCalOpen(v => !v)}
          className="md:hidden w-full flex items-center justify-between px-4 py-2.5 bg-white border border-slate-200 rounded-xl text-sm text-slate-600"
        >
          <span>📅 {year} 年{month + 1} 月</span>
          <span className="text-slate-400">{calOpen ? '▲' : '▼'}</span>
        </button>

        {/* 日曆：桌機永遠顯示，手機收合 */}
        <div className={`${calOpen ? 'block' : 'hidden'} md:block`}>
          <Calendar
            year={year} month={month}
            markedDates={markedDates} selected={selected}
            onSelect={selectDate}
            onYearMonth={(y, m) => { setYear(y); setMonth(m) }}
          />
        </div>

      </div>

      {/* 右側內容 */}
      <div className="bg-white rounded-2xl border border-slate-200 min-h-64 overflow-hidden">

        {/* 新增日誌表單 */}
        {creating && (
          <div className="p-5">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-bold text-slate-800">新增日誌</h2>
              <div className="flex gap-2">
                <button onClick={handleCreate} disabled={saving}
                  className="text-sm px-4 py-1.5 rounded-lg bg-primary-600 text-white hover:bg-primary-700 disabled:opacity-50">
                  {saving ? '儲存中...' : '儲存'}
                </button>
                <button onClick={() => setCreating(false)}
                  className="text-sm px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600">取消</button>
              </div>
            </div>
            <div className="mb-3">
              <label className="text-xs text-slate-500 block mb-1">日期</label>
              <DatePicker value={newDate} onChange={handleNewDateChange} />
            </div>
            <textarea
              value={newMd} onChange={e => setNewMd(e.target.value)}
              placeholder={`## 今日工作紀錄\n- \n\n## 履歷亮點故事\n- 問題：| 解法：| 成效：\n\n## 關鍵字標籤`}
              className="w-full h-80 text-sm font-mono border border-slate-200 rounded-xl p-3 resize-none focus:outline-none focus:ring-2 focus:ring-primary-300"
            />
          </div>
        )}

        {/* 空白提示 */}
        {!creating && !selected && (
          <div className="flex flex-col items-center justify-center h-64 text-slate-400 text-sm gap-2">
            <span className="text-3xl">📅</span>
            <p>從左側選擇日期或新增日誌</p>
          </div>
        )}

        {/* 載入中 */}
        {!creating && selected && loading && (
          <div className="flex items-center justify-center h-64 text-slate-400 text-sm">載入中...</div>
        )}

        {/* 檢視 / 編輯 */}
        {!creating && selected && !loading && content && (
          <>
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
              <div className="flex items-center gap-1">
                {!editing && (
                  <button
                    onClick={() => prevEntryDate && selectDate(prevEntryDate)}
                    disabled={!prevEntryDate}
                    title="上一篇日誌"
                    className="p-1.5 rounded-lg text-slate-400 hover:text-primary-600 hover:bg-primary-50 transition disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-slate-400"
                  >
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
                    </svg>
                  </button>
                )}
                <div>
                  <p className="text-xs text-slate-400 mb-0.5 flex items-center gap-1.5">
                    工作日誌
                    {saving && <span className="text-primary-400">· 同步中...</span>}
                  </p>
                  <h2 className="font-bold text-slate-800 text-base">{selected}</h2>
                </div>
                {!editing && (
                  <button
                    onClick={() => nextEntryDate && selectDate(nextEntryDate)}
                    disabled={!nextEntryDate}
                    title="下一篇日誌"
                    className="p-1.5 rounded-lg text-slate-400 hover:text-primary-600 hover:bg-primary-50 transition disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-slate-400"
                  >
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
                    </svg>
                  </button>
                )}
              </div>
              <div className="flex gap-2">
                {!editing ? (
                  <>
                    <button onClick={() => { setEditing(true); setEditMd(content) }} title="編輯"
                      className="p-1.5 rounded-lg text-slate-400 hover:text-primary-600 hover:bg-primary-50 transition">
                      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L10.582 16.07a4.5 4.5 0 01-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 011.13-1.897l8.932-8.931zm0 0L19.5 7.125M18 14v4.75A2.25 2.25 0 0115.75 21H5.25A2.25 2.25 0 013 18.75V8.25A2.25 2.25 0 015.25 6H10" />
                      </svg>
                    </button>
                    <button onClick={handleDelete} disabled={deleting} title="刪除"
                      className="p-1.5 rounded-lg text-slate-400 hover:text-accent-600 hover:bg-accent-50 transition disabled:opacity-50">
                      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6M9 7V4h6v3M4 7h16" />
                      </svg>
                    </button>
                  </>
                ) : (
                  <>
                    <button onClick={handleSave} disabled={saving}
                      className="text-sm px-4 py-1.5 rounded-lg bg-primary-600 text-white hover:bg-primary-700 font-medium disabled:opacity-50">
                      {saving ? '儲存中...' : '儲存'}
                    </button>
                    <button onClick={() => {
                      setEditing(false)
                      sessionStorage.removeItem('draft_date')
                      sessionStorage.removeItem('draft_content')
                    }}
                      className="text-sm px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600">取消</button>
                  </>
                )}
              </div>
            </div>

            <div className="p-5">
              {editing ? (
                <textarea
                  value={editMd} onChange={e => setEditMd(e.target.value)}
                  className="w-full h-80 text-sm font-mono border border-slate-200 rounded-xl p-3 resize-none focus:outline-none focus:ring-2 focus:ring-primary-300"
                />
              ) : (
                <JournalViewer parsed={parsed} />
              )}
            </div>
          </>
        )}
      </div>
    </div>
  )
}
