import { useState } from 'react'
import { TimerBar } from './components/TimerBar'
import { Layout } from './components/Layout'
import { HomeView } from './components/HomeView'
import { PlanView } from './components/PlanView'
import { TrackView } from './components/TrackView'
import { ReviewView } from './components/ReviewView'
import { InterestsView } from './components/InterestsView'
import { SettingsView } from './components/SettingsView'
import { useAppStore } from './hooks/useAppStore'
import { useKeyboardShortcuts } from './hooks/useKeyboardShortcuts'
import type { View } from './types'

function App() {
  const [view, setView] = useState<View>('home')
  const store = useAppStore()

  useKeyboardShortcuts({
    setView,
    currentWeek: store.currentWeek,
    setCurrentWeek: store.setCurrentWeek,
  })

  return (
    <Layout view={view} onViewChange={setView}>
      {store.saveFailed && (
        <p role="alert" className="mb-6 rounded-[var(--radius-lg)] bg-[var(--bg-elevated)] px-4 py-3 text-[15px] text-[var(--danger)]">
          Your browser is not saving changes. Save a backup in Settings before you close this page.
        </p>
      )}
      <TimerBar store={store} />
      {view === 'home' && <HomeView store={store} onNavigate={setView} />}
      {view === 'plan' && <PlanView store={store} />}
      {view === 'track' && <TrackView store={store} onNavigate={setView} />}
      {view === 'review' && <ReviewView store={store} onNavigate={setView} />}
      {view === 'interests' && <InterestsView store={store} />}
      {view === 'settings' && <SettingsView store={store} />}
    </Layout>
  )
}

export default App
