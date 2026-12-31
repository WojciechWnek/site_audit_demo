import { useEffect, useState } from 'react'
import type { Audit } from '../domain/types'
import { DoneCard } from './DoneCard'
import { ScreenHead } from './ScreenHead'

interface Props {
  audits: Audit[]
  /** Shown once, right after submitting. */
  message: string | null
  onOpen: (id: string) => void
}

export function HistoryScreen({ audits, message, onOpen }: Props) {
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
      <ScreenHead title="History" />
      {done.length === 0 ? (
        <p className="empty">Submitted reports show up here.</p>
      ) : (
        <ul className="cards">
          {done.map((a) => <li key={a.id}><DoneCard audit={a} onOpen={onOpen} /></li>)}
        </ul>
      )}
      {shown && <p className="toast toast-page" role="status">{message}</p>}
    </main>
  )
}
