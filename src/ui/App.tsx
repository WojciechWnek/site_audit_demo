import { useCallback, useEffect, useState } from 'react'
import { discardAudit, listAudits, startAudit } from '../data/db'
import { deviceTarget } from '../data/reportTarget'
import type { Audit } from '../domain/types'
import { AuditScreen } from './AuditScreen'
import { HistoryScreen } from './HistoryScreen'
import { HomeScreen } from './HomeScreen'
import { PastReportScreen } from './PastReportScreen'
import { ReportScreen } from './ReportScreen'
import { SummaryScreen } from './SummaryScreen'

type Screen =
  | { name: 'home' }
  | { name: 'history'; message: string | null }
  | { name: 'audit'; id: string; justStarted: boolean }
  | { name: 'summary' | 'report' | 'past'; id: string }

const HOME: Screen = { name: 'home' }

export function App() {
  const [audits, setAudits] = useState<Audit[] | null>(null)
  const [screen, setScreen] = useState<Screen>(HOME)
  const [error, setError] = useState<string | null>(null)

  /** Runs a change, reloads the audits, then moves on. */
  const run = useCallback(async (action: () => Promise<Screen | void>) => {
    try {
      const next = await action()
      setAudits(await listAudits())
      if (next) setScreen(next)
      setError(null)
    } catch (e) {
      console.error(e)
      setError('Could not read or save data on this device. Private browsing or full storage can cause this.')
    }
  }, [])

  useEffect(() => {
    void run(async () => {})
  }, [run])

  if (audits === null) {
    return error ? <main className="home"><p className="notice notice-error" role="alert">{error}</p></main> : null
  }

  const show = () => {
    if (screen.name === 'history') {
      return (
        <HistoryScreen
          audits={audits}
          message={screen.message}
          onBack={() => setScreen(HOME)}
          onOpen={(id) => setScreen({ name: 'past', id })}
        />
      )
    }
    const past = screen.name === 'past' ? audits.find((a) => a.id === screen.id) : undefined
    if (past) return <PastReportScreen audit={past} onBack={() => setScreen({ name: 'history', message: null })} />

    const audit = 'id' in screen ? audits.find((a) => a.id === screen.id && a.completedAt === null) : undefined
    if (audit && screen.name === 'report') {
      return (
        <ReportScreen
          key={audit.id}
          audit={audit}
          onBack={() => run(async () => ({ name: 'summary', id: audit.id }))}
          onSubmit={(fields) =>
            run(async () => {
              await deviceTarget.submit(audit.id, fields)
              return { name: 'history', message: 'Report submitted' }
            })}
        />
      )
    }
    if (audit && screen.name === 'summary') {
      return (
        <SummaryScreen
          key={audit.id}
          audit={audit}
          onBack={() => run(async () => ({ name: 'audit', id: audit.id, justStarted: false }))}
          onReport={() => run(async () => ({ name: 'report', id: audit.id }))}
          onDiscard={() => run(async () => { await discardAudit(audit.id); return HOME })}
        />
      )
    }
    if (audit && screen.name === 'audit') {
      return (
        <AuditScreen
          key={audit.id}
          audit={audit}
          audits={audits}
          justStarted={screen.justStarted}
          onExit={() => setScreen(HOME)}
          onFinish={() => setScreen({ name: 'summary', id: audit.id })}
        />
      )
    }
    return (
      <HomeScreen
        audits={audits}
        onHistory={() => setScreen({ name: 'history', message: null })}
        onStart={(plan) =>
          run(async () => {
            // Best effort: asks the browser not to evict audit data.
            void navigator.storage?.persist?.().catch(() => false)
            return { name: 'audit', id: (await startAudit(plan)).id, justStarted: true }
          })}
        onResume={(active) => setScreen({ name: 'audit', id: active.id, justStarted: false })}
      />
    )
  }

  return (
    <>
      {error && <p className="notice notice-error" role="alert">{error}</p>}
      {show()}
    </>
  )
}
