import { describe, expect, it } from 'vitest'
import { DAY, dayOf, dayStart, isoAt, stampOf } from './clock'
import { between, pick, random } from './random'

describe('clock', () => {
  const t = new Date(2026, 2, 4, 9, 5, 7).getTime()

  it('writes days and stamps in local time, zero-padded', () => {
    expect(dayOf(t)).toBe('2026-03-04')
    expect(stampOf(t)).toBe('2026-03-04 09:05:07')
  })

  it('finds local midnight some days back', () => {
    expect(dayStart(t)).toBe(new Date(2026, 2, 4).getTime())
    expect(dayOf(dayStart(t, 4))).toBe('2026-02-28')
  })

  it('gives ISO times relative to now', () => {
    expect(new Date(isoAt(t, -60 * 24)).getTime()).toBe(t - DAY)
  })
})

describe('random', () => {
  it('repeats for a seed and stays in [0, 1)', () => {
    const a = random(7)
    const b = random(7)
    const xs = Array.from({ length: 100 }, () => a())
    expect(xs).toEqual(Array.from({ length: 100 }, () => b()))
    expect(xs.every((x) => x >= 0 && x < 1)).toBe(true)
  })

  it('picks from a list and draws whole numbers in range', () => {
    const r = random(1)
    for (let i = 0; i < 50; i++) {
      expect(['a', 'b']).toContain(pick(r, ['a', 'b']))
      const n = between(r, 3, 5)
      expect(Number.isInteger(n) && n >= 3 && n <= 5).toBe(true)
    }
    expect(() => pick(r, [])).toThrow()
  })
})
