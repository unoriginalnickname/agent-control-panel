import type { Tone } from '../../api/types'
import type { AccountView } from './accountView'

/** Under this many percent usable an account is spent (matches server.py SPENT_LEFT). */
export const SPENT = 5

export interface Choice {
  text: string
  tone: Tone
}

/**
 * What an account choice says next to its name in a Start dropdown, so its state shows while choosing:
 * `{ text, tone }`, where tone is the colour word the page uses. With under `warnUnder` percent usable (the user's
 * setting) the choice is amber, so a nearly spent account stands out before it is chosen.
 */
export function accountChoice(
  v: AccountView | undefined,
  warnUnder: number,
  startable = true,
  reason: string | null | undefined = null,
): Choice {
  if (!v) return { text: startable ? '' : reason || 'cannot start', tone: startable ? 'mut' : 'alarm' }
  if (!startable || v.bad) return { text: reason || v.status, tone: 'alarm' }
  if (!v.canStart) return { text: v.status, tone: 'alarm' }
  const known = [v.five, v.week].filter((x) => typeof x === 'number')
  if (!known.length) return { text: 'usage not known', tone: 'mut' }
  const use = Math.min(...known)
  const weekLow = v.week === use
  if (use < SPENT) {
    const back = weekLow ? v.weekSub : v.fiveSub
    return { text: `spent${back && back !== 'unknown' ? `, ${back.replace(/^resets /, 'back ')}` : ''}`, tone: 'alarm' }
  }
  const which = weekLow ? ' (week)' : typeof v.five === 'number' && typeof v.week === 'number' ? ' (5h)' : ''
  const tail = `${Math.round(use)}% usable${which}`
  if (v.rec) return { text: `recommended, ${tail}`, tone: 'ok' }
  return { text: tail, tone: use < warnUnder ? 'warn' : 'mut' }
}
