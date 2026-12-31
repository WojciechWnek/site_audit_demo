import { formatDate, formatTime } from '../domain/format'
import { ROUTE_LABEL } from '../domain/routes'
import type { Audit } from '../domain/types'
import { Icon } from './Icon'

/** A submitted audit. Opens its report. */
export function DoneCard({ audit, onOpen }: { audit: Audit; onOpen: (id: string) => void }) {
  return (
    <button className="card card-btn" onClick={() => onOpen(audit.id)}>
      <span className="card-top">
        <span className="card-icon"><Icon name="pin" /></span>
        <span className="card-text">
          <strong className="card-title">{audit.site.name}</strong>
          <span className="muted">{ROUTE_LABEL[audit.routeId]}</span>
        </span>
        <Icon name="next" />
      </span>
      <span className="card-row">
        <span className="chip"><span className="chip-check"><Icon name="check" /></span>Submitted</span>
        <span className="card-when">
          <span className="muted">{formatDate(audit.completedAt!)}</span>
          <strong>{formatTime(audit.completedAt!)}</strong>
        </span>
      </span>
    </button>
  )
}
