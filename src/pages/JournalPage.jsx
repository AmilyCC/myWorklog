import { useEffect, useMemo, useState } from 'react'
import { useJournals } from '../contexts/JournalContext'
import { HIGHLIGHT_CATEGORIES } from '../config'
import { parseJournalMd, splitEntry, joinEntry, toDateStr, parseDateStr, WEEKDAYS } from '../utils/journalUtils'
import { MonthCalendar, WeekStrip } from '../components/Calendar'
import JournalEditor, { initEditor, editorToMd } from '../components/JournalEditor'
import CategoryPicker from '../components/CategoryPicker'
import { AutoTextarea, CategoryChip, EmptyState, Icon, Spinner } from '../components/ui'

const DRAFT_KEY = 'pmj_draft'       // 編輯中的整篇日誌
const QUICK_KEY = 'pmj_quick_draft' // 快速新增打到一半的字

// 登入每小時會整頁轉址換一次憑證，打到一半的內容先放 sessionStorage，轉回來再還原
const readSession = (k) => { try { return JSON.parse(sessionStorage.getItem(k)) } catch { return null } }
const writeSession = (k, v) => { try { v == null ? sessionStorage.removeItem(k) : sessionStorage.setItem(k, JSON.stringify(v)) } catch { /* ignore */ } }

function QuickAdd({ date, categories, onAdd }) {
  const saved = readSession(QUICK_KEY)
  const [text, setText] = useState(saved?.date === date ? saved.text : '')
  const [category, setCategory] = useState(saved?.date === date ? saved.category : '')

  useEffect(() => {
    writeSession(QUICK_KEY, text.trim() ? { date, text, category } : null)
  }, [date, text, category])

  const submit = () => {
    if (!text.trim()) return
    onAdd(joinEntry({ category, text }))
    setText('')
  }

  return (
    <div className="rounded-2xl border border-line bg-paper/60 p-3 focus-within:border-primary-300 focus-within:bg-white transition">
      <AutoTextarea
        value={text} onChange={setText} minRows={2}
        onKeyDown={e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); submit() } }}
        placeholder="記一筆：做了什麼、跟誰、結果如何"
        aria-label="快速新增一筆工作紀錄"
        className="border-transparent bg-transparent px-1 py-0.5 focus:ring-0 focus:border-transparent"
      />
      <div className="flex items-center justify-between mt-2">
        <CategoryPicker value={category} onChange={setCategory} options={categories} placeholder="選分類" />
        <div className="flex items-center gap-2">
          <span className="hidden sm:inline text-[11px] text-ink-faint">Ctrl + Enter</span>
          <button type="button" onClick={submit} disabled={!text.trim()} className="btn-primary py-1.5">
            <Icon name="plus" className="w-4 h-4" />加入
          </button>
        </div>
      </div>
    </div>
  )
}

function JournalViewer({ parsed, openSearch }) {
  return (
    <div className="space-y-7">
      {parsed.entries.length > 0 && (
        <section>
          <h3 className="section-title mb-3">今日工作紀錄</h3>
          <ul className="space-y-3.5">
            {parsed.entries.map((e, i) => {
              const { category, text } = splitEntry(e)
              return (
                <li key={i} className="flex flex-col sm:flex-row sm:items-start gap-1.5 sm:gap-3">
                  <div className="sm:w-24 shrink-0 sm:text-right sm:pt-0.5">
                    {category && <CategoryChip name={category} onClick={() => openSearch({ category })} />}
                  </div>
                  <p className="text-[15px] leading-7 text-ink flex-1">{text}</p>
                </li>
              )
            })}
          </ul>
        </section>
      )}

      {parsed.highlights.length > 0 && (
        <section>
          <h3 className="section-title mb-3">履歷亮點故事</h3>
          <div className="space-y-3">
            {parsed.highlights.map((h, i) => (
              <div key={i} className="rounded-2xl bg-accent-50/60 border border-accent-200 p-4">
                <span className="inline-block mb-2.5 text-xs bg-white text-accent-700 ring-1 ring-inset ring-accent-200 px-2.5 py-0.5 rounded-full font-medium">
                  {h.category || '其他'}
                </span>
                <dl className="space-y-1.5 text-sm leading-6">
                  {[['問題', h.problem], ['解法', h.solution], ['成效', h.result]].map(([k, v]) => (
                    <div key={k} className="flex gap-2.5">
                      <dt className="font-semibold text-accent-700 shrink-0">{k}</dt>
                      <dd className="text-ink">{v}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            ))}
          </div>
        </section>
      )}

      {parsed.tags.length > 0 && (
        <section>
          <h3 className="section-title mb-2.5">關鍵字標籤</h3>
          <div className="flex flex-wrap gap-1.5">
            {parsed.tags.map(t => (
              <button key={t} type="button" onClick={() => openSearch({ q: t })}
                className="text-xs bg-primary-50 text-primary-700 hover:bg-primary-100 px-2.5 py-1 rounded-full transition">
                # {t}
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  )
}

export default function JournalPage({ selected, setSelected, openSearch }) {
  const { dates, dateSet, docs, days, categories, listed, error, saving, save, addEntry, remove, refresh } = useJournals()
  const today = toDateStr()
  const sel = parseDateStr(selected)
  const [view, setView] = useState({ y: sel.getFullYear(), m: sel.getMonth() })
  const [calOpen, setCalOpen] = useState(false) // 手機：展開整月月曆
  const [editor, setEditor] = useState(null)   // 非 null 表示編輯中
  const [editDate, setEditDate] = useState(null)
  const [deleting, setDeleting] = useState(false)
  const [saveError, setSaveError] = useState('')

  const md = docs[selected]
  const exists = dateSet.has(selected)
  const parsed = useMemo(() => parseJournalMd(md || ''), [md])
  const isEmptyDoc = parsed.entries.length + parsed.highlights.length + parsed.tags.length === 0
  const editing = editor != null && editDate === selected

  // 選到的日期換月時，月曆跟著切
  useEffect(() => {
    const d = parseDateStr(selected)
    setView({ y: d.getFullYear(), m: d.getMonth() })
  }, [selected])

  // 還原轉址前編輯到一半的草稿
  useEffect(() => {
    const draft = readSession(DRAFT_KEY)
    if (draft?.date && draft.editor) {
      setSelected(draft.date)
      setEditDate(draft.date)
      setEditor(draft.editor)
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    writeSession(DRAFT_KEY, editor ? { date: editDate, editor } : null)
  }, [editor, editDate])

  const idx = dates.indexOf(selected)
  const prevEntry = idx > 0 ? dates[idx - 1] : idx === -1 ? [...dates].reverse().find(d => d < selected) : null
  const nextEntry = idx >= 0 ? dates[idx + 1] : dates.find(d => d > selected)

  function selectDate(date) {
    if (date === selected) return
    if (editor && !confirm('還有沒存的修改，確定要離開？')) return
    setEditor(null)
    setSaveError('')
    setSelected(date)
    setCalOpen(false)
  }

  function startEdit() {
    setEditDate(selected)
    setEditor(initEditor(selected, md))
  }

  async function run(fn) {
    setSaveError('')
    try { await fn() } catch (e) {
      setSaveError(`沒有存進 Google Drive：${e.message}。畫面上是你剛才的內容，請再存一次。`)
    }
  }

  function handleSave() {
    const out = editorToMd(selected, editor)
    setEditor(null)
    run(() => save(selected, out))
  }

  async function handleDelete() {
    if (!confirm(`確定刪除 ${selected} 的日誌？`)) return
    setDeleting(true)
    try { await remove(selected) } catch (e) { setSaveError('刪除失敗：' + e.message) }
    finally { setDeleting(false) }
  }

  const monthDays = days.filter(d => d.date.startsWith(`${view.y}-${String(view.m + 1).padStart(2, '0')}`))
  const loadingDoc = exists && md == null

  return (
    <div className="max-w-5xl mx-auto px-4 py-4 md:py-6 grid grid-cols-1 md:grid-cols-[300px_1fr] gap-4 md:gap-6 items-start">

      {/* 日期選擇：手機是週列（可展開整月），桌機是月曆＋當月清單 */}
      <aside className="space-y-4 md:sticky md:top-20">
        <div className="card p-3 md:p-4">
          <div className="md:hidden">
            <div className="flex items-center justify-between mb-2 px-1">
              <button onClick={() => setCalOpen(o => !o)} aria-expanded={calOpen}
                className="flex items-center gap-1 font-serif font-bold text-ink">
                {sel.getFullYear()} 年 {sel.getMonth() + 1} 月
                <Icon name={calOpen ? 'up' : 'down'} className="w-4 h-4 text-ink-faint" />
              </button>
              {selected !== today && (
                <button onClick={() => selectDate(today)} className="text-xs text-primary-600 font-medium px-2 py-1 rounded-lg hover:bg-primary-50">回到今天</button>
              )}
            </div>
            {!calOpen && <WeekStrip dateSet={dateSet} selected={selected} onSelect={selectDate} />}
          </div>
          <div className={calOpen ? 'block' : 'hidden md:block'}>
            <MonthCalendar
              year={view.y} month={view.m} dateSet={dateSet} selected={selected}
              onSelect={selectDate} onYearMonth={(y, m) => setView({ y, m })}
            />
            {selected !== today && (
              <button onClick={() => selectDate(today)} className="hidden md:block mt-3 w-full btn-soft py-1.5">回到今天</button>
            )}
          </div>
        </div>

        <div className="hidden md:block card p-4">
          <h3 className="section-title mb-2">{view.m + 1} 月的日誌 · {monthDays.length} 天</h3>
          {monthDays.length === 0
            ? <p className="text-sm text-ink-faint py-2">這個月還沒有日誌</p>
            : (
              <ul className="-mx-2 max-h-[40vh] overflow-y-auto">
                {monthDays.map(d => (
                  <li key={d.date}>
                    <button onClick={() => selectDate(d.date)}
                      className={`w-full text-left px-2 py-1.5 rounded-lg flex gap-2.5 items-baseline transition ${d.date === selected ? 'bg-primary-50' : 'hover:bg-paper'}`}>
                      <span className={`text-sm font-semibold tabular-nums shrink-0 w-10 ${d.date === selected ? 'text-primary-700' : 'text-ink-soft'}`}>
                        {Number(d.date.slice(8))} 日
                      </span>
                      <span className="text-xs text-ink-faint truncate">{d.items[0]?.text || '（沒有紀錄）'}</span>
                      <span className="text-[11px] text-ink-faint ml-auto shrink-0">{d.items.length} 筆</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
        </div>
      </aside>

      {/* 當天內容 */}
      <main className="card overflow-hidden min-w-0">
        <div className="flex items-center justify-between gap-2 px-4 md:px-6 py-4 border-b border-line">
          <div className="flex items-center gap-1 min-w-0">
            <button onClick={() => prevEntry && selectDate(prevEntry)} disabled={!prevEntry || editing} title="上一篇日誌" aria-label="上一篇日誌" className="icon-btn w-8 h-8">
              <Icon name="left" className="w-4 h-4" />
            </button>
            <div className="px-1 min-w-0">
              <h2 className="font-serif font-bold text-xl md:text-2xl text-ink leading-tight whitespace-nowrap">
                {sel.getMonth() + 1} 月 {sel.getDate()} 日
              </h2>
              <p className="text-xs text-ink-faint mt-0.5 whitespace-nowrap">
                {selected === today ? '今天 · ' : `${sel.getFullYear()} · `}週{WEEKDAYS[sel.getDay()]}
                {editing && ' · 編輯中'}
              </p>
            </div>
            <button onClick={() => nextEntry && selectDate(nextEntry)} disabled={!nextEntry || editing} title="下一篇日誌" aria-label="下一篇日誌" className="icon-btn w-8 h-8">
              <Icon name="right" className="w-4 h-4" />
            </button>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {editing ? (
              <>
                <button onClick={() => setEditor(null)} className="btn-ghost px-3">取消</button>
                <button onClick={handleSave} className="btn-primary"><Icon name="check" className="w-4 h-4" />儲存</button>
              </>
            ) : (
              <>
                <button onClick={startEdit} disabled={loadingDoc} title="編輯整篇" aria-label="編輯整篇" className="icon-btn"><Icon name="edit" /></button>
                {exists && (
                  <button onClick={handleDelete} disabled={deleting || saving} title="刪除這篇日誌" aria-label="刪除這篇日誌"
                    className="icon-btn hover:text-accent-600 hover:bg-accent-50"><Icon name="trash" /></button>
                )}
              </>
            )}
          </div>
        </div>

        {(saveError || error) && (
          <div className="mx-4 md:mx-6 mt-4 text-sm px-3.5 py-2.5 rounded-xl bg-accent-50 text-accent-700 flex items-start justify-between gap-3">
            <span>{saveError || `讀取 Google Drive 失敗：${error}`}</span>
            {!saveError && <button onClick={refresh} className="underline shrink-0">重試</button>}
          </div>
        )}

        <div className="p-4 md:p-6">
          {editing ? (
            <JournalEditor
              date={selected} editor={editor} setEditor={setEditor}
              categories={categories} highlightCategories={HIGHLIGHT_CATEGORIES}
            />
          ) : loadingDoc ? (
            <div className="flex items-center justify-center py-16 text-ink-faint text-sm gap-2"><Spinner />載入中</div>
          ) : (
            <div className="space-y-7">
              <QuickAdd key={selected} date={selected} categories={categories} onAdd={(entry) => run(() => addEntry(selected, entry))} />
              {isEmptyDoc ? (
                <EmptyState icon="book" title={selected === today ? '今天還沒有紀錄' : '這天沒有日誌'}>
                  {!listed && dates.length === 0
                    ? '正在向 Google Drive 讀取日誌清單…'
                    : '在上面記一筆，或按右上角的鉛筆一次寫完整篇。'}
                </EmptyState>
              ) : (
                <JournalViewer parsed={parsed} openSearch={openSearch} />
              )}
            </div>
          )}
        </div>
      </main>
    </div>
  )
}
