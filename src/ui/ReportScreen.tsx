import { useEffect, useMemo, useState } from 'react'
import { loadAuditData, type AuditData } from '../data/auditData'
import { updateAudit } from '../data/db'
import { applyEdits, buildReport, REPORT_FIELDS, reportDate } from '../domain/report'
import { ROUTE_LABEL } from '../domain/routes'
import type { Audit, ReportEdits, ReportField, ReportFields } from '../domain/types'
import { PhotoThumb } from './PhotoThumb'
import { ScreenHead } from './ScreenHead'
import { downloadFiles, sharePhotos } from './share'

interface Props {
  audit: Audit
  onBack: () => void
  onSubmit: (fields: ReportFields) => Promise<void>
}

const LABEL = Object.fromEntries(REPORT_FIELDS.map(({ key, label }) => [key, label])) as Record<ReportField, string>

export function ReportScreen({ audit, onBack, onSubmit }: Props) {
  const [data, setData] = useState<AuditData | null>(null)
  const [edits, setEdits] = useState<ReportEdits>(audit.reportEdits)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  // Fixed while the screen is open, so the time doesn't shift under the auditor.
  const [openedAt] = useState(() => new Date())

  useEffect(() => {
    loadAuditData(audit.id).then(setData, (e: unknown) => {
      console.error(e)
      setError('Could not load this audit.')
    })
  }, [audit.id])

  const generated = useMemo(
    () => data && buildReport({ audit, added: data.added, confirmed: data.confirmed, at: reportDate(data.photos, openedAt) }),
    [data, audit, openedAt],
  )
  if (!generated || !data) return error ? <p className="notice notice-error" role="alert">{error}</p> : null

  const fields = applyEdits(generated, edits)
  const change = async (key: ReportField, value: string) => {
    const next = { ...edits, [key]: { value, base: generated[key] } }
    if (value === generated[key]) delete next[key]
    setEdits(next)
    try {
      await updateAudit(audit.id, { reportEdits: next })
      setError(null)
    } catch (e) {
      console.error(e)
      setError('Not saved. Try again.')
    }
  }
  const savePhotos = async () => {
    const files = data.photos.map((p, i) => new File([p.blob], `obstacle-${i + 1}.jpg`, { type: p.blob.type || 'image/jpeg' }))
    if (!(await sharePhotos(files))) downloadFiles(files)
  }

  const input = (key: ReportField, type: 'text' | 'date' | 'time' = 'text') => (
    <label className="field">
      <span>{LABEL[key]}</span>
      <input type={type} autoComplete={key === 'name' ? 'name' : 'off'} value={fields[key]} onChange={(e) => change(key, e.target.value)} />
    </label>
  )
  const area = (key: ReportField) => {
    const lines = fields[key].split('\n').reduce((n, line) => n + Math.max(1, Math.ceil(line.length / 32)), 0)
    return (
      <label className="field">
        <span>{LABEL[key]}</span>
        <textarea rows={Math.min(16, Math.max(2, lines))} value={fields[key]} onChange={(e) => change(key, e.target.value)} />
      </label>
    )
  }

  return (
    <main className="audit">
      <ScreenHead title="Report" subtitle={`${audit.site.name}, ${ROUTE_LABEL[audit.routeId]}`} onBack={onBack} />
      {error && <p className="notice notice-error" role="alert">{error}</p>}

      <div className="step-body">
        {input('name')}
        {area('description')}
        <div className="pair">
          {input('date', 'date')}
          {input('time', 'time')}
        </div>
        {input('siteLocation')}
        <label className="field">
          <span>{LABEL.observed}</span>
          <select value={fields.observed} onChange={(e) => change('observed', e.target.value)}>
            <option>Yes</option>
            <option>No</option>
          </select>
        </label>
        {area('details')}
        {area('other')}

        <section className="stack">
          <h2 className="group-title">Pictures: {data.photos.length}</h2>
          {data.photos.length > 0 && (
            <>
              <div className="thumbs">
                {data.photos.map((p, i) => <PhotoThumb key={p.id} blob={p.blob} alt={`Photo ${i + 1}`} />)}
              </div>
              <button className="btn" onClick={savePhotos}>Save photos</button>
            </>
          )}
        </section>
      </div>

      <footer className="audit-foot">
        <button
          className="btn btn-primary"
          disabled={busy}
          onClick={async () => {
            setBusy(true)
            await onSubmit(fields)
            setBusy(false)
          }}
        >
          Submit report
        </button>
      </footer>
    </main>
  )
}
