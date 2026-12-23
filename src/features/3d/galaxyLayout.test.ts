import { describe, expect, it } from 'vitest'
import {
  dustPoints,
  galaxyGroup,
  groupCounts,
  groupHex,
  orbitAt,
  PLACE,
  satellites,
  starAt,
  type Vec3,
} from './galaxyLayout'
import { seeded } from './seeded'

const card = (over: Partial<{ open: boolean; status: string; waiting: boolean }> = {}) => ({
  open: true,
  status: 'To Do',
  waiting: false,
  ...over,
})

describe('galaxyGroup', () => {
  it.each([
    [card({ open: false, status: 'Blocked' }), 'closed'],
    [card({ status: 'Blocked', waiting: true }), 'blocked'],
    [card({ waiting: true, status: 'In Progress' }), 'waiting'],
    [card({ status: 'In Progress' }), 'progress'],
    [card({ status: 'On Hold' }), 'hold'],
    [card(), 'planned'],
  ])('%o is %s', (c, group) => {
    expect(galaxyGroup(c)).toBe(group)
  })

  it('counts the cards per group', () => {
    expect(
      groupCounts([
        { ...card(), n: 1, id: 'TASK-1', title: '', closed: null },
        { ...card(), n: 2, id: 'TASK-2', title: '', closed: null },
      ]),
    ).toEqual({
      planned: 2,
    })
  })

  it('has a colour per group', () => {
    expect(groupHex('waiting')).toBe('#ff9a3c')
  })
})

describe('starAt', () => {
  it('puts the same card in the same place every time', () => {
    expect(starAt(42, 'planned')).toEqual(starAt(42, 'planned'))
  })
  it('keeps a card inside its group ring', () => {
    for (let n = 1; n < 200; n++) {
      const [x, , z] = starAt(n, 'closed')
      const r = Math.hypot(x, z)
      expect(r).toBeGreaterThanOrEqual(PLACE.closed[0] - 1e-9)
      expect(r).toBeLessThanOrEqual(PLACE.closed[1] + 1e-9)
    }
  })
})

it('seeded numbers are in [0, 1) and repeatable', () => {
  for (let i = 0; i < 100; i++) {
    expect(seeded(i)).toBeGreaterThanOrEqual(0)
    expect(seeded(i)).toBeLessThan(1)
  }
  expect(seeded(7)).toBe(seeded(7))
})

it('dust is seeded too', () => {
  expect(dustPoints(10)).toEqual(dustPoints(10))
  expect(dustPoints(10)).toHaveLength(10)
})

describe('satellites', () => {
  const where = new Map<number, Vec3>([[5, [1, 0, 1]]])
  it('circles only cards that are drawn, wider and slower for each more agent on a card', () => {
    const s = satellites(
      [
        { card: 9, hex: '#fff' },
        { card: 5, hex: '#f00' },
        { card: 5, hex: '#0f0' },
      ],
      where,
    )
    expect(s).toHaveLength(2)
    expect(s[0]).toMatchObject({ card: 5, r: 0.32, speed: 1.5, centre: [1, 0, 1] })
    expect(s[1]?.r).toBeCloseTo(0.44)
    expect(s[1]?.speed).toBeCloseTo(1.25)
  })
  it('stays on its orbit', () => {
    const [s] = satellites([{ card: 5, hex: '#f00' }], where)
    if (!s) throw new Error('no satellite')
    const [x, y, z] = orbitAt(s, 3.7)
    const dx = x - 1
    const dz = z - 1
    expect(Math.hypot(dx, y, dz)).toBeCloseTo(s.r)
  })
})
