import type { LatLng } from './types'

const inRange = (lat: number, lng: number): LatLng | null =>
  Math.abs(lat) <= 90 && Math.abs(lng) <= 180 ? { lat, lng } : null

/**
 * Reads coordinates as Google Maps copies them: "38.5287, -98.6351", or
 * degrees-minutes-seconds like 38°31'43.3"N 98°38'06.4"W. null if unclear.
 */
export function parseCoordinates(input: string): LatLng | null {
  const text = input.trim().replace(/^\(|\)$/g, '').trim()

  const decimal = /^([+-]?\d{1,3}(?:\.\d+)?)\s*[,;\s]\s*([+-]?\d{1,3}(?:\.\d+)?)$/.exec(text)
  if (decimal) return inRange(Number(decimal[1]), Number(decimal[2]))

  const part = String.raw`(\d{1,3})\s*°\s*(\d{1,2})\s*['′’]\s*(\d{1,2}(?:\.\d+)?)\s*["″”]\s*`
  const dms = new RegExp(`^${part}([NS])[,\\s]*${part}([EW])$`, 'i').exec(text)
  if (!dms) return null
  const value = (at: number) => {
    const [deg, min, sec] = [Number(dms[at]), Number(dms[at + 1]), Number(dms[at + 2])]
    if (min >= 60 || sec >= 60) return NaN
    return (deg + min / 60 + sec / 3600) * (/[SW]/i.test(dms[at + 3]!) ? -1 : 1)
  }
  return inRange(value(1), value(5))
}
