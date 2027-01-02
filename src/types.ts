export const TOTAL_WEEKLY_HOURS = 168

export interface Settings {
  sleepHours: number
  workHours: number
}

export interface Interest {
  id: string
  name: string
  color: string
  goalHours?: number
}

export interface WeekData {
  planned: Record<string, number>
  actual: Record<string, number>
  notes?: string
  /** The share of the hours above that came from a calendar file. */
  fromCalendar?: { planned?: Record<string, number>; actual?: Record<string, number> }
}

export interface AppState {
  settings: Settings
  interests: Interest[]
  weeks: Record<string, WeekData>
  /** Event name to interest id, or '' to leave that event out. */
  calendarRules?: Record<string, string>
  /** The interest being timed now, if any. */
  timer?: { interestId: string; startedAt: number }
}

export type View = 'home' | 'plan' | 'track' | 'review' | 'interests' | 'settings'

export interface TrendRow {
  interestId: string
  name: string
  color: string
  avgPlanned: number
  avgActual: number
  avgDelta: number
  weeklyActuals: number[]
  /** How many of the weeks had any hours logged. */
  loggedWeeks: number
  chronicUnder: boolean
}

export interface DashboardInsight {
  type: 'under' | 'over' | 'goal' | 'unallocated'
  interestName: string
  message: string
}
