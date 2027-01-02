import type { CalendarEvent } from './calendar'
import type { AppState } from './types'
import { getWeek } from './state'

/** Events of the same name in one week, such as three "Gym" entries. */
export interface EventGroup {
  key: string
  title: string
  count: number
  hours: number
}

const round = (n: number) => Math.round(n * 4) / 4

export const eventKey = (title: string) => title.trim().toLowerCase().replace(/\s+/g, ' ')

export function groupEvents(events: CalendarEvent[]): EventGroup[] {
  const groups = new Map<string, EventGroup>()
  for (const e of events) {
    const key = eventKey(e.title)
    const group = groups.get(key) ?? { key, title: e.title, count: 0, hours: 0 }
    group.count++
    group.hours += (e.end.getTime() - e.start.getTime()) / 3_600_000
    groups.set(key, group)
  }
  return [...groups.values()]
    .map((g) => ({ ...g, hours: round(g.hours) }))
    .filter((g) => g.hours > 0)
    .sort((a, b) => b.hours - a.hours || a.title.localeCompare(b.title))
}

/**
 * Where a group should go: the choice made last time, or an interest whose
 * name appears in the title as whole words. Empty means "leave out".
 */
export function suggestInterest(state: AppState, group: EventGroup): string {
  const chosen = state.calendarRules?.[group.key]
  if (chosen !== undefined && (chosen === '' || state.interests.some((i) => i.id === chosen))) {
    return chosen
  }
  const words = ` ${group.key.replace(/[^\p{L}\p{N}]+/gu, ' ').trim()} `
  const match = state.interests
    .filter((i) => {
      const name = i.name.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
      return name !== '' && words.includes(` ${name} `)
    })
    .sort((a, b) => b.name.length - a.name.length)[0]
  return match?.id ?? ''
}

/**
 * Adds the chosen groups to the week and remembers the choices. Hours from an
 * earlier import of the same week are taken out first, so importing again
 * after a calendar change corrects the week instead of counting it twice.
 */
export function applyCalendar(
  state: AppState,
  weekStart: string,
  kind: 'planned' | 'actual',
  groups: EventGroup[],
  choices: Record<string, string>,
): AppState {
  const week = getWeek(state, weekStart)
  const before = week.fromCalendar?.[kind] ?? {}
  const imported: Record<string, number> = {}
  for (const g of groups) {
    const id = choices[g.key]
    if (id) imported[id] = (imported[id] ?? 0) + g.hours
  }

  const hours = { ...week[kind] }
  for (const id of new Set([...Object.keys(before), ...Object.keys(imported)])) {
    hours[id] = Math.min(168, Math.max(0, (hours[id] ?? 0) - (before[id] ?? 0)) + (imported[id] ?? 0))
  }

  return {
    ...state,
    calendarRules: {
      ...state.calendarRules,
      ...Object.fromEntries(groups.map((g) => [g.key, choices[g.key] ?? ''])),
    },
    weeks: {
      ...state.weeks,
      [weekStart]: {
        ...week,
        [kind]: hours,
        fromCalendar: { ...week.fromCalendar, [kind]: imported },
      },
    },
  }
}
