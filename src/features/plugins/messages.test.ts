import { describe, expect, it } from 'vitest'
import { isEnvelope, pageOrigin, parseOpen, parseSheet, parseTree } from './messages'

describe('isEnvelope', () => {
  it('takes only { hub: 1, type: string }', () => {
    expect(isEnvelope({ hub: 1, type: 'ready' })).toBe(true)
    expect(isEnvelope({ hub: 2, type: 'ready' })).toBe(false)
    expect(isEnvelope({ hub: 1, type: 3 })).toBe(false)
    expect(isEnvelope('ready')).toBe(false)
    expect(isEnvelope(null)).toBe(false)
  })
})

describe('parseTree', () => {
  it('reads a tab tree and drops what is not one', () => {
    const t = parseTree({
      active: 7,
      tabs: [
        { id: 7, name: 'one', account: 'a1', alive: true, parent: '', state: 'waiting' },
        { name: 'no id' },
        'junk',
      ],
      subs: [{ id: 's', parent: 7, state: 'done' }, null],
      view: ['7', 8],
      min: 'nope',
    })
    expect(t).toEqual({
      active: '7',
      tabs: [
        {
          id: '7',
          name: 'one',
          run: undefined,
          title: undefined,
          label: undefined,
          account: 'a1',
          alive: true,
          exit: null,
          state: 'waiting',
          parent: '',
          unseen: false,
        },
      ],
      subs: [{ id: 's', parent: '7', type: undefined, description: undefined, state: 'done' }],
      view: ['7'],
      min: [],
    })
  })
  it('rejects a message without a tab list', () => {
    expect(parseTree({ tabs: 'x' })).toBeNull()
    expect(parseTree([])).toBeNull()
  })
})

describe('parseOpen', () => {
  it('reads what the terminal shows, or nothing', () => {
    expect(parseOpen({ id: 't1', name: 'n', account: '', alive: false })).toEqual({
      id: 't1',
      name: 'n',
      account: '',
      alive: false,
    })
    expect(parseOpen(null)).toBeNull()
    expect(parseOpen({ name: 'no id' })).toBeNull()
  })
})

describe('parseSheet', () => {
  it('keeps only known fields and kinds', () => {
    expect(parseSheet({ card: 12, kind: 'review', extra: 1 })).toEqual({ card: 12, kind: 'review', handoff: null })
    expect(parseSheet({ kind: 'delete-everything', handoff: 'h1' })).toEqual({ card: null, kind: null, handoff: 'h1' })
    expect(parseSheet('x')).toBeNull()
  })
})

it('pageOrigin', () => {
  expect(pageOrigin('https://plugin.example/page?x=1')).toBe('https://plugin.example')
  expect(pageOrigin('not a url')).toBeNull()
  expect(pageOrigin(undefined)).toBeNull()
})
