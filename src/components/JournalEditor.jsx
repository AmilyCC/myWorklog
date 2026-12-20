import { useMemo, useState } from 'react'
import { buildJournalMd, parseJournalMd, splitEntry, joinEntry, hasUnparsedContent } from '../utils/journalUtils'
import { AutoTextarea, CategoryChip, Icon } from './ui'
import CategoryPicker from './CategoryPicker'

let uid = 0
const nid = () => `k${Date.now().toString(36)}${++uid}`

// Markdown → 表單狀態
export function mdToForm(md) {
  const p = parseJournalMd(md || '')
  return {
    items: p.entries.map(e => ({ id: nid(), ...splitEntry(e) })),
    highlights: p.highlights.map(h => ({ id: nid(), ...h })),
    tags: p.tags,
  }
}

// 表單狀態 → Markdown
export function formToMd(date, form) {
  return buildJournalMd(
    date,
    form.items.filter(i => i.text.trim()).map(joinEntry),
    form.highlights,
    form.tags,
  )
}

// 編輯器的初始狀態：檔案裡有表單看不懂的內容時，直接用 Markdown 模式開，避免存檔時弄丟
export function initEditor(date, md) {
  const lossy = hasUnparsedContent(md, date)
  const form = mdToForm(md)
  if (form.items.length === 0) form.items.push({ id: nid(), category: '', text: '' })
  return { mode: lossy ? 'md' : 'form', lossy, form, md: md || buildJournalMd(date, [], [], []) }
}

export const editorToMd = (date, ed) => (ed.mode === 'md' ? ed.md : formToMd(date, ed.form))

function Section({ title, hint, children, action }) {
  return (
    <section>
      <div className="flex items-end justify-between mb-2">
        <div>
          <h3 className="section-title">{title}</h3>
          {hint && <p className="text-xs text-ink-faint mt-0.5">{hint}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  )
}

export default function JournalEditor({ date, editor, setEditor, categories, highlightCategories }) {
  const { mode, form, lossy } = editor
  const [tagText, setTagText] = useState('')
  const setForm = (fn) => setEditor(ed => ({ ...ed, form: fn(ed.form) }))

  const switchMode = (next) => {
    if (next === mode) return
    if (next === 'md') return setEditor(ed => ({ ...ed, mode: 'md', md: formToMd(date, ed.form) }))
    if (hasUnparsedContent(editor.md, date) &&
        !confirm('這份日誌有表單看不懂的內容（例如自由段落或其他標題），切到表單後存檔會遺失那些內容。確定要切換？')) return
    setEditor(ed => ({ ...ed, mode: 'form', form: mdToForm(ed.md) }))
  }

  const patchItem = (id, patch) => setForm(f => ({ ...f, items: f.items.map(i => i.id === id ? { ...i, ...patch } : i) }))
  const moveItem = (idx, dir) => setForm(f => {
    const items = [...f.items]
    const j = idx + dir
    if (j < 0 || j >= items.length) return f
    ;[items[idx], items[j]] = [items[j], items[idx]]
    return { ...f, items }
  })
  const patchHl = (id, patch) => setForm(f => ({ ...f, highlights: f.highlights.map(h => h.id === id ? { ...h, ...patch } : h) }))

  const addTag = (t) => {
    const v = t.trim()
    if (v) setForm(f => (f.tags.includes(v) ? f : { ...f, tags: [...f.tags, v] }))
    setTagText('')
  }

  // 紀錄裡用到、但還沒放進標籤的分類
  const suggestedTags = useMemo(() => {
    if (mode !== 'form') return []
    return [...new Set(form.items.map(i => i.category).filter(Boolean))].filter(c => !form.tags.includes(c))
  }, [mode, form])

  return (
    <div className="space-y-7">
      <div className="flex items-center justify-between gap-3">
        <div className="inline-flex p-0.5 bg-paper border border-line rounded-xl text-sm">
          {[['form', '表單'], ['md', 'Markdown']].map(([m, label]) => (
            <button key={m} type="button" onClick={() => switchMode(m)}
              className={`px-3 py-1 rounded-[10px] transition ${mode === m ? 'bg-white shadow-card text-primary-700 font-medium' : 'text-ink-faint hover:text-ink-soft'}`}>
              {label}
            </button>
          ))}
        </div>
        {lossy && mode === 'md' && (
          <p className="text-xs text-amber-700 bg-amber-50 rounded-lg px-2.5 py-1">這份日誌有表單以外的內容，先用 Markdown 編輯</p>
        )}
      </div>

      {mode === 'md' ? (
        <textarea
          value={editor.md} onChange={e => setEditor(ed => ({ ...ed, md: e.target.value }))}
          spellCheck={false}
          className="field font-mono text-[13px] leading-relaxed h-[28rem] resize-y"
        />
      ) : (
        <>
          <Section title="今日工作紀錄" hint="一格寫一件事">
            <div className="space-y-2.5">
              {form.items.map((it, idx) => (
                <div key={it.id} className="group rounded-xl border border-line bg-paper/50 p-2.5 focus-within:border-primary-300 focus-within:bg-white transition">
                  <div className="flex items-center justify-between mb-1.5">
                    <CategoryPicker value={it.category} onChange={c => patchItem(it.id, { category: c })} options={categories} />
                    <div className="flex items-center opacity-60 group-hover:opacity-100 group-focus-within:opacity-100 transition">
                      <button type="button" onClick={() => moveItem(idx, -1)} disabled={idx === 0} aria-label="上移" className="icon-btn w-7 h-7"><Icon name="arrowUp" className="w-3.5 h-3.5" /></button>
                      <button type="button" onClick={() => moveItem(idx, 1)} disabled={idx === form.items.length - 1} aria-label="下移" className="icon-btn w-7 h-7"><Icon name="arrowDown" className="w-3.5 h-3.5" /></button>
                      <button type="button" onClick={() => setForm(f => ({ ...f, items: f.items.filter(i => i.id !== it.id) }))} aria-label="刪除這筆" className="icon-btn w-7 h-7 hover:text-accent-600 hover:bg-accent-50"><Icon name="trash" className="w-3.5 h-3.5" /></button>
                    </div>
                  </div>
                  <AutoTextarea
                    value={it.text} onChange={v => patchItem(it.id, { text: v })}
                    placeholder="做了什麼、跟誰、結果如何"
                    className="border-transparent bg-transparent px-1 py-0.5 focus:ring-0 focus:border-transparent"
                  />
                </div>
              ))}
            </div>
            <button type="button" onClick={() => setForm(f => ({ ...f, items: [...f.items, { id: nid(), category: '', text: '' }] }))}
              className="btn-ghost mt-2 px-2.5"><Icon name="plus" className="w-4 h-4" />加一筆紀錄</button>
          </Section>

          <Section title="履歷亮點故事" hint="值得寫進履歷的事：遇到什麼問題、怎麼解、成效如何">
            <div className="space-y-3">
              {form.highlights.map(h => (
                <div key={h.id} className="rounded-xl border border-accent-200 bg-accent-50/50 p-3 space-y-2">
                  <div className="flex items-center justify-between">
                    <CategoryPicker value={h.category === '其他' ? '' : h.category} onChange={c => patchHl(h.id, { category: c || '其他' })} options={highlightCategories} />
                    <button type="button" onClick={() => setForm(f => ({ ...f, highlights: f.highlights.filter(x => x.id !== h.id) }))} aria-label="刪除這筆亮點" className="icon-btn w-7 h-7 hover:text-accent-600 hover:bg-accent-100"><Icon name="trash" className="w-3.5 h-3.5" /></button>
                  </div>
                  {[['problem', '問題'], ['solution', '解法'], ['result', '成效']].map(([k, label]) => (
                    <label key={k} className="flex gap-2 items-start">
                      <span className="text-xs font-semibold text-accent-700 w-8 shrink-0 pt-2">{label}</span>
                      <AutoTextarea value={h[k]} onChange={v => patchHl(h.id, { [k]: v })} className="py-1.5" />
                    </label>
                  ))}
                </div>
              ))}
            </div>
            <button type="button"
              onClick={() => setForm(f => ({ ...f, highlights: [...f.highlights, { id: nid(), category: '其他', problem: '', solution: '', result: '' }] }))}
              className="btn-ghost mt-2 px-2.5"><Icon name="plus" className="w-4 h-4" />加一筆亮點</button>
          </Section>

          <Section title="關鍵字標籤">
            <div className="flex flex-wrap items-center gap-1.5">
              {form.tags.map(t => (
                <span key={t} className="inline-flex items-center gap-1 text-xs bg-primary-50 text-primary-700 pl-2.5 pr-1 py-0.5 rounded-full">
                  {t}
                  <button type="button" onClick={() => setForm(f => ({ ...f, tags: f.tags.filter(x => x !== t) }))} aria-label={`移除 ${t}`}
                    className="w-4 h-4 rounded-full hover:bg-primary-200 flex items-center justify-center"><Icon name="x" className="w-2.5 h-2.5" strokeWidth={2.5} /></button>
                </span>
              ))}
              <input
                value={tagText} onChange={e => setTagText(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter' || e.key === '、' || e.key === ',') { e.preventDefault(); addTag(tagText) } }}
                onBlur={() => addTag(tagText)}
                placeholder="輸入後按 Enter"
                className="text-xs bg-transparent border-b border-line focus:border-primary-300 focus:outline-none px-1 py-1 w-32"
              />
            </div>
            {suggestedTags.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 mt-2.5 text-xs text-ink-faint">
                <span>從紀錄分類帶入：</span>
                {suggestedTags.map(c => <CategoryChip key={c} name={c} onClick={() => addTag(c)} />)}
                <button type="button" onClick={() => setForm(f => ({ ...f, tags: [...f.tags, ...suggestedTags] }))} className="text-primary-600 hover:underline">全部加入</button>
              </div>
            )}
          </Section>
        </>
      )}
    </div>
  )
}
