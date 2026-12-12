import { describe, expect, it } from 'vitest'
import type { NeedItem } from '../../api/types'
import { alertKey, alertTab, freshNeeds, notesFor } from './alertKey'

const need = (over: Partial<NeedItem> = {}): NeedItem => ({ kind: 'review', text: 'Card 7 waits', card: 7, ...over })

describe('alertKey', () => {
  it('leaves out words that change while it is the same thing', () => {
    expect(alertKey(need({ text: 'a' }))).toBe(alertKey(need({ text: 'b' })))
  })
  it('makes a driver decision new at each time', () => {
    const d = need({ kind: 'decide', at: '10:00' })
    expect(alertKey(d)).not.toBe(alertKey({ ...d, at: '11:00' }))
  })
})

describe('freshNeeds', () => {
  it('announces only what was not seen, and never a stale claim', () => {
    const a = need({ card: 1 })
    const b = need({ card: 2 })
    const stale = need({ card: 3, report: 'stale_claim' })
    const { fresh, keys } = freshNeeds([a, b, stale], new Set([alertKey(a)]))
    expect(fresh).toEqual([b])
    expect(keys).toHaveLength(3)
  })
})

describe('notesFor', () => {
  it('makes one note per item, named by kind and card', () => {
    expect(notesFor([need()])).toEqual([
      { title: 'Ready for your review: TASK-7', body: 'Card 7 waits', tag: alertKey(need()), item: need() },
    ])
    expect(notesFor([need({ kind: 'odd', card: null })])[0]?.title).toBe('Needs you')
  })
  it('sums up more than three in one note', () => {
    const notes = notesFor([1, 2, 3, 4, 5].map((n) => need({ card: n, text: `t${n}` })))
    expect(notes).toHaveLength(1)
    expect(notes[0]).toMatchObject({ title: '5 new things need you', body: 't1\nt2\nt3\n…and 2 more', tag: 'hub-many' })
  })
})

it('alertTab sends card news to the Backlog and the rest to Agents', () => {
  expect(alertTab(need())).toBe('backlog')
  expect(alertTab(need({ kind: 'blocked' }))).toBe('backlog')
  expect(alertTab(need({ kind: 'login' }))).toBe('agents')
})
