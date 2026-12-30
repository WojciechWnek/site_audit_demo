import { describe, expect, it } from 'vitest'
import { applyEdits, buildReport, reportDate, type ReportInput } from './report'
import type { AuditObstacle, KnownObstacle } from './types'

const added: AuditObstacle = {
  id: 'a', auditId: 'x', type: 'tower-crane', lat: 38.5287, lng: -98.6351, heightM: 46, note: 'North side,\nred', reportedAt: '',
}
const known: KnownObstacle = { id: 'k', type: 'mast', lat: 1, lng: 2, heightM: null, note: '', reportedAt: '', lastConfirmedAt: null }
const input: ReportInput = {
  audit: {
    id: 'x', site: { id: 's', name: 'Site', lat: 0, lng: 0 }, routeId: 'west', mapsUrl: '', startedAt: '', completedAt: null,
    notes: '', reportEdits: {}, report: null,
  },
  added: [], confirmed: [], at: new Date(2026, 0, 5, 9, 7),
}
const mark = (status: 'present' | 'gone', obstacle: KnownObstacle | null = known) => ({
  obstacle, confirmation: { auditId: 'x', obstacleId: 'k', status, at: '' },
})

describe('buildReport', () => {
  it('says No when nothing was found', () =>
    expect(buildReport(input)).toEqual({
      name: '', description: '',
      date: '2026-01-05', time: '09:07', siteLocation: 'Site', observed: 'No', details: '', other: 'None',
    }))
  it('lists every new obstacle with coordinates and an estimated height', () => {
    const report = buildReport({ ...input, added: [added, { ...added, id: 'b', type: 'other', heightM: null, note: '' }] })
    expect(report.observed).toBe('Yes')
    expect(report.details).toBe(
      '1. Tower crane, location 38.528700, -98.635100, estimated height 151 ft (46 m). North side, red\n' +
      '2. Other, location 38.528700, -98.635100, estimated height not recorded')
  })
  it('puts confirmed, gone and notes in other observations, not in the answer', () => {
    const report = buildReport({ ...input, audit: { ...input.audit, notes: ' Road closed ' }, confirmed: [mark('present'), mark('gone', null)] })
    expect(report.observed).toBe('No')
    expect(report.other).toBe(
      'Reported earlier, still there:\n- Cell tower / mast, location 1.000000, 2.000000, estimated height not recorded\n\n' +
      'Reported earlier, now gone:\n- Obstacle k, details unavailable\n\nRoad closed')
  })
})

describe('applyEdits', () => {
  const report = buildReport({ ...input, added: [added] })
  it('keeps a change while the automatic text is the same', () =>
    expect(applyEdits(report, { details: { value: 'mine', base: report.details } }).details).toBe('mine'))
  it('drops it once the audit data changed', () =>
    expect(applyEdits(report, { details: { value: 'mine', base: '' } }).details).toBe(report.details))
  it('keeps a changed name whatever it started from', () =>
    expect(applyEdits(report, { name: { value: 'Alex', base: 'Sam' } }).name).toBe('Alex'))
  it('keeps a changed time although the clock moves on', () =>
    expect(applyEdits(report, { time: { value: '08:00', base: '08:59' } }).time).toBe('08:00'))
})

describe('reportDate', () => {
  const now = new Date('2026-01-05T15:00:00Z')
  it('uses the earliest photo', () =>
    expect(reportDate([{ takenAt: '2026-01-05T14:00:00Z' }, { takenAt: '2026-01-05T13:00:00Z' }], now)).toEqual(new Date('2026-01-05T13:00:00Z')))
  it('falls back without photos', () => expect(reportDate([], now)).toBe(now))
})
