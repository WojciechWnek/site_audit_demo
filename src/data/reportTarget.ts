import type { ReportFields } from '../domain/types'
import { submitReport } from './db'

/** Where a finished report goes. Swap for a form or a work-order API later. */
export interface ReportTarget {
  submit(auditId: string, fields: ReportFields): Promise<void>
}

/** Keeps the report on this device. Nothing is sent anywhere. */
export const deviceTarget: ReportTarget = {
  submit: (auditId, fields) => submitReport(auditId, fields),
}
