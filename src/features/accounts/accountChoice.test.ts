import { describe, expect, it } from 'vitest'
import { look } from '../../../test/fixtures'
import { accountChoice } from './accountChoice'

describe('accountChoice', () => {
  it('says nothing for an unknown account that may start, and why not otherwise', () => {
    expect(accountChoice(undefined)).toEqual({ text: '', tone: 'mut' })
    expect(accountChoice(undefined, false, 'logged out')).toEqual({ text: 'logged out', tone: 'alarm' })
    expect(accountChoice(undefined, false)).toEqual({ text: 'cannot start', tone: 'alarm' })
  })

  it('gives the server reason when it cannot start, else its status', () => {
    expect(accountChoice(look(), false, 'busy')).toEqual({ text: 'busy', tone: 'alarm' })
    expect(accountChoice(look({ bad: true, status: 'expired' }))).toEqual({ text: 'expired', tone: 'alarm' })
    expect(accountChoice(look({ canStart: false, status: 'Plan ended' }))).toEqual({
      text: 'Plan ended',
      tone: 'alarm',
    })
  })

  it('says when usage is not known', () => {
    expect(accountChoice(look({ five: null, week: null }))).toEqual({ text: 'usage not known', tone: 'mut' })
  })

  it('names the window that limits it', () => {
    expect(accountChoice(look({ five: 80, week: 60 })).text).toBe('60% usable (week)')
    expect(accountChoice(look({ five: 30, week: 60 })).text).toBe('30% usable (5h)')
    expect(accountChoice(look({ five: 30, week: null })).text).toBe('30% usable')
  })

  it('warns under 20 % and calls under 5 % spent, with when it is back', () => {
    expect(accountChoice(look({ five: 15, week: 60 })).tone).toBe('warn')
    expect(accountChoice(look({ five: 3, week: 60, fiveSub: 'resets 14:00' }))).toEqual({
      text: 'spent, back 14:00',
      tone: 'alarm',
    })
    expect(accountChoice(look({ five: 60, week: 2, weekSub: 'unknown' }))).toEqual({ text: 'spent', tone: 'alarm' })
  })

  it('leads with recommended', () => {
    expect(accountChoice(look({ rec: true }))).toEqual({ text: 'recommended, 60% usable (week)', tone: 'ok' })
  })
})
