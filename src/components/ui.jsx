import { useEffect, useRef } from 'react'

const PATHS = {
  left: 'M15 19l-7-7 7-7',
  right: 'M9 5l7 7-7 7',
  down: 'M19 9l-7 7-7-7',
  up: 'M5 15l7-7 7 7',
  plus: 'M12 5v14M5 12h14',
  x: 'M6 6l12 12M18 6L6 18',
  check: 'M5 13l4 4L19 7',
  edit: 'M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L10.582 16.07a4.5 4.5 0 01-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 011.13-1.897l8.932-8.931zm0 0L19.5 7.125M18 14v4.75A2.25 2.25 0 0115.75 21H5.25A2.25 2.25 0 013 18.75V8.25A2.25 2.25 0 015.25 6H10',
  trash: 'M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6M9 7V4h6v3M4 7h16',
  search: 'M21 21l-4.35-4.35M17 10.5a6.5 6.5 0 11-13 0 6.5 6.5 0 0113 0z',
  book: 'M12 6.5C10.5 5.2 8.3 4.5 6 4.5c-1 0-2 .15-3 .45v13.6c1-.3 2-.45 3-.45 2.3 0 4.5.7 6 2m0-13.6c1.5-1.3 3.7-2 6-2 1 0 2 .15 3 .45v13.6c-1-.3-2-.45-3-.45-2.3 0-4.5.7-6 2m0-13.6v13.6',
  star: 'M11.48 3.5a.56.56 0 011.04 0l2.13 5.11c.08.2.26.33.47.35l5.52.44c.5.04.7.66.32.99l-4.2 3.6a.56.56 0 00-.18.56l1.28 5.38a.56.56 0 01-.84.61l-4.72-2.88a.56.56 0 00-.59 0l-4.72 2.88a.56.56 0 01-.84-.61l1.28-5.38a.56.56 0 00-.18-.56l-4.2-3.6a.56.56 0 01.32-.99l5.52-.44a.56.56 0 00.47-.35l2.12-5.11z',
  chart: 'M4 20V10m6 10V4m6 16v-7m4 7H2',
  calendar: 'M7 3v3m10-3v3M4 9h16M6 5h12a2 2 0 012 2v12a2 2 0 01-2 2H6a2 2 0 01-2-2V7a2 2 0 012-2z',
  code: 'M8 8l-4 4 4 4m8-8l4 4-4 4M14 5l-4 14',
  arrowUp: 'M12 19V5m-6 6l6-6 6 6',
  arrowDown: 'M12 5v14m-6-6l6 6 6-6',
  logout: 'M15 12H4m11 0l-4-4m4 4l-4 4M10 4h8a2 2 0 012 2v12a2 2 0 01-2 2h-8',
  refresh: 'M4 4v6h6M20 20v-6h-6M5.5 15a7 7 0 0012.2 2.5M18.5 9A7 7 0 006.3 6.5',
}

export function Icon({ name, className = 'w-5 h-5', strokeWidth = 1.8 }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={strokeWidth} aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" d={PATHS[name]} />
    </svg>
  )
}

// 分類顏色：同一個分類名稱永遠得到同一個顏色（依名稱算出來，不用另外存設定）
const HUES = [
  { chip: 'bg-indigo-50 text-indigo-700 ring-indigo-200', dot: 'bg-indigo-400', hex: '#818cf8' },
  { chip: 'bg-rose-50 text-rose-700 ring-rose-200', dot: 'bg-rose-400', hex: '#fb7185' },
  { chip: 'bg-amber-50 text-amber-800 ring-amber-200', dot: 'bg-amber-400', hex: '#fbbf24' },
  { chip: 'bg-emerald-50 text-emerald-700 ring-emerald-200', dot: 'bg-emerald-400', hex: '#34d399' },
  { chip: 'bg-sky-50 text-sky-700 ring-sky-200', dot: 'bg-sky-400', hex: '#38bdf8' },
  { chip: 'bg-violet-50 text-violet-700 ring-violet-200', dot: 'bg-violet-400', hex: '#a78bfa' },
  { chip: 'bg-teal-50 text-teal-700 ring-teal-200', dot: 'bg-teal-400', hex: '#2dd4bf' },
  { chip: 'bg-orange-50 text-orange-700 ring-orange-200', dot: 'bg-orange-400', hex: '#fb923c' },
]
const NEUTRAL = { chip: 'bg-stone-100 text-stone-600 ring-stone-200', dot: 'bg-stone-300', hex: '#d6d3d1' }

export function catColor(name) {
  if (!name) return NEUTRAL
  let h = 0
  for (const ch of name) h = (h * 31 + ch.codePointAt(0)) >>> 0
  return HUES[h % HUES.length]
}

export function CategoryChip({ name, onClick, active, count, size = 'sm' }) {
  const c = catColor(name)
  const Tag = onClick ? 'button' : 'span'
  return (
    <Tag
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      className={`inline-flex items-center gap-1 rounded-full ring-1 ring-inset font-medium whitespace-nowrap transition
        ${size === 'sm' ? 'text-xs px-2.5 py-0.5' : 'text-sm px-3 py-1'}
        ${c.chip}
        ${onClick ? 'hover:brightness-95 cursor-pointer' : ''}
        ${active === false ? 'opacity-45 grayscale' : ''}
        ${active === true ? 'ring-2' : ''}`}
    >
      {name || '未分類'}
      {count != null && <span className="opacity-60 font-normal">{count}</span>}
    </Tag>
  )
}

// 會隨內容長高的輸入框
export function AutoTextarea({ value, onChange, className = '', minRows = 1, autoFocus, ...rest }) {
  const ref = useRef(null)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${el.scrollHeight + 2}px`
  }, [value])
  useEffect(() => { if (autoFocus) ref.current?.focus() }, [autoFocus])
  return (
    <textarea
      ref={ref} rows={minRows} value={value}
      onChange={e => onChange(e.target.value)}
      className={`field resize-none leading-relaxed ${className}`}
      {...rest}
    />
  )
}

export function Spinner({ className = 'w-5 h-5' }) {
  return <span className={`inline-block border-2 border-primary-200 border-t-primary-500 rounded-full animate-spin ${className}`} />
}

export function EmptyState({ icon = 'book', title, children }) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-14 px-6 gap-3">
      <div className="w-12 h-12 rounded-2xl bg-primary-50 text-primary-400 flex items-center justify-center">
        <Icon name={icon} className="w-6 h-6" />
      </div>
      {title && <p className="text-ink-soft font-medium">{title}</p>}
      {children && <div className="text-sm text-ink-faint max-w-xs">{children}</div>}
    </div>
  )
}

// 把文字裡符合關鍵字的地方標亮
export function Highlighted({ text, query }) {
  if (!query) return text
  const q = query.toLowerCase()
  const parts = []
  let i = 0
  const lower = text.toLowerCase()
  while (i < text.length) {
    const j = lower.indexOf(q, i)
    if (j === -1) { parts.push(text.slice(i)); break }
    if (j > i) parts.push(text.slice(i, j))
    parts.push(<mark key={j} className="bg-amber-200/70 text-inherit rounded px-0.5">{text.slice(j, j + q.length)}</mark>)
    i = j + q.length
  }
  return <>{parts}</>
}
