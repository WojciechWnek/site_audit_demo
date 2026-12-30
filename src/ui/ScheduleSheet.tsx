import { useState } from 'react'
import { ROUTE_LABEL } from '../domain/routes'
import { monthWeeks, routeOn } from '../domain/schedule'
import { Sheet } from './Sheet'

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

/** Shows which route is due on which day. Read-only. */
export function ScheduleSheet({ onClose }: { onClose: () => void }) {
  const today = new Date()
  const [month, setMonth] = useState(() => new Date(today.getFullYear(), today.getMonth(), 1))
  const move = (by: number) => setMonth(new Date(month.getFullYear(), month.getMonth() + by, 1))

  return (
    <Sheet title="Schedule" onClose={onClose}>
      <div className="month-head">
        <button className="icon-btn" aria-label="Previous month" onClick={() => move(-1)}>‹</button>
        <h3 aria-live="polite">{month.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}</h3>
        <button className="icon-btn" aria-label="Next month" onClick={() => move(1)}>›</button>
      </div>
      <table className="month">
        <thead>
          <tr>{WEEKDAYS.map((d) => <th key={d} scope="col" abbr={d}>{d.slice(0, 3)}</th>)}</tr>
        </thead>
        <tbody>
          {monthWeeks(month.getFullYear(), month.getMonth()).map((week, i) => (
            <tr key={i}>
              {week.map((date, weekday) => {
                const route = date && routeOn(date)
                const isToday = date?.toDateString() === today.toDateString()
                return (
                  <td key={weekday} aria-current={isToday ? 'date' : undefined}>
                    {date && <span className="day">{date.getDate()}</span>}
                    {route && (
                      <span className={`due due-${route}`} title={ROUTE_LABEL[route]}>{route === 'west' ? 'West' : 'East'}</span>
                    )}
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </Sheet>
  )
}
