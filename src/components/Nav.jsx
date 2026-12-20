import { useAuth } from '../contexts/AuthContext'
import { useJournals } from '../contexts/JournalContext'
import { DEMO } from '../demo'
import { Icon, Spinner } from './ui'

export const TABS = [
  { id: 'journal',    label: '日誌', icon: 'book' },
  { id: 'highlights', label: '亮點', icon: 'star' },
  { id: 'search',     label: '搜尋', icon: 'search' },
  { id: 'insights',   label: '回顧', icon: 'chart' },
]

// 桌機：上方導覽列
export function TopNav({ active, setActive }) {
  const { user, logout } = useAuth()
  const { saving, indexed, listed } = useJournals()

  return (
    <header className="sticky top-0 z-30 bg-paper/85 backdrop-blur border-b border-line">
      <div className="max-w-5xl mx-auto px-4 flex items-center justify-between h-14 gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <img src="/logo.png" alt="" className="w-8 h-8 rounded-full object-cover ring-1 ring-line" />
          <span className="font-serif font-bold text-ink truncate">工作日誌</span>
          {DEMO && <span className="text-[11px] bg-amber-100 text-amber-800 px-2 py-0.5 rounded-full">示範資料</span>}
        </div>

        <nav className="hidden md:flex gap-1">
          {TABS.map(t => (
            <button
              key={t.id} onClick={() => setActive(t.id)}
              className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-sm font-medium transition ${
                active === t.id ? 'bg-white text-primary-700 shadow-card' : 'text-ink-soft hover:text-ink hover:bg-white/60'
              }`}
            >
              <Icon name={t.icon} className="w-4 h-4" />{t.label}
            </button>
          ))}
        </nav>

        <div className="flex items-center gap-2 text-xs text-ink-faint">
          {saving
            ? <span className="flex items-center gap-1.5 text-primary-500"><Spinner className="w-3.5 h-3.5" />同步中</span>
            : listed && !indexed.ready
              ? <span className="hidden sm:inline">載入日誌 {indexed.done}/{indexed.total}</span>
              : null}
          {user && (
            <>
              {user.picture && <img src={user.picture} alt="" className="w-7 h-7 rounded-full" referrerPolicy="no-referrer" />}
              <span className="text-sm text-ink-soft hidden lg:block">{user.name}</span>
              <button onClick={logout} title="登出" aria-label="登出" className="icon-btn w-8 h-8">
                <Icon name="logout" className="w-4 h-4" />
              </button>
            </>
          )}
        </div>
      </div>
    </header>
  )
}

// 手機：底部分頁列
export function BottomNav({ active, setActive }) {
  return (
    <nav className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur border-t border-line pb-safe">
      <div className="grid grid-cols-4">
        {TABS.map(t => (
          <button
            key={t.id} onClick={() => setActive(t.id)}
            className={`flex flex-col items-center gap-0.5 pt-2 pb-1.5 text-[11px] font-medium transition ${
              active === t.id ? 'text-primary-600' : 'text-ink-faint'
            }`}
          >
            <Icon name={t.icon} className="w-5 h-5" strokeWidth={active === t.id ? 2.2 : 1.8} />
            {t.label}
          </button>
        ))}
      </div>
    </nav>
  )
}
