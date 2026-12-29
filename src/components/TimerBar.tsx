import { useEffect, useState } from 'react'
import type { AppStore } from '../hooks/useAppStore'
import { formatElapsed } from '../utils/week'
import { Button } from './ui/Button'

/** The running timer, shown on every screen, then what stopping it added. */
export function TimerBar({ store }: { store: AppStore }) {
  const { timer, interests } = store.state
  const [now, setNow] = useState(() => Date.now())
  const [result, setResult] = useState<string | null>(null)
  const interest = interests.find((i) => i.id === timer?.interestId)

  useEffect(() => {
    if (!timer) return
    const tick = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(tick)
  }, [timer])

  useEffect(() => {
    if (!result) return
    const hide = setTimeout(() => setResult(null), 6000)
    return () => clearTimeout(hide)
  }, [result])

  function stop() {
    const { hours, capped } = store.stopTimer()
    if (hours === 0) setResult('Under 8 minutes, so nothing was added.')
    else if (capped)
      setResult(`The timer ran very long, so only ${hours}h were added to ${interest?.name}. Change it on Track.`)
    else setResult(`Added ${hours}h to ${interest?.name}.`)
  }

  if (!timer || !interest) {
    return (
      <p role="status" className={result ? 'mb-6 text-[15px] text-[var(--label)]' : 'sr-only'}>
        {result}
      </p>
    )
  }

  return (
    <div className="mb-6 flex items-center gap-3 rounded-[var(--radius-lg)] bg-[var(--accent-soft)] px-4 py-3">
      <span className="h-3 w-3 shrink-0 rounded-full" style={{ backgroundColor: interest.color }} />
      <span className="min-w-0 flex-1 truncate text-[15px] font-medium text-[var(--label)]">
        {interest.name}
      </span>
      <span className="text-[15px] font-semibold tabular-nums text-[var(--label)]" role="timer">
        {formatElapsed(now - timer.startedAt)}
      </span>
      <Button size="sm" variant="primary" onClick={stop}>
        Stop
      </Button>
    </div>
  )
}
