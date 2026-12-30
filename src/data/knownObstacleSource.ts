import type { KnownObstacle } from '../domain/types'
import { listAllObstacles, listAudits } from './db'
import { MOCK_OBSTACLES } from './mockData'

/** Where previously reported obstacles come from. Swap for a sheet or API later. */
export interface KnownObstacleSource {
  list(): Promise<KnownObstacle[]>
}

export const mockObstacleSource: KnownObstacleSource = {
  list: async () => MOCK_OBSTACLES,
}

/** Adds obstacles this device reported in earlier, completed audits. */
export function withDeviceObstacles(base: KnownObstacleSource): KnownObstacleSource {
  return {
    async list() {
      const [known, audits, obstacles] = await Promise.all([base.list(), listAudits(), listAllObstacles()])
      const completed = new Set(audits.filter((a) => a.completedAt !== null).map((a) => a.id))
      const own = obstacles.flatMap(({ auditId, ...obstacle }): KnownObstacle[] => {
        return completed.has(auditId) ? [{ ...obstacle, lastConfirmedAt: null }] : []
      })
      return [...known, ...own]
    },
  }
}

export const knownObstacleSource = withDeviceObstacles(mockObstacleSource)
