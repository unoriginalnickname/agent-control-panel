import { act, renderHook } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { AccountLook } from '../features/accounts/accountView'
import { usePlanetAccounts } from './usePlanetAccounts'

const loader = vi.hoisted(() => {
  let version = 0
  let listener: (() => void) | undefined
  return {
    setPlanets: vi.fn(),
    planetPicture: vi.fn((id: string) => `pic:${id}`),
    subscribePlanets: (fn: () => void) => {
      listener = fn
      return () => {
        listener = undefined
      }
    },
    planetsVersion: () => version,
    build: () => {
      version++
      listener?.()
    },
    reset: () => {
      version = 0
    },
  }
})
vi.mock('../features/3d/planetsLoader', () => loader)

const look = (id: string, over: Partial<AccountLook> = {}): AccountLook => ({
  id,
  name: `Account ${id}`,
  tone: 'ok',
  status: 'Fresh',
  rec: false,
  bad: false,
  five: 80,
  week: 60,
  canStart: true,
  plan: 'Max',
  numbers: '',
  fiveSub: '',
  weekSub: '',
  advice: null,
  adviceTone: 'mut',
  hex: '#123456',
  tag: id.toUpperCase(),
  ...over,
})

const everyday = look('', { name: 'Everyday', hex: '#9fdcff' })

beforeEach(() => {
  loader.setPlanets.mockClear()
  loader.reset()
})

describe('usePlanetAccounts', () => {
  it('draws the slots and the everyday login, and gives nothing before the planets are built', () => {
    const { result } = renderHook(() => usePlanetAccounts([look('a')], everyday))
    expect(result.current).toBeUndefined()
    expect(loader.setPlanets).toHaveBeenCalledWith([
      { id: 'a', hex: '#123456', five: 80, week: 60, next: false },
      { id: 'everyday', hex: '#9fdcff', five: 80, week: 60, next: false },
    ])
  })

  it('gives the accounts as plug-ins see them once built, each with its planet picture', () => {
    const { result } = renderHook(() => usePlanetAccounts([look('a')], everyday))
    act(() => {
      loader.build()
    })
    expect(result.current).toEqual([
      { id: 'a', tag: 'A', label: 'Account a', colour: '#123456', status: 'Fresh', icon: 'pic:a' },
      { id: '', tag: '', label: 'Everyday', colour: '#9fdcff', status: 'Fresh', icon: 'pic:everyday' },
    ])
  })

  it('does not redraw when only a field the planets do not use changes', () => {
    const { rerender } = renderHook(({ looks }) => usePlanetAccounts(looks, everyday), {
      initialProps: { looks: [look('a')] },
    })
    rerender({ looks: [look('a', { fiveSub: 'resets in 2 h' })] })
    expect(loader.setPlanets).toHaveBeenCalledTimes(1)
    rerender({ looks: [look('a', { five: 10 })] })
    expect(loader.setPlanets).toHaveBeenCalledTimes(2)
  })

  it('draws nothing without accounts', () => {
    const { result } = renderHook(() => usePlanetAccounts([], everyday))
    expect(loader.setPlanets).not.toHaveBeenCalled()
    expect(result.current).toBeUndefined()
  })
})
