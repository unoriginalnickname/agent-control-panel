import { BUGS, DONE, IDEAS, LOOK, PARKED, PLANNED, QUEUE, REVIEW, WORKING } from '../../api/columns'
import type { Backlog, BacklogCard, CardRow } from '../../api/types'
import { DAY, HOUR, dayOf, dayStart, stampOf } from '../clock'
import { between, pick, random, type Random } from '../random'

/**
 * An invented backlog for an invented product ("Pantry", a recipe and shopping-list app): 200 cards over the last
 * 90 days, most of them finished. Seeded, so the galaxy and the sky look the same on every load; dated relative to
 * today, so the charts always end today.
 */
export const CARD_COUNT = 200
const HISTORY_DAYS = 90

/** Areas of the product; each thing is [title key, what it is]. */
export const AREAS = [
  {
    key: 'AUTH',
    label: 'auth',
    things: [
      ['RESET-MAIL', 'the password reset mail'],
      ['MAGIC-LINK', 'sign-in with a magic link'],
      ['SESSION', 'session expiry'],
    ],
  },
  {
    key: 'SEARCH',
    label: 'search',
    things: [
      ['SEARCH', 'recipe search'],
      ['AUTOCOMPLETE', 'ingredient autocomplete'],
      ['RANKING', 'search ranking'],
    ],
  },
  {
    key: 'LIST',
    label: 'lists',
    things: [
      ['LIST-SYNC', 'shopping list sync'],
      ['SHARED-LISTS', 'shared lists'],
      ['AISLES', 'list sorting by aisle'],
    ],
  },
  {
    key: 'PLAN',
    label: 'planner',
    things: [
      ['WEEK-PLAN', 'the week planner'],
      ['REMINDERS', 'meal reminders'],
      ['PORTIONS', 'portion scaling'],
    ],
  },
  {
    key: 'API',
    label: 'api',
    things: [
      ['RECIPES-API', 'the recipes endpoint'],
      ['RATE-LIMIT', 'rate limiting'],
      ['IMPORT-HOOK', 'the import webhook'],
    ],
  },
  {
    key: 'UI',
    label: 'ui',
    things: [
      ['RECIPE-CARD', 'the recipe card'],
      ['DARK-MODE', 'dark mode'],
      ['EMPTY-STATES', 'the empty states'],
    ],
  },
  {
    key: 'A11Y',
    label: 'a11y',
    things: [
      ['FOCUS-ORDER', 'keyboard focus order'],
      ['SR-LABELS', 'screen reader labels'],
      ['CONTRAST', 'colour contrast'],
    ],
  },
  {
    key: 'PERF',
    label: 'perf',
    things: [
      ['FIRST-PAINT', 'first paint on mobile'],
      ['IMAGES', 'image loading'],
      ['BUNDLE', 'the bundle size'],
    ],
  },
  {
    key: 'TEST',
    label: 'tests',
    things: [
      ['CHECKOUT-E2E', 'the checkout flow tests'],
      ['FLAKY-E2E', 'flaky end-to-end runs'],
      ['CONTRACTS', 'contract tests'],
    ],
  },
  {
    key: 'OPS',
    label: 'infra',
    things: [
      ['DEPLOY', 'the deploy pipeline'],
      ['ALERTS', 'error alerts'],
      ['BACKUPS', 'database backups'],
    ],
  },
] as const

export type Area = (typeof AREAS)[number]['key']

const VERBS = ['Fix', 'Speed up', 'Test', 'Redesign', 'Document', 'Clean up', 'Measure', 'Simplify'] as const

/** Open cards are mostly planned; a few are in every other column. */
const OPEN_STATUS = [
  PLANNED,
  PLANNED,
  PLANNED,
  IDEAS,
  BUGS,
  QUEUE,
  WORKING,
  WORKING,
  WORKING,
  REVIEW,
  LOOK,
  PARKED,
] as const

export interface DemoCard extends BacklogCard {
  label: string
  area: Area
  created: string
  updated: string
}

function title(r: Random): { title: string; label: string; area: Area } {
  const area = pick(r, AREAS)
  const things: readonly (readonly [string, string])[] = area.things
  const [key, thing] = pick(r, things)
  return { title: `${key} - ${pick(r, VERBS)} ${thing}`, label: area.label, area: area.key }
}

/** Every card, oldest first. */
export function backlogCards(now: number): DemoCard[] {
  const r = random(20260314)
  // The history stops at last midnight, not at `now`: a card's age decides how many random numbers it draws, so with
  // ages measured to the minute every later card would change with the time of day.
  const today = dayStart(now)
  const first = dayStart(now, HISTORY_DAYS)
  return Array.from({ length: CARD_COUNT }, (_, i) => {
    const n = i + 1
    const born = Math.min(today, first + Math.floor((i / CARD_COUNT) * HISTORY_DAYS * DAY) + between(r, 0, 20) * HOUR)
    const age = (today - born) / DAY
    const done = r() < Math.min(0.9, age / 30)
    const { title: t, label, area } = title(r)
    const closed = done ? Math.min(today, born + between(r, 1, Math.max(1, Math.min(age, 14))) * DAY) : null
    const status = closed !== null ? DONE : pick(r, OPEN_STATUS)
    const updated = closed ?? born + r() * (today - born)
    return {
      n,
      id: `TASK-${String(n)}`,
      title: t,
      label,
      area,
      status,
      open: closed === null,
      waiting: status === LOOK,
      closed: closed !== null ? dayOf(closed) : null,
      checks: between(r, 0, 9),
      created: dayOf(born),
      updated: stampOf(updated),
    }
  })
}

const count = <T>(items: readonly T[], key: (t: T) => string) => {
  const m = new Map<string, number>()
  for (const t of items) m.set(key(t), (m.get(key(t)) ?? 0) + 1)
  return [...m].sort((a, b) => b[1] - a[1])
}

/** The /api/backlog answer for these cards. */
export function backlogAnswer(cards: readonly DemoCard[], now: number): Backlog {
  const open = cards.filter((c) => c.open)
  const days = Array.from({ length: 30 }, (_, i) => dayOf(dayStart(now, 29 - i)))
  const untouched: CardRow[] = [...open]
    .sort((a, b) => a.updated.localeCompare(b.updated))
    .slice(0, 8)
    .map((c) => ({ n: c.n, id: c.id, title: c.title, status: c.status, updated: c.updated }))
  return {
    tiles: {
      cards: cards.length,
      open: open.length,
      your_look: open.filter((c) => c.status === LOOK).length,
      agent_review: open.filter((c) => c.status === REVIEW).length,
      parked: open.filter((c) => c.status === PARKED).length,
      in_progress: open.filter((c) => c.status === WORKING).length,
      checks_ticked_pct: 64,
    },
    open_by_day: days.map((d) => ({
      day: d,
      open: cards.filter((c) => c.created <= d && (c.closed === null || c.closed > d)).length,
    })),
    trend: days.map((d) => ({
      day: d,
      created: cards.filter((c) => c.created === d).length,
      closed: cards.filter((c) => c.closed === d).length,
    })),
    by_status: count(open, (c) => c.status).map(([status, n]) => ({ status, n })),
    by_label: count(open, (c) => c.label).map(([label, n]) => ({ label, n })),
    untouched,
    cards: cards.map(({ n, id, status, open: o, waiting, title: t, closed, checks }) => ({
      n,
      id,
      status,
      open: o,
      waiting,
      title: t,
      closed,
      checks,
    })),
  }
}
