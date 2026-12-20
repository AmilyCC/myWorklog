import { useEffect, useRef, useState } from 'react'
import { CategoryChip, Icon } from './ui'

// 分類選擇器：點開後從用過的分類裡挑，或直接打一個新的
export default function CategoryPicker({ value, onChange, options, placeholder = '分類', align = 'left' }) {
  const [open, setOpen] = useState(false)
  const [text, setText] = useState('')
  const ref = useRef(null)

  useEffect(() => {
    if (!open) return
    const close = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false) }
    document.addEventListener('mousedown', close)
    document.addEventListener('touchstart', close)
    return () => {
      document.removeEventListener('mousedown', close)
      document.removeEventListener('touchstart', close)
    }
  }, [open])

  const pick = (c) => { onChange(c); setOpen(false); setText('') }
  const t = text.trim()
  const shown = options.filter(c => !t || c.includes(t))

  return (
    <div ref={ref} className="relative inline-block">
      <button type="button" onClick={() => setOpen(o => !o)} aria-haspopup="listbox" aria-expanded={open}
        className="inline-flex items-center gap-0.5 rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-300">
        {value
          ? <CategoryChip name={value} />
          : <span className="text-xs px-2.5 py-0.5 rounded-full border border-dashed border-ink-faint/60 text-ink-faint">{placeholder}</span>}
        <Icon name="down" className="w-3 h-3 text-ink-faint" />
      </button>

      {open && (
        <div className={`absolute z-40 mt-1.5 w-64 max-w-[80vw] card shadow-pop p-3 ${align === 'right' ? 'right-0' : 'left-0'}`}>
          <input
            autoFocus value={text} onChange={e => setText(e.target.value)}
            onKeyDown={e => {
              if (e.key === 'Enter' && t) { e.preventDefault(); pick(t) }
              if (e.key === 'Escape') setOpen(false)
            }}
            placeholder="搜尋或輸入新分類，按 Enter"
            className="field py-1.5 mb-2"
          />
          <div className="flex flex-wrap gap-1.5 max-h-44 overflow-y-auto">
            {shown.map(c => <CategoryChip key={c} name={c} onClick={() => pick(c)} active={c === value ? true : undefined} />)}
            {t && !options.includes(t) && (
              <button type="button" onClick={() => pick(t)} className="text-xs px-2.5 py-0.5 rounded-full bg-primary-500 text-white">
                新增「{t}」
              </button>
            )}
            {shown.length === 0 && !t && <span className="text-xs text-ink-faint">還沒有分類</span>}
          </div>
          {value && (
            <button type="button" onClick={() => pick('')} className="mt-2 text-xs text-ink-faint hover:text-accent-600">
              不設分類
            </button>
          )}
        </div>
      )}
    </div>
  )
}
