import { pct } from '../../lib/fmt'

/** Under this many percent a usage bar turns to the warning colour. */
const LOW = 10

/** One usage window: label and percent left, the bar, and when it resets. */
export function UsageBar({
  label,
  value,
  sub,
  color,
  className = '',
}: {
  label: string
  value: number | null
  sub: string
  color: string
  className?: string
}) {
  const width = Math.max(0, Math.min(100, value ?? 0))
  return (
    <div className={'bm ' + className}>
      <div className="hd">
        <span>{label}</span>
        <span className="v">{pct(value)}</span>
      </div>
      <span className="track">
        <i style={{ width: `${width}%`, background: value != null && value < LOW ? 'var(--warn)' : color }} />
      </span>
      <div className="rs">{sub}</div>
    </div>
  )
}
