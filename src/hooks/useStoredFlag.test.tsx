import { act, renderHook } from '@testing-library/react'
import { beforeEach, expect, it } from 'vitest'
import { storage } from '../lib/storage'
import { useStoredFlag } from './useStoredFlag'

beforeEach(() => {
  localStorage.clear()
})

it('starts from the stored value and stores each toggle', () => {
  storage.set('fold', '1')
  const { result } = renderHook(() => useStoredFlag('fold'))
  expect(result.current[0]).toBe(true)
  act(() => {
    result.current[1]()
  })
  expect(result.current[0]).toBe(false)
  expect(storage.get('fold')).toBeNull()
  act(() => {
    result.current[1]()
  })
  expect(result.current[0]).toBe(true)
  expect(storage.get('fold')).toBe('1')
})

it('counts two toggles before a render', () => {
  const { result } = renderHook(() => useStoredFlag('fold'))
  const toggle = result.current[1]
  act(() => {
    toggle()
    toggle()
  })
  expect(result.current[0]).toBe(false)
  expect(storage.get('fold')).toBeNull()
})
