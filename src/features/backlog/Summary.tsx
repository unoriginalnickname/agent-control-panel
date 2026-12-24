import { LOOK, PARKED, REVIEW } from '../../api/columns'
import type { Backlog } from '../../api/types'
import { groupHex, type GalaxyGroup } from '../3d/galaxyLayout'
import { lastDays } from './backlogStats'

function Item({ group, n, text, warn }: { group: GalaxyGroup; n: number; text: string; warn?: boolean }) {
  return (
    <span className={'it' + (warn ? ' warn' : '')}>
      <i className="dot" style={{ background: groupHex(group) }} />
      <b>{n}</b> {text}
    </span>
  )
}

/** The backlog at a glance: open of all, what waits, what moves, and the last 7 days. */
export function Summary({
  tiles,
  counts,
  trend,
}: {
  tiles: Backlog['tiles']
  counts: Partial<Record<GalaxyGroup, number>>
  trend: Backlog['trend']
}) {
  const week = lastDays(trend)
  return (
    <section className="panel glass stat summary" aria-label="Backlog at a glance">
      <span className="big">{tiles.open} open</span>
      <span>of {tiles.cards} cards</span>
      <Item group="waiting" n={tiles.your_look} text={LOOK.toLowerCase()} warn />
      <Item group="progress" n={tiles.agent_review} text={REVIEW.toLowerCase()} />
      <Item group="progress" n={tiles.in_progress} text="in progress" />
      <Item group="planned" n={counts.planned ?? 0} text="not started" />
      <Item group="hold" n={tiles.parked} text={PARKED.toLowerCase()} />
      <span className="it">
        <i className="dot" style={{ background: groupHex('closed') }} />
        <b>{week.closed}</b> closed, <b>{week.created}</b> created in 7 days
      </span>
      {tiles.checks_ticked_pct != null && (
        <span className="it">
          <b>{tiles.checks_ticked_pct}%</b> checks ticked
        </span>
      )}
    </section>
  )
}
