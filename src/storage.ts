import { INTEREST_COLORS, LEGACY_GRAY_COLORS } from './constants'
import { clampHours } from './state'
import type { AppState, Interest } from './types'

export const STORAGE_KEY = 'timing-optimization'
const EXPORT_VERSION = 1

const DEFAULT_STATE: AppState = {
  settings: { sleepHours: 56, workHours: 40 },
  interests: [],
  weeks: {},
}

export function loadState(): AppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return DEFAULT_STATE
    return normalizeState(JSON.parse(raw))
  } catch {
    return DEFAULT_STATE
  }
}

/** Returns false when the browser refuses to store the data (full or blocked). */
export function saveState(state: AppState): boolean {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
    return true
  } catch {
    return false
  }
}

function migrateInterestColors(interests: Interest[]): Interest[] {
  const needsMigration = interests.some((i) => LEGACY_GRAY_COLORS.has(i.color))
  if (!needsMigration) return interests

  return interests.map((interest, index) => ({
    ...interest,
    color: INTEREST_COLORS[index % INTEREST_COLORS.length],
  }))
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const toHours = (value: unknown, fallback = 0) =>
  typeof value === 'number' ? clampHours(value) : fallback

function toHoursMap(value: unknown): Record<string, number> {
  if (!isRecord(value)) return {}
  return Object.fromEntries(Object.entries(value).map(([id, h]) => [id, toHours(h)]))
}

/** Keeps only well-formed data, so an old or edited backup cannot break the app. */
function normalizeState(parsed: Record<string, unknown>): AppState {
  const settings = isRecord(parsed.settings) ? parsed.settings : {}
  const interests = (Array.isArray(parsed.interests) ? parsed.interests : [])
    .filter(isRecord)
    .filter((i) => typeof i.id === 'string' && typeof i.name === 'string')
    .map((i, index): Interest => {
      const goalHours = toHours(i.goalHours)
      return {
        id: i.id as string,
        name: i.name as string,
        color:
          typeof i.color === 'string'
            ? i.color
            : INTEREST_COLORS[index % INTEREST_COLORS.length],
        ...(goalHours > 0 && { goalHours }),
      }
    })

  const weeks = Object.entries(isRecord(parsed.weeks) ? parsed.weeks : {})
    .filter(([key, week]) => /^\d{4}-\d{2}-\d{2}$/.test(key) && isRecord(week))
    .map(([key, value]) => {
      const week = value as Record<string, unknown>
      return [
        key,
        {
          planned: toHoursMap(week.planned),
          actual: toHoursMap(week.actual),
          notes: typeof week.notes === 'string' ? week.notes : '',
          ...(isRecord(week.fromCalendar) && {
            fromCalendar: {
              planned: toHoursMap(week.fromCalendar.planned),
              actual: toHoursMap(week.fromCalendar.actual),
            },
          }),
        },
      ]
    })

  const rules = Object.entries(isRecord(parsed.calendarRules) ? parsed.calendarRules : {}).filter(
    (rule): rule is [string, string] => typeof rule[1] === 'string',
  )

  const timer = parsed.timer
  const timerIsValid =
    isRecord(timer) &&
    typeof timer.startedAt === 'number' &&
    interests.some((i) => i.id === timer.interestId)

  return {
    settings: {
      sleepHours: toHours(settings.sleepHours, DEFAULT_STATE.settings.sleepHours),
      workHours: toHours(settings.workHours, DEFAULT_STATE.settings.workHours),
    },
    interests: migrateInterestColors(interests),
    weeks: Object.fromEntries(weeks),
    ...(rules.length > 0 && { calendarRules: Object.fromEntries(rules) }),
    ...(timerIsValid && { timer: timer as AppState['timer'] }),
  }
}

export function exportState(state: AppState): string {
  // A running timer belongs to this browser, not to the backup.
  const data = { settings: state.settings, interests: state.interests, weeks: state.weeks, calendarRules: state.calendarRules }
  return JSON.stringify(
    { version: EXPORT_VERSION, exportedAt: new Date().toISOString(), data },
    null,
    2,
  )
}

export function importState(
  raw: string,
): { ok: true; state: AppState } | { ok: false; error: string } {
  try {
    const parsed: unknown = JSON.parse(raw)
    const data = isRecord(parsed) && isRecord(parsed.data) ? parsed.data : parsed
    if (
      !isRecord(data) ||
      !isRecord(data.settings) ||
      !Array.isArray(data.interests) ||
      !isRecord(data.weeks)
    ) {
      return { ok: false, error: 'This file is not a backup from this app' }
    }
    return { ok: true, state: normalizeState(data) }
  } catch {
    return { ok: false, error: 'This file could not be read' }
  }
}
