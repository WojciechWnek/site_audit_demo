import { Icon } from './Icon'

export type Tab = 'home' | 'schedule' | 'history'

const TABS = [
  { tab: 'home', label: 'Audit', icon: 'audit' },
  { tab: 'schedule', label: 'Schedule', icon: 'schedule' },
  { tab: 'history', label: 'History', icon: 'history' },
] as const

export function TabBar({ current, onChange }: { current: Tab; onChange: (tab: Tab) => void }) {
  return (
    <nav className="tab-bar" aria-label="Main">
      {TABS.map(({ tab, label, icon }) => (
        <button key={tab} aria-current={tab === current ? 'page' : undefined} onClick={() => onChange(tab)}>
          <Icon name={icon} />
          {label}
        </button>
      ))}
    </nav>
  )
}
