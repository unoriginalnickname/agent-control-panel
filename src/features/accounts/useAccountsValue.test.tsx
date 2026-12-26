import { renderHook } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { NOW, slot, state } from '../../../test/fixtures'
import { useTabs } from '../../app/TabsContext'
import { useAccounts } from './AccountsContext'
import { useAccountsValue } from './useAccountsValue'

const reload = vi.fn()

describe('useAccountsValue', () => {
  it('works out the looks and the recommended account from the state', () => {
    const { result } = renderHook(() => useAccountsValue(state(), NOW, null, reload, 20, 'halo'))
    expect(result.current.looks.map((l) => l.id)).toEqual(['a1'])
    expect(result.current.recommendedId).toBe('a1')
    expect(result.current.everyday).toBeDefined()
  })

  it('has no accounts before the first state', () => {
    const { result } = renderHook(() => useAccountsValue(null, NOW, null, reload, 20, 'halo'))
    expect(result.current.looks).toEqual([])
    expect(result.current.recommendedId).toBeUndefined()
  })

  it('stays the same object until something it is made from changes', () => {
    const first = state({ accounts: { slots: [slot()] } })
    const { result, rerender } = renderHook((st) => useAccountsValue(st, NOW, null, reload, 20, 'halo'), {
      initialProps: first,
    })
    const before = result.current
    rerender(first)
    expect(result.current).toBe(before)
    rerender(state())
    expect(result.current).not.toBe(before)
  })
})

it.each([
  ['useAccounts', useAccounts, 'useAccounts needs an AccountsContext around it'],
  ['useTabs', useTabs, 'useTabs needs a TabsContext around it'],
])('%s says so when nothing provides it', (_name, hook, message) => {
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
  expect(() => renderHook(() => hook())).toThrow(message)
})
