import { describe, expect, it } from 'vitest'
import { NOW, slot } from '../../../test/fixtures'
import type { AccountSlot } from '../../api/types'
import { amounts, holdOf, isLit, sentence, signalOf } from './accountSignal'
import { accountView } from './accountView'

const at = (ms: number) => new Date(NOW + ms).toISOString()
const HOUR = 3600_000
const win = (left: number | null) => ({ left, resets_at: at(2 * HOUR) })
const signal = (over: Partial<AccountSlot>, warnUnder = 20) => signalOf(accountView(slot(over), null, NOW), warnUnder)

describe('what an account icon says', () => {
  it('cannot start on an empty 5 hours, also with its week half full, and says when it is back', () => {
    const s = signal({ five: win(0), week: win(44), grey: true, next_chance: at(5 * HOUR) })
    expect(s).toMatchObject({ kind: 'wait', word: 'Back 17:00', five: 0, week: 44 })
    expect(isLit(s)).toBe(false)
    expect(amounts(s)).toBe('0% / 44%')
  })

  it('names the day of a return that is not today, and says Empty when nobody knows when', () => {
    const week = { five: win(62), week: win(0), grey: true }
    expect(signal({ ...week, next_chance: at(44 * HOUR) }).word).toBe('Back Mon 08:00')
    expect(signal({ ...week, next_chance: null }).word).toBe('Empty')
  })

  it('is ready or low by the warning setting, each half by itself', () => {
    expect(signal({})).toMatchObject({ kind: 'ready', word: 'Ready', lowFive: false, lowWeek: false })
    expect(signal({ week: win(5) })).toMatchObject({ kind: 'low', word: 'Low', lowFive: false, lowWeek: true })
    expect(signal({}, 90)).toMatchObject({ kind: 'low', lowFive: true, lowWeek: true })
  })

  it('does not look usable while a window is unknown', () => {
    const s = signal({ five: { left: null }, week: win(44) })
    expect(s).toMatchObject({ kind: 'unknown', word: 'Check usage' })
    expect(isLit(s)).toBe(false)
    expect(amounts(s)).toBe('? / 44%')
  })

  it.each([
    ['a login that does not work', { login_state: 'not logged in' }, 'login', 'Log in'],
    ['a refused account', { login_state: 'REFUSED' }, 'stopped', 'Refused'],
    ['an ended plan', { state: 'lapsed' }, 'stopped', 'Renew'],
    ['Codex logged out', { read_only: true, login_state: 'Codex is logged out' }, 'login', 'Log in'],
    [
      'Codex that does not answer',
      { read_only: true, login_state: 'Codex did not answer in 8 s' },
      'stopped',
      'Unavailable',
    ],
    ['Codex being read', { read_only: true, login_state: 'Checking Codex', checking: true }, 'unknown', 'Checking'],
  ] as const)('%s', (_, over, kind, word) => {
    const s = signal(over)
    expect(s).toMatchObject({ kind, word })
    expect(isLit(s)).toBe(false)
  })

  it('leaves a Codex account that can be read to its numbers', () => {
    expect(holdOf(slot({ program: 'codex', read_only: true, state: undefined }), NOW)).toBeNull()
  })

  it('says the whole fact in words', () => {
    expect(sentence('Aurora', signal({ week: win(5) }))).toBe('Aurora: Low. 5 hours 80% left, week 5% left')
    expect(sentence('Aurora', signal({ five: { left: null } }))).toBe(
      'Aurora: Check usage. 5 hours unknown, week 60% left',
    )
  })
})
