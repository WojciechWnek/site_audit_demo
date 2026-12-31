import { useEffect, useState } from 'react'
import { listPhotos } from '../data/db'
import { formatDate, formatTime } from '../domain/format'
import { REPORT_FIELDS } from '../domain/report'
import { ROUTE_LABEL } from '../domain/routes'
import type { Audit, Photo } from '../domain/types'
import { PhotoThumb } from './PhotoThumb'
import { ScreenHead } from './ScreenHead'

/** A submitted report, read-only. */
export function PastReportScreen({ audit, onBack }: { audit: Audit; onBack: () => void }) {
  const [photos, setPhotos] = useState<Photo[]>([])
  const [error, setError] = useState(false)
  useEffect(() => {
    listPhotos(audit.id).then(setPhotos, (e: unknown) => {
      console.error(e)
      setError(true)
    })
  }, [audit.id])

  // Date and time are stored as local text, the way the report fields hold them.
  const show = (key: string, value: string) =>
    key === 'date' && value ? formatDate(`${value}T00:00`)
    : key === 'time' && value ? formatTime(`2000-01-01T${value}`)
    : value || '–'

  return (
    <main className="audit">
      <ScreenHead title={audit.site.name} subtitle={`${ROUTE_LABEL[audit.routeId]}, ${formatDate(audit.completedAt!)}`} onBack={onBack} />
      {error && <p className="notice notice-error" role="alert">Could not load the photos.</p>}
      <div className="step-body">
        {audit.report && (
          <dl className="report-view card card-pad">
            {REPORT_FIELDS.map(({ key, label }) => (
              <div key={key}><dt>{label}</dt><dd>{show(key, audit.report![key])}</dd></div>
            ))}
          </dl>
        )}
        {photos.length > 0 && (
          <section className="stack">
            <h2 className="group-title">Pictures: {photos.length}</h2>
            <div className="thumbs">
              {photos.map((p, i) => <PhotoThumb key={p.id} blob={p.blob} alt={`Photo ${i + 1}`} />)}
            </div>
          </section>
        )}
      </div>
    </main>
  )
}
