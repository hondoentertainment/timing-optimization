import { describe, expect, it } from 'vitest'
import { readCalendar } from './calendar'
import { applyCalendar, groupEvents, suggestInterest } from './calendarGroups'
import { exportState, importState } from './storage'
import type { AppState } from './types'
import { weekBounds } from './utils/week'

const WEEK = '2026-03-09'
const { start, end } = weekBounds(WEEK)

const ics = (...events: string[]) =>
  ['BEGIN:VCALENDAR', 'VERSION:2.0', ...events.map((e) => `BEGIN:VEVENT\n${e}\nEND:VEVENT`), 'END:VCALENDAR'].join('\n')

const state: AppState = {
  settings: { sleepHours: 56, workHours: 40 },
  interests: [
    { id: 'a', name: 'Piano', color: '#111111' },
    { id: 'b', name: 'Run', color: '#222222' },
  ],
  weeks: {},
}

const read = (...events: string[]) => readCalendar(ics(...events), start, end)

describe('readCalendar', () => {
  it('follows repeats, skipped dates, moved dates and cancelled dates', () => {
    const events = read(
      'UID:1\nSUMMARY:Piano\nDTSTART:20260105T180000\nDTEND:20260105T190000\nRRULE:FREQ=DAILY\nEXDATE:20260310T180000',
      'UID:1\nSUMMARY:Piano\nRECURRENCE-ID:20260311T180000\nDTSTART:20260311T200000\nDTEND:20260311T220000',
      'UID:1\nSUMMARY:Piano\nRECURRENCE-ID:20260312T180000\nSTATUS:CANCELLED\nDTSTART:20260312T180000\nDTEND:20260312T190000',
    )
    // Mon, Wed (moved, 2h), Fri, Sat, Sun
    expect(groupEvents(events)).toEqual([{ key: 'piano', title: 'Piano', count: 5, hours: 6 }])
  })

  it('leaves out all-day events and cuts events at the edge of the week', () => {
    const events = read(
      'UID:1\nSUMMARY:Birthday\nDTSTART;VALUE=DATE:20260310\nDTEND;VALUE=DATE:20260311',
      'UID:2\nSUMMARY:Night train\nDTSTART:20260308T220000\nDTEND:20260309T030000',
    )
    expect(groupEvents(events)).toEqual([
      { key: 'night train', title: 'Night train', count: 1, hours: 3 },
    ])
  })

  it('places an event by its own time zone', () => {
    const zone =
      'BEGIN:VTIMEZONE\nTZID:Test/Plus9\nBEGIN:STANDARD\nDTSTART:19700101T000000\nTZOFFSETFROM:+0900\nTZOFFSETTO:+0900\nEND:STANDARD\nEND:VTIMEZONE\n'
    const text = ics('UID:1\nSUMMARY:Call\nDTSTART;TZID=Test/Plus9:20260311T090000\nDTEND;TZID=Test/Plus9:20260311T100000')
      .replace('BEGIN:VEVENT', `${zone}BEGIN:VEVENT`)
    expect(readCalendar(text, start, end)[0].start.toISOString()).toBe('2026-03-11T00:00:00.000Z')
  })

  it('refuses a file that is not a calendar', () => {
    expect(() => readCalendar('{"a":1}', start, end)).toThrow()
  })
})

describe('calendar groups', () => {
  const group = (title: string, hours: number) => ({ key: title.toLowerCase(), title, count: 1, hours })

  it('suggests an interest by whole words, and remembers a choice', () => {
    expect(suggestInterest(state, group('Piano with Ana', 1))).toBe('a')
    expect(suggestInterest(state, group('Brunch', 1))).toBe('')
    const next = applyCalendar(state, WEEK, 'actual', [group('Brunch', 1)], { brunch: 'b' })
    expect(suggestInterest(next, group('Brunch', 1))).toBe('b')
    const skipped = applyCalendar(state, WEEK, 'actual', [group('Piano', 1)], { piano: '' })
    expect(suggestInterest(skipped, group('Piano', 1))).toBe('')
  })

  it('corrects the week on a second import and keeps hours logged by hand', () => {
    const start = { ...state, weeks: { [WEEK]: { planned: {}, actual: { a: 2 } } } }
    const once = applyCalendar(start, WEEK, 'actual', [group('Piano', 3)], { piano: 'a' })
    expect(once.weeks[WEEK].actual.a).toBe(5)
    const twice = applyCalendar(once, WEEK, 'actual', [group('Piano', 1)], { piano: 'a' })
    expect(twice.weeks[WEEK].actual.a).toBe(3)
    const moved = applyCalendar(twice, WEEK, 'actual', [group('Piano', 1)], { piano: 'b' })
    expect(moved.weeks[WEEK].actual).toEqual({ a: 2, b: 1 })
  })

  it('keeps imports and choices in a backup', () => {
    const next = applyCalendar(state, WEEK, 'planned', [group('Piano', 3)], { piano: 'a' })
    const back = importState(exportState(next))
    expect(back.ok && back.state.calendarRules).toEqual({ piano: 'a' })
    expect(back.ok && back.state.weeks[WEEK].fromCalendar?.planned).toEqual({ a: 3 })
  })
})
