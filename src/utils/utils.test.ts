import { describe, expect, it } from 'vitest'
import type { AppState } from '../types'
import { computePlanMatch, computeTrends, getDashboardInsights } from './summary'
import { formatElapsed, getToday, getWeekStart, shiftWeek } from './week'

const WEEK = '2026-03-09'

function make(weeks: AppState['weeks']): AppState {
  return {
    settings: { sleepHours: 56, workHours: 40 },
    interests: [
      { id: 'a', name: 'Piano', color: '#111111' },
      { id: 'b', name: 'Running', color: '#222222' },
    ],
    weeks,
  }
}

describe('weeks', () => {
  it('start on Monday, Sunday included', () => {
    expect(getWeekStart(new Date(2026, 2, 9))).toBe(WEEK)
    expect(getWeekStart(new Date(2026, 2, 15, 23, 59))).toBe(WEEK)
  })

  it('shift across a clock change and a new year', () => {
    expect(shiftWeek('2026-03-02', 1)).toBe(WEEK)
    expect(shiftWeek('2026-12-28', 1)).toBe('2027-01-04')
  })

  it('use the local date late in the evening', () => {
    expect(getToday(new Date(2026, 2, 9, 23, 30))).toBe(WEEK)
  })

  it('format a running timer', () => {
    expect(formatElapsed(3_725_000)).toBe('1:02:05')
    expect(formatElapsed(-5)).toBe('0:00:00')
  })
})

describe('plan match', () => {
  it('is the share of hours that went where planned', () => {
    expect(computePlanMatch(make({ [WEEK]: { planned: { a: 4, b: 4 }, actual: { a: 4, b: 4 } } }), WEEK)).toBe(100)
    expect(computePlanMatch(make({ [WEEK]: { planned: { a: 4, b: 4 }, actual: { a: 8 } } }), WEEK)).toBe(50)
    expect(computePlanMatch(make({ [WEEK]: { planned: { a: 4 }, actual: { b: 4 } } }), WEEK)).toBe(0)
  })

  it('needs both a plan and logged hours', () => {
    expect(computePlanMatch(make({}), WEEK)).toBeNull()
    expect(computePlanMatch(make({ [WEEK]: { planned: {}, actual: { a: 1 } } }), WEEK)).toBeNull()
  })
})

describe('trends', () => {
  it('skip weeks with nothing logged', () => {
    const state = make({
      [WEEK]: { planned: { a: 4 }, actual: { a: 3 } },
      '2026-03-02': { planned: { a: 4 }, actual: {} },
    })
    expect(computeTrends(state, WEEK, 4)[0]).toMatchObject({
      avgPlanned: 4,
      avgActual: 3,
      loggedWeeks: 1,
      chronicUnder: false,
    })
  })

  it('flag an interest that misses its plan three times', () => {
    const short = { planned: { a: 4 }, actual: { a: 1 } }
    const state = make({ [WEEK]: short, '2026-03-02': short, '2026-02-23': short })
    expect(computeTrends(state, WEEK, 4)[0].chronicUnder).toBe(true)
    const messages = getDashboardInsights(state, WEEK, 72, 4).map((i) => i.message)
    expect(messages[0]).toBe('68h of your free time has no plan yet')
    expect(messages[1]).toContain('Piano got less time than planned')
  })

  it('do not call an unfinished week short', () => {
    const now = getWeekStart()
    const state = make({ [now]: { planned: { a: 72 }, actual: { a: 1 } } })
    expect(getDashboardInsights(state, now, 72, 72)).toEqual([])
  })
})
