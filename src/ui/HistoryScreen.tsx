import { useEffect, useState } from 'react'
import { formatDate, formatTime } from '../domain/format'
import { ROUTE_LABEL } from '../domain/routes'
import type { Audit } from '../domain/types'
import { ScreenHead } from './ScreenHead'

interface Props {
  audits: Audit[]
  /** Shown once, right after submitting. */
  message: string | null
  onBack: () => void
  onOpen: (id: string) => void
}

export function HistoryScreen({ audits, message, onBack, onOpen }: Props) {
  const [shown, setShown] = useState(message !== null)
  useEffect(() => {
    const timer = setTimeout(() => setShown(false), 4_000)
    return () => clearTimeout(timer)
  }, [])
  const done = audits
    .filter((a) => a.completedAt !== null)
    .sort((a, b) => b.completedAt!.localeCompare(a.completedAt!))
  return (
    <main className="audit">
      <ScreenHead title="History" onBack={onBack} />
      {done.length === 0 ? (
        <p className="step-body muted">Submitted reports show up here.</p>
      ) : (
        <ul className="list">
          {done.map((a) => (
            <li key={a.id}>
              <button onClick={() => onOpen(a.id)}>
                <span className="list-main">
                  <strong>{a.site.name}</strong>
                  <span className="muted">{ROUTE_LABEL[a.routeId]}, {formatDate(a.completedAt!)}, {formatTime(a.completedAt!)}</span>
                </span>
                <span className="muted" aria-hidden="true">›</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {shown && <p className="toast toast-page" role="status">{message}</p>}
    </main>
  )
}
