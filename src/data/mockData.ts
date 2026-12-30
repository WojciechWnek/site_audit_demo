import type { KnownObstacle, LatLng, ObstacleType, Site } from '../domain/types'

// The committed data is invented: points spread around Houston, not real sites.
// private/sites.json, when present, replaces the sites. It is ignored by git,
// but a build made on a computer that has it does include it.

interface LocalSite extends LatLng {
  west: string
  east: string
}

const local = Object.values(
  import.meta.glob<LocalSite[]>('../../private/sites.json', { eager: true, import: 'default' }),
)[0]

type Offset = readonly [northKm: number, eastKm: number]

const CENTERS: LatLng[] = [
  { lat: 29.7589, lng: -95.3677 },
  { lat: 29.806, lng: -95.418 },
  { lat: 29.707, lng: -95.401 },
  { lat: 29.739, lng: -95.463 },
  { lat: 29.619, lng: -95.635 },
]

// Loops of four or five stops; east is the west loop mirrored, slightly changed.
const WEST_LOOPS: Offset[][] = [
  [[2.5, -1.5], [2, -4.5], [-0.5, -5], [-2.5, -2.5]],
  [[3, -1], [3.5, -3.5], [1, -5.5], [-1.5, -4.5], [-2.5, -1.5]],
  [[1.5, -2], [3, -4], [0, -5.5], [-3, -3]],
]
const EAST_LOOPS: Offset[][] = [
  [[2, 2], [2.5, 4.5], [0, 5.5], [-2, 4], [-2.5, 1.5]],
  [[2.5, 1.5], [1.5, 5], [-1, 4.5], [-3, 2]],
  [[3, 1.5], [2.5, 4], [0.5, 5.5], [-1.5, 4.5], [-3, 1.5]],
]

const move = ({ lat, lng }: LatLng, [north, east]: Offset): LatLng => ({
  lat: Number((lat + north / 111.2).toFixed(5)),
  lng: Number((lng + east / (111.2 * Math.cos((lat * Math.PI) / 180))).toFixed(5)),
})

/** A driving loop that starts and ends at the site. */
function mapsUrl(center: LatLng, loop: readonly Offset[]): string {
  const stops = [center, ...loop.map((offset) => move(center, offset)), center]
  return `https://www.google.com/maps/dir/${stops.map((p) => `${p.lat},${p.lng}`).join('/')}/data=!4m2!4m1!3e0`
}

export const INVENTED_SITES: Site[] = CENTERS.map((center, i) => ({
  id: `mock-${i + 1}`,
  name: `Mock Location ${i + 1}`,
  ...center,
  routes: {
    west: mapsUrl(center, WEST_LOOPS[i % WEST_LOOPS.length]!),
    east: mapsUrl(center, EAST_LOOPS[i % EAST_LOOPS.length]!),
  },
}))

export const SITES: Site[] = local
  ? local.map(({ lat, lng, west, east }, i) => ({
      id: `local-${i + 1}`,
      name: `Mock Location ${i + 1}`,
      lat,
      lng,
      routes: { west, east },
    }))
  : INVENTED_SITES

const OBSTACLES: { at: Offset; type: ObstacleType; heightM: number | null; note: string }[] = [
  { at: [1.8, -3.2], type: 'mast', heightM: 58, note: 'Lattice mast behind a water tank.' },
  { at: [-1.4, -2.6], type: 'mobile-crane', heightM: 30, note: '' },
  { at: [1.6, 3.1], type: 'tower-crane', heightM: 46, note: 'Apartment construction, north side.' },
  { at: [-1.7, 2.9], type: 'other', heightM: null, note: 'Temporary lighting pole.' },
]

export const MOCK_OBSTACLES: KnownObstacle[] = SITES.flatMap((site) =>
  OBSTACLES.map(({ at, ...rest }, i) => ({
    ...rest,
    ...move(site, at),
    id: `${site.id}-k${i + 1}`,
    reportedAt: `2026-1${i % 3}-0${i + 3}T16:00:00Z`,
    lastConfirmedAt: i % 2 === 0 ? '2026-12-18T16:00:00Z' : null,
  })),
)
