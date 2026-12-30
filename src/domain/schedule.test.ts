import { expect, it } from 'vitest'
import { monthWeeks, nextAudit, routeOn } from './schedule'

const routes = (year: number, month: number, day: number, count: number) =>
  Array.from({ length: count }, (_, i) => routeOn(new Date(year, month, day + i)))

it('alternates West and East on Monday, Wednesday and Friday, across weeks', () => {
  expect(routes(2026, 11, 28, 14)).toEqual([
    'west', null, 'east', null, 'west', null, null,
    'east', null, 'west', null, 'east', null, null,
  ])
})

it('keeps alternating before the first week and through clock changes', () => {
  for (const start of [new Date(2026, 9, 1), new Date(2027, 2, 1)]) {
    const due = routes(start.getFullYear(), start.getMonth(), 1, 60).filter((r) => r !== null)
    due.slice(1).forEach((route, i) => expect(route).not.toBe(due[i]))
  }
})

it('nextAudit returns today on an audit day, else the next one', () => {
  expect(nextAudit(new Date(2026, 11, 30, 23, 30))).toEqual({ date: new Date(2026, 11, 30), routeId: 'east' })
  expect(nextAudit(new Date(2027, 0, 2, 9))).toEqual({ date: new Date(2027, 0, 4), routeId: 'east' })
})

it('monthWeeks lays out a month with Sunday first', () => {
  const weeks = monthWeeks(2027, 0)
  expect(weeks[0]!.map((d) => d?.getDate() ?? null)).toEqual([null, null, null, null, null, 1, 2])
  expect(weeks.flat().filter(Boolean)).toHaveLength(31)
  expect(weeks.every((w) => w.length === 7)).toBe(true)
})
