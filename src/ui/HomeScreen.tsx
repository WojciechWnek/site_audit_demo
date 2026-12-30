import { useState } from 'react'
import { SITES } from '../data/mockData'
import { formatDate, formatDistance, formatTime } from '../domain/format'
import { ROUTE_LABEL, sortByDistance } from '../domain/routes'
import { nextAudit } from '../domain/schedule'
import type { Audit, Site } from '../domain/types'
import { ScheduleSheet } from './ScheduleSheet'
import { Sheet } from './Sheet'
import { useGeolocation } from './useGeolocation'

interface Props {
  audits: Audit[]
  onStart: (plan: Pick<Audit, 'site' | 'routeId' | 'mapsUrl'>) => Promise<void>
  onResume: (audit: Audit) => void
  onHistory: () => void
}

export function HomeScreen({ audits, onStart, onResume, onHistory }: Props) {
  const active = audits.find((a) => a.completedAt === null)
  const last = audits
    .filter((a) => a.completedAt !== null)
    .sort((a, b) => b.completedAt!.localeCompare(a.completedAt!))[0]

  return (
    <main className="home">
      <header>
        <div className="home-title">
          <h1>Site Audit</h1>
          <button className="btn btn-small" onClick={onHistory}>History</button>
        </div>
        <p className="muted">
          {last ? `Last: ${last.site.name}, ${ROUTE_LABEL[last.routeId]}, ${formatDate(last.completedAt!)}` : 'No completed audits yet'}
        </p>
      </header>
      {active ? (
        <>
          <section className="home-body">
            <div className="plan">
              <h2>{active.site.name}</h2>
              <p className="muted">In progress since {formatDate(active.startedAt)}, {formatTime(active.startedAt)}</p>
              <p className="plan-route"><strong>{ROUTE_LABEL[active.routeId]}</strong></p>
            </div>
          </section>
          <button className="btn btn-primary" onClick={() => onResume(active)}>Resume audit</button>
        </>
      ) : (
        <NextAudit last={last} onStart={onStart} />
      )}
    </main>
  )
}

/** Offers one site and one route: the nearest site, and the route the schedule has for today or next. */
function NextAudit({ last, onStart }: { last: Audit | undefined; onStart: Props['onStart'] }) {
  const geo = useGeolocation()
  const [pickedSite, setPickedSite] = useState<string | null>(null)
  const [open, setOpen] = useState<'sites' | 'schedule' | null>(null)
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
      <section className="home-body">
        <div className="plan">
          <h2>
            {site ? site.name : geo.status === 'waiting' ? 'Finding the nearest site…' : 'Choose your site'}
          </h2>
          {site ? (
            <p className="muted">
              {away !== undefined
                ? `${pickedSite ? '' : 'Nearest to you, '}${formatDistance(away)} away`
                : pickedSite ? 'Chosen by you' : 'Same site as last time. No GPS to check.'}
            </p>
          ) : geo.status !== 'waiting' && <p className="muted">Your location isn't available.</p>}
          <p className="plan-route">
            <span>{isToday ? 'Today' : `Next, ${date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}`}</span>
            <strong>{ROUTE_LABEL[routeId]}</strong>
          </p>
        </div>
        <div className="pair">
          <button className="btn" onClick={() => setOpen('sites')}>{site ? 'Change site' : 'Choose site'}</button>
          <button className="btn" onClick={() => setOpen('schedule')}>Schedule</button>
        </div>
      </section>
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

      {open === 'schedule' && <ScheduleSheet onClose={() => setOpen(null)} />}
      {open === 'sites' && (
        <Sheet title="Choose site" onClose={() => setOpen(null)}>
          <ul className="list">
            {(ranked ?? SITES.map((s) => ({ site: s, distanceM: null }))).map(({ site: s, distanceM }) => (
              <li key={s.id}>
                <button
                  aria-current={s.id === site?.id}
                  onClick={() => {
                    setPickedSite(s.id)
                    setOpen(null)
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
