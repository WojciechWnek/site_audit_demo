import { distanceM } from './geo'
import type { LatLng, RouteId, Site } from './types'

export const ROUTE_LABEL: Record<RouteId, string> = { west: 'West route', east: 'East route' }

export function sortByDistance(sites: readonly Site[], from: LatLng): { site: Site; distanceM: number }[] {
  return sites
    .map((site) => ({ site, distanceM: distanceM(from, site) }))
    .sort((a, b) => a.distanceM - b.distanceM)
}
