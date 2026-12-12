import type { BacklogCard } from '../../api/types'
import { day } from '../../lib/fmt'
import { seeded } from '../3d/seeded'

/**
 * "Your sky": every card the owner finished is a star. Each day something was finished is one cluster on a spiral
 * arm, the first day in the middle and the newest at the end of the arm; a day's stars are joined into its own
 * constellation. The open cards wait as dim points on the rim. Coordinates are in units of the sky's radius.
 */
export interface Star {
  c: BacklogCard
  x: number
  y: number
  size: number
  /** Lighting order (the history lights up star by star). */
  order: number
  /** Index of its day. */
  day: number
  /** Twinkle phase. */
  tw: number
}

export interface SkyDay {
  d: string
  n: number
  x: number
  y: number
  /** The day's biggest star (its glow and label wait for it to light). */
  lead: Star | null
}

export interface RimPoint {
  c: BacklogCard
  x: number
  y: number
  waiting: boolean
  tw: number
}

export interface SkyLayout {
  stars: Star[]
  links: [Star, Star][]
  days: SkyDay[]
  open: RimPoint[]
  /** The day with the most finished cards. */
  best: SkyDay | null
  first: string | undefined
  last: string | undefined
}

/** At most this many links per day's constellation. */
const MAX_LINKS = 14

const byClosed = (a: BacklogCard, b: BacklogCard): number => {
  const x = a.closed ?? ''
  const y = b.closed ?? ''
  return x < y ? -1 : x > y ? 1 : a.n - b.n
}

export function skyLayout(cards: readonly BacklogCard[]): SkyLayout {
  const done = cards.filter((c): c is BacklogCard & { closed: string } => Boolean(c.closed)).sort(byClosed)
  const days = [...new Set(done.map((c) => c.closed))]
  const byDay = new Map<string, BacklogCard[]>(days.map((d) => [d, []]))
  for (const c of done) byDay.get(c.closed)?.push(c)
  const stars: Star[] = []
  const links: [Star, Star][] = []
  const dayAt: SkyDay[] = []
  days.forEach((d, i) => {
    const f = days.length > 1 ? i / (days.length - 1) : 0
    const ang = f * Math.PI * 3.1 + 0.4 // a 1.5-turn arm
    const rad = 0.07 + f * 0.78
    const cx = Math.cos(ang) * rad
    const cy = Math.sin(ang) * rad * 0.82
    const list = byDay.get(d) ?? []
    const spread = 0.018 + Math.sqrt(list.length) * 0.0085
    let lead: Star | null = null
    list.forEach((c, k) => {
      const a = seeded(c.n) * Math.PI * 2
      const r = Math.sqrt(seeded(c.n + 0.5)) * spread
      const s: Star = {
        c,
        x: cx + Math.cos(a) * r,
        y: cy + Math.sin(a) * r,
        size: 0.8 + Math.min(c.checks ?? 0, 12) * 0.08,
        order: stars.length,
        day: i,
        tw: seeded(c.n + 1.7) * 6.28,
      }
      stars.push(s)
      // each star joins the nearest one already placed that day (a small tree)
      if (k > 0 && k <= MAX_LINKS) {
        let best: Star | null = null
        let bd = 1e9
        for (const o of stars) {
          if (o.day !== i || o === s) continue
          const dd = (o.x - s.x) ** 2 + (o.y - s.y) ** 2
          if (dd < bd) {
            bd = dd
            best = o
          }
        }
        if (best) links.push([best, s])
      }
      if (!lead || s.size > lead.size) lead = s
    })
    dayAt.push({ d, n: list.length, x: cx, y: cy, lead })
  })
  const open = cards
    .filter((c) => !c.closed && c.open)
    .map((c) => {
      const a = seeded(c.n + 3.3) * Math.PI * 2
      const r = 0.93 + seeded(c.n + 9.1) * 0.06
      return { c, x: Math.cos(a) * r, y: Math.sin(a) * r * 0.82, waiting: c.waiting, tw: seeded(c.n) * 6.28 }
    })
  const best = dayAt.reduce<SkyDay | null>((b, x) => (!b || x.n > b.n ? x : b), null)
  return { stars, links, days: dayAt, open, best, first: days[0], last: days[days.length - 1] }
}

/** The sky's day labels: `'8 Dec'`. */
export const dayText = (d: string | undefined): string => day(d)
