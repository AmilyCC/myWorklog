import { useState, useEffect, useCallback } from 'react'
import { useDrive } from '../hooks/useDrive'
import { useJournals } from '../contexts/JournalContext'
import { CategoryChip, EmptyState, Icon, Spinner, AutoTextarea, Highlighted } from '../components/ui'
import { HIGHLIGHT_CATEGORIES } from '../config'
import {
  parseHighlightsMd, buildHighlightsMd,
  parseJournalMd, dateFromFilename,
} from '../utils/journalUtils'
import { getCache } from '../utils/cache'

const CAT_STORAGE_KEY = 'highlight_categories'

function getCachedHighlights() {
  const md = getCache('highlights')
  return md != null ? parseHighlightsMd(md) : []
}

function getStoredCategories() {
  try {
    const s = localStorage.getItem(CAT_STORAGE_KEY)
    return s ? JSON.parse(s) : HIGHLIGHT_CATEGORIES
  } catch { return HIGHLIGHT_CATEGORIES }
}

export default function HighlightsPage({ openDate }) {
  const { loadHighlights, saveHighlights, listJournals, loadJournal } = useDrive()
  const { highlightsRev } = useJournals()
  // 先用上次快取的亮點資料顯示，背景再抓新資料靜默更新
  const [highlights, setHighlights]     = useState(getCachedHighlights)
  const [loading, setLoading]           = useState(() => getCache('highlights') == null)
  const [scanning, setScanning]         = useState(false)
  const [scanMsg, setScanMsg]           = useState('')
  const [error, setError]               = useState('')
  const [activeCategory, setActiveCategory] = useState('全部')
  const [editingId, setEditingId]       = useState(null)
  const [editForm, setEditForm]         = useState({})
  const [categories, setCategories]     = useState(getStoredCategories)
  const [showCatMgr, setShowCatMgr]     = useState(false)
  const [newCat, setNewCat]             = useState('')
  const [search, setSearch]             = useState('')

  const load = useCallback(() => {
    // 有快取資料時畫面已經顯示了，背景更新不用再顯示轉圈
    if (getCache('highlights') == null) setLoading(true)
    setError('')
    loadHighlights()
      .then(md => {
        const parsed = parseHighlightsMd(md)
        setHighlights(parsed)
        // 自動新增亮點裡出現過但清單沒有的分類
        setCategories(prev => {
          const newCats = [...new Set(
            parsed.map(h => h.category).filter(c => c && c !== '其他' && !prev.includes(c))
          )]
          if (newCats.length === 0) return prev
          const updated = [...prev, ...newCats]
          localStorage.setItem(CAT_STORAGE_KEY, JSON.stringify(updated))
          return updated
        })
      })
      .catch(e => setError(`載入失敗：${e.message}`))
      .finally(() => setLoading(false))
  }, [loadHighlights])

  // 開站時載入；在日誌頁存檔改到亮點時（highlightsRev 變動）也重新載入
  useEffect(() => { load() }, [load, highlightsRev])

  function persistCategories(cats) {
    setCategories(cats)
    localStorage.setItem(CAT_STORAGE_KEY, JSON.stringify(cats))
  }

  function addCategory() {
    const name = newCat.trim()
    if (!name || categories.includes(name)) return
    persistCategories([...categories, name])
    setNewCat('')
  }

  function deleteCategory(cat) {
    if (!confirm(`確定刪除分類「${cat}」？已有的亮點不受影響。`)) return
    persistCategories(categories.filter(c => c !== cat))
    if (activeCategory === cat) setActiveCategory('全部')
  }

  // 從日誌掃描匯入（只匯入尚未處理的日期）
  async function handleScanAll() {
    setScanning(true)
    setScanMsg('')
    try {
      const files = await listJournals()
      setScanMsg(`找到 ${files.length} 份日誌，掃描中...`)

      const allHighlights = []
      for (const file of files) {
        const date = dateFromFilename(file.name)
        const content = await loadJournal(date).catch(() => null)
        if (!content) continue
        parseJournalMd(content).highlights.forEach(h => allHighlights.push({ ...h, date }))
      }

      if (allHighlights.length === 0) {
        setScanMsg('掃描完畢，日誌中沒有找到任何亮點。')
        return
      }

      const processedDates = new Set(highlights.map(h => h.date))
      const newOnes = allHighlights.filter(h => !processedDates.has(h.date))
      const merged = [...highlights, ...newOnes]

      await saveHighlights(buildHighlightsMd(merged))
      setHighlights(merged)
      setScanMsg(`✅ 完成！新增 ${newOnes.length} 筆（已處理過的日期略過，總計 ${merged.length} 筆）`)
    } catch (e) {
      setScanMsg(`❌ 掃描失敗：${e.message}`)
    } finally {
      setScanning(false)
    }
  }

  function startEdit(i, h) { setEditingId(i); setEditForm({ ...h }) }

  async function saveEdit(i) {
    const updated = highlights.map((h, idx) => idx === i ? { ...editForm } : h)
    setHighlights(updated)
    setEditingId(null)
    try {
      await saveHighlights(buildHighlightsMd(updated))
    } catch (e) {
      alert('儲存失敗：' + e.message)
    }
  }

  async function deleteHighlight(i) {
    if (!confirm('確定刪除這筆亮點？')) return
    const updated = highlights.filter((_, idx) => idx !== i)
    setHighlights(updated)
    try {
      await saveHighlights(buildHighlightsMd(updated))
    } catch (e) {
      alert('刪除失敗：' + e.message)
    }
  }

  const allCategoryTabs = ['全部', ...categories]

  const searchLower = search.toLowerCase()
  const visibleWithIdx = highlights
    .map((h, i) => ({ h, i }))
    .filter(({ h }) => activeCategory === '全部' || h.category === activeCategory)
    .filter(({ h }) => !search || [h.problem, h.solution, h.result, h.category].some(
      s => s?.toLowerCase().includes(searchLower)
    ))

  const counts = Object.fromEntries(categories.map(c => [c, highlights.filter(h => h.category === c).length]))

  return (
    <div className="max-w-3xl mx-auto px-4 py-4 md:py-6 space-y-4">
      <div className="flex items-end justify-between flex-wrap gap-2 px-1">
        <div>
          <h1 className="font-serif font-bold text-2xl text-ink">履歷亮點</h1>
          <p className="text-xs text-ink-faint mt-0.5">共 {highlights.length} 筆，來自日誌裡的「履歷亮點故事」</p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => setShowCatMgr(v => !v)} className={`btn-soft py-1.5 px-3 ${showCatMgr ? 'border-primary-300 text-primary-700' : ''}`}>管理分類</button>
          <button onClick={handleScanAll} disabled={scanning} className="btn-soft py-1.5 px-3">
            {scanning ? <><Spinner className="w-3.5 h-3.5" />掃描中</> : <><Icon name="refresh" className="w-4 h-4" />從日誌匯入</>}
          </button>
        </div>
      </div>

      {showCatMgr && (
        <div className="card p-4 space-y-3">
          <p className="section-title">分類管理</p>
          <div className="flex flex-wrap gap-2">
            {categories.map(c => (
              <span key={c} className="inline-flex items-center gap-1.5 bg-paper border border-line text-ink-soft pl-3 pr-1.5 py-1 rounded-full text-sm">
                {c}
                <button onClick={() => deleteCategory(c)} aria-label={`刪除分類 ${c}`}
                  className="w-5 h-5 rounded-full text-ink-faint hover:text-accent-600 hover:bg-accent-50 flex items-center justify-center"><Icon name="x" className="w-3 h-3" strokeWidth={2.5} /></button>
              </span>
            ))}
          </div>
          <div className="flex gap-2">
            <input value={newCat} onChange={e => setNewCat(e.target.value)} onKeyDown={e => e.key === 'Enter' && addCategory()}
              placeholder="新增分類名稱" className="field flex-1" />
            <button onClick={addCategory} disabled={!newCat.trim()} className="btn-primary">新增</button>
          </div>
        </div>
      )}

      {scanMsg && (
        <div className={`text-sm px-4 py-3 rounded-xl ${
          scanMsg.startsWith('✅') ? 'bg-emerald-50 text-emerald-700' :
          scanMsg.startsWith('❌') ? 'bg-accent-50 text-accent-700' : 'bg-amber-50 text-amber-700'
        }`}>{scanMsg}</div>
      )}

      {error && (
        <div className="text-sm px-4 py-3 rounded-xl bg-accent-50 text-accent-700">
          {error}<button onClick={load} className="ml-3 underline">重試</button>
        </div>
      )}

      <div className="card p-4 space-y-3">
        <div className="relative">
          <Icon name="search" className="w-5 h-5 absolute left-3 top-1/2 -translate-y-1/2 text-ink-faint" />
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="搜尋問題、解法、成效" aria-label="搜尋亮點" className="field pl-10" />
        </div>
        <div className="flex gap-1.5 overflow-x-auto scrollbar-none -mx-1 px-1">
          {allCategoryTabs.map(c => (
            <button key={c} onClick={() => setActiveCategory(c)}
              className={`text-xs px-3 py-1 rounded-full whitespace-nowrap transition ${activeCategory === c ? 'bg-primary-600 text-white' : 'bg-paper text-ink-soft hover:bg-line'}`}>
              {c}{c !== '全部' && <span className="opacity-60 ml-1">{counts[c] ?? 0}</span>}
            </button>
          ))}
        </div>
      </div>

      {loading && <div className="flex justify-center py-12"><Spinner /></div>}

      {!loading && !error && visibleWithIdx.length === 0 && (
        <EmptyState icon="star" title={highlights.length === 0 ? '還沒有亮點' : '沒有符合的亮點'}>
          {highlights.length === 0 ? '在日誌的編輯畫面加一筆亮點，或按「從日誌匯入」把既有日誌裡的亮點掃進來。' : '換個分類或關鍵字試試。'}
        </EmptyState>
      )}

      <div className="grid gap-3">
        {visibleWithIdx.map(({ h, i }) => {
          const isEditing = editingId === i
          return (
            <article key={i} className="card p-4 md:p-5">
              {isEditing ? (
                <div className="space-y-3">
                  <label className="block">
                    <span className="text-xs font-medium text-ink-soft block mb-1">分類</span>
                    <select value={editForm.category} onChange={e => setEditForm(p => ({ ...p, category: e.target.value }))} className="field">
                      {[...new Set([...categories, editForm.category, '其他'])].map(c => <option key={c}>{c}</option>)}
                    </select>
                  </label>
                  {[['problem', '問題'], ['solution', '解法'], ['result', '成效']].map(([field, label]) => (
                    <label key={field} className="block">
                      <span className="text-xs font-medium text-ink-soft block mb-1">{label}</span>
                      <AutoTextarea value={editForm[field]} onChange={v => setEditForm(p => ({ ...p, [field]: v }))} minRows={2} />
                    </label>
                  ))}
                  <div className="flex gap-2 justify-end">
                    <button onClick={() => setEditingId(null)} className="btn-ghost">取消</button>
                    <button onClick={() => saveEdit(i)} className="btn-primary">儲存</button>
                  </div>
                </div>
              ) : (
                <>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <div className="flex items-center gap-2 min-w-0">
                      <CategoryChip name={h.category || '未分類'} />
                      {h.date && (
                        <button onClick={() => openDate(h.date)} title="開啟這天的日誌" className="text-xs text-ink-faint hover:text-primary-600 tabular-nums">{h.date}</button>
                      )}
                    </div>
                    <div className="flex items-center shrink-0">
                      <button onClick={() => startEdit(i, h)} title="編輯" aria-label="編輯" className="icon-btn w-8 h-8"><Icon name="edit" className="w-4 h-4" /></button>
                      <button onClick={() => deleteHighlight(i)} title="刪除" aria-label="刪除" className="icon-btn w-8 h-8 hover:text-accent-600 hover:bg-accent-50"><Icon name="trash" className="w-4 h-4" /></button>
                    </div>
                  </div>
                  <dl className="space-y-2 text-sm leading-6">
                    {[['問題', h.problem], ['解法', h.solution], ['成效', h.result]].map(([k, v]) => (
                      <div key={k} className="flex gap-3">
                        <dt className="font-semibold text-accent-700 shrink-0">{k}</dt>
                        <dd className="text-ink"><Highlighted text={v || ''} query={search.trim()} /></dd>
                      </div>
                    ))}
                  </dl>
                </>
              )}
            </article>
          )
        })}
      </div>
    </div>
  )
}
