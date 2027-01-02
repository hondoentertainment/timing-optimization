import { INTEREST_COLORS } from './constants'
import type { AppState, Interest, WeekData } from './types'
import { TOTAL_WEEKLY_HOURS } from './types'
import { getRecentWeekStarts } from './utils/trends'
import { getWeekStart, shiftWeek } from './utils/week'

/**
 * Every change to the planner's data, as plain functions. Each returns the next
 * state, or `null` when there was nothing to change, so the screen can say so.
 */

export type NameProblem = 'empty' | 'duplicate'

/** A timer left running longer than this was almost certainly forgotten. */
export const MAX_TIMER_HOURS = 12

export function getWeek(state: AppState, weekStart: string): WeekData {
  return state.weeks[weekStart] ?? { planned: {}, actual: {}, notes: '' }
}

function withWeek(state: AppState, weekStart: string, change: Partial<WeekData>): AppState {
  return {
    ...state,
    weeks: { ...state.weeks, [weekStart]: { ...getWeek(state, weekStart), ...change } },
  }
}

export function normalizeName(name: string): string {
  return name.trim().replace(/\s+/g, ' ')
}

const roundHalf = (n: number) => Math.round(n * 2) / 2
const floorHalf = (n: number) => Math.floor(n * 2) / 2
const roundQuarter = (n: number) => Math.round(n * 4) / 4

export function clampHours(hours: number, max = TOTAL_WEEKLY_HOURS): number {
  if (!Number.isFinite(hours)) return 0
  return Math.min(max, Math.max(0, hours))
}

/** Hours left in the week after sleep and work. Never below zero. */
export function getFreeHours(state: AppState): number {
  return Math.max(
    0,
    TOTAL_WEEKLY_HOURS - state.settings.sleepHours - state.settings.workHours,
  )
}

export function sumHours(state: AppState, hours: Record<string, number>): number {
  return state.interests.reduce((sum, i) => sum + (hours[i.id] ?? 0), 0)
}

export function checkName(state: AppState, name: string, exceptId?: string): NameProblem | null {
  const clean = normalizeName(name).toLowerCase()
  if (!clean) return 'empty'
  return state.interests.some((i) => i.id !== exceptId && i.name.toLowerCase() === clean)
    ? 'duplicate'
    : null
}

export function addInterest(state: AppState, id: string, name: string): AppState {
  const used = new Set(state.interests.map((i) => i.color))
  const color =
    INTEREST_COLORS.find((c) => !used.has(c)) ??
    INTEREST_COLORS[state.interests.length % INTEREST_COLORS.length]
  return {
    ...state,
    interests: [...state.interests, { id, name: normalizeName(name), color }],
  }
}

export function updateInterest(
  state: AppState,
  id: string,
  change: Partial<Omit<Interest, 'id'>>,
): AppState {
  return {
    ...state,
    interests: state.interests.map((i) => (i.id === id ? { ...i, ...change } : i)),
  }
}

export function moveInterest(state: AppState, id: string, direction: 'up' | 'down'): AppState {
  const index = state.interests.findIndex((i) => i.id === id)
  const target = direction === 'up' ? index - 1 : index + 1
  if (index === -1 || target < 0 || target >= state.interests.length) return state
  const interests = [...state.interests]
  ;[interests[index], interests[target]] = [interests[target], interests[index]]
  return { ...state, interests }
}

function without(hours: Record<string, number>, id: string): Record<string, number> {
  return Object.fromEntries(Object.entries(hours).filter(([key]) => key !== id))
}

export function removeInterest(state: AppState, id: string): AppState {
  return {
    ...state,
    interests: state.interests.filter((i) => i.id !== id),
    weeks: Object.fromEntries(
      Object.entries(state.weeks).map(([key, week]) => [
        key,
        {
          ...week,
          planned: without(week.planned, id),
          actual: without(week.actual, id),
          ...(week.fromCalendar && {
            fromCalendar: {
              planned: without(week.fromCalendar.planned ?? {}, id),
              actual: without(week.fromCalendar.actual ?? {}, id),
            },
          }),
        },
      ]),
    ),
    timer: state.timer?.interestId === id ? undefined : state.timer,
  }
}

export function setHours(
  state: AppState,
  weekStart: string,
  kind: 'planned' | 'actual',
  id: string,
  hours: number,
): AppState {
  return withWeek(state, weekStart, {
    [kind]: { ...getWeek(state, weekStart)[kind], [id]: clampHours(hours) },
  })
}

export function setNotes(state: AppState, weekStart: string, notes: string): AppState {
  return withWeek(state, weekStart, { notes })
}

/** Replaces the whole plan, so none of it comes from a calendar any more. */
function withNewPlan(state: AppState, weekStart: string, planned: Record<string, number>) {
  const { fromCalendar } = getWeek(state, weekStart)
  return withWeek(state, weekStart, {
    planned,
    ...(fromCalendar && { fromCalendar: { actual: fromCalendar.actual } }),
  })
}

export function copyLastPlan(state: AppState, weekStart: string): AppState | null {
  const last = getWeek(state, shiftWeek(weekStart, -1)).planned
  if (sumHours(state, last) === 0) return null
  return withNewPlan(
    state,
    weekStart,
    Object.fromEntries(state.interests.map((i) => [i.id, last[i.id] ?? 0])),
  )
}

/**
 * Plans what was really done lately: the average of the logged weeks among the
 * last `count`. Weeks with nothing logged are skipped, not counted as zero.
 */
export function planFromHistory(
  state: AppState,
  weekStart: string,
  count: number,
): AppState | null {
  const logged = getRecentWeekStarts(shiftWeek(weekStart, -1), count)
    .map((w) => getWeek(state, w).actual)
    .filter((actual) => sumHours(state, actual) > 0)
  if (logged.length === 0) return null
  return withNewPlan(
    state,
    weekStart,
    Object.fromEntries(
      state.interests.map((i) => [
        i.id,
        roundHalf(logged.reduce((sum, a) => sum + (a[i.id] ?? 0), 0) / logged.length),
      ]),
    ),
  )
}

/**
 * Plans every weekly goal. Interests without a goal keep their planned hours.
 * When the goals do not fit in the hours left, all of them shrink by the same share.
 */
export function planFromGoals(
  state: AppState,
  weekStart: string,
): { state: AppState; shrunk: boolean } | null {
  const planned = { ...getWeek(state, weekStart).planned }
  const withGoal = state.interests.filter((i) => (i.goalHours ?? 0) > 0)
  if (withGoal.length === 0) return null

  const others = state.interests
    .filter((i) => !(i.goalHours ?? 0))
    .reduce((sum, i) => sum + (planned[i.id] ?? 0), 0)
  const room = Math.max(0, getFreeHours(state) - others)
  const wanted = withGoal.reduce((sum, i) => sum + (i.goalHours ?? 0), 0)
  const shrunk = wanted > room
  for (const i of withGoal) {
    const goal = i.goalHours ?? 0
    planned[i.id] = shrunk ? floorHalf((goal * room) / wanted) : goal
  }
  return { state: withWeek(state, weekStart, { planned }), shrunk }
}

export function splitOpenHours(state: AppState, weekStart: string): AppState | null {
  const count = state.interests.length
  const planned = { ...getWeek(state, weekStart).planned }
  const open = getFreeHours(state) - sumHours(state, planned)
  if (count === 0 || open <= 0) return null

  const share = floorHalf(open / count)
  let rest = open - share * count
  for (const i of state.interests) {
    const extra = Math.min(0.5, Math.max(0, rest))
    rest -= extra
    planned[i.id] = (planned[i.id] ?? 0) + share + extra
  }
  return withWeek(state, weekStart, { planned })
}

export function startTimer(state: AppState, interestId: string, now: number): AppState {
  // Starting another interest banks the running one first, so no time is lost.
  const banked = state.timer ? stopTimer(state, now).state : state
  return { ...banked, timer: { interestId, startedAt: now } }
}

/** Adds the timed hours to the week the timer started in, to the nearest quarter hour. */
export function stopTimer(
  state: AppState,
  now: number,
): { state: AppState; hours: number; capped: boolean } {
  const { timer } = state
  if (!timer) return { state, hours: 0, capped: false }

  const elapsed = Math.max(0, (now - timer.startedAt) / 3_600_000)
  const capped = elapsed > MAX_TIMER_HOURS
  const hours = roundQuarter(Math.min(elapsed, MAX_TIMER_HOURS))
  const stopped: AppState = { ...state, timer: undefined }
  if (hours === 0) return { state: stopped, hours, capped }

  const week = getWeekStart(new Date(timer.startedAt))
  const current = getWeek(state, week).actual[timer.interestId] ?? 0
  return {
    state: setHours(stopped, week, 'actual', timer.interestId, current + hours),
    hours,
    capped,
  }
}
