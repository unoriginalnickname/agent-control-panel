/** Times in the demo are relative to the moment the page loaded, so it never looks stale. */
export const MINUTE = 60_000
export const HOUR = 60 * MINUTE
export const DAY = 24 * HOUR

/** An ISO time `minutes` from `now` (negative = in the past). */
export const isoAt = (now: number, minutes: number): string => new Date(now + minutes * MINUTE).toISOString()

const two = (n: number) => String(n).padStart(2, '0')

/** `YYYY-MM-DD` in local time. */
export function dayOf(t: number): string {
  const d = new Date(t)
  return `${String(d.getFullYear())}-${two(d.getMonth() + 1)}-${two(d.getDate())}`
}

/** `YYYY-MM-DD HH:MM:SS` in local time (the server's stamp format). */
export function stampOf(t: number): string {
  const d = new Date(t)
  return `${dayOf(t)} ${two(d.getHours())}:${two(d.getMinutes())}:${two(d.getSeconds())}`
}

/** Local midnight `days` days before `now`. */
export function dayStart(now: number, days = 0): number {
  const d = new Date(now)
  d.setHours(0, 0, 0, 0)
  d.setDate(d.getDate() - days)
  return d.getTime()
}
