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
  t,
  counts,
  trend,
}: {
  t: Backlog['tiles']
  counts: Partial<Record<GalaxyGroup, number>>
  trend: Backlog['trend']
}) {
  const week = lastDays(trend)
  return (
    <section className="panel glass stat summary" aria-label="Backlog at a glance">
      <span className="big">{t.open} open</span>
      <span>of {t.cards} cards</span>
      <Item group="waiting" n={t.awaiting_review} text="to review" warn />
      <Item group="blocked" n={t.blocked} text="blocked" warn />
      <Item group="progress" n={t.in_progress} text="in progress" />
      <Item group="planned" n={counts.planned ?? 0} text="planned" />
      <Item group="hold" n={t.on_hold} text="on hold" />
      <span className="it">
        <i className="dot" style={{ background: groupHex('closed') }} />
        <b>{week.closed}</b> closed, <b>{week.created}</b> created in 7 days
      </span>
      {t.checks_ticked_pct != null && (
        <span className="it">
          <b>{t.checks_ticked_pct}%</b> checks ticked
        </span>
      )}
    </section>
  )
}
