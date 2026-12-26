import { renderHook } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { look } from '../../test/fixtures'
import type { IconTheme } from '../features/accounts/iconThemes'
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
