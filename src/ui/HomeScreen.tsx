import { useState, type ReactNode } from 'react'
import { SITES } from '../data/mockData'
import { formatDate, formatDistance, formatTime } from '../domain/format'
import { ROUTE_LABEL, sortByDistance } from '../domain/routes'
import { nextAudit } from '../domain/schedule'
import type { Audit, Site } from '../domain/types'
import { DoneCard } from './DoneCard'
import { Icon } from './Icon'
import { ScreenHead } from './ScreenHead'
import { Sheet } from './Sheet'
import { useGeolocation } from './useGeolocation'

interface Props {
  audits: Audit[]
  onStart: (plan: Pick<Audit, 'site' | 'routeId' | 'mapsUrl'>) => Promise<void>
  onResume: (audit: Audit) => void
  onOpen: (id: string) => void
  /** The site chosen by hand, instead of the nearest one. */
  pickedSite: string | null
  onPickSite: (id: string) => void
}

export function HomeScreen({ audits, onStart, onResume, onOpen, pickedSite, onPickSite }: Props) {
  const active = audits.find((a) => a.completedAt === null)
  const last = audits
    .filter((a) => a.completedAt !== null)
    .sort((a, b) => b.completedAt!.localeCompare(a.completedAt!))[0]
  const lastAudit = last && (
    <section>
      <h2 className="group-title">Last audit</h2>
      <DoneCard audit={last} onOpen={onOpen} />
    </section>
  )

  return (
    <main className="audit">
      <ScreenHead title="Site Audit" />
      {active ? (
        <>
          <div className="step-body">
            <section className="card">
              <div className="card-top">
                <span className="card-icon"><Icon name="pin" /></span>
                <div className="card-text">
                  <h2 className="card-title">{active.site.name}</h2>
                  <p className="muted">{ROUTE_LABEL[active.routeId]}</p>
                </div>
              </div>
              <div className="card-row">
                <span className="chip">In progress</span>
                <span className="card-when">
                  <span className="muted">Started {formatDate(active.startedAt)}</span>
                  <strong>{formatTime(active.startedAt)}</strong>
                </span>
              </div>
            </section>
            {lastAudit}
          </div>
          <footer className="audit-foot">
            <button className="btn btn-primary" onClick={() => onResume(active)}>Resume audit</button>
          </footer>
        </>
      ) : (
        <NextAudit last={last} onStart={onStart} pickedSite={pickedSite} onPickSite={onPickSite}>{lastAudit}</NextAudit>
      )}
    </main>
  )
}

/** Offers one site and one route: the nearest site, and the route the schedule has for today or next. */
function NextAudit({ last, onStart, pickedSite, onPickSite, children }: Pick<Props, 'onStart' | 'pickedSite' | 'onPickSite'> & {
  last: Audit | undefined
  children: ReactNode
}) {
  const geo = useGeolocation()
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)

  const ranked = geo.fix ? sortByDistance(SITES, geo.fix) : null
  const find = (id: string | undefined) => SITES.find((s) => s.id === id)
  const site: Site | undefined =
    find(pickedSite ?? undefined) ??
    ranked?.[0]?.site ??
    // Without GPS, the last site is the best guess.
    (geo.status === 'waiting' ? undefined : find(last?.site.id))
  const now = new Date()
  const { date, routeId } = nextAudit(now)
  const isToday = date.toDateString() === now.toDateString()
  const away = site && ranked?.find((r) => r.site.id === site.id)?.distanceM

  return (
    <>
      <div className="step-body">
        <section className="card">
          <div className="card-top">
            <span className="card-icon"><Icon name="pin" /></span>
            <div className="card-text">
              <h2 className="card-title">
                {site ? site.name : geo.status === 'waiting' ? 'Finding the nearest site…' : 'Choose your site'}
              </h2>
              {site ? (
                <p className="muted">
                  {away !== undefined
                    ? `${pickedSite ? '' : 'Nearest to you, '}${formatDistance(away)} away`
                    : pickedSite ? 'Chosen by you' : 'Same site as last time. No GPS to check.'}
                </p>
              ) : geo.status !== 'waiting' && <p className="muted">Your location isn't available.</p>}
            </div>
            <button className={`btn btn-small ${site ? '' : 'btn-primary'}`} aria-label={site ? 'Change site' : 'Choose site'} onClick={() => setOpen(true)}>
              {site ? 'Change' : 'Choose'}
            </button>
          </div>
          <div className="card-row">
            <span className="chip">{isToday ? 'Due today' : 'Next audit'}</span>
            <span className="card-when">
              <span className="muted">{date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}</span>
              <strong>{ROUTE_LABEL[routeId]}</strong>
            </span>
          </div>
        </section>
        {children}
      </div>
      <footer className="audit-foot">
      <button
        className="btn btn-primary"
        disabled={busy || !site}
        onClick={async () => {
          if (!site) return
          setBusy(true)
          const { id, name, lat, lng } = site
          await onStart({ site: { id, name, lat, lng }, routeId, mapsUrl: site.routes[routeId] })
          setBusy(false)
        }}
      >
        Start audit
      </button>
      </footer>

      {open && (
        <Sheet title="Choose site" onClose={() => setOpen(false)}>
          <ul className="list">
            {(ranked ?? SITES.map((s) => ({ site: s, distanceM: null }))).map(({ site: s, distanceM }) => (
              <li key={s.id}>
                <button
                  aria-current={s.id === site?.id}
                  onClick={() => {
                    onPickSite(s.id)
                    setOpen(false)
                  }}
                >
                  <span className="list-main"><strong>{s.name}</strong></span>
                  {distanceM !== null && <span>{formatDistance(distanceM)}</span>}
                </button>
              </li>
            ))}
          </ul>
        </Sheet>
      )}
    </>
  )
}
