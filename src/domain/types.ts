export type RouteId = 'west' | 'east'

export interface LatLng {
  lat: number
  lng: number
}

export interface SiteRef extends LatLng {
  id: string
  /** Also goes into the "Site location" field of the report. */
  name: string
}

export interface Site extends SiteRef {
  /** Google Maps links. */
  routes: Record<RouteId, string>
}

export interface Audit {
  id: string
  /** Site and link as they were at the start, so later route updates don't rewrite history. */
  site: SiteRef
  routeId: RouteId
  mapsUrl: string
  startedAt: string
  /** null while the audit is in progress. */
  completedAt: string | null
  /** The auditor's own remarks, added to "Other observations". */
  notes: string
  reportEdits: ReportEdits
  /** The report as submitted. null until then. */
  report: ReportFields | null
}

export type ObstacleType = 'mobile-crane' | 'tower-crane' | 'mast' | 'other'

export interface Obstacle extends LatLng {
  id: string
  type: ObstacleType
  /** Always an estimate. null when nobody has recorded one. */
  heightM: number | null
  note: string
  reportedAt: string
}

/** An obstacle added during an audit on this device. */
export interface AuditObstacle extends Obstacle {
  auditId: string
}

/** An obstacle reported before the current audit. */
export interface KnownObstacle extends Obstacle {
  lastConfirmedAt: string | null
}

export type ConfirmationStatus = 'present' | 'gone'

export interface Confirmation {
  auditId: string
  obstacleId: string
  status: ConfirmationStatus
  at: string
}

export interface PhotoData {
  id: string
  blob: Blob
  /** From the photo's own data, else when it was added. */
  takenAt: string
  /** Where the phone was, not where the obstacle is. null without a GPS fix. */
  gps: (LatLng & { accuracyM: number }) | null
}

export interface Photo extends PhotoData {
  auditId: string
  /** An obstacle from this audit, or a known one that was confirmed. */
  obstacleId: string
}

export type DraftStep = 'photo' | 'pin' | 'type' | 'details'

/** A half-entered obstacle. Saved continuously: iOS may reload the page while the camera is open. */
export interface ObstacleDraft {
  auditId: string
  step: DraftStep
  photos: PhotoData[]
  pin: LatLng | null
  /** The auditor has moved the pin or entered coordinates. */
  pinAdjusted: boolean
  type: ObstacleType | null
  heightFt: string
  note: string
}

export type ReportField =
  | 'name' | 'description' | 'date' | 'time' | 'siteLocation' | 'observed' | 'details' | 'other'

export type ReportFields = Record<ReportField, string>

/** `base` is the automatic text the change was made to. */
export type ReportEdits = Partial<Record<ReportField, { value: string; base: string }>>
