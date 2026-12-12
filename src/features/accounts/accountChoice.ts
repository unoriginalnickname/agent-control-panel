import type { Tone } from '../../api/types'
import type { AccountView } from './accountView'

/** Under this many percent usable an account is spent (matches server.py SPENT_LEFT). */
export const SPENT = 5
/** Under this many percent usable a choice is shown amber, so a nearly spent account stands out before it is chosen. */
export const LOW = 20

export interface Choice {
  text: string
  tone: Tone
}

/**
 * What an account choice says next to its name in a Start dropdown, so its state shows while choosing:
 * `{ text, tone }`, where tone is the colour word the page uses.
 */
export function accountChoice(
  v: AccountView | undefined,
  startable = true,
  reason: string | null | undefined = null,
): Choice {
  if (!v) return { text: startable ? '' : reason || 'cannot start', tone: startable ? 'mut' : 'alarm' }
  if (!startable || v.bad) return { text: reason || v.status, tone: 'alarm' }
  if (!v.canStart) return { text: v.status, tone: 'alarm' }
  const known = [v.five, v.week].filter((x): x is number => x != null)
  if (!known.length) return { text: 'usage not known', tone: 'mut' }
  const use = Math.min(...known)
  const weekLow = v.week != null && v.week === use
  if (use < SPENT) {
    const back = weekLow ? v.weekSub : v.fiveSub
    return { text: `spent${back && back !== 'unknown' ? `, ${back.replace(/^resets /, 'back ')}` : ''}`, tone: 'alarm' }
  }
  const which = weekLow ? ' (week)' : v.five != null && v.week != null ? ' (5h)' : ''
  const tail = `${Math.round(use)}% usable${which}`
  if (v.rec) return { text: `recommended, ${tail}`, tone: 'ok' }
  return { text: tail, tone: use < LOW ? 'warn' : 'mut' }
}
