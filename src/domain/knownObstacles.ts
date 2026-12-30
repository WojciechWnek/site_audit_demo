import type { Audit, Confirmation, KnownObstacle } from './types'

export interface KnownObstacleView {
  obstacle: KnownObstacle
  lastConfirmedAt: string | null
  /** What the auditor marked in the current audit, if anything. */
  current: Confirmation | null
}

/**
 * Combines known obstacles with confirmations stored on this device.
 * Obstacles marked "gone" in an earlier completed audit drop off the map;
 * ones marked in the current audit stay, so the choice can be undone.
 */
export function viewKnownObstacles(
  known: readonly KnownObstacle[],
  confirmations: readonly Confirmation[],
  audits: readonly Audit[],
  currentAuditId: string,
): KnownObstacleView[] {
  const completed = new Set(audits.filter((a) => a.completedAt !== null).map((a) => a.id))
  const views: KnownObstacleView[] = []

  for (const obstacle of known) {
    const own = confirmations.filter((c) => c.obstacleId === obstacle.id)
    const current = own.find((c) => c.auditId === currentAuditId) ?? null
    const earlier = own
      .filter((c) => c.auditId !== currentAuditId && completed.has(c.auditId))
      .sort((a, b) => a.at.localeCompare(b.at))
    if (earlier.at(-1)?.status === 'gone') continue

    const presentDates = [...earlier, ...(current ? [current] : [])]
      .filter((c) => c.status === 'present')
      .map((c) => c.at)
    if (obstacle.lastConfirmedAt) presentDates.push(obstacle.lastConfirmedAt)
    views.push({ obstacle, current, lastConfirmedAt: presentDates.sort().at(-1) ?? null })
  }
  return views
}
