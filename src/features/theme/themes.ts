import { storage } from '../../lib/storage'

/**
 * The page's two themes, one colour per meaning. Every colour lives here; applyTheme puts them on <html> as CSS
 * variables. c1/c2 are the chart colours (checked for contrast against both backgrounds).
 * The 3D stages keep their own night palette in both themes: they are drawn on a dark stage.
 */
export const THEMES = {
  dark: {
    label: 'Dark',
    css: {
      bg: '#0d1117',
      panel: '#151b23',
      panel2: '#1c242e',
      line: '#2a3440',
      fg: '#e8edf2',
      mut: '#9aa7b4',
      accent: '#5cc8ff',
      onAccent: '#04121c',
      ok: '#6fdc95',
      warn: '#f2b84b',
      alarm: '#ff6b81',
      track: '#232c37',
      c1: '#3b9ee6',
      c2: '#d27a2c',
    },
  },
  light: {
    label: 'Light',
    css: {
      bg: '#f2f4f7',
      panel: '#ffffff',
      panel2: '#f5f7f9',
      line: '#d6dde4',
      fg: '#16202a',
      mut: '#53606d',
      accent: '#0a64b4',
      onAccent: '#ffffff',
      ok: '#17803d',
      warn: '#975a00',
      alarm: '#c2223c',
      track: '#e3e8ed',
      c1: '#1f7fd1',
      c2: '#c0661a',
    },
  },
} as const

export type ThemeName = keyof typeof THEMES
export const DEFAULT_THEME: ThemeName = 'dark'
const KEY = 'hub-theme'

export const isTheme = (v: unknown): v is ThemeName => typeof v === 'string' && Object.hasOwn(THEMES, v)

/** The other theme (what the header button switches to). */
export const otherTheme = (t: ThemeName): ThemeName => (t === 'dark' ? 'light' : 'dark')

/** `?theme=<name>` in the address wins (a bookmark per theme; the off-screen shots use it), then the saved choice. */
export function savedTheme(search: string = location.search): ThemeName {
  const q = new URLSearchParams(search).get('theme')
  if (isTheme(q)) return q
  const t = storage.get(KEY)
  return isTheme(t) ? t : DEFAULT_THEME
}

/** Puts a theme's colours on <html> and remembers the choice. */
export function applyTheme(name: ThemeName): void {
  const root = document.documentElement
  for (const [k, v] of Object.entries(THEMES[name].css)) root.style.setProperty(`--${k}`, v)
  root.dataset.theme = name
  root.style.colorScheme = name
  storage.set(KEY, name)
}
