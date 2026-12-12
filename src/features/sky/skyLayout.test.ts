import { describe, expect, it } from 'vitest'
import type { BacklogCard } from '../../api/types'
import { starNear } from './drawSky'
import { dayText, skyLayout } from './skyLayout'

const card = (n: number, closed: string | null, over: Partial<BacklogCard> = {}): BacklogCard => ({
  n,
  status: closed ? 'Done' : 'To Do',
  open: !closed,
  waiting: false,
  title: `card ${n}`,
  closed,
  ...over,
})

describe('skyLayout', () => {
  const cards = [
    card(1, '2026-03-01'),
    card(2, '2026-03-01', { checks: 12 }),
    card(3, '2026-03-02'),
    card(4, null, { waiting: true }),
    card(5, null),
    card(6, null, { open: false }),
  ]
  const sky = skyLayout(cards)

  it('makes a star of every finished card, in the order they were finished', () => {
    expect(sky.stars.map((s) => s.c.n)).toEqual([1, 2, 3])
    expect(sky.stars.map((s) => s.order)).toEqual([0, 1, 2])
  })

  it('makes one cluster per day, led by its biggest star, and finds the biggest day', () => {
    expect(sky.days.map((d) => [d.d, d.n])).toEqual([
      ['2026-03-01', 2],
      ['2026-03-02', 1],
    ])
    expect(sky.days[0]?.lead?.c.n).toBe(2)
    expect(sky.best?.d).toBe('2026-03-01')
    expect([sky.first, sky.last]).toEqual(['2026-03-01', '2026-03-02'])
  })

  it('joins a day into a constellation', () => {
    expect(sky.links).toHaveLength(1)
    expect(sky.links[0]?.map((s) => s.c.n)).toEqual([1, 2])
  })

  it('puts open cards on the rim, never closed ones that are not finished', () => {
    expect(sky.open.map((o) => [o.c.n, o.waiting])).toEqual([
      [4, true],
      [5, false],
    ])
    for (const o of sky.open) expect(Math.hypot(o.x, o.y / 0.82)).toBeGreaterThan(0.9)
  })

  it('is empty for no cards', () => {
    expect(skyLayout([])).toMatchObject({ stars: [], days: [], best: null, first: undefined })
  })

  it('finds the star under the pointer', () => {
    const s = sky.stars[0]
    if (!s) throw new Error('no star')
    const W = 1000
    const H = 800
    const R = 400
    expect(starNear(sky, W / 2 + s.x * R + 3, H / 2 + s.y * R, W, H, R)).toBe(s)
    expect(starNear(sky, 0, 0, W, H, R)).toBeNull()
  })
})

it('dayText', () => {
  expect(dayText('2026-03-01')).toBe('1 Mar')
})
