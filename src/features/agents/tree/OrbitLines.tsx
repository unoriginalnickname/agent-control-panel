import { prefersReducedMotion } from '../../../lib/motion'
import type { PlacedRow } from './treeRows'

const reduce = prefersReducedMotion()

/** Whether a row's agent still works (a tab that runs, a sub-agent not done). */
export const rowLive = (r: PlacedRow): boolean => (r.kind === 'sub' ? r.sub.state !== 'done' : r.tab.alive)

/**
 * The orbit line from each parent's planet down to its child's; a slow current flows along it while a started agent
 * runs.
 */
export function OrbitLines({
  rows,
  at,
  height,
  hexOf,
}: {
  rows: readonly PlacedRow[]
  at: ReadonlyMap<string, PlacedRow>
  height: number
  hexOf: (r: PlacedRow) => string
}) {
  return (
    <svg className="at-orbits" width="100%" height={height} aria-hidden="true">
      {rows.map((r) => {
        const p = r.parent ? at.get(r.parent) : undefined
        if (!p) return null
        const live = rowLive(r)
        const d = `M ${p.cx} ${p.cy + p.size / 2 + 2} Q ${p.cx} ${r.cy} ${r.cx - r.size / 2 - 3} ${r.cy}`
        return (
          <g key={r.id} style={{ '--acc': hexOf(p) }}>
            <path className={'orbit' + (r.kind === 'sub' ? ' moonpath' : '') + (live ? ' live' : '')} d={d} />
            {live && !reduce && r.kind === 'tab' && <path className="current" d={d} />}
          </g>
        )
      })}
    </svg>
  )
}
