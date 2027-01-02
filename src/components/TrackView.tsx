import type { AppStore } from '../hooks/useAppStore'
import type { View } from '../types'
import { formatWeekLabel, getWeekStart } from '../utils/week'
import { CalendarImport } from './CalendarImport'
import { Delta } from './Delta'
import { HourSlider } from './ui/HourSlider'
import { WeekSelector } from './WeekSelector'
import { Button } from './ui/Button'
import { Card } from './ui/Card'
import { PageHeader, SectionLabel } from './ui/PageHeader'

export function TrackView({
  store,
  onNavigate,
}: {
  store: AppStore
  onNavigate: (view: View) => void
}) {
  const {
    state,
    currentWeek,
    setCurrentWeek,
    goToCurrentWeek,
    weekData,
    plannedTotal,
    actualTotal,
    freeHours,
    setActual,
    startTimer,
    setNotes,
  } = store

  const isThisWeek = currentWeek === getWeekStart()

  return (
    <div className="animate-fade-in space-y-8">
      <PageHeader
        title="Track"
        subtitle={formatWeekLabel(currentWeek)}
        action={
          <WeekSelector
            weekStart={currentWeek}
            onChange={setCurrentWeek}
            onToday={goToCurrentWeek}
          />
        }
      />

      {state.interests.length === 0 ? (
        <Card className="p-6">
          <p className="text-[15px] text-[var(--label-secondary)]">
            Add interests first, then log the hours you spend on them here.
          </p>
          <Button variant="primary" className="mt-4" onClick={() => onNavigate('interests')}>
            Add your interests
          </Button>
        </Card>
      ) : (
        <>
          <Card className="overflow-hidden divide-y divide-[var(--separator)]">
            {state.interests.map((interest) => {
              const planned = weekData.planned[interest.id] ?? 0
              const actual = weekData.actual[interest.id] ?? 0
              const goal = interest.goalHours ?? 0
              return (
                <div key={interest.id} className="px-4 py-4">
                  <div className="mb-3 flex items-center justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span
                        className="h-3 w-3 shrink-0 rounded-full"
                        style={{ backgroundColor: interest.color }}
                      />
                      <span className="truncate text-[15px] font-medium text-[var(--label)]">
                        {interest.name}
                      </span>
                    </div>
                    <div className="flex shrink-0 items-center gap-3 text-[13px] tabular-nums">
                      <span className="text-[var(--label-secondary)]">plan {planned}h</span>
                      <Delta planned={planned} actual={actual} />
                      {goal > 0 && actual >= goal && (
                        <span className="text-[var(--success)]">goal met</span>
                      )}
                      {isThisWeek && state.timer?.interestId !== interest.id && (
                        <Button
                          size="sm"
                          aria-label={`Start timing ${interest.name}`}
                          onClick={() => startTimer(interest.id)}
                        >
                          Start
                        </Button>
                      )}
                    </div>
                  </div>
                  <HourSlider
                    value={actual}
                    onChange={(h) => setActual(interest.id, h)}
                    max={freeHours}
                    color={interest.color}
                    label={`Logged hours for ${interest.name}`}
                  />
                </div>
              )
            })}
          </Card>

          <CalendarImport store={store} kind="actual" />

          <Card className="p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[15px]">
              <span className="font-medium text-[var(--label)]">Total</span>
              <div className="flex items-center gap-3 tabular-nums">
                <span className="text-[var(--label-secondary)]">{plannedTotal}h planned</span>
                <span className="font-semibold text-[var(--label)]">{actualTotal}h logged</span>
                <Delta planned={plannedTotal} actual={actualTotal} size="sm" />
              </div>
            </div>
            <p className="mt-2 text-[13px] text-[var(--label-secondary)]">
              of {freeHours}h free
            </p>
          </Card>
        </>
      )}

      <div>
        <SectionLabel>Notes</SectionLabel>
        <Card className="mt-2 p-4">
          <textarea
            id="week-notes"
            aria-label="Notes for this week"
            value={weekData.notes ?? ''}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="What made this week different?"
            rows={3}
            className="w-full resize-none bg-transparent text-[15px] leading-relaxed text-[var(--label)] outline-none placeholder:text-[var(--label-tertiary)]"
          />
        </Card>
      </div>
    </div>
  )
}
