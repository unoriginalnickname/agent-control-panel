import { describe, expect, it } from 'vitest'
import { DEFAULT_WARN_UNDER, parseWarnUnder, savedWarnUnder, saveWarnUnder } from './warnUnder'

describe('the warning setting', () => {
  it('takes whole percents from 0 to 100 only', () => {
    expect(['0', '7', '100'].map(parseWarnUnder)).toEqual([0, 7, 100])
    expect(['', '101', '-1', '2.5', '1e1', 'ten', ' 5'].map(parseWarnUnder)).toEqual(Array(7).fill(null))
  })

  it('is 20 until the user sets it, and is kept', () => {
    expect(DEFAULT_WARN_UNDER).toBe(20)
    expect(savedWarnUnder()).toBe(20)
    saveWarnUnder(35)
    expect(savedWarnUnder()).toBe(35)
    saveWarnUnder(0)
    expect(savedWarnUnder()).toBe(0)
  })

  it('falls back to the default when what is stored is no percent', () => {
    localStorage.setItem('hub-warn-under', 'lots')
    expect(savedWarnUnder()).toBe(20)
  })
})
