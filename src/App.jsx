import { useState, useCallback } from 'react'
import { AuthProvider, useAuth } from './contexts/AuthContext'
import { JournalProvider } from './contexts/JournalContext'
import LoginPage from './components/LoginPage'
import { TopNav, BottomNav } from './components/Nav'
import JournalPage from './pages/JournalPage'
import HighlightsPage from './pages/HighlightsPage'
import SearchPage from './pages/SearchPage'
import InsightsPage from './pages/InsightsPage'
import { toDateStr } from './utils/journalUtils'

function Shell() {
  const [tab, setTab] = useState('journal')
  const [selected, setSelected] = useState(toDateStr)
  // 搜尋條件放在這層，從回顧頁點分類／標籤可以直接帶到搜尋頁
  const [search, setSearch] = useState({ q: '', category: '' })

  const openDate = useCallback((date) => { setSelected(date); setTab('journal'); window.scrollTo(0, 0) }, [])
  const openSearch = useCallback((s) => { setSearch({ q: '', category: '', ...s }); setTab('search'); window.scrollTo(0, 0) }, [])

  return (
    <div className="min-h-screen pb-20 md:pb-8">
      <TopNav active={tab} setActive={setTab} />
      {/* 分頁都保持掛載、只是隱藏，切換時不會丟失編輯中的內容 */}
      <div hidden={tab !== 'journal'}><JournalPage selected={selected} setSelected={setSelected} openSearch={openSearch} /></div>
      <div hidden={tab !== 'highlights'}><HighlightsPage openDate={openDate} /></div>
      <div hidden={tab !== 'search'}><SearchPage search={search} setSearch={setSearch} openDate={openDate} /></div>
      <div hidden={tab !== 'insights'}><InsightsPage openDate={openDate} openSearch={openSearch} /></div>
      <BottomNav active={tab} setActive={setTab} />
    </div>
  )
}

function AppContent() {
  const { token } = useAuth()
  if (!token) return <LoginPage />
  return <JournalProvider><Shell /></JournalProvider>
}

export default function App() {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  )
}
