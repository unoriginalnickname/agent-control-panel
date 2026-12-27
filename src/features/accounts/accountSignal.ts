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

/** Percent left of one window; null = unknown, 'none' = the plan has no such limit, so nothing is shown for it. */
export type Left = number | null | 'none'

/** A slot's window as a Left. A window the server leaves out is one the plan lacks, as long as it has the other. */
export function leftOf(w: AccountSlot['five'], other: AccountSlot['week']): Left {
  if (w) return w.left
  return other ? 'none' : null
}

/** The lower of the limits there are; null while one of them is unknown. */
export function usableOf(five: Left, week: Left): number | null {
  const there = [five, week].filter((x) => x !== 'none')
  return there.length && there.every((x) => x !== null) ? Math.min(...there) : null
}

export interface Signal {
  kind: SignalKind
  /** The one or two words under the icon: Ready, Low, Back 17:10, Check usage, Log in, Renew, ... */
  word: string
  /** Percent left of the 5-hour and the week window. */
  five: Left
  week: Left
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
  five: Left
  week: Left
}

export function signalOf(a: SignalSource, warnUnder: number): Signal {
  const { five, week, hold } = a
  const lowFive = typeof five === 'number' && five < warnUnder
  const lowWeek = typeof week === 'number' && week < warnUnder
  const base = { five, week, lowFive, lowWeek }
  if (hold) return { ...base, kind: hold.kind, word: hold.word }
  if (five == null || week == null) return { ...base, kind: 'unknown', word: 'Check usage' }
  if (lowFive || lowWeek) return { ...base, kind: 'low', word: 'Low' }
  return { ...base, kind: 'ready', word: 'Ready' }
}

/** Whether something can be started on the account as far as the icon knows: it is drawn lit. */
export const isLit = (s: Signal): boolean => s.kind === 'ready' || s.kind === 'low'

const said = (name: string, left: number | null) => `${name} ${left === null ? 'unknown' : `${pct(left)} left`}`

/** "62% / 0%": 5 hours left, then week left ('?' = unknown). A limit the plan lacks is left out. */
export const amounts = (s: Signal): string =>
  [s.five, s.week]
    .filter((x) => x !== 'none')
    .map((x) => (x === null ? '?' : pct(x)))
    .join(' / ')

/** The whole fact in words, for tooltips and screen readers. */
export const facts = (s: Signal): string => {
  const windows: string[] = []
  if (s.five !== 'none') windows.push(said('5 hours', s.five))
  if (s.week !== 'none') windows.push(said('week', s.week))
  return `${s.word}. ${windows.join(', ')}`
}

export const sentence = (name: string, s: Signal): string => `${name}: ${facts(s)}`
