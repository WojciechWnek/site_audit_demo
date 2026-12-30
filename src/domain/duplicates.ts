import { distanceM } from './geo'
import type { LatLng } from './types'

export interface Nearby<T> {
  item: T
  distanceM: number
}

/** Items within radiusM (inclusive) of a point, nearest first. */
export function findNearby<T extends LatLng>(point: LatLng, items: readonly T[], radiusM: number): Nearby<T>[] {
  return items
    .map((item) => ({ item, distanceM: distanceM(point, item) }))
    .filter((n) => n.distanceM <= radiusM)
    .sort((a, b) => a.distanceM - b.distanceM)
}
