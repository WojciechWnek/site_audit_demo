import { describe, expect, it } from 'vitest'
import { distanceM, metersToFeet } from './geo'
import { formatDistance, formatHeight } from './format'
import { viewKnownObstacles } from './knownObstacles'
import { sortByDistance } from './routes'
import type { Audit, Confirmation, KnownObstacle, RouteId, Site } from './types'

const audit = (id: string, routeId: RouteId, completedAt: string | null, siteId = 's'): Audit => ({
  id, site: { id: siteId, name: siteId, lat: 0, lng: 0 }, routeId, mapsUrl: '', startedAt: '2026-12-01T10:00:00.000Z', completedAt,
  notes: '', reportEdits: {}, report: null,
})

it('sortByDistance puts the nearest site first', () => {
  const site = (id: string, lat: number): Site => ({ id, name: id, lat, lng: 0, routes: { west: '', east: '' } })
  expect(sortByDistance([site('far', 2), site('near', 1)], { lat: 0, lng: 0 }).map((s) => s.site.id)).toEqual(['near', 'far'])
})

describe('distanceM', () => {
  it('is zero for the same point', () => expect(distanceM({ lat: 38, lng: -98 }, { lat: 38, lng: -98 })).toBe(0))
  it('matches one degree of latitude', () =>
    expect(distanceM({ lat: 38, lng: -98 }, { lat: 39, lng: -98 })).toBeCloseTo(111_195, -1))
  it('shrinks longitude with latitude', () =>
    expect(distanceM({ lat: 60, lng: 0 }, { lat: 60, lng: 0.001 })).toBeCloseTo(55.6, 0))
  it('handles the antimeridian', () =>
    expect(distanceM({ lat: 0, lng: 179.9995 }, { lat: 0, lng: -179.9995 })).toBeCloseTo(111.2, 0))
})

describe('formatting', () => {
  it('converts to feet', () => expect(metersToFeet(100)).toBeCloseTo(328.08, 2))
  it('always labels height as estimated', () => expect(formatHeight(46)).toBe('151 ft (46 m), estimated'))
  it('handles missing height', () => expect(formatHeight(null)).toBe('Not recorded'))
  it('switches from feet to miles', () => {
    expect(formatDistance(30)).toBe('100 ft')
    expect(formatDistance(1609.344)).toBe('1.0 mi')
  })
})

describe('viewKnownObstacles', () => {
  const known: KnownObstacle = {
    id: 'k', type: 'mast', lat: 0, lng: 0, heightM: null, note: '',
    reportedAt: '2026-11-01T00:00:00.000Z', lastConfirmedAt: '2026-11-10T00:00:00.000Z',
  }
  const mark = (auditId: string, status: Confirmation['status'], at: string): Confirmation => ({
    auditId, obstacleId: 'k', status, at,
  })
  const audits = [audit('old', 'west', '2026-12-01T12:00:00.000Z'), audit('now', 'east', null)]

  it('uses the latest "still there" date', () => {
    const [view] = viewKnownObstacles([known], [mark('old', 'present', '2026-12-01T11:00:00.000Z')], audits, 'now')
    expect(view?.lastConfirmedAt).toBe('2026-12-01T11:00:00.000Z')
    expect(view?.current).toBeNull()
  })
  it('drops obstacles gone in an earlier completed audit', () =>
    expect(viewKnownObstacles([known], [mark('old', 'gone', '2026-12-01T11:00:00.000Z')], audits, 'now')).toEqual([]))
  it('keeps obstacles marked gone in the current audit so it can be undone', () => {
    const [view] = viewKnownObstacles([known], [mark('now', 'gone', '2026-12-02T11:00:00.000Z')], audits, 'now')
    expect(view?.current?.status).toBe('gone')
    expect(view?.lastConfirmedAt).toBe(known.lastConfirmedAt)
  })
})
