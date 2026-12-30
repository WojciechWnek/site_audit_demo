import { metersToFeet } from './geo'
import type { LatLng, ObstacleType } from './types'

export const OBSTACLE_TYPE_LABEL: Record<ObstacleType, string> = {
  'mobile-crane': 'Mobile crane',
  'tower-crane': 'Tower crane',
  mast: 'Cell tower / mast',
  other: 'Other',
}

export function formatHeight(heightM: number | null): string {
  if (heightM === null) return 'Not recorded'
  return `${Math.round(metersToFeet(heightM))} ft (${Math.round(heightM)} m), estimated`
}

export function formatDistance(m: number): string {
  if (m < 304) return `${Math.round(metersToFeet(m) / 10) * 10} ft`
  const miles = m / 1609.344
  return `${miles < 10 ? miles.toFixed(1) : Math.round(miles)} mi`
}

export function formatDuration(ms: number): string {
  const minutes = Math.max(0, Math.round(ms / 60_000))
  return minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h ${minutes % 60} min`
}

export const formatCoords = (p: LatLng) => `${p.lat.toFixed(6)}, ${p.lng.toFixed(6)}`

export const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })

export const formatTime = (iso: string) =>
  new Date(iso).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
