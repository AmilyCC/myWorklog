import { useState } from 'react'
import { AuthProvider, useAuth } from './contexts/AuthContext'
import LoginPage from './components/LoginPage'
import TabNav from './components/TabNav'
import HistoryPage from './pages/HistoryPage'
import HighlightsPage from './pages/HighlightsPage'

function AppContent() {
  const { token } = useAuth()
  const [tab, setTab] = useState('history')

  if (!token) return <LoginPage />

  return (
    <div className="min-h-screen bg-slate-50">
      <TabNav active={tab} setActive={setTab} />
      {/* 兩個分頁都保持掛載，不用時只是隱藏，這樣沒在看的那頁也會在背景把資料抓好，
          切過去時就是現成的，不用重新等 API */}
      <div hidden={tab !== 'history'}><HistoryPage /></div>
      <div hidden={tab !== 'highlights'}><HighlightsPage /></div>
    </div>
  )
}

export default function App() {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  )
}
