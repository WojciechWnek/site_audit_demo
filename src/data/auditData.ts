import type { ConfirmedObstacle } from '../domain/report'
import type { AuditObstacle, Photo } from '../domain/types'
import { listAuditObstacles, listConfirmations, listPhotos } from './db'
import { knownObstacleSource } from './knownObstacleSource'

export interface AuditData {
  added: AuditObstacle[]
  confirmed: ConfirmedObstacle[]
  photos: Photo[]
}

/** Everything recorded in one audit, finished or not. */
export async function loadAuditData(auditId: string): Promise<AuditData> {
  const [added, confirmations, photos, known] = await Promise.all([
    listAuditObstacles(auditId), listConfirmations(), listPhotos(auditId), knownObstacleSource.list(),
  ])
  const byId = new Map(known.map((k) => [k.id, k]))
  return {
    added: added.sort((a, b) => a.reportedAt.localeCompare(b.reportedAt)),
    confirmed: confirmations
      .filter((c) => c.auditId === auditId)
      .sort((a, b) => a.at.localeCompare(b.at))
      .map((confirmation) => ({ confirmation, obstacle: byId.get(confirmation.obstacleId) ?? null })),
    photos,
  }
}
