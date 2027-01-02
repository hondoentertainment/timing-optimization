import { useCallback, useEffect, useRef, useState } from 'react'
import type { EventGroup } from '../calendarGroups'
import { applyCalendar } from '../calendarGroups'
import * as changes from '../state'
import { loadState, saveState, STORAGE_KEY } from '../storage'
import type { AppState, Interest, Settings } from '../types'
import { getWeekStart } from '../utils/week'

type NameResult = { ok: true; id: string } | { ok: false; reason: changes.NameProblem }

export function useAppStore() {
  const [state, setState] = useState<AppState>(loadState)
  const [currentWeek, setCurrentWeek] = useState(() => getWeekStart())
  const [saveFailed, setSaveFailed] = useState(false)

  // The newest state, readable inside event handlers. React may run a setState
  // updater later, so results such as "duplicate name" cannot be read from one.
  const latest = useRef(state)

  const apply = useCallback((next: AppState) => {
    latest.current = next
    setState(next)
    setSaveFailed(!saveState(next))
  }, [])

  // Another tab saved: show its data instead of overwriting it later.
  useEffect(() => {
    function onStorage(e: StorageEvent) {
      if (e.key !== STORAGE_KEY && e.key !== null) return
      latest.current = loadState()
      setState(latest.current)
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  const weekData = changes.getWeek(state, currentWeek)

  /** Applies a change that may have nothing to do; reports whether it did anything. */
  function applyIfChanged(next: AppState | null): boolean {
    if (!next) return false
    apply(next)
    return true
  }

  return {
    state,
    saveFailed,
    currentWeek,
    setCurrentWeek,
    goToCurrentWeek: () => setCurrentWeek(getWeekStart()),
    freeHours: changes.getFreeHours(state),
    weekData,
    plannedTotal: changes.sumHours(state, weekData.planned),
    actualTotal: changes.sumHours(state, weekData.actual),

    updateSettings: (settings: Settings) => apply({ ...latest.current, settings }),
    replaceState: apply,

    addInterest(name: string): NameResult {
      const problem = changes.checkName(latest.current, name)
      if (problem) return { ok: false, reason: problem }
      const id = crypto.randomUUID()
      apply(changes.addInterest(latest.current, id, name))
      return { ok: true, id }
    },
    renameInterest(id: string, name: string): NameResult {
      const problem = changes.checkName(latest.current, name, id)
      if (problem) return { ok: false, reason: problem }
      apply(changes.updateInterest(latest.current, id, { name: changes.normalizeName(name) }))
      return { ok: true, id }
    },
    updateInterest: (id: string, change: Partial<Pick<Interest, 'color' | 'goalHours'>>) =>
      apply(changes.updateInterest(latest.current, id, change)),
    moveInterest: (id: string, direction: 'up' | 'down') =>
      apply(changes.moveInterest(latest.current, id, direction)),
    removeInterest: (id: string) => apply(changes.removeInterest(latest.current, id)),

    setPlanned: (id: string, hours: number) =>
      apply(changes.setHours(latest.current, currentWeek, 'planned', id, hours)),
    setActual: (id: string, hours: number) =>
      apply(changes.setHours(latest.current, currentWeek, 'actual', id, hours)),
    setNotes: (notes: string) => apply(changes.setNotes(latest.current, currentWeek, notes)),

    copyLastPlan: () => applyIfChanged(changes.copyLastPlan(latest.current, currentWeek)),
    planFromHistory: (weeks: number) =>
      applyIfChanged(changes.planFromHistory(latest.current, currentWeek, weeks)),
    planFromGoals() {
      const result = changes.planFromGoals(latest.current, currentWeek)
      if (result) apply(result.state)
      return result
    },
    splitOpenHours: () => applyIfChanged(changes.splitOpenHours(latest.current, currentWeek)),

    applyCalendar: (
      kind: 'planned' | 'actual',
      groups: EventGroup[],
      choices: Record<string, string>,
    ) => apply(applyCalendar(latest.current, currentWeek, kind, groups, choices)),

    startTimer: (id: string) => apply(changes.startTimer(latest.current, id, Date.now())),
    stopTimer() {
      const result = changes.stopTimer(latest.current, Date.now())
      apply(result.state)
      return result
    },
  }
}

export type AppStore = ReturnType<typeof useAppStore>
