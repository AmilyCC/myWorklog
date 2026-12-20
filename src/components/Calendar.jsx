import { useState } from 'react'
import { toDateStr, parseDateStr, addDays, WEEKDAYS } from '../utils/journalUtils'
import { Icon } from './ui'

const fmt = (y, m, d) => `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`
const MONTHS = Array.from({ length: 12 }, (_, i) => `${i + 1} 月`)

function DayCell({ dateStr, day, dim, hasEntry, isSelected, isToday, onSelect, compact }) {
  return (
    <button
      type="button"
      onClick={() => onSelect(dateStr)}
      aria-label={dateStr + (hasEntry ? '（有日誌）' : '')}
      aria-current={isSelected ? 'date' : undefined}
      className={`relative ${compact ? 'h-11' : 'aspect-square'} rounded-xl text-sm flex flex-col items-center justify-center transition
        ${isSelected ? 'bg-primary-500 text-white font-semibold shadow-card'
          : dim ? 'text-ink-faint/50 hover:bg-primary-50'
          : hasEntry ? 'text-ink font-medium hover:bg-primary-50'
          : 'text-ink-faint hover:bg-primary-50'}
        ${isToday && !isSelected ? 'ring-1 ring-inset ring-primary-300' : ''}`}
    >
      {day}
      <span className={`w-1 h-1 rounded-full mt-0.5 ${hasEntry ? (isSelected ? 'bg-white/80' : 'bg-accent-400') : 'bg-transparent'}`} />
    </button>
  )
}

// 月曆：每一天都可以點（沒有日誌的日子點了可以直接開始寫）
export function MonthCalendar({ year, month, dateSet, selected, onSelect, onYearMonth }) {
  const [pickerOpen, setPickerOpen] = useState(false)
  const firstDay = new Date(year, month, 1).getDay()
  const daysInMonth = new Date(year, month + 1, 0).getDate()
  const today = toDateStr()
  const start = addDays(fmt(year, month, 1), -firstDay)
  const total = Math.ceil((firstDay + daysInMonth) / 7) * 7
  const cells = Array.from({ length: total }, (_, i) => addDays(start, i))
  const thisYear = new Date().getFullYear()
  const years = Array.from({ length: thisYear - 2024 + 2 }, (_, i) => 2024 + i)

  const shift = (n) => {
    const d = new Date(year, month + n, 1)
    onYearMonth(d.getFullYear(), d.getMonth())
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-2">
        <button onClick={() => shift(-1)} aria-label="上一個月" className="icon-btn w-8 h-8"><Icon name="left" className="w-4 h-4" /></button>
        {pickerOpen ? (
          <div className="flex items-center gap-1">
            <select value={year} onChange={e => { onYearMonth(Number(e.target.value), month); setPickerOpen(false) }}
              className="field w-auto py-1 px-2">
              {years.map(y => <option key={y} value={y}>{y} 年</option>)}
            </select>
            <select value={month} onChange={e => { onYearMonth(year, Number(e.target.value)); setPickerOpen(false) }}
              className="field w-auto py-1 px-2">
              {MONTHS.map((m, i) => <option key={i} value={i}>{m}</option>)}
            </select>
          </div>
        ) : (
          <button onClick={() => setPickerOpen(true)}
            className="font-serif font-bold text-ink hover:text-primary-600 transition px-2 py-1 rounded-lg">
            {year} 年 {month + 1} 月
          </button>
        )}
        <button onClick={() => shift(1)} aria-label="下一個月" className="icon-btn w-8 h-8"><Icon name="right" className="w-4 h-4" /></button>
      </div>
      <div className="grid grid-cols-7 gap-0.5 mb-1">
        {WEEKDAYS.map(d => <div key={d} className="text-center text-[11px] text-ink-faint py-1">{d}</div>)}
      </div>
      <div className="grid grid-cols-7 gap-0.5">
        {cells.map(dateStr => {
          const d = parseDateStr(dateStr)
          return (
            <DayCell
              key={dateStr} dateStr={dateStr} day={d.getDate()}
              dim={d.getMonth() !== month}
              hasEntry={dateSet.has(dateStr)}
              isSelected={selected === dateStr} isToday={dateStr === today}
              onSelect={onSelect}
            />
          )
        })}
      </div>
    </div>
  )
}

// 手機用的單週日期列
export function WeekStrip({ dateSet, selected, onSelect }) {
  const today = toDateStr()
  const start = addDays(selected, -parseDateStr(selected).getDay())
  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i))

  return (
    <div className="flex items-center gap-1">
      <button onClick={() => onSelect(addDays(selected, -7))} aria-label="上一週" className="icon-btn w-7 h-11 shrink-0"><Icon name="left" className="w-4 h-4" /></button>
      <div className="grid grid-cols-7 gap-0.5 flex-1">
        {days.map((dateStr, i) => (
          <div key={dateStr} className="flex flex-col items-stretch">
            <span className="text-center text-[10px] text-ink-faint mb-0.5">{WEEKDAYS[i]}</span>
            <DayCell
              compact dateStr={dateStr} day={parseDateStr(dateStr).getDate()}
              hasEntry={dateSet.has(dateStr)}
              isSelected={selected === dateStr} isToday={dateStr === today}
              onSelect={onSelect}
            />
          </div>
        ))}
      </div>
      <button onClick={() => onSelect(addDays(selected, 7))} aria-label="下一週" className="icon-btn w-7 h-11 shrink-0"><Icon name="right" className="w-4 h-4" /></button>
    </div>
  )
}
