import { useCallback, useEffect, useState } from 'react'
import { discardAudit, listAudits, startAudit } from '../data/db'
import { deviceTarget } from '../data/reportTarget'
import type { Audit } from '../domain/types'
import { AuditScreen } from './AuditScreen'
import { HistoryScreen } from './HistoryScreen'
import { HomeScreen } from './HomeScreen'
import { PastReportScreen } from './PastReportScreen'
import { ScheduleScreen } from './ScheduleScreen'
import { ReportScreen } from './ReportScreen'
import { SummaryScreen } from './SummaryScreen'
import { TabBar, type Tab } from './TabBar'

type Screen =
  | { name: 'home' | 'schedule' }
  | { name: 'history'; message: string | null }
  | { name: 'audit'; id: string; justStarted: boolean }
  | { name: 'summary' | 'report'; id: string }
  | { name: 'past'; id: string; from: Tab }

const HOME: Screen = { name: 'home' }

export function App() {
  const [audits, setAudits] = useState<Audit[] | null>(null)
  const [screen, setScreen] = useState<Screen>(HOME)
  // Kept here, so a look at another tab doesn't lose the choice.
  const [pickedSite, setPickedSite] = useState<string | null>(null)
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

  const showTab = (tab: Tab) => setScreen(tab === 'history' ? { name: 'history', message: null } : { name: tab })
  const show = () => {
    if (screen.name === 'schedule') return <ScheduleScreen />
    if (screen.name === 'history') {
      return (
        <HistoryScreen
          audits={audits}
          message={screen.message}
          onOpen={(id) => setScreen({ name: 'past', id, from: 'history' })}
        />
      )
    }
    const past = screen.name === 'past' ? audits.find((a) => a.id === screen.id) : undefined
    if (past && screen.name === 'past') return <PastReportScreen audit={past} onBack={() => showTab(screen.from)} />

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
        pickedSite={pickedSite}
        onPickSite={setPickedSite}
        onOpen={(id) => setScreen({ name: 'past', id, from: 'home' })}
        onStart={(plan) =>
          run(async () => {
            // Best effort: asks the browser not to evict audit data.
            void navigator.storage?.persist?.().catch(() => false)
            const { id } = await startAudit(plan)
            setPickedSite(null)
            return { name: 'audit', id, justStarted: true }
          })}
        onResume={(active) => setScreen({ name: 'audit', id: active.id, justStarted: false })}
      />
    )
  }

  return (
    <>
      {error && <p className="notice notice-error" role="alert">{error}</p>}
      {show()}
      {(screen.name === 'home' || screen.name === 'schedule' || screen.name === 'history') && (
        <TabBar current={screen.name} onChange={showTab} />
      )}
    </>
  )
}
