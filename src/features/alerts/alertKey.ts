import type { NeedItem } from '../../api/types'
import { cardName } from '../../lib/fmt'

/**
 * One key per thing that needs the owner. Words that change while it is the same thing (a percent, a login text)
 * are left out, so it is not announced again; a driver decision or report is new at each time stamp.
 */
export function alertKey(n: NeedItem): string {
  const at = n.kind === 'decide' || n.kind === 'driver_report' ? n.at || n.text : ''
  return [n.kind, n.card ?? '', n.account ?? '', n.job ?? '', n.handoff ?? '', n.report ?? '', n.need ?? '', at].join(
    '|',
  )
}

const WHAT: Record<string, string> = {
  login: 'Login problem',
  decide: 'A driver asks you',
  review: 'Ready for your review',
  blocked: 'A card is blocked',
  swap: 'Swap an account',
  burn: 'Use up an account',
  handoff: 'A handoff waits',
  driver_report: 'Driver report',
  stuck: 'Stuck work',
  agent: 'An agent reports',
  held: 'Work is held',
}

/** The hub tab a notification's click opens. */
const WHERE: Record<string, string> = { review: 'backlog', blocked: 'backlog' }

export const alertTab = (n: NeedItem): string => WHERE[n.kind] ?? 'agents'

/** A notification: its title, body and tag (one notification per tag). */
export interface Note {
  title: string
  body: string
  tag: string
  item: NeedItem | null
}

/** At most MANY notifications at once; more are summed up in one. */
export const MANY = 3

/** The notifications for the new items: one each, or one that sums them up. */
export function notesFor(fresh: readonly NeedItem[]): Note[] {
  if (fresh.length > MANY) {
    const body = `${fresh
      .slice(0, MANY)
      .map((n) => n.text)
      .join('\n')}\n…and ${fresh.length - MANY} more`
    return [{ title: `${fresh.length} new things need you`, body, tag: 'hub-many', item: null }]
  }
  return fresh.map((n) => ({
    title: `${WHAT[n.kind] ?? 'Needs you'}${n.card != null ? `: ${cardName(n.card)}` : ''}`,
    body: n.text,
    tag: alertKey(n),
    item: n,
  }))
}

/**
 * Which items are news: not seen before, and not a stale leftover (listed, but never announced).
 * `keys` is what to remember now: only what is still there, so an item that went and comes back is news again.
 */
export function freshNeeds(
  needs: readonly NeedItem[],
  seen: ReadonlySet<string>,
): { fresh: NeedItem[]; keys: string[] } {
  const keys = needs.map(alertKey)
  const fresh = needs.filter((n, i) => !seen.has(keys[i] ?? '') && n.report !== 'stale_claim')
  return { fresh, keys }
}
