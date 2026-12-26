import { renderHook } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { look } from '../../test/fixtures'
import { ICON_THEMES, type IconTheme } from '../features/accounts/iconThemes'
import { useLinkAccounts } from './useLinkAccounts'

const everyday = look({ id: 'everyday', name: 'Everyday', tag: 'main', number: null })
const svg = (icon: string | null | undefined) => decodeURIComponent(icon?.split(',')[1] ?? '')

describe('useLinkAccounts', () => {
  it('gives the slots and the everyday login, each with a picture of its icon', () => {
    const { result } = renderHook(() => useLinkAccounts([look()], everyday, 20, 'halo'))
    expect(result.current?.map((a) => ({ ...a, icon: undefined }))).toEqual([
      { id: 'a1', tag: 'AU', label: 'Aurora', colour: '#a885f5', status: 'Active' },
      { id: '', tag: 'main', label: 'Everyday', colour: '#a885f5', status: 'Active' },
    ])
    const icon = result.current?.[0]?.icon
    expect(icon).toMatch(/^data:image\/svg\+xml/)
    expect(svg(icon)).toContain('<svg xmlns="http://www.w3.org/2000/svg"')
    // the tag stands beside the picture: no number badge in it
    expect(svg(icon)).not.toContain('data-number')
  })

  // the terminal page shows it in an <img> it rounds to a circle: what is drawn outside is cut off (DEV-171)
  it.each(Object.keys(ICON_THEMES) as IconTheme[])('cuts nothing of a %s picture at its box', (theme) => {
    for (const over of [{}, { five: 5 }, { five: 0, hold: { kind: 'wait' as const, word: 'Back 17:10' } }]) {
      const { result } = renderHook(() => useLinkAccounts([look(over)], everyday, 20, theme))
      const root = new DOMParser().parseFromString(svg(result.current?.[0]?.icon), 'image/svg+xml').documentElement
      const [left = 0, , width = 0] = (root.getAttribute('viewBox') ?? '').split(' ').map(Number)
      expect(left + width / 2).toBe(50)
      const reach = (x: number, y: number) => Math.hypot(x - 50, y - 50)
      // what lies in a moved or clipped group, or only defines something, is not measured here
      const drawn = [...root.querySelectorAll('circle, rect')].filter(
        (e) => !e.closest('defs, g[transform], g[clip-path]'),
      )
      expect(drawn.length).toBeGreaterThan(0)
      for (const e of drawn) {
        const n = (name: string) => Number(e.getAttribute(name) ?? 0)
        const r = n(e.tagName === 'circle' ? 'r' : 'rx')
        // a rounded rect reaches as far as the circle of its farthest corner
        const far =
          e.tagName === 'circle'
            ? reach(n('cx'), n('cy')) + r
            : Math.max(
                ...[n('x') + r, n('x') + n('width') - r].flatMap((x) =>
                  [n('y') + r, n('y') + n('height') - r].map((y) => reach(x, y) + r),
                ),
              )
        expect(far, e.outerHTML).toBeLessThanOrEqual(width / 2)
      }
    }
  })

  it('keeps the same pictures until something they show changes', () => {
    const { result, rerender } = renderHook(
      ({ looks, warnUnder, theme }) => useLinkAccounts(looks, everyday, warnUnder, theme),
      { initialProps: { looks: [look()], warnUnder: 20, theme: 'halo' as IconTheme } },
    )
    const first = result.current
    rerender({ looks: [look({ fiveSub: 'resets 18:00' })], warnUnder: 20, theme: 'halo' })
    expect(result.current).toBe(first)
    for (const change of [
      { looks: [look({ five: 10 })], warnUnder: 20, theme: 'halo' as const },
      { looks: [look({ five: 10 })], warnUnder: 5, theme: 'halo' as const },
      { looks: [look({ five: 10 })], warnUnder: 5, theme: 'eclipse' as const },
    ]) {
      const before = result.current?.[0]?.icon
      rerender(change)
      expect(result.current?.[0]?.icon).not.toBe(before)
    }
  })

  it('gives nothing without accounts', () => {
    const { result } = renderHook(() => useLinkAccounts([], everyday, 20, 'halo'))
    expect(result.current).toBeUndefined()
  })
})
