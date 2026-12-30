import { formatCoords, OBSTACLE_TYPE_LABEL } from './format'
import { metersToFeet } from './geo'
import type { Audit, AuditObstacle, Confirmation, KnownObstacle, ReportEdits, ReportField, ReportFields } from './types'

export const REPORT_FIELDS: { key: ReportField; label: string }[] = [
  { key: 'name', label: 'Name' },
  { key: 'description', label: 'Brief description' },
  { key: 'date', label: 'Date' },
  { key: 'time', label: 'Time' },
  { key: 'siteLocation', label: 'Site location' },
  { key: 'observed', label: 'Did you observe any obstacles?' },
  { key: 'details', label: 'If yes, describe' },
  { key: 'other', label: 'Other observations' },
]

export interface ConfirmedObstacle {
  confirmation: Confirmation
  /** null if the obstacle is no longer in the source it came from. */
  obstacle: KnownObstacle | null
}

export interface ReportInput {
  audit: Audit
  added: readonly AuditObstacle[]
  confirmed: readonly ConfirmedObstacle[]
  at: Date
}

const pad = (n: number) => String(n).padStart(2, '0')
const oneLine = (text: string) => text.trim().replace(/\s*\n\s*/g, ' ')

function describe(o: AuditObstacle | KnownObstacle): string {
  const height = o.heightM === null
    ? 'not recorded'
    : `${Math.round(metersToFeet(o.heightM))} ft (${Math.round(o.heightM)} m)`
  const note = oneLine(o.note)
  return `${OBSTACLE_TYPE_LABEL[o.type]}, location ${formatCoords(o)}, estimated height ${height}${note ? `. ${note}` : ''}`
}

export function buildReport({ audit, added, confirmed, at }: ReportInput): ReportFields {
  const section = (title: string, status: Confirmation['status']) => {
    const lines = confirmed
      .filter((c) => c.confirmation.status === status)
      .map(({ obstacle, confirmation }) =>
        `- ${obstacle ? describe(obstacle) : `Obstacle ${confirmation.obstacleId}, details unavailable`}`)
    return lines.length > 0 ? `${title}:\n${lines.join('\n')}` : null
  }
  const other = [
    section('Reported earlier, still there', 'present'),
    section('Reported earlier, now gone', 'gone'),
    audit.notes.trim() || null,
  ].filter((part) => part !== null)

  return {
    // The auditor fills in these two.
    name: '',
    description: '',
    date: `${at.getFullYear()}-${pad(at.getMonth() + 1)}-${pad(at.getDate())}`,
    time: `${pad(at.getHours())}:${pad(at.getMinutes())}`,
    siteLocation: audit.site.name,
    observed: added.length > 0 ? 'Yes' : 'No',
    details: added.map((o, i) => `${i + 1}. ${describe(o)}`).join('\n'),
    other: other.length > 0 ? other.join('\n\n') : 'None',
  }
}

const FROM_AUDIT: readonly ReportField[] = ['siteLocation', 'observed', 'details', 'other']

/**
 * Applies the auditor's changes. A change to text built from the audit only
 * holds while that text stays the same: if an obstacle was added since, the
 * fresh text wins, so the report can't silently miss it.
 */
export function applyEdits(generated: ReportFields, edits: ReportEdits): ReportFields {
  const result = { ...generated }
  for (const { key } of REPORT_FIELDS) {
    const edit = edits[key]
    if (edit && (!FROM_AUDIT.includes(key) || edit.base === generated[key])) result[key] = edit.value
  }
  return result
}

/** When the audit happened, as far as its photos tell: the earliest one, else `fallback`. */
export function reportDate(photos: readonly { takenAt: string }[], fallback: Date): Date {
  const times = photos.map((p) => Date.parse(p.takenAt))
  return times.length > 0 ? new Date(Math.min(...times)) : fallback
}
