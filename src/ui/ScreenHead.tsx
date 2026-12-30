import type { ReactNode } from 'react'

export function ScreenHead({ title, subtitle, onBack, children }: {
  title: string
  subtitle?: string
  onBack: () => void
  children?: ReactNode
}) {
  return (
    <header className="audit-head">
      <button className="icon-btn" aria-label="Back" onClick={onBack}>‹</button>
      <div className="audit-title">
        <h1>{title}</h1>
        {subtitle && <p className="muted">{subtitle}</p>}
      </div>
      {children}
    </header>
  )
}
