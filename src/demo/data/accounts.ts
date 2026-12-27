import type { AccountSlot, AccountSpend } from '../../api/types'
import { DAY, HOUR, MINUTE, dayOf, isoAt } from '../clock'

/** Three invented accounts, in the hub's own palette (violet, teal, pink). */
export const ACCOUNTS = [
  { id: 'nova', label: 'Nova', tag: 'NV', colour: '#a885f5' },
  { id: 'tide', label: 'Tide', tag: 'TD', colour: '#2ad6b9' },
  { id: 'ember', label: 'Ember', tag: 'EM', colour: '#f772cc' },
] as const

export type AccountId = (typeof ACCOUNTS)[number]['id']

/** The account a tab started outside the hub runs on. */
export const EVERYDAY: AccountId = 'tide'
/** The account the hub would start the next agent on (its plan ends soonest and it still has usage). */
export const RECOMMENDED: AccountId = 'ember'

export function accountSlots(now: number): AccountSlot[] {
  const [nova, tide, ember] = ACCOUNTS
  const plan = (days: number) => ({ plan_ends: dayOf(now + days * DAY), plan_days_left: days })
  return [
    {
      id: 'polar',
      label: 'Polar',
      tag: 'P4',
      colour: '#87baff',
      program: 'codex',
      read_only: true,
      plan_label: 'ChatGPT Plus',
      login_state: 'ok',
      seen: isoAt(now, -6),
      five: { left: 12, resets_at: isoAt(now, 72) },
      week: { left: 47, resets_at: isoAt(now, 3800) },
    },
    {
      id: 'dawn',
      label: 'Dawn',
      tag: 'D5',
      colour: '#ffbf88',
      program: 'codex',
      read_only: true,
      plan_label: 'ChatGPT Pro',
      login_state: 'ok',
      grey: true,
      next_chance: isoAt(now, 30),
      seen: isoAt(now, -8),
      five: { left: 0, resets_at: isoAt(now, 30) },
      week: { left: 35, resets_at: isoAt(now, 2400) },
    },
    {
      ...nova,
      ...plan(19),
      login_state: 'ok',
      state: 'active',
      seen: isoAt(now, -2),
      five: { left: 71, resets_at: isoAt(now, 97) },
      week: { left: 58, resets_at: isoAt(now, (3 * DAY + 5 * HOUR) / MINUTE) },
    },
    {
      ...tide,
      ...plan(26),
      login_state: 'ok',
      state: 'fresh',
      seen: isoAt(now, -4),
      five: { left: 100, resets_at: null },
      week: { left: 94, resets_at: isoAt(now, (6 * DAY + 2 * HOUR) / MINUTE) },
      last_chance: 'Fresh this week: keep it for the long jobs.',
    },
    {
      ...ember,
      ...plan(3),
      login_state: 'ok',
      state: 'ending',
      seen: isoAt(now, -1),
      five: { left: 64, resets_at: isoAt(now, 41) },
      week: { left: 37, resets_at: isoAt(now, (2 * DAY + 9 * HOUR) / MINUTE) },
      burn_next: 'The plan ends in 3 days with 37% of the week left: start new work here first.',
    },
  ]
}

/** API-equivalent spend per account (what the same tokens would cost on the API). */
export const SPEND: Record<AccountId, AccountSpend> = {
  nova: { usd_today: 18.4, usd_week: 212.7, usd_all: 2140.3 },
  tide: { usd_today: 2.15, usd_week: 64.9, usd_all: 1388.0 },
  ember: { usd_today: 31.6, usd_week: 297.25, usd_all: 3012.8 },
}
