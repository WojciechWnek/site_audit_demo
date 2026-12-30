import type { RouteId } from './types'

/** Audits are on Monday, Wednesday and Friday. West and East take turns. */
const AUDIT_WEEKDAYS = [1, 3, 5]

/** Whole days since 1970 for a local date, unaffected by daylight saving time. */
const dayNumber = (d: Date) => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86_400_000

/** A Monday with the West route. */
const FIRST_MONDAY = dayNumber(new Date(2026, 11, 28))

/** The route due on a date, or null on a day without an audit. */
export function routeOn(date: Date): RouteId | null {
  const slot = AUDIT_WEEKDAYS.indexOf(date.getDay())
  if (slot < 0) return null
  const week = Math.floor((dayNumber(date) - FIRST_MONDAY) / 7)
  return (week * AUDIT_WEEKDAYS.length + slot) % 2 === 0 ? 'west' : 'east'
}

/** The first audit day on or after `from`. */
export function nextAudit(from: Date): { date: Date; routeId: RouteId } {
  for (let i = 0; ; i++) {
    const date = new Date(from.getFullYear(), from.getMonth(), from.getDate() + i)
    const routeId = routeOn(date)
    if (routeId) return { date, routeId }
  }
}

/** Weeks of a month, Sunday first. null fills the days outside the month. */
export function monthWeeks(year: number, month: number): (Date | null)[][] {
  const blanks = new Date(year, month, 1).getDay()
  const days = new Date(year, month + 1, 0).getDate()
  return Array.from({ length: Math.ceil((blanks + days) / 7) }, (_, week) =>
    Array.from({ length: 7 }, (_, weekday) => {
      const day = week * 7 + weekday - blanks + 1
      return day >= 1 && day <= days ? new Date(year, month, day) : null
    }),
  )
}
