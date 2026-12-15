import type { RefObject } from 'react'
import { Tesseract } from '../features/3d/Tesseract'
import { WarnUnderField } from '../features/accounts/WarnUnderField'
import type { Alerts } from '../features/alerts/useAlerts'
import { CheckStatus } from '../features/check/CheckStatus'
import { otherTheme, THEMES, type ThemeName } from '../features/theme/themes'
import { Clock } from './Clock'
import { TabBar } from './TabBar'

export interface HeaderProps {
  headRef: RefObject<HTMLElement | null>
  /** The server did not answer the last state poll. */
  offline: boolean
  alerts: Alerts
  theme: ThemeName
  onTheme: (t: ThemeName) => void
  warnUnder: number
  onWarnUnder: (percent: number) => void
  onSky: () => void
}

export function Header({ headRef, offline, alerts, theme, onTheme, warnUnder, onWarnUnder, onSky }: HeaderProps) {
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
        {alerts.supported && (
          <button
            type="button"
            className={'btn ghost small' + (alerts.on ? ' lit' : '')}
            aria-pressed={alerts.on}
            onClick={alerts.toggle}
            title={
              alerts.denied
                ? 'The browser blocks notifications for this page: allow them in its site settings'
                : 'A desktop notification when something new needs you'
            }
          >
            {alerts.on ? 'Alerts on' : 'Alerts off'}
          </button>
        )}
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
