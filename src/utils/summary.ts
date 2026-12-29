import { getWeek as ensureWeek, sumHours } from '../state'
import type { AppState, DashboardInsight, TrendRow } from '../types'
import { getRecentWeekStarts } from './trends'
import { getWeekStart, shiftWeek } from './week'

function roundHalf(n: number): number {
  return Math.round(n * 2) / 2
}

/**
 * How closely the week followed its plan, 0 to 100: the share of planned or
 * logged hours that went where they were planned. `null` until both exist.
 */
export function computePlanMatch(state: AppState, weekStart: string): number | null {
  const { planned, actual } = ensureWeek(state, weekStart)
  const larger = Math.max(sumHours(state, planned), sumHours(state, actual))
  if (sumHours(state, planned) === 0 || sumHours(state, actual) === 0) return null

  const matched = state.interests.reduce(
    (sum, i) => sum + Math.min(planned[i.id] ?? 0, actual[i.id] ?? 0),
    0,
  )
  return Math.round((matched / larger) * 100)
}

/**
 * Averages over the logged weeks among the last `weekCount`. A week with nothing
 * logged is missing data, not a week of zero hours, so it is left out.
 */
export function computeTrends(state: AppState, endWeek: string, weekCount = 4): TrendRow[] {
  const weeks = getRecentWeekStarts(endWeek, weekCount)
    .map((week) => ensureWeek(state, week))
    .filter((week) => sumHours(state, week.actual) > 0)
  const count = Math.max(1, weeks.length)

  return state.interests.map((interest) => {
    const planned = weeks.map((w) => w.planned[interest.id] ?? 0)
    const actual = weeks.map((w) => w.actual[interest.id] ?? 0)
    const avgPlanned = roundHalf(planned.reduce((a, b) => a + b, 0) / count)
    const avgActual = roundHalf(actual.reduce((a, b) => a + b, 0) / count)

    return {
      interestId: interest.id,
      name: interest.name,
      color: interest.color,
      avgPlanned,
      avgActual,
      avgDelta: avgActual - avgPlanned,
      weeklyActuals: actual,
      loggedWeeks: weeks.length,
      chronicUnder: planned.filter((p, i) => p > 0 && actual[i] < p).length >= 3,
    }
  })
}

export function getWeeklyHighlights(
  state: AppState,
  weekStart: string,
): { over: { name: string; delta: number } | null; under: { name: string; delta: number } | null } {
  let over: { name: string; delta: number } | null = null
  let under: { name: string; delta: number } | null = null
  const data = ensureWeek(state, weekStart)

  for (const interest of state.interests) {
    const planned = data.planned[interest.id] ?? 0
    const actual = data.actual[interest.id] ?? 0
    const delta = actual - planned
    if (delta > 0 && (!over || delta > over.delta)) {
      over = { name: interest.name, delta }
    }
    if (delta < 0 && (!under || delta < under.delta)) {
      under = { name: interest.name, delta }
    }
  }

  return { over, under }
}

export function getDashboardInsights(
  state: AppState,
  weekStart: string,
  freeHours: number,
  plannedTotal: number,
): DashboardInsight[] {
  const insights: DashboardInsight[] = []
  const data = ensureWeek(state, weekStart)
  // The running week is unfinished, so it cannot count as a missed plan yet.
  const isRunning = weekStart >= getWeekStart()
  const trends = computeTrends(state, isRunning ? shiftWeek(weekStart, -1) : weekStart, 4)
  const open = freeHours - plannedTotal

  if (open !== 0) {
    insights.push({
      type: 'unallocated',
      interestName: '',
      message:
        open > 0
          ? `${open}h of your free time has no plan yet`
          : `The plan is ${-open}h more than your free time`,
    })
  }

  for (const row of trends.filter((t) => t.chronicUnder)) {
    insights.push({
      type: 'under',
      interestName: row.name,
      message: `${row.name} got less time than planned in at least 3 of the last 4 weeks. Plan fewer hours, or make room for it.`,
    })
  }

  for (const interest of state.interests) {
    if (interest.goalHours && interest.goalHours > 0) {
      const actual = data.actual[interest.id] ?? 0
      if (actual >= interest.goalHours) {
        insights.push({
          type: 'goal',
          interestName: interest.name,
          message: `${interest.name} goal reached (${actual}h)`,
        })
      }
    }
  }

  const highlights = getWeeklyHighlights(state, weekStart)
  if (highlights.under && !isRunning && sumHours(state, data.actual) > 0) {
    insights.push({
      type: 'under',
      interestName: highlights.under.name,
      message: `${highlights.under.name} is ${Math.abs(highlights.under.delta)}h short of its plan`,
    })
  }

  return insights.slice(0, 4)
}
