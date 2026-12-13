import { describe, expect, it } from 'vitest'
import { NOW } from '../../test/fixtures'
import { adviceText, ago, cardName, day, money, pct, plural, resetText, splitTitle, stamp, whoText } from './fmt'

describe('pct', () => {
  it('rounds, and says -- when unknown', () => {
    expect(pct(41.6)).toBe('42%')
    expect(pct(0)).toBe('0%')
    expect(pct(null)).toBe('--')
    expect(pct(undefined)).toBe('--')
  })
})

describe('day', () => {
  it('turns a date or ISO time into "8 Dec"', () => {
    expect(day('2026-12-08')).toBe('8 Dec')
    expect(day('2026-01-31T10:00:00Z')).toBe('31 Jan')
  })
  it('shows anything else as it is, and nothing as empty', () => {
    expect(day('soon')).toBe('soon')
    expect(day('')).toBe('')
    expect(day(null)).toBe('')
  })
})

describe('resetText', () => {
  it('shows only the time when it is today', () => {
    expect(resetText(new Date(NOW + 3600_000).toISOString(), NOW)).toBe('13:00')
  })
  it('adds the day when it is not today', () => {
    expect(resetText(new Date('2026-03-16T09:30:00').toISOString(), NOW)).toBe('16 Mar 09:30')
  })
  it('is empty for nothing or nonsense', () => {
    expect(resetText(null, NOW)).toBe('')
    expect(resetText('not a time', NOW)).toBe('')
  })
})

describe('ago', () => {
  const at = (s: number) => new Date(NOW - s * 1000).toISOString()
  it.each([
    [30, 'just now'],
    [600, '10 min ago'],
    [3 * 3600, '3 h ago'],
    [5 * 86400, '5 days ago'],
  ])('%i s ago is "%s"', (s, text) => {
    expect(ago(at(s), NOW)).toBe(text)
  })
  it('says never for no time and nothing for nonsense', () => {
    expect(ago(null, NOW)).toBe('never')
    expect(ago('nonsense', NOW)).toBe('')
  })
})

describe('splitTitle', () => {
  it('takes a leading key off a card title', () => {
    expect(splitTitle('RULE-LINK - 334 of 470 checked')).toEqual({ key: 'RULE-LINK', rest: '334 of 470 checked' })
  })
  it('takes a key that ends in a colon', () => {
    expect(splitTitle('RULE-LINK: 334 of 470')).toEqual({ key: 'RULE-LINK', rest: '334 of 470' })
  })
  it('leaves a title without a key whole', () => {
    expect(splitTitle('Fix the login')).toEqual({ key: '', rest: 'Fix the login' })
    expect(splitTitle(undefined)).toEqual({ key: '', rest: '' })
  })
})

describe('cardName', () => {
  it('writes a number as a TASK card and keeps another board id', () => {
    expect(cardName(42)).toBe('TASK-42')
    expect(cardName('42')).toBe('TASK-42')
    expect(cardName('DEV-8')).toBe('DEV-8')
  })
})

describe('stamp', () => {
  it('shows the time for today and the day before it otherwise', () => {
    expect(stamp('2026-03-14 16:20:01', NOW)).toBe('16:20')
    expect(stamp('2026-03-02T16:20:01', NOW)).toBe('2 Mar 16:20')
  })
  it('shows anything else as it is', () => {
    expect(stamp('yesterday', NOW)).toBe('yesterday')
    expect(stamp(null, NOW)).toBe('')
  })
})

describe('money', () => {
  it('shows cents under $100 and whole dollars with separators above', () => {
    expect(money(12.3)).toBe('$12.30')
    expect(money(1234.4)).toBe('$1,234')
    expect(money(null)).toBe('–')
  })
})

describe('whoText', () => {
  it('names the newest start and counts the others', () => {
    const list = [
      { label: 'Aurora', account: 'a1', at: '2026-03-14 09:05:00' },
      { label: 'Borealis', account: 'a2', at: '2026-03-13 09:05:00' },
    ]
    expect(whoText(list, NOW)).toBe('Aurora, started 09:05 (+1)')
    expect(whoText([{ account: 'a3', at: null }], NOW)).toBe('a3, started ')
    expect(whoText([], NOW)).toBe('')
  })
})

it('adviceText reads plain text or { text }', () => {
  expect(adviceText('use it')).toBe('use it')
  expect(adviceText({ text: 'swap' })).toBe('swap')
  expect(adviceText(null)).toBe('')
})

it('plural', () => {
  expect(plural(1, 'session')).toBe('1 session')
  expect(plural(3, 'session')).toBe('3 sessions')
})
