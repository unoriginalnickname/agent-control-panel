import { expect, it } from 'vitest'
import { framedPage, isWatchPage } from './watch'

it('knows a watch page by ?watch=1', () => {
  expect(isWatchPage('?watch=1')).toBe(true)
  expect(isWatchPage('?watch=0')).toBe(false)
  expect(isWatchPage('')).toBe(false)
})

it('passes watch=1 on to a framed page only on a watch page', () => {
  expect(framedPage('http://h/p', true)).toBe('http://h/p?watch=1')
  expect(framedPage('http://h/p?t=1', true)).toBe('http://h/p?t=1&watch=1')
  expect(framedPage('http://h/p', false)).toBe('http://h/p')
})
