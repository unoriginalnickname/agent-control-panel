import { describe, expect, it, vi } from 'vitest'
import { storage } from './storage'

const isList = (v: unknown): v is string[] => Array.isArray(v)

describe('storage', () => {
  it('keeps and gives back values', () => {
    storage.set('k', 'v')
    expect(storage.get('k')).toBe('v')
    storage.remove('k')
    expect(storage.get('k')).toBeNull()
  })
  it('reads JSON, falling back on missing, broken or wrong values', () => {
    expect(storage.getJson('none', ['x'], isList)).toEqual(['x'])
    storage.set('bad', '{nope')
    expect(storage.getJson('bad', [], isList)).toEqual([])
    storage.set('obj', '{"a":1}')
    expect(storage.getJson('obj', [], isList)).toEqual([])
    storage.set('ok', '["a"]')
    expect(storage.getJson('ok', [], isList)).toEqual(['a'])
  })
  it('never throws when the browser blocks storage', () => {
    const boom = () => {
      throw new Error('blocked')
    }
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(boom)
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(boom)
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(boom)
    expect(storage.get('k')).toBeNull()
    expect(() => {
      storage.set('k', 'v')
      storage.remove('k')
    }).not.toThrow()
  })
})
