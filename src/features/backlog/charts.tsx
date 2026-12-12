import type { Backlog } from '../../api/types'
import { day } from '../../lib/fmt'
import { openLine } from './backlogStats'

/** Open cards per day, as an area line. */
export function OpenChart({ days }: { days: Backlog['open_by_day'] }) {
  const first = days[0]
  const last = days[days.length - 1]
  if (!first || !last) return null
  const n = Math.max(1, days.length - 1)
  const pts = openLine(days)
  return (
    <section className="panel glass stat">
      <h3>Open cards, {days.length} days</h3>
      <svg
        viewBox="0 0 300 70"
        preserveAspectRatio="none"
        role="img"
        aria-label={`Open cards from ${day(first.day)}: ${first.open} to ${last.open}`}
      >
        <polygon points={`0,70 ${pts} 300,70`} className="area" />
        <polyline points={pts} className="line" />
        {days.map((d, i) => (
          <rect key={d.day} x={(i / n) * 300 - 150 / n} y="0" width={300 / n} height="70" fill="transparent">
            <title>
              {day(d.day)}: {d.open} open
            </title>
          </rect>
        ))}
      </svg>
      <div className="ax">
        <span>{day(first.day)}</span>
        <span>{last.open} open today</span>
      </div>
    </section>
  )
}

/** Cards created and closed per day, as paired bars. */
export function FlowChart({ trend }: { trend: Backlog['trend'] }) {
  const first = trend[0]
  const last = trend[trend.length - 1]
  if (!first || !last) return null
  const top = Math.max(1, ...trend.map((d) => Math.max(d.created, d.closed)))
  const bw = 300 / trend.length
  const h = (v: number) => (v / top) * 70
  return (
    <section className="panel glass stat">
      <h3>
        Created <span style={{ color: 'var(--c1)' }}>■</span> and closed <span style={{ color: 'var(--c2)' }}>■</span>,{' '}
        {trend.length} days
      </h3>
      <svg viewBox="0 0 300 70" preserveAspectRatio="none" role="img" aria-label="Cards created and closed per day">
        {trend.map((d, i) => (
          <g key={d.day}>
            <title>
              {day(d.day)}: {d.created} created, {d.closed} closed
            </title>
            <rect x={i * bw} y="0" width={bw} height="70" fill="transparent" />
            <rect
              x={i * bw + bw * 0.12}
              y={70 - h(d.created)}
              width={bw * 0.36}
              height={h(d.created)}
              fill="var(--c1)"
            />
            <rect x={i * bw + bw * 0.52} y={70 - h(d.closed)} width={bw * 0.36} height={h(d.closed)} fill="var(--c2)" />
          </g>
        ))}
      </svg>
      <div className="ax">
        <span>{day(first.day)}</span>
        <span>{day(last.day)}</span>
      </div>
    </section>
  )
}

/** A count per label, as bars against the biggest. */
export function Counts({ title, rows }: { title: string; rows: readonly { label: string; n: number }[] }) {
  const top = Math.max(1, ...rows.map((r) => r.n))
  return (
    <section className="panel glass stat">
      <h3>{title}</h3>
      {rows.map((r) => (
        <div key={r.label} className="cnt">
          <span className="clip">{r.label}</span>
          <span className="track">
            <span style={{ width: `${(r.n / top) * 100}%` }} />
          </span>
          <span className="mono">{r.n}</span>
        </div>
      ))}
    </section>
  )
}
