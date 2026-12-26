import type { AccountSlot, CheckAnswer, HubState, TestRun } from '../src/api/types'
import type { AccountLook } from '../src/features/accounts/accountView'
import type { TermTab } from '../src/features/plugins/messages'

export const NOW = new Date('2026-03-14T12:00:00').getTime()

export function slot(over: Partial<AccountSlot> = {}): AccountSlot {
  return {
    id: 'a1',
    label: 'Aurora',
    tag: 'AU',
    colour: '#a885f5',
    email: 'aurora@example.com',
    login_state: 'ok',
    state: 'active',
    seen: new Date(NOW - 60_000).toISOString(),
    five: { left: 80, resets_at: new Date(NOW + 2 * 3600_000).toISOString() },
    week: { left: 60, resets_at: new Date(NOW + 3 * 86400_000).toISOString() },
    ...over,
  }
}

export function look(over: Partial<AccountLook> = {}): AccountLook {
  return {
    id: 'a1',
    name: 'Aurora',
    email: 'aurora@example.com',
    tone: 'accent',
    status: 'Active',
    rec: false,
    bad: false,
    five: 80,
    week: 60,
    hold: null,
    program: 'claude',
    number: '1',
    canStart: true,
    plan: 'No plan end in accounts.json',
    numbers: 'Updated just now',
    fiveSub: 'resets 14:00',
    weekSub: 'resets 17 Mar 12:00',
    advice: null,
    adviceTone: 'mut',
    hex: '#a885f5',
    tag: 'AU',
    ...over,
  }
}

export function state(over: Partial<HubState> = {}): HubState {
  return { recommended: { id: 'a1' }, accounts: { slots: [slot()] }, ...over }
}

export function check(over: Partial<CheckAnswer> = {}): CheckAnswer {
  return { ok: true, reasons: [], at: NOW / 1000, every: 5, pages: 1, frames: 1, renderer: null, ...over }
}

export function tab(id: string, over: Partial<TermTab> = {}): TermTab {
  return { id, name: `agent ${id}`, account: 'a1', alive: true, ...over }
}

export function testRun(over: Partial<TestRun> = {}): TestRun {
  return {
    id: 'r1',
    name: 'Test group soup',
    card: 'TASK-7',
    title: 'SOUP - a soup for Monday',
    result: 'pass',
    at: new Date(NOW).toISOString(),
    seconds: 95,
    fail: '',
    pictures: true,
    page: 'https://tests.example/r1/review.html',
    ...over,
  }
}
