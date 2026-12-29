interface PageHeaderProps {
  title: string
  subtitle?: string
  action?: React.ReactNode
}

export function PageHeader({ title, subtitle, action }: PageHeaderProps) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-[34px] font-semibold leading-tight tracking-tight text-[var(--label)]">
          {title}
        </h1>
        {subtitle && (
          <p className="mt-1 text-[15px] text-[var(--label-secondary)]">{subtitle}</p>
        )}
      </div>
      {action}
    </div>
  )
}

export function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <h2 className="mb-2 px-1 text-[13px] font-medium text-[var(--label-secondary)]">
      {children}
    </h2>
  )
}
