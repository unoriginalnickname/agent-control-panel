import { act, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { useTabRoute } from './useTabRoute'

const go = (hash: string) => {
  history.replaceState(null, '', `/${hash}`)
}

afterEach(() => {
  go('')
})

describe('useTabRoute', () => {
  it('starts on the tab in the hash, with Agents always opened', () => {
    go('#board')
    const { result } = renderHook(() => useTabRoute())
    expect(result.current.tab).toBe('board')
    expect([...result.current.opened].sort()).toEqual(['agents', 'board'])
  })

  it('reads an old hash as its tab today', () => {
    go('#terminals')
    const { result } = renderHook(() => useTabRoute())
    expect(result.current.tab).toBe('agents')
    expect([...result.current.opened]).toEqual(['agents'])
  })

  it('writes a picked tab to the address and keeps it opened', () => {
    go('#board')
    const { result } = renderHook(() => useTabRoute())
    act(() => {
      result.current.pick('costs')
    })
    expect(result.current.tab).toBe('costs')
    expect(location.hash).toBe('#costs')
    act(() => {
      result.current.pick('agents')
    })
    expect(location.hash).toBe('')
    expect([...result.current.opened].sort()).toEqual(['agents', 'board', 'costs'])
  })

  it('keeps the same set when a tab is picked again', () => {
    const { result } = renderHook(() => useTabRoute())
    const before = result.current.opened
    act(() => {
      result.current.pick('agents')
    })
    expect(result.current.opened).toBe(before)
  })

  it('follows the back and forward buttons (hashchange)', () => {
    const { result } = renderHook(() => useTabRoute())
    act(() => {
      go('#board')
      window.dispatchEvent(new HashChangeEvent('hashchange'))
    })
    expect(result.current.tab).toBe('board')
    expect(result.current.opened.has('board')).toBe(true)
  })
})
