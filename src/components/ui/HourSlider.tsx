interface HourSliderProps {
  value: number
  onChange: (value: number) => void
  max: number
  color: string
  /** What the hours are for, read out by screen readers. */
  label: string
}

const STEP = 0.5

export function HourSlider({ value, onChange, max, color, label }: HourSliderProps) {
  // Hours above the free time stay visible instead of being cut off at the end.
  const top = Math.max(max, value, STEP)

  return (
    <div className="flex items-center gap-2">
      <StepButton
        label={`Half an hour less for ${label}`}
        disabled={value === 0}
        onClick={() => onChange(Math.max(0, value - STEP))}
      >
        −
      </StepButton>
      <input
        type="range"
        min={0}
        max={top}
        step={0.25}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className="min-w-0 flex-1"
        style={{
          background: `linear-gradient(to right, ${color} ${(value / top) * 100}%, var(--fill) 0) center / 100% 4px no-repeat`,
        }}
        aria-label={label}
        aria-valuetext={`${value} hours`}
      />
      <StepButton
        label={`Half an hour more for ${label}`}
        disabled={value >= 168}
        onClick={() => onChange(value + STEP)}
      >
        +
      </StepButton>
      <span className="w-14 shrink-0 text-right text-[15px] font-medium tabular-nums text-[var(--label)]">
        {value}h
      </span>
    </div>
  )
}

function StepButton({
  label,
  disabled,
  onClick,
  children,
}: {
  label: string
  disabled: boolean
  onClick: () => void
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--fill-secondary)] text-[17px] text-[var(--label)] transition-colors hover:bg-[var(--fill)] disabled:opacity-40"
    >
      {children}
    </button>
  )
}
