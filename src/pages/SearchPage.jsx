import { useMemo, useState } from 'react'
import { useJournals } from '../contexts/JournalContext'
import { toDateStr, addDays, parseDateStr, WEEKDAYS } from '../utils/journalUtils'
import { CategoryChip, EmptyState, Highlighted, Icon } from '../components/ui'

const RANGES = [
  { id: 'all', label: '全部' },
  { id: '7', label: '近 7 天' },
  { id: '30', label: '近 30 天' },
  { id: '90', label: '近 90 天' },
  { id: 'year', label: '今年' },
]

// 全文搜尋：資料來自已經載入到本機的全部日誌，打字就即時過濾
export default function SearchPage({ search, setSearch, openDate }) {
  const { days, categories, categoryCounts, indexed } = useJournals()
  const [range, setRange] = useState('all')
  const [showAllCats, setShowAllCats] = useState(false)
  const { q, category } = search
  const query = q.trim()

  const results = useMemo(() => {
    const today = toDateStr()
    const from = range === 'all' ? '' : range === 'year' ? `${today.slice(0, 4)}-01-01` : addDays(today, -Number(range) + 1)
    const ql = query.toLowerCase()
    const hit = (s) => !ql || (s || '').toLowerCase().includes(ql)
    const out = []
    for (const day of days) {
      if (from && day.date < from) continue
      const tagHit = ql && day.tags.some(t => t.toLowerCase().includes(ql))
      const items = day.items.filter(it =>
        (!category || it.category === category) && (hit(it.text) || hit(it.category) || (!category && tagHit)))
      const highlights = category ? [] : day.highlights.filter(h => ql && [h.problem, h.solution, h.result, h.category].some(hit))
      if (items.length || highlights.length) out.push({ date: day.date, items, highlights })
    }
    return out
  }, [days, query, category, range])

  const active = query || category || range !== 'all'
  const total = results.reduce((n, r) => n + r.items.length + r.highlights.length, 0)
  const usedCats = categories.filter(c => categoryCounts[c])
  const shownCats = showAllCats ? usedCats : usedCats.slice(0, 10)

  return (
    <div className="max-w-3xl mx-auto px-4 py-4 md:py-6 space-y-4">
      <div className="card p-4 space-y-3">
        <div className="relative">
          <Icon name="search" className="w-5 h-5 absolute left-3 top-1/2 -translate-y-1/2 text-ink-faint" />
          <input
            value={q} onChange={e => setSearch(s => ({ ...s, q: e.target.value }))}
            placeholder="搜尋紀錄內容、人名、票號、標籤…"
            aria-label="搜尋日誌"
            className="field pl-10 pr-9 py-2.5 text-base"
          />
          {q && (
            <button onClick={() => setSearch(s => ({ ...s, q: '' }))} aria-label="清除關鍵字"
              className="absolute right-2 top-1/2 -translate-y-1/2 icon-btn w-7 h-7"><Icon name="x" className="w-4 h-4" /></button>
          )}
        </div>

        <div className="flex gap-1.5 overflow-x-auto scrollbar-none -mx-1 px-1">
          {RANGES.map(r => (
            <button key={r.id} onClick={() => setRange(r.id)}
              className={`text-xs px-3 py-1 rounded-full whitespace-nowrap transition ${range === r.id ? 'bg-primary-600 text-white' : 'bg-paper text-ink-soft hover:bg-line'}`}>
              {r.label}
            </button>
          ))}
        </div>

        {usedCats.length > 0 && (
          <div className="flex flex-wrap gap-1.5 items-center">
            {shownCats.map(c => (
              <CategoryChip key={c} name={c} count={categoryCounts[c]}
                active={category ? c === category : undefined}
                onClick={() => setSearch(s => ({ ...s, category: s.category === c ? '' : c }))} />
            ))}
            {usedCats.length > 10 && (
              <button onClick={() => setShowAllCats(v => !v)} className="text-xs text-primary-600 hover:underline px-1">
                {showAllCats ? '收合' : `全部 ${usedCats.length} 個分類`}
              </button>
            )}
          </div>
        )}
      </div>

      <div className="flex items-center justify-between text-xs text-ink-faint px-1">
        <span>{active ? `找到 ${total} 筆，分布在 ${results.length} 天` : `共 ${days.length} 天的日誌`}</span>
        {!indexed.ready && <span>日誌載入中 {indexed.done}/{indexed.total}，結果可能還不完整</span>}
      </div>

      {!active ? (
        <EmptyState icon="search" title="輸入關鍵字或點一個分類">
          可以搜內容、人名、票號（例如 #18855），或用上面的分類與時間篩選。
        </EmptyState>
      ) : results.length === 0 ? (
        <EmptyState icon="search" title="沒有符合的紀錄">換個關鍵字，或放寬時間範圍。</EmptyState>
      ) : (
        <ul className="space-y-3">
          {results.slice(0, 100).map(r => {
            const d = parseDateStr(r.date)
            return (
              <li key={r.date} className="card p-4">
                <button onClick={() => openDate(r.date)} className="group flex items-baseline gap-2 mb-2.5">
                  <span className="font-serif font-bold text-ink group-hover:text-primary-600 transition">{r.date}</span>
                  <span className="text-xs text-ink-faint">週{WEEKDAYS[d.getDay()]}</span>
                  <span className="text-xs text-primary-600 opacity-0 group-hover:opacity-100 transition">開啟這天 →</span>
                </button>
                <ul className="space-y-2.5">
                  {r.items.map((it, i) => (
                    <li key={i} className="text-sm leading-6 text-ink">
                      {it.category && <span className="mr-2 align-middle"><CategoryChip name={it.category} /></span>}
                      <Highlighted text={it.text} query={query} />
                    </li>
                  ))}
                  {r.highlights.map((h, i) => (
                    <li key={`h${i}`} className="text-sm leading-6 text-ink rounded-xl bg-accent-50/60 border border-accent-200 px-3 py-2">
                      <span className="text-xs font-semibold text-accent-700 mr-2">亮點 · {h.category}</span>
                      <Highlighted text={`${h.problem} → ${h.solution} → ${h.result}`} query={query} />
                    </li>
                  ))}
                </ul>
              </li>
            )
          })}
          {results.length > 100 && <li className="text-center text-xs text-ink-faint py-2">只顯示最新的 100 天，請縮小範圍</li>}
        </ul>
      )}
    </div>
  )
}
