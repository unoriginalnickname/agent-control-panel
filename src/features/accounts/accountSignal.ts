/**
 * What an account's icon says: whether the account can be used now, and what is left of its 5 hours and its week.
 * Worked out HERE and nowhere else; a theme (iconThemes.ts) only draws it. The server counts (what is empty and when
 * it is back: `grey`, `next_chance`); this words it.
 */
import type { AccountSlot } from '../../api/types'
import { pct, resetText } from '../../lib/fmt'

/** `wait`, `login` and `stopped` cannot start anything now. */
export type SignalKind = 'ready' | 'low' | 'wait' | 'unknown' | 'login' | 'stopped'

/** Why an account cannot start now, or cannot be told yet; null = its two numbers decide. */
export interface Hold {
  kind: 'wait' | 'unknown' | 'login' | 'stopped'
  word: string
}

export interface Signal {
  kind: SignalKind
  /** The one or two words under the icon: Ready, Low, Back 17:10, Check usage, Log in, Renew, ... */
  word: string
  /** Percent left of the 5-hour and the week window; null = unknown. */
  five: number | null
  week: number | null
  /** Which halves are low (under the user's "warn under"). */
  lowFive: boolean
  lowWeek: boolean
}

/** Logins of a read-only account (Codex) that a log-in would repair; anything else is only "unavailable". */
const LOGGED_OUT = /logged out|needs a ChatGPT login/i

/** "17:10" today, "Mon 08:00" another day of the coming week, else "4 Jan 08:00". */
function backText(iso: string, now: number): string {
  const d = new Date(iso)
  const days = (d.getTime() - now) / 86_400_000
  const today = new Date(now).toDateString() === d.toDateString()
  if (!today && days > 0 && days < 6.5) return `${d.toDateString().slice(0, 3)} ${d.toTimeString().slice(0, 5)}`
  return resetText(iso, now)
}

export function holdOf(s: AccountSlot, now: number): Hold | null {
  if (s.login_state !== 'ok') {
    if (s.checking) return { kind: 'unknown', word: 'Checking' }
    if (s.login_state === 'REFUSED') return { kind: 'stopped', word: 'Refused' }
    if (s.read_only && !LOGGED_OUT.test(s.login_state)) return { kind: 'stopped', word: 'Unavailable' }
    return { kind: 'login', word: 'Log in' }
  }
  if (s.state === 'lapsed') return { kind: 'stopped', word: 'Renew' }
  if (s.grey) return { kind: 'wait', word: s.next_chance ? `Back ${backText(s.next_chance, now)}` : 'Empty' }
  return null
}

export interface SignalSource {
  hold: Hold | null
  five: number | null
  week: number | null
}

export function signalOf(a: SignalSource, warnUnder: number): Signal {
  const { five, week, hold } = a
  const lowFive = five != null && five < warnUnder
  const lowWeek = week != null && week < warnUnder
  const base = { five, week, lowFive, lowWeek }
  if (hold) return { ...base, kind: hold.kind, word: hold.word }
  if (five == null || week == null) return { ...base, kind: 'unknown', word: 'Check usage' }
  if (lowFive || lowWeek) return { ...base, kind: 'low', word: 'Low' }
  return { ...base, kind: 'ready', word: 'Ready' }
}

/** Whether something can be started on the account as far as the icon knows: it is drawn lit. */
export const isLit = (s: Signal): boolean => s.kind === 'ready' || s.kind === 'low'

/** "62% / 0%": 5 hours left, then week left ('?' = unknown). */
export const amounts = (s: Signal): string =>
  `${s.five == null ? '?' : pct(s.five)} / ${s.week == null ? '?' : pct(s.week)}`

/** The whole fact in words, for tooltips and screen readers. */
export const facts = (s: Signal): string =>
  `${s.word}. 5 hours ${s.five == null ? 'unknown' : `${pct(s.five)} left`}, week ${
    s.week == null ? 'unknown' : `${pct(s.week)} left`
  }`

export const sentence = (name: string, s: Signal): string => `${name}: ${facts(s)}`
