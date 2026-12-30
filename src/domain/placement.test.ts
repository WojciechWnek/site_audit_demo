import { describe, expect, it } from 'vitest'
import { parseCoordinates } from './coordinates'
import { findNearby } from './duplicates'
import { parseHeightFt } from './height'

const here = { lat: 38.5, lng: -98.6 }

describe('parseCoordinates', () => {
  it.each(['38.5287, -98.6351', '(38.5287, -98.6351)', ' 38.5287 -98.6351 ', '38.5287,-98.6351'])('reads %s', (text) =>
    expect(parseCoordinates(text)).toEqual({ lat: 38.5287, lng: -98.6351 }))
  it('reads degrees, minutes, seconds', () => {
    const point = parseCoordinates(`38°31'43.3"N 98°38'06.4"W`)!
    expect(point.lat).toBeCloseTo(38.52869, 5)
    expect(point.lng).toBeCloseTo(-98.63511, 5)
  })
  it.each(['', 'crane', '38.5', '91, 10', '10, 181', '38.5, -98.6, 4', `38°71'00"N 98°38'06"W`])('rejects "%s"', (text) =>
    expect(parseCoordinates(text)).toBeNull())
})

describe('findNearby', () => {
  const at = (id: string, meters: number) => ({ id, lat: here.lat + meters / 111_195, lng: here.lng })
  it('returns only items in range, nearest first', () =>
    expect(findNearby(here, [at('far', 101), at('edge', 99), at('near', 5)], 100).map((n) => n.item.id)).toEqual(['near', 'edge']))
  it('returns nothing for an empty list', () => expect(findNearby(here, [], 100)).toEqual([]))
})

describe('parseHeightFt', () => {
  it('converts feet to meters', () => {
    const result = parseHeightFt('150')
    expect(result.ok && result.heightM).toBeCloseTo(45.72)
  })
  it('treats empty as not recorded', () => expect(parseHeightFt(' ')).toEqual({ ok: true, heightM: null }))
  it.each(['0', '-5', 'tall', '3001', '1e3'])('rejects %s', (text) => expect(parseHeightFt(text).ok).toBe(false))
})
