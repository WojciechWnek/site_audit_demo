import type { LatLng } from './types'

const EARTH_RADIUS_M = 6_371_008.8
const FEET_PER_METER = 3.280839895

const toRad = (deg: number) => (deg * Math.PI) / 180

/** Horizontal great-circle distance in meters (haversine). */
export function distanceM(a: LatLng, b: LatLng): number {
  const dLat = toRad(b.lat - a.lat)
  const dLng = toRad(b.lng - a.lng)
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2
  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(h)))
}

export const metersToFeet = (m: number) => m * FEET_PER_METER

export const feetToMeters = (ft: number) => ft / FEET_PER_METER
