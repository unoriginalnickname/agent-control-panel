import { expect, it } from 'vitest'
import { cardSpend, draftUrl } from './sheetText'

it('asks for the draft with only the fields that are set', () => {
  expect(draftUrl({ card: 7, kind: 'work', handoff: null })).toBe('/api/launch?card=7&kind=work')
  expect(draftUrl({ handoff: 'h 1' })).toBe('/api/launch?handoff=h+1')
})

it('finds what a card cost, from a cent', () => {
  const costs = {
    cards: [
      { card: 7, id: 'TASK-7', usd: 2, usd_week: 1, sessions: 3 },
      { card: 8, id: 'TASK-8', usd: 0.001, usd_week: 0, sessions: 1 },
    ],
  }
  expect(cardSpend(costs, 7)?.sessions).toBe(3)
  expect(cardSpend(costs, 8)).toBeNull()
  expect(cardSpend(costs, null)).toBeNull()
  expect(cardSpend(null, 7)).toBeNull()
})
