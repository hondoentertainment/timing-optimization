import { describe, expect, it } from 'vitest'
import * as s from './state'
import type { AppState } from './types'

const WEEK = '2026-03-09'
const LAST = '2026-03-02'

function make(over: Partial<AppState> = {}): AppState {
  return {
    settings: { sleepHours: 56, workHours: 40 },
    interests: [
      { id: 'a', name: 'Piano', color: '#111111' },
      { id: 'b', name: 'Running', color: '#222222' },
    ],
    weeks: {},
    ...over,
  }
}

const week = (planned: Record<string, number>, actual: Record<string, number> = {}) => ({
  planned,
  actual,
  notes: '',
})

describe('names', () => {
  it('rejects empty and duplicate names, ignoring case and spaces', () => {
    expect(s.checkName(make(), '   ')).toBe('empty')
    expect(s.checkName(make(), '  pIaNo ')).toBe('duplicate')
    expect(s.checkName(make(), 'Piano', 'a')).toBeNull()
    expect(s.checkName(make(), 'Yoga')).toBeNull()
  })

  it('gives a new interest a color no other interest uses', () => {
    let state = make({ interests: [] })
    for (const n of ['x', 'y', 'z']) state = s.addInterest(state, n, n)
    state = s.addInterest(s.removeInterest(state, 'x'), 'w', 'w')
    expect(new Set(state.interests.map((i) => i.color)).size).toBe(3)
  })
})

describe('removeInterest', () => {
  it('drops its hours and a timer running for it', () => {
    const state = make({
      weeks: { [WEEK]: week({ a: 3, b: 2 }, { a: 1 }) },
      timer: { interestId: 'a', startedAt: 1 },
    })
    const next = s.removeInterest(state, 'a')
    expect(next.weeks[WEEK]).toEqual(week({ b: 2 }))
    expect(next.timer).toBeUndefined()
  })
})

describe('free hours', () => {
  it('never goes below zero', () => {
    expect(s.getFreeHours(make())).toBe(72)
    expect(s.getFreeHours(make({ settings: { sleepHours: 100, workHours: 90 } }))).toBe(0)
  })
})

describe('planning', () => {
  it('copies last week, or reports that there is nothing to copy', () => {
    expect(s.copyLastPlan(make(), WEEK)).toBeNull()
    const next = s.copyLastPlan(make({ weeks: { [LAST]: week({ a: 4 }) } }), WEEK)
    expect(next?.weeks[WEEK].planned).toEqual({ a: 4, b: 0 })
  })

  it('averages only the weeks that were logged', () => {
    const state = make({
      weeks: { [LAST]: week({}, { a: 6 }), '2026-02-16': week({}, { a: 3, b: 2 }) },
    })
    expect(s.planFromHistory(state, WEEK, 4)?.weeks[WEEK].planned).toEqual({ a: 4.5, b: 1 })
    expect(s.planFromHistory(make(), WEEK, 4)).toBeNull()
  })

  it('plans goals and keeps hours of interests without one', () => {
    const state = s.updateInterest(make({ weeks: { [WEEK]: week({ b: 5 }) } }), 'a', {
      goalHours: 10,
    })
    const result = s.planFromGoals(state, WEEK)
    expect(result?.shrunk).toBe(false)
    expect(result?.state.weeks[WEEK].planned).toEqual({ a: 10, b: 5 })
    expect(s.planFromGoals(make(), WEEK)).toBeNull()
  })

  it('shrinks goals that do not fit, without going over', () => {
    let state = s.updateInterest(make(), 'a', { goalHours: 60 })
    state = s.updateInterest(state, 'b', { goalHours: 30 })
    const result = s.planFromGoals(state, WEEK)
    expect(result?.shrunk).toBe(true)
    expect(result?.state.weeks[WEEK].planned).toEqual({ a: 48, b: 24 })
  })

  it('shares out all the open hours, quarter hours included', () => {
    const state = make({ weeks: { [WEEK]: week({ a: 1.25 }) } })
    const next = s.splitOpenHours(state, WEEK)!
    expect(s.sumHours(next, next.weeks[WEEK].planned)).toBe(72)
    expect(s.splitOpenHours(next, WEEK)).toBeNull()
  })

  it('keeps hours between 0 and 168', () => {
    expect(s.clampHours(-3)).toBe(0)
    expect(s.clampHours(500)).toBe(168)
    expect(s.clampHours(NaN)).toBe(0)
  })
})

describe('timer', () => {
  const start = new Date(2026, 2, 11, 9).getTime()
  const after = (minutes: number) => start + minutes * 60_000

  it('adds the time to the nearest quarter hour', () => {
    const state = make({ weeks: { [WEEK]: week({}, { a: 1 }) } })
    const result = s.stopTimer(s.startTimer(state, 'a', start), after(50))
    expect(result.hours).toBe(0.75)
    expect(result.state.weeks[WEEK].actual.a).toBe(1.75)
    expect(result.state.timer).toBeUndefined()
  })

  it('adds nothing for a few minutes', () => {
    const result = s.stopTimer(s.startTimer(make(), 'a', start), after(5))
    expect(result).toMatchObject({ hours: 0, capped: false })
    expect(result.state.weeks).toEqual({})
  })

  it('keeps the first timer’s time when another is started', () => {
    const state = s.startTimer(s.startTimer(make(), 'a', start), 'b', after(60))
    expect(state.weeks[WEEK].actual.a).toBe(1)
    expect(state.timer?.interestId).toBe('b')
  })

  it('limits a forgotten timer', () => {
    const result = s.stopTimer(s.startTimer(make(), 'a', start), after(60 * 40))
    expect(result).toMatchObject({ hours: s.MAX_TIMER_HOURS, capped: true })
  })

  it('credits the week it started in', () => {
    const sunday = new Date(2026, 2, 8, 23).getTime()
    const result = s.stopTimer(s.startTimer(make(), 'a', sunday), sunday + 2 * 3_600_000)
    expect(result.state.weeks[LAST].actual.a).toBe(2)
  })
})
