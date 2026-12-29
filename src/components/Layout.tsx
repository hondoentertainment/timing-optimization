import type { View } from '../types'

const NAV: { id: View; label: string; icon: string }[] = [
  { id: 'home', label: 'Overview', icon: '◉' },
  { id: 'plan', label: 'Plan', icon: '◎' },
  { id: 'track', label: 'Track', icon: '◑' },
  { id: 'review', label: 'Review', icon: '◐' },
  { id: 'interests', label: 'Interests', icon: '◫' },
  { id: 'settings', label: 'Settings', icon: '⚙\uFE0E' },
]

interface LayoutProps {
  view: View
  onViewChange: (view: View) => void
  children: React.ReactNode
}

/** A sidebar on wide screens, a bar along the bottom on phones. */
export function Layout({ view, onViewChange, children }: LayoutProps) {
  return (
    <div className="min-h-screen">
      <aside className="fixed inset-x-0 bottom-0 z-20 border-t border-[var(--separator)] bg-[var(--bg-elevated)]/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl md:inset-y-0 md:right-auto md:w-[var(--sidebar-width)] md:border-t-0 md:border-r md:pb-0">
        <div className="hidden items-center gap-2.5 px-5 pt-8 pb-6 md:flex">
          <div className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-[var(--accent)] text-[15px] font-semibold text-white">
            168
          </div>
          <p className="text-[15px] font-semibold text-[var(--label)]">Hours a week</p>
        </div>

        <nav aria-label="Main" className="flex md:block md:space-y-0.5 md:px-3">
          {NAV.map((item) => (
            <button
              key={item.id}
              type="button"
              aria-current={view === item.id ? 'page' : undefined}
              onClick={() => onViewChange(item.id)}
              className={`flex min-h-14 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors md:min-h-0 md:w-full md:flex-row md:justify-start md:gap-3 md:rounded-[var(--radius-md)] md:px-3 md:py-2.5 md:text-[15px] ${
                view === item.id
                  ? 'text-[var(--accent)] md:bg-[var(--accent-soft)]'
                  : 'text-[var(--label-secondary)] hover:text-[var(--label)] md:hover:bg-[var(--fill-secondary)]'
              }`}
            >
              <span aria-hidden className="w-5 text-center text-[16px] md:text-[13px]">
                {item.icon}
              </span>
              {item.label}
            </button>
          ))}
        </nav>
      </aside>

      <div className="md:ml-[var(--sidebar-width)]">
        <main className="mx-auto max-w-3xl px-4 pt-6 pb-28 sm:px-6 md:px-10 md:py-10">
          {children}
        </main>
      </div>
    </div>
  )
}
