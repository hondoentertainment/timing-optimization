import { afterEach, describe, expect, it, vi } from 'vitest'
import { exportState, importState, loadState, saveState } from './storage'
import type { AppState } from './types'

const state: AppState = {
  settings: { sleepHours: 50, workHours: 38 },
  interests: [{ id: 'a', name: 'Piano', color: '#5B7DB1', goalHours: 4 }],
  weeks: { '2026-03-09': { planned: { a: 4 }, actual: { a: 2 }, notes: 'Trip' } },
}

afterEach(() => vi.unstubAllGlobals())

describe('backups', () => {
  it('restores what was saved', () => {
    expect(importState(exportState(state))).toEqual({ ok: true, state })
  })

  it('leaves a running timer out', () => {
    const raw = exportState({ ...state, timer: { interestId: 'a', startedAt: 1 } })
    expect(raw).not.toContain('timer')
  })

  it.each(['nope', '[]', 'null', '{}', '{"settings":{},"interests":[],"weeks":null}'])(
    'rejects %s',
    (raw) => expect(importState(raw).ok).toBe(false),
  )

  it('drops broken parts of a file', () => {
    const result = importState(
      JSON.stringify({
        settings: { sleepHours: 'x', workHours: -5 },
        interests: [{ id: 'a', name: 'Piano' }, { name: 'No id' }, null],
        weeks: { '2026-03-09': { planned: { a: '7' } }, bad: {} },
      }),
    )
    expect(result).toMatchObject({
      ok: true,
      state: {
        settings: { sleepHours: 56, workHours: 0 },
        interests: [{ id: 'a' }],
        weeks: { '2026-03-09': { planned: { a: 0 }, actual: {}, notes: '' } },
      },
    })
  })
})

describe('browser storage', () => {
  it('reports a full store instead of crashing', () => {
    vi.stubGlobal('localStorage', {
      setItem: () => {
        throw new Error('QuotaExceededError')
      },
    })
    expect(saveState(state)).toBe(false)
  })

  it('starts fresh when the stored data is unreadable', () => {
    vi.stubGlobal('localStorage', { getItem: () => '{oops' })
    expect(loadState().interests).toEqual([])
  })
})
