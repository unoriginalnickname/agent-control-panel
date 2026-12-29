/** One moon on a planet's orbit: an agent the tab started (its account colour) or a built-in sub-agent (white). */
export interface Moon {
  id: string
  hex: string
  live: boolean
  sub?: boolean
}

/** At most this many moons are drawn. */
export const MAX_MOONS = 7

/** Fixed positions keep each moon visible, even in the folded list. Live moons glow and ended ones dim. */
export function Orbit({ size, moons }: { size: number; moons: readonly Moon[] }) {
  if (!moons.length) return null
  const rx = size / 2 + 9
  const ry = rx * 0.38
  const w = rx * 2 + 8
  const h = size + 10
  const cx = w / 2
  const cy = h / 2
  const shown = moons.slice(0, MAX_MOONS)
  return (
    <svg
      className="sat"
      width={w}
      height={h}
      viewBox={`0 0 ${w} ${h}`}
      style={{ marginLeft: -w / 2, marginTop: -h / 2 }}
      aria-hidden="true"
    >
      <g transform={`rotate(-14 ${cx} ${cy})`}>
        <ellipse className="sat-ring" cx={cx} cy={cy} rx={rx} ry={ry} />
        {shown.map((m, i) => {
          const th = Math.PI * (1 + (2 * i) / shown.length)
          return (
            <circle
              key={m.id}
              className={'sat-moon' + (m.sub ? ' sub' : '') + (m.live ? ' live' : '')}
              r={m.sub ? 1.7 : 2.8}
              style={{ '--m': m.hex }}
              cx={cx + rx * Math.cos(th)}
              cy={cy + ry * Math.sin(th)}
            />
          )
        })}
      </g>
    </svg>
  )
}
