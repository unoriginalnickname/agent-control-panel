import { describe, expect, it } from 'vitest'
import { look } from '../../../test/fixtures'
import { accountChoice } from './accountChoice'

describe('accountChoice', () => {
  it('says nothing for an unknown account that may start, and why not otherwise', () => {
    expect(accountChoice(undefined, 20)).toEqual({ text: '', tone: 'mut' })
    expect(accountChoice(undefined, 20, false, 'logged out')).toEqual({ text: 'logged out', tone: 'alarm' })
    expect(accountChoice(undefined, 20, false)).toEqual({ text: 'cannot start', tone: 'alarm' })
  })

  it('gives the server reason when it cannot start, else its status', () => {
    expect(accountChoice(look(), 20, false, 'busy')).toEqual({ text: 'busy', tone: 'alarm' })
    expect(accountChoice(look({ bad: true, status: 'expired' }), 20)).toEqual({ text: 'expired', tone: 'alarm' })
    expect(accountChoice(look({ canStart: false, status: 'Plan ended' }), 20)).toEqual({
      text: 'Plan ended',
      tone: 'alarm',
    })
  })

  it('says when usage is not known', () => {
    expect(accountChoice(look({ five: null, week: null }), 20)).toEqual({ text: 'usage not known', tone: 'mut' })
  })

  it('names the window that limits it', () => {
    expect(accountChoice(look({ five: 80, week: 60 }), 20).text).toBe('60% usable (week)')
    expect(accountChoice(look({ five: 30, week: 60 }), 20).text).toBe('30% usable (5h)')
    expect(accountChoice(look({ five: 30, week: null }), 20).text).toBe('30% usable')
  })

  it('warns under 20 % and calls under 5 % spent, with when it is back', () => {
    expect(accountChoice(look({ five: 15, week: 60 }), 20).tone).toBe('warn')
    expect(accountChoice(look({ five: 3, week: 60, fiveSub: 'resets 14:00' }), 20)).toEqual({
      text: 'spent, back 14:00',
      tone: 'alarm',
    })
    expect(accountChoice(look({ five: 60, week: 2, weekSub: 'unknown' }), 20)).toEqual({ text: 'spent', tone: 'alarm' })
  })

  it("warns under the user's own number", () => {
    const at = (five: number, warnUnder: number) => accountChoice(look({ five, week: 90 }), warnUnder).tone
    expect(at(35, 40)).toBe('warn')
    expect(at(40, 40)).toBe('mut')
    expect(at(15, 10)).toBe('mut')
    expect(at(6, 0)).toBe('mut')
  })

  it('leads with recommended', () => {
    expect(accountChoice(look({ rec: true }), 20)).toEqual({ text: 'recommended, 60% usable (week)', tone: 'ok' })
  })
})
