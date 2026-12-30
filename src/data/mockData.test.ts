import { expect, it } from 'vitest'
import { INVENTED_SITES, MOCK_OBSTACLES, SITES } from './mockData'

it('has five invented sites, each with a West and an East loop of 4-5 stops', () => {
  expect(INVENTED_SITES).toHaveLength(5)
  for (const site of INVENTED_SITES) {
    for (const [name, url] of Object.entries(site.routes)) {
      const stops = [...url.matchAll(/(-?\d+\.\d+),(-?\d+\.\d+)/g)].map((m) => ({ lat: Number(m[1]), lng: Number(m[2]) }))
      expect(stops[0]).toEqual({ lat: site.lat, lng: site.lng })
      expect(stops.at(-1)).toEqual(stops[0])
      expect([4, 5]).toContain(stops.length - 2)
      for (const stop of stops.slice(1, -1)) expect(stop.lng < site.lng).toBe(name === 'west')
    }
  }
  expect(new Set(MOCK_OBSTACLES.map((o) => o.id)).size).toBe(SITES.length * 4)
})
