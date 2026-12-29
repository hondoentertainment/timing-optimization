import { useRef, useState } from 'react'
import { TOTAL_WEEKLY_HOURS } from '../types'
import { exportState, importState } from '../storage'
import { clampHours } from '../state'
import type { AppStore } from '../hooks/useAppStore'
import { getToday } from '../utils/week'
import { Button } from './ui/Button'
import { Card } from './ui/Card'
import { PageHeader, SectionLabel } from './ui/PageHeader'

export function SettingsView({ store }: { store: AppStore }) {
  const { state, freeHours, updateSettings, replaceState } =
    store
  const fileRef = useRef<HTMLInputElement>(null)
  const [importMessage, setImportMessage] = useState<string | null>(null)

  function handleExport() {
    const blob = new Blob([exportState(state)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `168-backup-${getToday()}.json`
    a.click()
    URL.revokeObjectURL(url)
  }

  function handleImport(file: File) {
    const reader = new FileReader()
    reader.onload = () => {
      const result = importState(String(reader.result))
      if (!result.ok) {
        setImportMessage(result.error)
      } else {
        if (!window.confirm('Replace all current data with this backup?')) return
        replaceState(result.state)
        setImportMessage('Backup restored')
      }
      setTimeout(() => setImportMessage(null), 5000)
    }
    reader.readAsText(file)
  }

  return (
    <div className="animate-fade-in space-y-8">
      <PageHeader
        title="Settings"
        subtitle="Sleep, work and backups"
      />

      <div>
        <SectionLabel>Taken every week</SectionLabel>
        <Card className="mt-2 overflow-hidden divide-y divide-[var(--separator)]">
          <SettingRow
            label="Sleep"
            detail="Hours per week"
            value={state.settings.sleepHours}
            onChange={(h) => updateSettings({ ...state.settings, sleepHours: h })}
          />
          <SettingRow
            label="Work"
            detail="Hours per week"
            value={state.settings.workHours}
            onChange={(h) => updateSettings({ ...state.settings, workHours: h })}
          />
        </Card>
        <p className="mt-3 px-1 text-[13px] tabular-nums text-[var(--label-secondary)]">
          {TOTAL_WEEKLY_HOURS}h in a week · {state.settings.sleepHours + state.settings.workHours}h taken ·{' '}
          {freeHours}h free
        </p>
        {state.settings.sleepHours + state.settings.workHours > TOTAL_WEEKLY_HOURS && (
          <p className="mt-1 px-1 text-[13px] text-[var(--danger)]">
            Sleep and work add up to more hours than a week has.
          </p>
        )}
      </div>

      <div>
        <SectionLabel>Backup</SectionLabel>
        <Card className="mt-2 p-4">
          <p className="mb-3 text-[15px] text-[var(--label-secondary)]">
            Your data is only in this browser. A backup file lets you move it or get it back.
          </p>
          <div className="flex flex-wrap gap-2">
            <Button onClick={handleExport}>Save a backup</Button>
            <Button variant="secondary" onClick={() => fileRef.current?.click()}>
              Restore a backup
            </Button>
          </div>
          {importMessage && (
            <p className="mt-3 text-[13px] text-[var(--label-secondary)]">{importMessage}</p>
          )}
          <input
            ref={fileRef}
            type="file"
            accept=".json,application/json"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0]
              if (file) handleImport(file)
              e.target.value = ''
            }}
          />
        </Card>
      </div>

      <div className="hidden md:block">
        <SectionLabel>Keyboard shortcuts</SectionLabel>
        <Card className="mt-2 overflow-hidden divide-y divide-[var(--separator)]">
          {[
            ['1 – 6', 'Switch sections'],
            ['← →', 'Previous or next week'],
            ['/', 'Add an interest'],
            ['T', 'Go to this week'],
          ].map(([key, desc]) => (
            <div key={key} className="flex items-center justify-between px-4 py-3">
              <span className="text-[15px] text-[var(--label)]">{desc}</span>
              <kbd className="rounded-md bg-[var(--fill-secondary)] px-2 py-1 font-mono text-[13px] text-[var(--label-secondary)]">
                {key}
              </kbd>
            </div>
          ))}
        </Card>
      </div>
    </div>
  )
}

function SettingRow({
  label,
  detail,
  value,
  onChange,
}: {
  label: string
  detail: string
  value: number
  onChange: (v: number) => void
}) {
  return (
    <div className="flex items-center justify-between px-4 py-3.5">
      <div>
        <p className="text-[15px] font-medium text-[var(--label)]">{label}</p>
        <p className="text-[13px] text-[var(--label-secondary)]">{detail}</p>
      </div>
      <input
        type="number"
        aria-label={`${label}, hours per week`}
        min={0}
        max={168}
        step={0.5}
        value={value || ''}
        onChange={(e) => {
          const n = parseFloat(e.target.value)
          onChange(clampHours(n))
        }}
        className="w-16 rounded-lg bg-[var(--fill-secondary)] px-2 py-1.5 text-right text-[15px] font-semibold tabular-nums outline-none focus:ring-2 focus:ring-[var(--accent-soft)]"
      />
    </div>
  )
}
