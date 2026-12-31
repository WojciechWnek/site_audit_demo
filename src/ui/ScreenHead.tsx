import type { ReactNode } from 'react'
import { Icon } from './Icon'

export function ScreenHead({ title, subtitle, onBack, backLabel = 'Back', busy, children }: {
  title: string
  subtitle?: string
  /** Left out on the main tabs. */
  onBack?: () => void
  backLabel?: string
  busy?: boolean
  children?: ReactNode
}) {
  return (
    <header className="audit-head">
      {onBack && <button className="icon-btn" aria-label={backLabel} disabled={busy} onClick={onBack}><Icon name="back" /></button>}
      <div className="audit-title">
        <h1>{title}</h1>
        {subtitle && <p className="muted">{subtitle}</p>}
      </div>
      {children}
    </header>
  )
}
