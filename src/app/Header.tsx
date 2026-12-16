import type { RefObject } from 'react'
import { Tesseract } from '../features/3d/Tesseract'
import { WarnUnderField } from '../features/accounts/WarnUnderField'
import { CheckStatus } from '../features/check/CheckStatus'
import { otherTheme, THEMES, type ThemeName } from '../features/theme/themes'
import { Clock } from './Clock'
import { TabBar } from './TabBar'

export interface HeaderProps {
  headRef: RefObject<HTMLElement | null>
  /** The server did not answer the last state poll. */
  offline: boolean
  theme: ThemeName
  onTheme: (t: ThemeName) => void
  warnUnder: number
  onWarnUnder: (percent: number) => void
  onSky: () => void
}

export function Header({ headRef, offline, theme, onTheme, warnUnder, onWarnUnder, onSky }: HeaderProps) {
  const next = otherTheme(theme)
  return (
    <header className="top" ref={headRef}>
      <div className="brand">
        <Tesseract />
        <span>{import.meta.env.VITE_TITLE}</span>
      </div>
      <TabBar />
      <div className="top-right">
        <CheckStatus offline={offline} />
        <WarnUnderField value={warnUnder} onChange={onWarnUnder} />
        <button
          type="button"
          className="btn ghost small"
          onClick={() => {
            onTheme(next)
          }}
        >
          {THEMES[next].label} theme
        </button>
        <Clock onClick={onSky} />
      </div>
    </header>
  )
}
