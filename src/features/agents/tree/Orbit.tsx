import { prefersReducedMotion } from '../../../lib/motion'

/** One moon on a planet's orbit: an agent the tab started (its account colour) or a built-in sub-agent (white). */
export interface Moon {
  id: string
  hex: string
  live: boolean
  sub?: boolean
}

/** At most this many moons are drawn. */
export const MAX_MOONS = 7
const reduce = prefersReducedMotion()

/**
 * Every agent a tab started circles that tab's planet as a moon on a tilted orbit (a running one moves, an ended one
 * stands dim), and each built-in sub-agent as a smaller, faster white moon: how many a session started and whether
 * they still work, at a glance (in the folded list they are all there is).
 */
export function Orbit({ size, moons }: { size: number; moons: readonly Moon[] }) {
  if (!moons.length) return null
  const rx = size / 2 + 9
  const ry = rx * 0.38
  const w = rx * 2 + 8
  const h = size + 10
  const cx = w / 2
  const cy = h / 2
  const pt = (th: number) => `${(cx + rx * Math.cos(th)).toFixed(2)} ${(cy + ry * Math.sin(th)).toFixed(2)}`
  // the ellipse as two arcs starting at angle th (each moon starts at its own place: a begin offset froze them)
  const ring = (th: number) => `M ${pt(th)} A ${rx} ${ry} 0 1 0 ${pt(th + Math.PI)} A ${rx} ${ry} 0 1 0 ${pt(th)}`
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
        <path className="sat-ring" d={ring(0)} />
        {shown.map((m, i) => {
          const th = Math.PI * (1 + (2 * i) / shown.length)
          const still = !m.live || reduce
          return (
            <circle
              key={m.id}
              className={'sat-moon' + (m.sub ? ' sub' : '') + (m.live ? ' live' : '')}
              r={m.sub ? 1.7 : 2.8}
              style={{ '--m': m.hex }}
              cx={still ? cx + rx * Math.cos(th) : 0}
              cy={still ? cy + ry * Math.sin(th) : 0}
            >
              {!still && (
                <animateMotion dur={`${m.sub ? 3.2 : 7 + i * 0.9}s`} repeatCount="indefinite" path={ring(th)} />
              )}
            </circle>
          )
        })}
      </g>
    </svg>
  )
}
