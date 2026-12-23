import { describe, expect, it } from 'vitest'
import { slot, state } from '../../../test/fixtures'
import { DEFAULT_HEX } from '../accounts/accountView'
import { lastDays, liveWork, openLine, spendRows } from './backlogStats'

it('sums the last 7 days of the trend', () => {
  const trend = Array.from({ length: 10 }, (_, i) => ({ day: `d${i}`, created: 1, closed: i }))
  expect(lastDays(trend)).toEqual({ created: 7, closed: 3 + 4 + 5 + 6 + 7 + 8 + 9 })
})

it('draws the open line from left to right with headroom', () => {
  expect(
    openLine([
      { day: 'a', open: 10 },
      { day: 'b', open: 0 },
    ]),
  ).toBe('0.0,6.4 300.0,70.0')
})

describe('spendRows', () => {
  const costs = {
    accounts: { a1: { usd_today: 1, usd_week: 5, usd_all: 9 }, everyday: { usd_today: 0, usd_week: 2, usd_all: 2 } },
    cards: [
      { card: 1, id: 'TASK-1', usd: 9, usd_week: 0.001, sessions: 1 },
      { card: 2, id: 'TASK-2', usd: 9, usd_week: 3, sessions: 2 },
      { card: 3, id: 'TASK-3', usd: 9, usd_week: 8, sessions: 4 },
    ],
  }
  it('lists the slots, then the everyday login', () => {
    const { accounts } = spendRows(costs, [slot(), slot({ id: 'a2', tag: 'BO', colour: '#2ad6b9' })])
    expect(accounts.map((a) => [a.id, a.name, a.usd_week])).toEqual([
      ['a1', 'AU', 5],
      ['a2', 'BO', undefined],
      ['everyday', 'everyday', 2],
    ])
  })
  it('lists the cards that cost most this week, from a cent', () => {
    expect(spendRows(costs, []).cards.map((c) => c.card)).toEqual([3, 2])
  })
})

describe('liveWork', () => {
  it('colours agents and running drivers by their account', () => {
    const st = state({
      on_card: { '12': [{ account: 'a1' }, { account: 'zz' }] },
      drivers: [
        { card: '12', id: 'TASK-12', state: 'running', account: { slot: 'a1' }, decisions: 0 },
        { card: '13', id: 'TASK-13', state: 'paused', account: { slot: 'a1' }, decisions: 0 },
        { card: '14', id: 'TASK-14', state: 'finishing', account: null, decisions: 0 },
      ],
      accounts: { slots: [slot()] },
    })
    expect(liveWork(st)).toEqual({
      agents: [
        { card: 12, hex: '#a885f5' },
        { card: 12, hex: DEFAULT_HEX },
      ],
      drivers: [
        { card: 12, hex: '#a885f5' },
        { card: 14, hex: DEFAULT_HEX },
      ],
    })
  })
  it('is empty without a state', () => {
    expect(liveWork(null)).toEqual({ agents: [], drivers: [] })
  })

  it('marks only the agents when the server has no drivers', () => {
    const work = liveWork({ recommended: null, on_card: { '7': [{ account: null }] } })
    expect(work.agents).toHaveLength(1)
    expect(work.drivers).toEqual([])
  })
})
