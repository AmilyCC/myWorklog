// 示範模式：只在本機開發（npm run dev）時可用，網址加 ?demo 進入。
// 用記憶體裡的假資料取代 Google Drive，不用登入就能看畫面；正式站永遠是 false。
function detect() {
  if (!import.meta.env.DEV || typeof window === 'undefined') return false
  const p = new URLSearchParams(window.location.search)
  if (p.has('demo')) sessionStorage.setItem('pmj_demo', p.get('demo') === '0' ? '0' : '1')
  return sessionStorage.getItem('pmj_demo') === '1'
}

export const DEMO = detect()
