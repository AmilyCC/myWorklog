import { useMemo, useState } from 'react'
import { useJournals } from '../contexts/JournalContext'
import { toDateStr, addDays, parseDateStr, WEEKDAYS } from '../utils/journalUtils'
import { CategoryChip, EmptyState } from '../components/ui'

function Tile({ label, value, unit, note }) {
  return (
    <div className="card p-4">
      <p className="text-xs text-ink-faint">{label}</p>
      <p className="mt-1 font-serif font-bold text-3xl text-ink tabular-nums">
        {value}<span className="text-sm font-sans font-normal text-ink-faint ml-1">{unit}</span>
      </p>
      {note && <p className="text-xs text-ink-faint mt-1">{note}</p>}
    </div>
  )
}

// 熱度圖的色階：同一個色相由淺到深，0 是底色
const HEAT = ['#EEF2F6', '#D8DFFD', '#B5BFFA', '#6D7AEF', '#4453C0']
const heatLevel = (n) => (n === 0 ? 0 : n <= 2 ? 1 : n <= 4 ? 2 : n <= 7 ? 3 : 4)

export default function InsightsPage({ openDate, openSearch }) {
  const { days, categories, categoryCounts, indexed } = useJournals()
  const [tip, setTip] = useState(null)

  const stats = useMemo(() => {
    const today = toDateStr()
    const ym = today.slice(0, 7)
    const byDate = new Map(days.map(d => [d.date, d]))
    const entryTotal = days.reduce((n, d) => n + d.items.length, 0)
    const hlTotal = days.reduce((n, d) => n + d.highlights.length, 0)
    const thisMonth = days.filter(d => d.date.startsWith(ym))

    // 最近 12 個月，每月的紀錄筆數
    const months = []
    const base = new Date()
    for (let i = 11; i >= 0; i--) {
      const d = new Date(base.getFullYear(), base.getMonth() - i, 1)
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
      const inMonth = days.filter(x => x.date.startsWith(key))
      months.push({ key, label: `${d.getMonth() + 1}月`, year: d.getFullYear(), days: inMonth.length, entries: inMonth.reduce((n, x) => n + x.items.length, 0) })
    }

    // 最近 26 週的每日熱度，從週日開始排
    const end = addDays(today, 6 - parseDateStr(today).getDay())
    const start = addDays(end, -26 * 7 + 1)
    const weeks = []
    for (let w = 0; w < 26; w++) {
      weeks.push(Array.from({ length: 7 }, (_, i) => {
        const date = addDays(start, w * 7 + i)
        return { date, n: byDate.get(date)?.items.length ?? 0, future: date > today }
      }))
    }

    const tagCounts = {}
    for (const d of days) for (const t of d.tags) tagCounts[t] = (tagCounts[t] || 0) + 1
    const tags = Object.entries(tagCounts).sort((a, b) => b[1] - a[1])

    return { entryTotal, hlTotal, thisMonth, months, weeks, tags }
  }, [days])

  if (days.length === 0) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-6">
        <EmptyState icon="chart" title={indexed.ready ? '還沒有日誌可以回顧' : '日誌載入中…'} />
      </div>
    )
  }

  const maxMonth = Math.max(1, ...stats.months.map(m => m.entries))
  const cats = categories.filter(c => categoryCounts[c]).slice(0, 12)
  const maxCat = Math.max(1, ...cats.map(c => categoryCounts[c]))

  return (
    <div className="max-w-5xl mx-auto px-4 py-4 md:py-6 space-y-4">
      {!indexed.ready && (
        <p className="text-xs text-ink-faint px-1">日誌載入中 {indexed.done}/{indexed.total}，數字會陸續更新</p>
      )}

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Tile label="累計記錄天數" value={days.length} unit="天" note={`最早 ${days[days.length - 1].date}`} />
        <Tile label="累計工作紀錄" value={stats.entryTotal} unit="筆" note={`平均每天 ${(stats.entryTotal / days.length).toFixed(1)} 筆`} />
        <Tile label="本月記錄" value={stats.thisMonth.length} unit="天" note={`${stats.thisMonth.reduce((n, d) => n + d.items.length, 0)} 筆紀錄`} />
        <Tile label="履歷亮點" value={stats.hlTotal} unit="筆" />
      </div>

      <div className="grid md:grid-cols-2 gap-4">
        <section className="card p-5">
          <h2 className="font-serif font-bold text-ink">每月工作紀錄筆數</h2>
          <p className="text-xs text-ink-faint mb-4">最近 12 個月</p>
          <div className="flex items-end gap-1.5 h-40" role="img" aria-label="最近 12 個月每月工作紀錄筆數長條圖">
            {stats.months.map(m => (
              <div key={m.key} className="group flex-1 flex flex-col items-center justify-end h-full min-w-0">
                <span className="text-[11px] text-ink-soft tabular-nums mb-1 opacity-0 group-hover:opacity-100 transition">{m.entries}</span>
                <div
                  title={`${m.year} 年 ${m.label}：${m.entries} 筆、${m.days} 天`}
                  className="w-full max-w-[28px] rounded-t bg-primary-400 group-hover:bg-primary-600 transition-colors"
                  style={{ height: `${(m.entries / maxMonth) * 100}%`, minHeight: m.entries ? 3 : 0 }}
                />
                <span className="text-[10px] text-ink-faint mt-1.5 whitespace-nowrap">{m.label}</span>
              </div>
            ))}
          </div>
        </section>

        <section className="card p-5">
          <h2 className="font-serif font-bold text-ink">紀錄熱度</h2>
          <p className="text-xs text-ink-faint mb-4">最近 26 週，顏色越深當天紀錄越多，點格子開啟那天</p>
          <div className="flex gap-1.5">
            <div className="grid grid-rows-7 gap-[3px] text-[10px] text-ink-faint leading-none">
              {WEEKDAYS.map((w, i) => <span key={w} className="h-3 flex items-center">{i % 2 === 1 ? w : ''}</span>)}
            </div>
            <div className="flex gap-[3px] overflow-x-auto scrollbar-none">
              {stats.weeks.map((week, wi) => (
                <div key={wi} className="grid grid-rows-7 gap-[3px]">
                  {week.map(c => c.future ? <span key={c.date} className="w-3 h-3" /> : (
                    <button
                      key={c.date} type="button"
                      onClick={() => c.n && openDate(c.date)}
                      onMouseEnter={() => setTip(c)} onMouseLeave={() => setTip(null)}
                      aria-label={`${c.date}：${c.n} 筆`}
                      className={`w-3 h-3 rounded-[3px] ${c.n ? 'cursor-pointer hover:ring-2 hover:ring-primary-300' : 'cursor-default'}`}
                      style={{ background: HEAT[heatLevel(c.n)] }}
                    />
                  ))}
                </div>
              ))}
            </div>
          </div>
          <div className="flex items-center justify-between mt-3 text-[11px] text-ink-faint h-4">
            <span className="tabular-nums">{tip ? `${tip.date}（週${WEEKDAYS[parseDateStr(tip.date).getDay()]}）：${tip.n} 筆` : ''}</span>
            <span className="flex items-center gap-1">少{HEAT.map(c => <i key={c} className="w-3 h-3 rounded-[3px]" style={{ background: c }} />)}多</span>
          </div>
        </section>
      </div>

      <section className="card p-5">
        <h2 className="font-serif font-bold text-ink">工作類型分布</h2>
        <p className="text-xs text-ink-faint mb-4">依每筆紀錄開頭的分類統計，點一列看該分類的所有紀錄</p>
        <ul className="space-y-1">
          {cats.map(c => (
            <li key={c}>
              <button onClick={() => openSearch({ category: c })}
                className="group w-full grid grid-cols-[7rem_1fr_2.5rem] items-center gap-3 py-1 rounded-lg hover:bg-paper px-1 -mx-1 transition">
                <span className="text-sm text-ink-soft text-left truncate">{c}</span>
                <span className="h-3 rounded-full bg-paper overflow-hidden">
                  <span className="block h-full rounded-full bg-primary-400 group-hover:bg-primary-600 transition-colors" style={{ width: `${(categoryCounts[c] / maxCat) * 100}%` }} />
                </span>
                <span className="text-sm text-ink tabular-nums text-right">{categoryCounts[c]}</span>
              </button>
            </li>
          ))}
        </ul>
      </section>

      {stats.tags.length > 0 && (
        <section className="card p-5">
          <h2 className="font-serif font-bold text-ink">標籤</h2>
          <p className="text-xs text-ink-faint mb-3">數字是出現的天數，點標籤搜尋</p>
          <div className="flex flex-wrap gap-1.5">
            {stats.tags.slice(0, 60).map(([t, n]) => (
              <CategoryChip key={t} name={t} count={n} onClick={() => openSearch({ q: t })} />
            ))}
          </div>
        </section>
      )}
    </div>
  )
}
