import { useCallback, useEffect, useState } from 'react'
import { loadAuditData, type AuditData } from '../data/auditData'
import { setConfirmation, updateAudit } from '../data/db'
import { formatDuration, formatHeight, formatTime, OBSTACLE_TYPE_LABEL } from '../domain/format'
import type { ConfirmedObstacle } from '../domain/report'
import { ROUTE_LABEL } from '../domain/routes'
import type { Audit, AuditObstacle, ConfirmationStatus } from '../domain/types'
import { EditObstacle } from './EditObstacle'
import { ScreenHead } from './ScreenHead'
import { Sheet } from './Sheet'

interface Props {
  audit: Audit
  onBack: () => void
  onReport: () => Promise<void>
  onDiscard: () => Promise<void>
}

export function SummaryScreen({ audit, onBack, onReport, onDiscard }: Props) {
  const [data, setData] = useState<AuditData | null>(null)
  const [notes, setNotes] = useState(audit.notes)
  const [editing, setEditing] = useState<AuditObstacle | null>(null)
  const [changing, setChanging] = useState<ConfirmedObstacle | null>(null)
  const [discarding, setDiscarding] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    try {
      setData(await loadAuditData(audit.id))
    } catch (e) {
      console.error(e)
      setError('Could not load this audit.')
    }
  }, [audit.id])
  useEffect(() => void load(), [load])

  const saveNotes = async (value: string) => {
    setNotes(value)
    try {
      await updateAudit(audit.id, { notes: value })
      setError(null)
    } catch (e) {
      console.error(e)
      setError('Notes not saved.')
    }
  }
  const mark = async (status: ConfirmationStatus | null) => {
    try {
      await setConfirmation(audit.id, changing!.confirmation.obstacleId, status)
      setChanging(null)
      await load()
    } catch (e) {
      console.error(e)
      setError('Not saved. Try again.')
    }
  }

  const group = (title: string, status: ConfirmationStatus) => {
    const rows = data?.confirmed.filter((c) => c.confirmation.status === status) ?? []
    return (
      <Group title={title} count={rows.length}>
        {rows.map((row) => (
          <Row
            key={row.confirmation.obstacleId}
            title={row.obstacle ? OBSTACLE_TYPE_LABEL[row.obstacle.type] : 'Obstacle'}
            detail={`Marked at ${formatTime(row.confirmation.at)}`}
            onClick={() => setChanging(row)}
          />
        ))}
      </Group>
    )
  }

  return (
    <main className="audit">
      <ScreenHead title="Summary" subtitle={`${audit.site.name}, ${ROUTE_LABEL[audit.routeId]}`} onBack={onBack} />
      {error && <p className="notice notice-error" role="alert">{error}</p>}
      <div className="step-body">
        <p>Started {formatTime(audit.startedAt)}, {formatDuration(Date.now() - Date.parse(audit.startedAt))} ago</p>
        {data && (
          <>
            <Group title="New" count={data.added.length}>
              {data.added.map((o) => (
                <Row
                  key={o.id}
                  title={OBSTACLE_TYPE_LABEL[o.type]}
                  detail={`${formatHeight(o.heightM)}, ${photoCount(data.photos.filter((p) => p.obstacleId === o.id).length)}`}
                  onClick={() => setEditing(o)}
                />
              ))}
            </Group>
            {group('Still there', 'present')}
            {group('Gone', 'gone')}
          </>
        )}
        <label className="field">
          <span>Your notes (optional)</span>
          <textarea rows={3} value={notes} onChange={(e) => saveNotes(e.target.value)} />
          <span className="muted">Added to “Other observations”.</span>
        </label>
        <button className="btn btn-quiet" onClick={() => setDiscarding(true)}>Discard audit</button>
      </div>
      <footer className="audit-foot">
        <button className="btn btn-primary" disabled={!data} onClick={onReport}>Review report</button>
      </footer>

      {editing && (
        <EditObstacle
          obstacle={editing}
          onClose={(changed) => {
            setEditing(null)
            if (changed) void load()
          }}
        />
      )}
      {changing && (
        <Sheet title={changing.obstacle ? OBSTACLE_TYPE_LABEL[changing.obstacle.type] : 'Obstacle'} onClose={() => setChanging(null)}>
          <div className="pair">
            <button className="btn" onClick={() => mark('present')}>Still there</button>
            <button className="btn" onClick={() => mark('gone')}>Gone</button>
          </div>
          <button className="btn btn-quiet" onClick={() => mark(null)}>Remove from this audit</button>
        </Sheet>
      )}
      {discarding && (
        <Sheet title="Discard this audit?" onClose={() => setDiscarding(false)}>
          <p>Everything recorded in it will be deleted. This can't be undone.</p>
          <button className="btn btn-danger" onClick={onDiscard}>Discard audit</button>
          <button className="btn" onClick={() => setDiscarding(false)}>Keep audit</button>
        </Sheet>
      )}
    </main>
  )
}

const photoCount = (n: number) => (n === 0 ? 'no photos' : n === 1 ? '1 photo' : `${n} photos`)

function Group({ title, count, children }: { title: string; count: number; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="group-title">{title}<span className="count">{count}</span></h2>
      {count > 0 && <ul className="card list-inline">{children}</ul>}
    </section>
  )
}

function Row({ title, detail, onClick }: { title: string; detail: string; onClick: () => void }) {
  return (
    <li>
      <button onClick={onClick}>
        <span className="list-main"><strong>{title}</strong><span className="muted">{detail}</span></span>
        <span className="link">Edit</span>
      </button>
    </li>
  )
}
