// 日誌 Markdown 的格式定義：網站與 MCP 伺服器共用這一份，兩邊寫出來的檔案才會一致。
// 這個檔案不能 import 任何瀏覽器專用或 React 的東西。

const pad = (n) => String(n).padStart(2, '0')

// 用本地時區算日期（toISOString 是 UTC，台灣早上 8 點前會變成前一天）
export const toDateStr = (d = new Date()) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

export const parseDateStr = (s) => {
  const [y, m, d] = s.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export const addDays = (dateStr, n) => {
  const d = parseDateStr(dateStr)
  d.setDate(d.getDate() + n)
  return toDateStr(d)
}

export const WEEKDAYS = ['日', '一', '二', '三', '四', '五', '六']

export const journalFilename = (date) => `工作日誌_${date}.md`

export const dateFromFilename = (name) => name.replace('工作日誌_', '').replace('.md', '')

// YYYY-MM-DD → YYYY年M月D日
export function toChineseDate(dateStr) {
  if (!dateStr) return ''
  const [y, m, d] = dateStr.split('-')
  return `${y}年${parseInt(m)}月${parseInt(d)}日`
}

// YYYY年M月D日 → YYYY-MM-DD
export function fromChineseDate(cnDate) {
  const m = cnDate.match(/(\d{4})年(\d{1,2})月(\d{1,2})日/)
  if (!m) return cnDate
  return `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`
}

// 一筆工作紀錄的寫法是「[分類] 內容」，分類可省略
export function splitEntry(entry) {
  const m = entry.match(/^\[(.+?)\]\s*([\s\S]*)$/)
  return m ? { category: m[1].trim(), text: m[2].trim() } : { category: '', text: entry.trim() }
}

export function joinEntry({ category, text }) {
  const t = oneLine(text)
  const c = (category || '').trim()
  return c ? `[${c}] ${t}` : t
}

// 每筆紀錄在檔案裡只能佔一行
const oneLine = (s) => (s || '').replace(/\s*\n+\s*/g, ' ').trim()
// 亮點用「|」分隔欄位，內容裡的半形直線要換掉才不會被切錯
const field = (s) => oneLine(s).replace(/\|/g, '｜')

export function buildJournalMd(date, entries, highlights = [], tags = []) {
  let md = `# 工作日誌 ${date}\n\n`
  md += `## 今日工作紀錄\n`
  entries.map(oneLine).filter(Boolean).forEach(e => { md += `- ${e}\n` })

  md += `\n## 履歷亮點故事\n`
  highlights
    .filter(h => h.problem?.trim() || h.solution?.trim() || h.result?.trim())
    .forEach(h => {
      md += `- 問題：${field(h.problem)} | 解法：${field(h.solution)} | 成效：${field(h.result)} [分類:${(h.category || '其他').trim()}]\n`
    })

  md += `\n## 關鍵字標籤\n`
  const cleanTags = [...new Set(tags.map(t => t.trim()).filter(Boolean))]
  if (cleanTags.length > 0) md += `${cleanTags.join('、')}\n`

  return md
}

export function parseJournalMd(content) {
  const result = { entries: [], highlights: [], tags: [] }
  if (!content) return result

  const lines = content.split('\n')
  let section = ''

  for (const raw of lines) {
    const line = raw.trimEnd()
    if (line.startsWith('## 今日工作紀錄')) { section = 'entries'; continue }
    if (line.startsWith('## 履歷亮點故事')) { section = 'highlights'; continue }
    if (line.startsWith('## 關鍵字標籤')) { section = 'tags'; continue }
    if (line.startsWith('#')) { section = ''; continue }

    if (section === 'entries' && line.startsWith('- ')) {
      const text = line.slice(2).trim()
      if (text) result.entries.push(text)
    }
    if (section === 'highlights' && line.startsWith('- ')) {
      const m = line.match(/問題：(.*?)\s*\|\s*解法：(.*?)\s*\|\s*成效：(.*?)(?:\s*\[分類:(.+?)\])?$/)
      if (m) result.highlights.push({
        problem: m[1].trim(),
        solution: m[2].trim(),
        result: m[3].trim(),
        category: m[4]?.trim() || '其他',
      })
    }
    if (section === 'tags' && line.trim()) {
      result.tags.push(...line.split(/[、,，]/).map(t => t.trim()).filter(Boolean))
    }
  }
  result.tags = [...new Set(result.tags)]

  return result
}

// 檔案裡有沒有表單編輯器看不懂的內容（自由段落、巢狀清單、其他標題…）。
// 有的話用表單存檔會把那些內容弄丟，所以要改用 Markdown 模式編輯。
export function hasUnparsedContent(content, date) {
  if (!content?.trim()) return false
  const p = parseJournalMd(content)
  const rebuilt = buildJournalMd(date, p.entries, p.highlights, p.tags)
  const norm = (s) => s.split('\n').map(l => l.trim()).filter(Boolean)
    .filter(l => !/^# /.test(l)) // 第一行標題不比對（日期寫法可能不同）
    .join('\n')
  return norm(content) !== norm(rebuilt)
}

// 在既有日誌後面加一筆紀錄；分類會順便補進標籤。content 為空時建立新日誌。
export function appendEntryToMd(content, date, entry) {
  const p = parseJournalMd(content || '')
  const { category } = splitEntry(entry)
  const tags = category && !p.tags.includes(category) ? [...p.tags, category] : p.tags
  return buildJournalMd(date, [...p.entries, entry], p.highlights, tags)
}

// 亮點匯整.md 格式：每筆亮點一個 ## 分類 block，用 --- 分隔
export function buildHighlightsMd(allHighlights) {
  if (!allHighlights.length) return '# 亮點彙整\n'
  let md = '# 亮點彙整\n\n'
  for (const h of allHighlights) {
    md += `## ${h.category || '其他'}\n`
    md += `日期：${toChineseDate(h.date)}\n`
    md += `問題：${oneLine(h.problem)}\n`
    md += `解法：${oneLine(h.solution)}\n`
    md += `成效：${oneLine(h.result)}\n`
    md += `---\n`
  }
  return md
}

export function parseHighlightsMd(content) {
  if (!content) return []
  const highlights = []
  const lines = content.split('\n')
  let current = null

  for (const line of lines) {
    const t = line.trim()
    if (t.startsWith('## ')) {
      if (current?.problem) highlights.push(current)
      current = { category: t.slice(3).trim(), date: '', problem: '', solution: '', result: '' }
    } else if (current) {
      if (t.startsWith('日期：')) current.date = fromChineseDate(t.slice(3))
      else if (t.startsWith('問題：')) current.problem = t.slice(3)
      else if (t.startsWith('解法：')) current.solution = t.slice(3)
      else if (t.startsWith('成效：')) current.result = t.slice(3)
      else if (t === '---') {
        if (current?.problem) highlights.push(current)
        current = null
      }
    }
  }
  if (current?.problem) highlights.push(current)
  return highlights
}

// 把某一天的亮點合併進亮點匯整：先拿掉那天原有的，再放進新的，依日期新到舊
export function mergeDayHighlights(existing, date, dayHighlights) {
  return [
    ...existing.filter(h => h.date !== date),
    ...dayHighlights.map(h => ({ ...h, date })),
  ].sort((a, b) => b.date.localeCompare(a.date))
}
