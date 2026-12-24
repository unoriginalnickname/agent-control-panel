import { describe, expect, it } from 'vitest'
import { COLUMNS } from '../../api/columns'
import { dayOf, stampOf } from '../clock'
import { CARD_COUNT, backlogAnswer, backlogCards } from './backlog'

const NOW = new Date('2026-03-14T12:00:00').getTime()

describe('backlogCards', () => {
  const cards = backlogCards(NOW)

  it('makes the same numbered cards on every load', () => {
    expect(cards).toHaveLength(CARD_COUNT)
    expect(cards.map((c) => c.n)).toEqual(Array.from({ length: CARD_COUNT }, (_, i) => i + 1))
    expect(backlogCards(NOW)).toEqual(cards)
  })

  it('makes the same cards at any time of day, none of them dated later than the load', () => {
    for (const time of ['00:05:00', '09:00:00', '23:55:00']) {
      const now = new Date(`2026-03-14T${time}`).getTime()
      const loaded = backlogCards(now)
      expect(loaded, time).toEqual(cards)
      expect(loaded.every((c) => c.updated <= stampOf(now))).toBe(true)
    }
  })

  it('keeps every card consistent with itself', () => {
    const today = dayOf(NOW)
    for (const c of cards) {
      expect(c.open, `card ${String(c.n)}`).toBe(c.status !== 'Done')
      expect(c.open).toBe(c.closed === null)
      expect(c.waiting).toBe(c.status === 'Your Look')
      expect(c.created <= today).toBe(true)
      if (c.closed) expect(c.closed >= c.created && c.closed <= today).toBe(true)
      expect(c.title).toMatch(/^[A-Z0-9-]+ - \S/)
    }
  })

  it('leaves work for the demo to show: a card in every column', () => {
    const open = cards.filter((c) => c.open)
    expect(open.length).toBeGreaterThan(10)
    expect(open.filter((c) => c.status === 'In Progress').length).toBeGreaterThanOrEqual(3)
    expect(new Set(cards.map((c) => c.status))).toEqual(new Set(COLUMNS))
  })
})

describe('backlogAnswer', () => {
  const cards = backlogCards(NOW)
  const answer = backlogAnswer(cards, NOW)

  it('counts the tiles from the cards', () => {
    const open = cards.filter((c) => c.open)
    expect(answer.tiles).toMatchObject({
      cards: CARD_COUNT,
      open: open.length,
      your_look: open.filter((c) => c.status === 'Your Look').length,
      agent_review: open.filter((c) => c.status === 'Agent Review').length,
      parked: open.filter((c) => c.status === 'Parked').length,
    })
    expect(answer.by_status.reduce((sum, s) => sum + s.n, 0)).toBe(open.length)
    expect(answer.by_label.reduce((sum, s) => sum + s.n, 0)).toBe(open.length)
  })

  it('gives 30 days of trend ending today, and today matches the open count', () => {
    expect(answer.trend).toHaveLength(30)
    expect(answer.open_by_day).toHaveLength(30)
    expect(answer.trend.at(-1)?.day).toBe(dayOf(NOW))
    expect(answer.open_by_day.at(-1)?.open).toBe(answer.tiles.open)
  })

  it('lists the eight open cards left alone longest, oldest first', () => {
    const updated = answer.untouched.map((c) => c.updated)
    expect(answer.untouched).toHaveLength(8)
    expect(updated).toEqual([...updated].sort())
    expect(answer.untouched.every((c) => cards.find((x) => x.n === c.n)?.open)).toBe(true)
  })
})
