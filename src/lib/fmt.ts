/** Small formatting helpers shared by the tabs. All times are shown in the browser's own time zone. */

import type { Advice } from '../api/types'

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] as const

const month = (i: number): string => MONTHS[i] ?? '?'
const pad2 = (x: number): string => String(x).padStart(2, '0')

/** A percent rounded to a whole number; unknown = `--`. */
export const pct = (v: number | null | undefined): string => (v == null ? '--' : `${Math.round(v)}%`)

/** `'2026-12-08'` or an ISO time -> `'8 Dec'`; anything else is shown as it is. */
export function day(v: string | null | undefined): string {
  if (!v) return ''
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(v)
  return m ? `${Number(m[3])} ${month(Number(m[2]) - 1)}` : v
}

/** A reset time -> `'17:10'` when it is today, else `'8 Dec 11:00'`. */
export function resetText(iso: string | null | undefined, now: number = Date.now()): string {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const hm = d.toTimeString().slice(0, 5)
  return new Date(now).toDateString() === d.toDateString() ? hm : `${d.getDate()} ${month(d.getMonth())} ${hm}`
}

/** How long ago an ISO time was, in rough words. */
export function ago(iso: string | null | undefined, now: number = Date.now()): string {
  if (!iso) return 'never'
  const s = Math.round((now - Date.parse(iso)) / 1000)
  if (Number.isNaN(s)) return ''
  if (s < 90) return 'just now'
  if (s < 3600) return `${Math.round(s / 60)} min ago`
  if (s < 86400 * 2) return `${Math.round(s / 3600)} h ago`
  return `${Math.round(s / 86400)} days ago`
}

/** How a card is written: a number is a TASK card (42 -> `'TASK-42'`), another board's id stays (`'DEV-8'`). */
export const cardName = (card: number | string): string => (/^\d+$/.test(String(card)) ? `TASK-${card}` : String(card))

/** A card title's leading key: `'TEST-RULE-LINK - 334 of 470'` or `'RULE-LINK: ...'` -> `{ key, rest }`. */
export function splitTitle(t: string | null | undefined): { key: string; rest: string } {
  const m = /^([A-Z0-9][A-Z0-9-]+[A-Z0-9])(?:\s+-|:)\s+(.*)$/.exec(t ?? '')
  return m ? { key: m[1] ?? '', rest: m[2] ?? '' } : { key: '', rest: t ?? '' }
}

/** A local time stamp `'2026-12-03 16:20:01'` -> `'16:20'` when it is today, else `'3 Dec 16:20'`. */
export function stamp(v: string | null | undefined, now: number = Date.now()): string {
  const m = /^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2})/.exec(v ?? '')
  if (!m) return v ?? ''
  const n = new Date(now)
  const today = `${n.getFullYear()}-${pad2(n.getMonth() + 1)}-${pad2(n.getDate())}`
  return m[1] === today ? (m[2] ?? '') : `${day(m[1])} ${m[2] ?? ''}`
}

/** An advice value from the server: plain text or `{ text }`. */
export const adviceText = (x: Advice | null | undefined): string => (typeof x === 'string' ? x : (x?.text ?? ''))

/** API-equivalent dollars: `'$1,234'` from $100 up, `'$12.30'` under it; unknown = `'–'`. */
export function money(v: number | null | undefined): string {
  if (v == null) return '–'
  return v >= 100 ? `$${Math.round(v).toLocaleString('en-US')}` : `$${v.toFixed(2)}`
}

/** Who is on a card: the newest start, and how many more. */
export function whoText(
  list: readonly { label?: string | null; account: string | null; at?: string | null }[] | null | undefined,
  now: number,
): string {
  const s = list?.[0]
  if (!s) return ''
  const more = list.length > 1 ? ` (+${list.length - 1})` : ''
  return `${s.label || s.account || ''}, started ${stamp(s.at, now)}${more}`
}

/** `n thing` / `n things`. */
export const plural = (n: number, one: string, many = `${one}s`): string => `${n} ${n === 1 ? one : many}`
