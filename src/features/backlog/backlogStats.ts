import type { AccountSlot, Backlog, Costs, CardSpend, HubState } from '../../api/types'
import { DEFAULT_HEX, EVERYDAY } from '../accounts/accountView'
import type { GalaxyMark } from '../3d/galaxyLayout'

/** Cards closed and created in the last `days` days of the trend. */
export function lastDays(trend: Backlog['trend'], days = 7): { closed: number; created: number } {
  const week = trend.slice(-days)
  return {
    closed: week.reduce((a, d) => a + d.closed, 0),
    created: week.reduce((a, d) => a + d.created, 0),
  }
}

/** The open-cards line as SVG points in a 300 x 70 box (10 % headroom over the highest day). */
export function openLine(days: Backlog['open_by_day']): string {
  const top = Math.max(...days.map((d) => d.open)) * 1.1
  const n = Math.max(1, days.length - 1)
  return days.map((d, i) => `${((i / n) * 300).toFixed(1)},${(70 - (d.open / top) * 70).toFixed(1)}`).join(' ')
}

/** The bar colour of the everyday login's spend: a grey, as it is not one of the account slots. */
const EVERYDAY_SPEND_HEX = '#9aa7b4'

export interface SpendRow {
  id: string
  name: string
  hex: string | undefined
  usd_today?: number
  usd_week?: number
  usd_all?: number
}

/** Spend per account (in slot order, then the everyday login), and the cards that cost most this week. */
export function spendRows(costs: Costs, slots: readonly AccountSlot[]): { accounts: SpendRow[]; cards: CardSpend[] } {
  const all = costs.accounts ?? {}
  const accounts: SpendRow[] = slots.map((s) => ({
    id: s.id,
    name: s.tag || s.label || s.id,
    hex: s.colour,
    ...all[s.id],
  }))
  const everyday = all[EVERYDAY]
  if (everyday) accounts.push({ id: EVERYDAY, name: EVERYDAY, hex: EVERYDAY_SPEND_HEX, ...everyday })
  const cards = (costs.cards ?? [])
    .filter((c) => c.usd_week >= 0.01)
    .sort((a, b) => b.usd_week - a.usd_week)
    .slice(0, 4)
  return { accounts, cards }
}

/**
 * Live work for the galaxy: an agent on a card circles its star in the account's colour; a running (or finishing)
 * driver rings it.
 */
export function liveWork(state: HubState | null | undefined): { agents: GalaxyMark[]; drivers: GalaxyMark[] } {
  const hexOf = new Map((state?.accounts?.slots ?? []).map((x) => [x.id, x.colour ?? DEFAULT_HEX]))
  const hex = (id: string | null | undefined) => (id ? hexOf.get(id) : undefined) ?? DEFAULT_HEX
  const agents = Object.entries(state?.on_card ?? {}).flatMap(([n, list]) =>
    list.map((x) => ({ card: Number(n), hex: hex(x.account) })),
  )
  const drivers = (state?.drivers ?? [])
    .filter((d) => d.state === 'running' || d.state === 'finishing')
    .map((d) => ({ card: Number(d.card), hex: hex(d.account?.slot) }))
  return { agents, drivers }
}
