import { useCallback, useEffect, useMemo, useState } from 'react'
import { DUPLICATE_RADIUS_M, SITE_RADIUS_M } from '../config'
import {
  getDraft, listAuditObstacles, listConfirmations, listPhotos, setConfirmation,
} from '../data/db'
import { knownObstacleSource } from '../data/knownObstacleSource'
import {
  formatCoords, formatDate, formatDistance, formatHeight, formatTime, OBSTACLE_TYPE_LABEL,
} from '../domain/format'
import { distanceM, metersToFeet } from '../domain/geo'
import { ROUTE_LABEL } from '../domain/routes'
import { viewKnownObstacles, type KnownObstacleView } from '../domain/knownObstacles'
import type {
  Audit, AuditObstacle, Confirmation, ConfirmationStatus, KnownObstacle, Obstacle, ObstacleDraft, Photo,
} from '../domain/types'
import { AddObstacle, emptyDraft, type DuplicateCandidate } from './AddObstacle'
import { AuditMap } from './AuditMap'
import { EditObstacle } from './EditObstacle'
import { PhotoThumb } from './PhotoThumb'
import { ScreenHead } from './ScreenHead'
import { Sheet } from './Sheet'
import { useGeolocation, type GeoState } from './useGeolocation'

interface Props {
  audit: Audit
  audits: Audit[]
  justStarted: boolean
  onExit: () => void
  onFinish: () => void
}

type Open = { kind: 'started' } | { kind: 'obstacle'; id: string } | null

export function AuditScreen({ audit, audits, justStarted, onExit, onFinish }: Props) {
  const geo = useGeolocation()
  const [known, setKnown] = useState<KnownObstacle[]>([])
  const [added, setAdded] = useState<AuditObstacle[]>([])
  const [confirmations, setConfirmations] = useState<Confirmation[]>([])
  const [view, setView] = useState<'map' | 'list'>('map')
  const [open, setOpen] = useState<Open>(justStarted ? { kind: 'started' } : null)
  const [error, setError] = useState<string | null>(null)
  const [photos, setPhotos] = useState<Photo[]>([])
  const [draft, setDraft] = useState<ObstacleDraft | null>(null)
  const [editing, setEditing] = useState<AuditObstacle | null>(null)
  const [message, setMessage] = useState<string | null>(null)

  const load = useCallback(async () => {
    try {
      const [k, a, c, p, d] = await Promise.all([
        knownObstacleSource.list(), listAuditObstacles(audit.id), listConfirmations(), listPhotos(audit.id),
        getDraft(audit.id),
      ])
      setKnown(k.filter((o) => distanceM(audit.site, o) <= SITE_RADIUS_M))
      setAdded(a)
      setConfirmations(c)
      setPhotos(p)
      if (d) setDraft(d)
    } catch (e) {
      console.error(e)
      setError('Could not load obstacles.')
    }
  }, [audit.id, audit.site])
  useEffect(() => void load(), [load])

  const views = useMemo(
    () => viewKnownObstacles(known, confirmations, audits, audit.id),
    [known, confirmations, audits, audit.id],
  )
  const selected = open?.kind === 'obstacle' ? views.find((v) => v.obstacle.id === open.id) : undefined
  const selectedNew = open?.kind === 'obstacle' ? added.find((o) => o.id === open.id) : undefined

  const candidates = useMemo<DuplicateCandidate[]>(
    () => [
      ...views.map((v) => ({ ...v.obstacle, known: true })),
      ...added.map((o) => ({ ...o, known: false })),
    ],
    [views, added],
  )
  const photosOf = (obstacleId: string) => photos.filter((p) => p.obstacleId === obstacleId)

  useEffect(() => {
    if (!message) return
    const timer = setTimeout(() => setMessage(null), 4_000)
    return () => clearTimeout(timer)
  }, [message])

  if (draft) {
    return (
      <AddObstacle
        initial={draft}
        geo={geo}
        candidates={candidates}
        duplicateRadiusM={DUPLICATE_RADIUS_M}
        fallback={audit.site}
        onClose={(done) => {
          setDraft(null)
          setMessage(done)
          void load()
        }}
      />
    )
  }

  const mark = async (obstacleId: string, status: ConfirmationStatus | null) => {
    try {
      await setConfirmation(audit.id, obstacleId, status)
      setConfirmations(await listConfirmations())
      setError(null)
      setOpen(null)
    } catch (e) {
      console.error(e)
      setError('Not saved. Try again.')
    }
  }

  return (
    <main className="audit">
      <ScreenHead
        title={audit.site.name}
        subtitle={`${ROUTE_LABEL[audit.routeId]}, ${gpsText(geo)}`}
        backLabel="Back to start"
        onBack={onExit}
      >
        <button className="btn btn-small" onClick={onFinish}>Finish</button>
      </ScreenHead>

      {error && <p className="notice notice-error" role="alert">{error}</p>}
      {geo.status === 'denied' && (
        <p className="notice">Location is off. You can still mark obstacles. To turn it on, allow location for this site in your browser settings.</p>
      )}

      <div className="tabs">
        <button aria-pressed={view === 'map'} onClick={() => setView('map')}>Map</button>
        <button aria-pressed={view === 'list'} onClick={() => setView('list')}>List</button>
        <a href={audit.mapsUrl} target="_blank" rel="noopener noreferrer">Google Maps ↗</a>
      </div>

      {view === 'map' ? (
        <AuditMap
          known={views}
          added={added}
          site={audit.site}
          fix={geo.fix}
          onSelect={(id) => setOpen({ kind: 'obstacle', id })}
        />
      ) : (
        <ObstacleList views={views} added={added} geo={geo} onSelect={(id) => setOpen({ kind: 'obstacle', id })} />
      )}

      <footer className="audit-foot">
        {message && <p className="toast" role="status">{message}</p>}
        <button
          className="btn btn-primary"
          onClick={() => setDraft(emptyDraft(audit.id))}
        >
          Add obstacle
        </button>
      </footer>

      {open?.kind === 'started' && (
        <Sheet title="Audit started" onClose={() => setOpen(null)}>
          <p>{audit.site.name}, {ROUTE_LABEL[audit.routeId]}, {formatTime(audit.startedAt)}. Come back here when you spot something. Your progress is saved.</p>
          <a
            className="btn btn-primary"
            href={audit.mapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => setOpen(null)}
          >
            Open in Google Maps
          </a>
        </Sheet>
      )}

      {selected && (
        <Sheet title={OBSTACLE_TYPE_LABEL[selected.obstacle.type]} onClose={() => setOpen(null)}>
          <Details obstacle={selected.obstacle} lastConfirmedAt={selected.lastConfirmedAt} geo={geo} photos={photosOf(selected.obstacle.id)} />
          {selected.current ? (
            <>
              <p className="marked">
                Marked {selected.current.status === 'present' ? 'still there' : 'gone'} at {formatTime(selected.current.at)}
              </p>
              <button className="btn" onClick={() => mark(selected.obstacle.id, null)}>Undo</button>
            </>
          ) : (
            <div className="pair">
              <button className="btn btn-present" onClick={() => mark(selected.obstacle.id, 'present')}>Still there</button>
              <button className="btn" onClick={() => mark(selected.obstacle.id, 'gone')}>Gone</button>
            </div>
          )}
        </Sheet>
      )}

      {selectedNew && (
        <Sheet title={OBSTACLE_TYPE_LABEL[selectedNew.type]} onClose={() => setOpen(null)}>
          <Details obstacle={selectedNew} geo={geo} photos={photosOf(selectedNew.id)} />
          <button className="btn" onClick={() => { setOpen(null); setEditing(selectedNew) }}>Edit or delete</button>
        </Sheet>
      )}

      {editing && (
        <EditObstacle
          obstacle={editing}
          onClose={(changed) => {
            setEditing(null)
            if (changed) void load()
          }}
        />
      )}
    </main>
  )
}

function gpsText(geo: GeoState): string {
  switch (geo.status) {
    case 'ok': return `GPS ±${Math.round(metersToFeet(geo.fix.accuracyM))} ft`
    case 'waiting': return 'finding GPS…'
    case 'denied': return 'location off'
    case 'unavailable': return geo.fix ? 'GPS lost' : 'no GPS'
  }
}

function Details({ obstacle, lastConfirmedAt, geo, photos }: {
  obstacle: Obstacle
  /** Omitted for obstacles added in this audit. */
  lastConfirmedAt?: string | null
  geo: GeoState
  photos: Photo[]
}) {
  return (
    <>
    {photos.length > 0 && (
      <div className="thumbs">
        {photos.map((p, i) => <PhotoThumb key={p.id} blob={p.blob} alt={`Photo ${i + 1}`} />)}
      </div>
    )}
    <dl className="details">
      <dt>Height</dt><dd>{formatHeight(obstacle.heightM)}</dd>
      <dt>Reported</dt><dd>{formatDate(obstacle.reportedAt)}</dd>
      {lastConfirmedAt !== undefined && (
        <><dt>Last confirmed</dt><dd>{lastConfirmedAt ? formatDate(lastConfirmedAt) : 'Never'}</dd></>
      )}
      {geo.fix && <><dt>Distance</dt><dd>{formatDistance(distanceM(geo.fix, obstacle))}</dd></>}
      <dt>Coordinates</dt><dd>{formatCoords(obstacle)}</dd>
      {obstacle.note && <><dt>Note</dt><dd>{obstacle.note}</dd></>}
    </dl>
    </>
  )
}

function ObstacleList({ views, added, geo, onSelect }: {
  views: KnownObstacleView[]
  added: AuditObstacle[]
  geo: GeoState
  onSelect: (id: string) => void
}) {
  const { fix } = geo
  const rows = [
    ...added.map((obstacle) => ({ obstacle, kind: 'new', glyph: '+', status: 'New in this audit' })),
    ...views.map(({ obstacle, current }) =>
      current?.status === 'present' ? { obstacle, kind: 'present', glyph: '✓', status: 'Still there' }
      : current?.status === 'gone' ? { obstacle, kind: 'gone', glyph: '✕', status: 'Gone' }
      : { obstacle, kind: 'known', glyph: '', status: `Reported ${formatDate(obstacle.reportedAt)}` },
    ),
  ].map((row) => ({ ...row, distance: fix ? distanceM(fix, row.obstacle) : null }))
  if (fix) rows.sort((a, b) => a.distance! - b.distance!)
  return (
    <ul className="cards">
      {rows.map(({ obstacle, kind, glyph, status, distance }) => (
        <li key={obstacle.id}>
          <button className="card card-btn card-top" onClick={() => onSelect(obstacle.id)}>
            <span className={`pin pin-${kind}`} aria-hidden="true">{glyph}</span>
            <span className="card-text">
              <strong className="card-title">{OBSTACLE_TYPE_LABEL[obstacle.type]}</strong>
              <span className="muted">{status}</span>
            </span>
            {distance !== null && <span className="card-value">{formatDistance(distance)}</span>}
          </button>
        </li>
      ))}
    </ul>
  )
}
