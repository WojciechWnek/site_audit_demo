import { openDB, type DBSchema, type IDBPDatabase } from 'idb'
import type {
  Audit, AuditObstacle, Confirmation, ConfirmationStatus, ObstacleDraft, Photo, PhotoData, ReportFields,
} from '../domain/types'
import { newId } from './id'

interface SiteAuditDB extends DBSchema {
  audits: { key: string; value: Audit }
  obstacles: { key: string; value: AuditObstacle; indexes: { byAudit: string } }
  confirmations: { key: [string, string]; value: Confirmation; indexes: { byAudit: string } }
  photos: { key: string; value: Photo; indexes: { byAudit: string } }
  drafts: { key: string; value: ObstacleDraft }
}

const EMPTY_REPORT_STATE = { notes: '', reportEdits: {}, report: null } satisfies Partial<Audit>

let connection: Promise<IDBPDatabase<SiteAuditDB>> | null = null

function db() {
  // A new name since the move to mock sites: audits from before stay in the old
  // "site-audit" database, untouched.
  connection ??= openDB<SiteAuditDB>('site-audit-mock', 3, {
    upgrade(database, oldVersion) {
      // Version 2 had a settings store.
      if (oldVersion === 2) (database as unknown as IDBPDatabase).deleteObjectStore('settings')
      if (oldVersion >= 1) return
      database.createObjectStore('audits', { keyPath: 'id' })
      database.createObjectStore('obstacles', { keyPath: 'id' }).createIndex('byAudit', 'auditId')
      database
        .createObjectStore('confirmations', { keyPath: ['auditId', 'obstacleId'] })
        .createIndex('byAudit', 'auditId')
      database.createObjectStore('photos', { keyPath: 'id' }).createIndex('byAudit', 'auditId')
      database.createObjectStore('drafts', { keyPath: 'auditId' })
    },
    // Let another tab upgrade, and reconnect if iOS kills the connection.
    blocking: (_current, _blocked, event) => {
      ;(event.target as IDBDatabase).close()
      connection = null
    },
    terminated: () => {
      connection = null
    },
  }).catch((error: unknown) => {
    connection = null
    throw error
  })
  return connection
}

export const listAudits = async () => (await db()).getAll('audits')
export const listConfirmations = async () => (await db()).getAll('confirmations')
export const listAuditObstacles = async (auditId: string) =>
  (await db()).getAllFromIndex('obstacles', 'byAudit', auditId)
export const listAllObstacles = async () => (await db()).getAll('obstacles')
export const listPhotos = async (auditId: string) => (await db()).getAllFromIndex('photos', 'byAudit', auditId)
export const getDraft = async (auditId: string) => (await db()).get('drafts', auditId)
export const saveDraft = async (draft: ObstacleDraft) => void (await (await db()).put('drafts', draft))
export const deleteDraft = async (auditId: string) => (await db()).delete('drafts', auditId)

/** Starts an audit, or returns the one already in progress: there is never more than one. */
export async function startAudit(plan: Pick<Audit, 'site' | 'routeId' | 'mapsUrl'>, now = new Date()): Promise<Audit> {
  const tx = (await db()).transaction('audits', 'readwrite')
  const active = (await tx.store.getAll()).find((a) => a.completedAt === null)
  const audit: Audit = active ?? {
    id: newId(),
    ...plan,
    ...EMPTY_REPORT_STATE,
    startedAt: now.toISOString(),
    completedAt: null,
  }
  if (!active) await tx.store.add(audit)
  await tx.done
  return audit
}

/** Stores the final report and ends the audit. */
export async function submitReport(id: string, report: ReportFields, now = new Date()): Promise<void> {
  const tx = (await db()).transaction('audits', 'readwrite')
  const audit = await tx.store.get(id)
  if (audit && audit.completedAt === null) {
    await tx.store.put({ ...audit, report, completedAt: now.toISOString() })
  }
  await tx.done
}

export async function updateAudit(
  id: string,
  change: Partial<Pick<Audit, 'notes' | 'reportEdits'>>,
): Promise<void> {
  const tx = (await db()).transaction('audits', 'readwrite')
  const audit = await tx.store.get(id)
  if (audit) await tx.store.put({ ...audit, ...change })
  await tx.done
}

/** Deletes an audit and everything recorded in it. */
export async function discardAudit(id: string): Promise<void> {
  const tx = (await db()).transaction(['audits', 'obstacles', 'confirmations', 'photos', 'drafts'], 'readwrite')
  await tx.objectStore('audits').delete(id)
  await tx.objectStore('drafts').delete(id)
  for (const name of ['obstacles', 'confirmations', 'photos'] as const) {
    let cursor = await tx.objectStore(name).index('byAudit').openCursor(id)
    while (cursor) {
      await cursor.delete()
      cursor = await cursor.continue()
    }
  }
  await tx.done
}

/** Pass null to undo. */
export async function setConfirmation(
  auditId: string,
  obstacleId: string,
  status: ConfirmationStatus | null,
  now = new Date(),
): Promise<void> {
  const database = await db()
  if (status === null) await database.delete('confirmations', [auditId, obstacleId])
  else await database.put('confirmations', { auditId, obstacleId, status, at: now.toISOString() })
}

/** Stores a new obstacle with its photos and clears the draft, all or nothing. */
export async function addObstacle(
  obstacle: Omit<AuditObstacle, 'id' | 'reportedAt'>,
  photos: readonly PhotoData[],
  now = new Date(),
): Promise<void> {
  const id = newId()
  const { auditId } = obstacle
  const tx = (await db()).transaction(['obstacles', 'photos', 'drafts'], 'readwrite')
  await tx.objectStore('obstacles').add({ ...obstacle, id, reportedAt: now.toISOString() })
  for (const photo of photos) await tx.objectStore('photos').put({ ...photo, auditId, obstacleId: id })
  await tx.objectStore('drafts').delete(auditId)
  await tx.done
}

/**
 * The draft turned out to be an existing obstacle: keeps its photos with that
 * obstacle, and marks it "still there" if it was reported before this audit.
 */
export async function mergeDraft(
  auditId: string,
  obstacleId: string,
  photos: readonly PhotoData[],
  confirm: boolean,
  now = new Date(),
): Promise<void> {
  const tx = (await db()).transaction(['confirmations', 'photos', 'drafts'], 'readwrite')
  if (confirm) {
    await tx.objectStore('confirmations').put({ auditId, obstacleId, status: 'present', at: now.toISOString() })
  }
  for (const photo of photos) await tx.objectStore('photos').put({ ...photo, auditId, obstacleId })
  await tx.objectStore('drafts').delete(auditId)
  await tx.done
}

/** Stores a changed obstacle. `photos` becomes its full set: any others it had are deleted. */
export async function updateObstacle(obstacle: AuditObstacle, photos: readonly PhotoData[]): Promise<void> {
  const { auditId, id } = obstacle
  const tx = (await db()).transaction(['obstacles', 'photos'], 'readwrite')
  await tx.objectStore('obstacles').put(obstacle)
  const store = tx.objectStore('photos')
  for (const old of await store.index('byAudit').getAll(auditId)) {
    if (old.obstacleId === id && !photos.some((p) => p.id === old.id)) await store.delete(old.id)
  }
  for (const photo of photos) await store.put({ ...photo, auditId, obstacleId: id })
  await tx.done
}

/** Deletes an obstacle added in an audit, with its photos. */
export async function deleteObstacle(auditId: string, obstacleId: string): Promise<void> {
  const tx = (await db()).transaction(['obstacles', 'photos'], 'readwrite')
  await tx.objectStore('obstacles').delete(obstacleId)
  const photos = tx.objectStore('photos')
  for (const photo of await photos.index('byAudit').getAll(auditId)) {
    if (photo.obstacleId === obstacleId) await photos.delete(photo.id)
  }
  await tx.done
}
