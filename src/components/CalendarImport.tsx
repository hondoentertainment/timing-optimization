import { useRef, useState } from 'react'
import type { EventGroup } from '../calendarGroups'
import { groupEvents, suggestInterest } from '../calendarGroups'
import type { AppStore } from '../hooks/useAppStore'
import { formatWeekLabel, weekBounds } from '../utils/week'
import { Button } from './ui/Button'
import { Card } from './ui/Card'

/** Fills the week on screen from a calendar file. Nothing leaves the browser. */
export function CalendarImport({ store, kind }: { store: AppStore; kind: 'planned' | 'actual' }) {
  const { state, currentWeek } = store
  const fileRef = useRef<HTMLInputElement>(null)
  const [text, setText] = useState<string | null>(null)
  const [message, setMessage] = useState('')
  const [review, setReview] = useState<{ week: string; groups: EventGroup[] } | null>(null)
  const [choices, setChoices] = useState<Record<string, string>>({})

  async function read(file: string) {
    setMessage('')
    try {
      // Loaded only when used, so the planner itself stays small.
      const { readCalendar } = await import('../calendar')
      const { start, end } = weekBounds(currentWeek)
      // Hours that have not happened yet are not logged as done.
      const until = kind === 'actual' ? new Date(Math.min(end.getTime(), Date.now())) : end
      const groups = groupEvents(readCalendar(file, start, until))
      setText(file)
      setReview({ week: currentWeek, groups })
      setChoices(Object.fromEntries(groups.map((g) => [g.key, suggestInterest(state, g)])))
    } catch {
      setReview(null)
      setMessage('That file could not be read. Choose the .ics file your calendar app exports.')
    }
  }

  const open = review?.week === currentWeek
  const total = open
    ? review.groups.reduce((sum, g) => sum + (choices[g.key] ? g.hours : 0), 0)
    : 0

  return (
    <Card className="p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[15px] font-medium text-[var(--label)]">
            {kind === 'actual' ? 'Log from your calendar' : 'Plan from your calendar'}
          </p>
          <p className="text-[13px] text-[var(--label-secondary)]">
            Export an .ics file from Google, Apple or Outlook Calendar. It is read here and not sent
            anywhere.
          </p>
        </div>
        <div className="flex gap-2">
          {text && !open && <Button onClick={() => read(text)}>Read this week</Button>}
          <Button variant="secondary" onClick={() => fileRef.current?.click()}>
            Choose file
          </Button>
        </div>
      </div>
      <input
        ref={fileRef}
        type="file"
        accept=".ics,text/calendar"
        aria-label="Calendar file"
        className="hidden"
        onChange={async (e) => {
          const file = e.target.files?.[0]
          e.target.value = ''
          if (file) await read(await file.text())
        }}
      />

      {message && (
        <p role="status" className="mt-3 text-[13px] text-[var(--label-secondary)]">
          {message}
        </p>
      )}

      {open && review.groups.length === 0 && (
        <p role="status" className="mt-3 text-[15px] text-[var(--label-secondary)]">
          No timed events in {formatWeekLabel(currentWeek)}.
        </p>
      )}

      {open && review.groups.length > 0 && (
        <div className="mt-4 space-y-3">
          <ul className="divide-y divide-[var(--separator)]">
            {review.groups.map((g) => (
              <li key={g.key} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                <span className="min-w-0 flex-1 basis-40">
                  <span className="block truncate text-[15px] text-[var(--label)]">{g.title}</span>
                  <span className="text-[13px] tabular-nums text-[var(--label-secondary)]">
                    {g.hours}h{g.count > 1 ? ` in ${g.count} events` : ''}
                  </span>
                </span>
                <select
                  aria-label={`Count ${g.title} as`}
                  value={choices[g.key] ?? ''}
                  onChange={(e) => setChoices({ ...choices, [g.key]: e.target.value })}
                  className="rounded-lg bg-[var(--fill-secondary)] px-3 py-2 text-[15px] text-[var(--label)]"
                >
                  <option value="">Leave out</option>
                  {state.interests.map((i) => (
                    <option key={i.id} value={i.id}>
                      {i.name}
                    </option>
                  ))}
                </select>
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="primary"
              onClick={() => {
                store.applyCalendar(kind, review.groups, choices)
                setReview(null)
                setMessage(
                  `${total}h from your calendar is in this week. Your choices are remembered for next time.`,
                )
              }}
            >
              {kind === 'actual' ? 'Log' : 'Plan'} {total}h
            </Button>
            <Button variant="ghost" onClick={() => setReview(null)}>
              Cancel
            </Button>
          </div>
        </div>
      )}
    </Card>
  )
}
