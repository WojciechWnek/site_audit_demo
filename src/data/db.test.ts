import 'fake-indexeddb/auto'
import { openDB } from 'idb'
import { expect, it } from 'vitest'
import * as db from './db'
import { knownObstacleSource } from './knownObstacleSource'
import { SITES } from './mockData'
import { deviceTarget } from './reportTarget'

const site = SITES[0]!
const plan = (routeId: 'west' | 'east') => ({ site, routeId, mapsUrl: site.routes[routeId] })
const report = {
  name: 'Sam', description: '', date: '2026-01-05', time: '09:07', siteLocation: site.name, observed: 'No', details: '', other: 'None',
}
const west = plan('west')
const east = plan('east')

it('drops the settings of a version 2 database and keeps its audits', async () => {
  const old = await openDB('site-audit-mock', 2, {
    upgrade(database) {
      database.createObjectStore('settings')
      database.createObjectStore('audits', { keyPath: 'id' })
      for (const name of ['obstacles', 'confirmations', 'photos', 'drafts']) {
        const keyPath = name === 'confirmations' ? ['auditId', 'obstacleId'] : name === 'drafts' ? 'auditId' : 'id'
        const store = database.createObjectStore(name, { keyPath })
        if (name !== 'drafts') store.createIndex('byAudit', 'auditId')
      }
    },
  })
  await old.put('audits', { id: 'old', completedAt: '2026-12-30T10:00:00.000Z' })
  old.close()
  expect((await db.listAudits()).map((a) => a.id)).toEqual(['old'])
  await db.discardAudit('old')
})

it('runs an audit from start to finish and discards cleanly', async () => {
  const audit = await db.startAudit(west)
  expect((await db.startAudit(east)).id).toBe(audit.id)

  await db.setConfirmation(audit.id, 'k1', 'present')
  await db.setConfirmation(audit.id, 'k1', 'gone')
  await db.setConfirmation(audit.id, 'k2', 'present')
  await db.setConfirmation(audit.id, 'k2', null)
  expect((await db.listConfirmations()).map((c) => [c.obstacleId, c.status])).toEqual([['k1', 'gone']])

  await deviceTarget.submit(audit.id, report)
  expect((await db.listAudits())[0]).toMatchObject({ report, completedAt: expect.any(String) })
  const next = await db.startAudit(east)
  expect(next.id).not.toBe(audit.id)

  await db.setConfirmation(next.id, 'k5', 'present')
  await db.discardAudit(next.id)
  expect((await db.listAudits()).map((a) => a.id)).toEqual([audit.id])
  expect(await db.listConfirmations()).toHaveLength(1)
})

it('saves obstacles and photos, merges duplicates, and offers them to the next audit', async () => {
  const audit = await db.startAudit(west)
  const photo = { id: 'p1', blob: new Blob(['x']), takenAt: '2026-12-29T10:00:00.000Z', gps: null }
  const draft = {
    auditId: audit.id, step: 'pin' as const, photos: [photo], pin: null, pinAdjusted: false, type: null, heightFt: '', note: '',
  }
  await db.saveDraft(draft)
  expect((await db.getDraft(audit.id))?.photos).toHaveLength(1)

  const fields = { auditId: audit.id, lat: 1, lng: 2, type: 'mast' as const, heightM: 30, note: '' }
  await db.addObstacle(fields, [photo])
  expect(await db.getDraft(audit.id)).toBeUndefined()
  const [added] = await db.listAuditObstacles(audit.id)
  expect((await db.listPhotos(audit.id)).map((p) => p.obstacleId)).toEqual([added!.id])

  await db.mergeDraft(audit.id, 'k3', [{ ...photo, id: 'p2' }], true)
  expect((await db.listConfirmations()).find((c) => c.obstacleId === 'k3')?.status).toBe('present')

  const before = await knownObstacleSource.list()
  expect(before.some((k) => k.id === added!.id)).toBe(false)

  await db.addObstacle(fields, [{ ...photo, id: 'p3' }])
  const second = (await db.listAuditObstacles(audit.id)).find((o) => o.id !== added!.id)!
  await db.deleteObstacle(audit.id, second.id)
  expect((await db.listPhotos(audit.id)).map((p) => p.id).sort()).toEqual(['p1', 'p2'])

  await db.updateObstacle({ ...added!, heightM: 40 }, [{ ...photo, id: 'p5' }])
  expect((await db.listAuditObstacles(audit.id)).map((o) => o.heightM)).toEqual([40])
  // p1 was replaced; p2 belongs to another obstacle.
  expect((await db.listPhotos(audit.id)).map((p) => p.id).sort()).toEqual(['p2', 'p5'])

  await db.submitReport(audit.id, report)
  expect((await knownObstacleSource.list()).find((k) => k.id === added!.id)).toMatchObject({ type: 'mast' })

  const next = await db.startAudit(east)
  await db.addObstacle({ ...fields, auditId: next.id }, [{ ...photo, id: 'p4' }])
  await db.discardAudit(next.id)
  expect(await db.listAuditObstacles(next.id)).toEqual([])
  expect(await db.listPhotos(next.id)).toEqual([])
})
