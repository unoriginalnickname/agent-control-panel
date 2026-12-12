import { expect, it } from 'vitest'
import { applyTheme, isTheme, otherTheme, savedTheme, THEMES } from './themes'

it('puts a theme on <html> and remembers it', () => {
  applyTheme('light')
  const root = document.documentElement
  expect(root.dataset.theme).toBe('light')
  expect(root.style.getPropertyValue('--bg')).toBe(THEMES.light.css.bg)
  expect(savedTheme('')).toBe('light')
})

it('lets ?theme= win and falls back to dark', () => {
  expect(savedTheme('?theme=dark')).toBe('dark')
  localStorage.setItem('hub-theme', 'neon')
  expect(savedTheme('?theme=neon')).toBe('dark')
})

it('knows its themes', () => {
  expect(isTheme('light')).toBe(true)
  expect(isTheme('toString')).toBe(false)
  expect(otherTheme('dark')).toBe('light')
})
